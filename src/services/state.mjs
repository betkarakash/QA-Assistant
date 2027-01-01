import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { check, digest, error, pretty, say } from '../core/common.mjs';
import { confirm, permissions } from '../core/permissions.mjs';
import { identity, inspect, readJSON, stat } from './project.mjs';
import { projectInstallation, protectInstallation } from './installation.mjs';

export function writeJSON(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, pretty(data), { mode: 0o600, flag: 'wx' });
    fs.renameSync(tmp, file);
  } finally {
    if (stat(tmp)) fs.unlinkSync(tmp);
  }
}

function canonicalHome() {
  let current = path.resolve(process.env.QA_HOME || path.join(os.homedir(), '.qa-assistant'));
  const suffix = [];
  while (!stat(current)) {
    suffix.unshift(path.basename(current));
    current = path.dirname(current);
  }
  return path.join(fs.realpathSync(current), ...suffix);
}

export function context(root, flags, ui) {
  const key = digest(process.platform === 'win32' ? root.toLowerCase() : root);
  const installation = projectInstallation(root);
  // Dedicated installs own their private state; QA_HOME remains an override
  // for source/legacy installations only. Never put state in framework files.
  const home = installation?.state || canonicalHome();
  const relative = path.relative(root, home);
  check(installation || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative),
    'ST01', 'Keep QA_HOME outside the project.');
  const projects = path.join(home, 'projects');
  const dir = path.join(projects, key);
  const statePaths = ['backups', 'history', 'reviews', 'interrupted'].map(name => path.join(dir, name));
  check(![projects, dir, ...statePaths].some(p => stat(p)?.isSymbolicLink()), 'ST01', 'Refusing linked settings.');
  const settings = path.join(dir, 'manifest.json');
  const empty = { version: 1, root, permissions: {}, profiles: {}, features: {} };
  const original = readJSON(settings, null);
  const config = original === null && !stat(settings) ? empty : original;
  check(config?.version === 1 && config.root === root &&
    [config.permissions, config.profiles, config.features].every(v => v && typeof v === 'object' && !Array.isArray(v)),
    'ST02', 'Invalid local project configuration.');
  return {
    root, installation, dir, settings, config, flags, ui, policies: permissions(config.permissions),
    initialSettings: pretty(original),
    id: randomUUID(), decisions: [], protectedKeys: Object.values(config.profiles).map(p => p.keyEnv).filter(Boolean)
  };
}

const lockPath = ctx => path.join(ctx.dir, 'workflow.lock');
const recoveryPath = ctx => path.join(ctx.dir, 'recovery.lock');
const effectPath = ctx => path.join(ctx.dir, 'active-review.json');
export const interruptedPath = (ctx, token) => path.join(ctx.dir, 'interrupted', token + '.json');
const validRun = id => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id);
const validToken = token => typeof token === 'string' && /^[a-f0-9]{24}$/.test(token);

function metadata(ctx, action) {
  return { version: 1, host: os.hostname(), pid: process.pid, runId: ctx.id,
    action, at: new Date().toISOString() };
}

// Signal zero is a liveness query, never a request to terminate another process.
function liveness(data) {
  if (!data || data.version !== 1 || data.host !== os.hostname() ||
      !Number.isSafeInteger(data.pid) || data.pid <= 0) return 'unknown';
  try { process.kill(data.pid, 0); return 'live'; }
  catch (cause) { return cause.code === 'ESRCH' ? 'dead' : 'unknown'; }
}

function snapshot(file) {
  const info = inspect(file);
  if (!info) return { state: 'absent', id: null, data: null };
  if (!info.isFile()) return { state: 'unknown', id: identity(info), data: null };
  let data;
  try { data = readJSON(file, null); } catch { data = null; }
  return { state: liveness(data), id: identity(info), data };
}

function acquire(file, data) {
  fs.writeFileSync(file, pretty(data), { flag: 'wx', mode: 0o600 });
  return identity(inspect(file));
}

function release(file, id) {
  // Another process or a manual intervention might have replaced the lock.
  if (identity(inspect(file)) !== id) return false;
  fs.unlinkSync(file);
  return true;
}

export async function withLock(ctx, operation, action = 'workflow') {
  if (ctx.installation) {
    check(projectInstallation(ctx.root)?.id === ctx.installation.id, 'CT03', 'Local installation changed. Retry.');
    protectInstallation(ctx.installation);
  }
  fs.mkdirSync(ctx.dir, { recursive: true, mode: 0o700 });
  const lock = lockPath(ctx);
  const guard = recoveryPath(ctx);
  check(!stat(guard), 'CT03', 'Recovery is active. Inspect status before retrying.');
  let id;
  try {
    id = acquire(lock, metadata(ctx, action));
  } catch (cause) {
    if (cause.code !== 'EEXIST') throw cause;
    const current = snapshot(lock);
    throw error('ST02', current.state === 'dead'
      ? 'An interrupted workflow holds this project. Run recover --dry-run and review before clearing it.'
      : 'Project busy or lock ownership unknown. Check status and the running process before retrying.');
  }
  try {
    check(!stat(guard), 'CT03', 'Recovery is active. Retry when it finishes.');
    check(!stat(effectPath(ctx)), 'CT03', 'An unfinished review effect needs recovery. Run recover --dry-run.');
    check(pretty(readJSON(ctx.settings, null)) === ctx.initialSettings, 'CT03', 'Settings changed. Retry.');
    return await operation();
  } finally {
    if (!ctx.uninstalled && !release(lock, id)) say('CT03', 'Workflow lock changed during the operation; preserved the replacement. Inspect status.');
  }
}

export async function withReviewEffect(ctx, plan, token, operation) {
  const file = effectPath(ctx);
  const prior = ctx.effect;
  const effect = { ...metadata(ctx, plan.kind), token, gate: plan.gate };
  writeJSON(file, effect);
  ctx.effect = effect;
  try {
    return await operation();
  } finally {
    // Nested final reviews temporarily replace a validation marker. A crash
    // leaves the innermost effect on disk; no consumed token becomes reusable.
    if (pretty(readJSON(file, null)) === pretty(effect)) {
      if (prior) writeJSON(file, prior);
      else fs.unlinkSync(file);
    }
    ctx.effect = prior;
  }
}

function publicSnapshot(item) {
  return { state: item.state, pid: item.data?.pid ?? null, action: item.data?.action ?? null,
    runId: validRun(item.data?.runId) ? item.data.runId : null,
    gate: item.data?.gate ?? null, token: validToken(item.data?.token) ? item.data.token : null };
}
export function recoveryStatus(ctx) {
  const dir = path.join(ctx.dir, 'reviews');
  const pendingReviews = stat(dir)?.isDirectory() ? fs.readdirSync(dir)
    .filter(name => /^[a-f0-9]{24}\.json$/.test(name))
    .map(name => name.slice(0, -5)).filter(token => !stat(interruptedPath(ctx, token))) : [];
  return { workflow: publicSnapshot(snapshot(lockPath(ctx))), effect: publicSnapshot(snapshot(effectPath(ctx))),
    recovery: publicSnapshot(snapshot(recoveryPath(ctx))), pendingReviews };
}

function recoverable(ctx) {
  const lock = snapshot(lockPath(ctx)), effect = snapshot(effectPath(ctx));
  check([lock, effect].every(i => ['absent', 'dead'].includes(i.state)), 'CT03',
    'A workflow is live or ownership is unknown. Do not remove its lock; inspect status and verify the process first.');
  if (effect.state === 'dead') check(validToken(effect.data.token), 'CT03', 'Review marker is invalid; inspect local recovery files.');
  return { lock, effect };
}

export async function recover(ctx) {
  const observed = recoverable(ctx);
  if (observed.lock.state === 'absent' && observed.effect.state === 'absent') return say('CT03', 'No interrupted workflow found.');
  say('CT03', pretty({ workflow: publicSnapshot(observed.lock), effect: publicSnapshot(observed.effect) }));
  say('CT04', 'Recovery does not change project files. Inspect backups and partial changes before preparing a fresh review.');
  if (ctx.flags['dry-run']) return say('RP01', 'Dry run. Recovery state unchanged.');
  check(ctx.flags.confirm || await confirm(ctx, 'Record the interruption and release the dead workflow lock?'),
    'CT02', 'Pass --confirm after reviewing the interrupted workflow.', 3);
  const guard = recoveryPath(ctx);
  let guardId;
  try { guardId = acquire(guard, metadata(ctx, 'recover')); }
  catch (cause) {
    if (cause.code !== 'EEXIST') throw cause;
    throw error('CT03', 'Recovery already owns this project. Inspect status before retrying.');
  }
  try {
    const current = recoverable(ctx);
    check(pretty(current) === pretty(observed), 'CT03', 'Recovery state changed. Preview again.');
    const item = current.effect.data || current.lock.data;
    // Persist the interrupted-token deny marker before clearing either lock.
    // Even a crash before receipt consumption cannot let that token be replayed.
    if (validToken(current.effect.data?.token)) {
      const token = current.effect.data.token;
      if (!stat(interruptedPath(ctx, token))) writeJSON(interruptedPath(ctx, token), current.effect.data);
    }
    const history = path.join(ctx.dir, 'history', 'interrupted-' + digest(pretty(item)).slice(0, 32) + '.json');
    if (!stat(history)) writeJSON(history, { id: item.runId, at: new Date().toISOString(),
      status: 'Interrupted', step: item.gate || 'CT03', action: item.action,
      token: validToken(item.token) ? item.token : null, recovery: 'No project files changed' });
    if (current.lock.id) check(release(lockPath(ctx), current.lock.id), 'CT03', 'Workflow lock replaced during recovery. Kept the replacement.');
    if (current.effect.id) check(release(effectPath(ctx), current.effect.id), 'CT03', 'Review marker replaced during recovery. Kept the replacement.');
    say('RP03', 'Interrupted workflow recorded. Review project files before restarting.');
  } finally {
    if (!release(guard, guardId)) say('CT03', 'Recovery lock changed; kept the replacement. Inspect status.');
  }
}

export function record(ctx, status, detail = {}) {
  if (ctx.flags['dry-run']) return;
  const attempt = randomUUID();
  const evidence = { id: ctx.id, attempt, at: new Date().toISOString(), status, action: ctx.action, decisions: ctx.decisions, ...detail };
  say('RP03', status, '|', ctx.id);
  try {
    writeJSON(path.join(ctx.dir, 'history', ctx.id + '-' + attempt + '.json'), evidence);
  } catch {
    // The project effect may already have committed. Do not try to undo it
    // or mask its result because local evidence could not be written.
    say('RP03', 'History write failed. Inspect local storage and verify the reported outcome before retrying.');
    if (!process.exitCode) process.exitCode = 2;
  }
}
