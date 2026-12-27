import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { check, digest, error, pretty, say } from '../core/common.mjs';
import { permissions } from '../core/permissions.mjs';
import { readJSON, stat } from './project.mjs';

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
  const home = canonicalHome();
  const relative = path.relative(root, home);
  check(relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative),
    'ST01', 'Keep QA_HOME outside the project.');
  const projects = path.join(home, 'projects');
  const dir = path.join(projects, key);
  const statePaths = ['backups', 'history', 'reviews'].map(name => path.join(dir, name));
  check(![projects, dir, ...statePaths].some(p => stat(p)?.isSymbolicLink()), 'ST01', 'Refusing linked settings.');
  const settings = path.join(dir, 'manifest.json');
  const empty = { version: 1, root, permissions: {}, profiles: {}, features: {} };
  const original = readJSON(settings, null);
  const config = original === null && !stat(settings) ? empty : original;
  check(config?.version === 1 && config.root === root &&
    [config.permissions, config.profiles, config.features].every(v => v && typeof v === 'object' && !Array.isArray(v)),
    'ST02', 'Invalid local project configuration.');
  return {
    root, dir, settings, config, flags, ui, policies: permissions(config.permissions),
    target: digest(pretty([process.env.QA_BASE_URL, process.env.QA_CHANNEL])),
    initialSettings: pretty(original),
    id: randomUUID(), decisions: [], protectedKeys: Object.values(config.profiles).map(p => p.keyEnv).filter(Boolean)
  };
}

export async function withLock(ctx, operation) {
  fs.mkdirSync(ctx.dir, { recursive: true, mode: 0o700 });
  const lock = path.join(ctx.dir, 'workflow.lock');
  try {
    fs.writeFileSync(lock, String(process.pid), { flag: 'wx' });
  } catch (cause) {
    if (cause.code !== 'EEXIST') throw cause;
    throw error('ST02', 'Project busy. Check the running process recorded in ' + lock);
  }
  try {
    check(pretty(readJSON(ctx.settings, null)) === ctx.initialSettings, 'CT03', 'Settings changed. Retry.');
    return await operation();
  } finally {
    fs.unlinkSync(lock);
  }
}

export function record(ctx, status, detail = {}) {
  if (ctx.flags['dry-run']) return;
  const attempt = randomUUID();
  const evidence = { id: ctx.id, attempt, at: new Date().toISOString(), status, decisions: ctx.decisions, ...detail };
  writeJSON(path.join(ctx.dir, 'history', ctx.id + '-' + attempt + '.json'), evidence);
  say('RP03', status, '|', ctx.id);
}
