import fs from 'node:fs';
import path from 'node:path';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { check, pretty } from '../core/common.mjs';
import { environmentInputs, stat } from './project.mjs';

const keyPath = ctx => path.join(ctx.dir, 'target-key');
function readKey(ctx) {
  const file = keyPath(ctx);
  const info = stat(file);
  if (!info) return null;
  check(info.isFile() && info.size === 32, 'ST02', 'Invalid local target key. Inspect local settings and renew approvals.');
  const key = fs.readFileSync(file);
  check(key.length === 32, 'ST02', 'Invalid local target key. Inspect local settings and renew approvals.');
  return key;
}

// Initialize under the workflow lock, after project read permission. A dry-run
// that has no persisted key uses an in-memory key only. The random key is local
// and independent of any application or model credential.
export function bindTarget(ctx) {
  let key = readKey(ctx);
  if (!key && !ctx.flags['dry-run']) {
    fs.writeFileSync(keyPath(ctx), randomBytes(32), { flag: 'wx', mode: 0o600 });
    key = readKey(ctx);
  }
  ctx.targetKey = key || randomBytes(32);
  ctx.ephemeralTargetKey = !key;
  const snapshot = currentTarget(ctx);
  ctx.target = snapshot.id;
  ctx.environmentInputCount = snapshot.inputCount;
}

function snapshot(root, key) {
  const inputs = environmentInputs(root);
  const hmac = createHmac('sha256', key).update(pretty([process.env.QA_BASE_URL, process.env.QA_CHANNEL, inputs])).digest('hex');
  return { id: 'v2:' + hmac, inputCount: inputs.length };
}
export function currentTarget(ctx) {
  const key = ctx.ephemeralTargetKey ? ctx.targetKey : readKey(ctx);
  check(key && ctx.targetKey && timingSafeEqual(key, ctx.targetKey), 'CT03', 'Local target key changed or is missing. Renew approval.');
  return snapshot(ctx.root, key);
}

export function checkTarget(ctx, root = ctx.root) {
  check(currentTarget(ctx).id === ctx.target, 'CT03', 'Target environment changed. Prepare a fresh review.');
  check(root === ctx.root || !environmentInputs(root).length, 'CT03',
    'Staged validation created or received a private dotenv input. Review the target before retrying.');
}
export function targetUnchanged(ctx, root = ctx.root) {
  try { checkTarget(ctx, root); return true; }
  catch { return false; }
}

// Read-only status: do not initialize or replace state.
export function persistedTarget(ctx) {
  const key = readKey(ctx);
  return key ? snapshot(ctx.root, key).id : null;
}
