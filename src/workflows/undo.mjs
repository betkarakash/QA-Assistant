import path from 'node:path';
import { check } from '../core/common.mjs';
import { makePlan, review } from '../core/review.mjs';
import { readJSON } from '../services/project.mjs';

export async function undo(ctx) {
  const id = ctx.config.lastChange;
  check(/^[a-f0-9-]{36}$/.test(id || ''), 'CT04', 'No previous change to undo.');
  const old = readJSON(path.join(ctx.dir, 'backups', id + '.json'));
  check(old?.root === ctx.root && old.changes?.length, 'CT04', 'Missing project backup.');
  const changes = old.changes.map(({ name, before, after }) => ({ name, before: after, after: before })).reverse();
  return review(ctx, makePlan(ctx, 'undo', 'CT04', 'Undo the last assistant file change?', changes, { prior: old.prior }));
}
