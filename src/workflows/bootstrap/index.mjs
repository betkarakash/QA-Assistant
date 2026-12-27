import { say } from '../../core/common.mjs';
import { makePlan, review } from '../../core/review.mjs';
import { bootstrapPreflight } from '../../services/preflight.mjs';
import { scaffold } from '../../templates/scaffold.mjs';

export async function bootstrap(ctx) {
  const demo = Boolean(ctx.flags.demo);
  const { destination, existing, writable } = bootstrapPreflight(ctx.root, { preview: ctx.flags['dry-run'] });
  say('ST02', existing ? 'Empty folder.' : 'New folder.',
    writable ? 'Bootstrap uses local templates only.' : 'Preview only. Check folder write access before creating files.');
  const changes = Object.entries(scaffold(demo)).map(([name, after]) => ({ name, before: null, after }));
  say('BS02', changes.length, 'files. No dependency install, browser download or test run.');
  return review(ctx, makePlan(ctx, 'bootstrap', 'BS03', 'Create this Playwright project?', changes, { demo, destination }));
}
