import fs from 'node:fs';
import { check, say } from '../../core/common.mjs';
import { makePlan, review } from '../../core/review.mjs';
import { scaffold } from '../../templates/scaffold.mjs';

export async function bootstrap(ctx) {
  const demo = Boolean(ctx.flags.demo);
  check(!fs.existsSync(ctx.root) || fs.readdirSync(ctx.root).length === 0,
    'BS01', 'Choose a new or empty folder. Use inspect for an existing suite.');
  const changes = Object.entries(scaffold(demo)).map(([name, after]) => ({ name, before: null, after }));
  say('BS02', changes.length, 'files. No dependency install, browser download or test run.');
  return review(ctx, makePlan(ctx, 'bootstrap', 'BS03', 'Create this Playwright project?', changes, { demo }));
}
