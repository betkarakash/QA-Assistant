import { check, pretty, say } from '../../core/common.mjs';
import { makePlan, review } from '../../core/review.mjs';
import { bootstrapPreflight } from '../../services/preflight.mjs';
import { scaffold, customizeScaffold } from '../../templates/scaffold.mjs';

export async function bootstrap(ctx) {
  const demo = Boolean(ctx.flags.demo);
  const { destination, existing, installed, writable } = bootstrapPreflight(ctx.root, { preview: ctx.flags['dry-run'] });
  say('ST02', installed ? 'Project folder contains only the local QA-Assistant installation.' : existing ? 'Empty folder.' : 'New folder.',
    writable ? (ctx.flags.ai ? 'AI customization uses reviewed local templates.' : 'Bootstrap uses local templates only.') : 'Preview only. Check folder write access before creating files.');
  check(!ctx.flags.ai || !demo, 'BS02', 'Choose either offline --demo or --ai customization.');
  let customization;
  if (ctx.flags.ai) {
    check(typeof ctx.flags.brief === 'string' && ctx.flags.brief.trim().length > 5 && ctx.flags.brief.length <= 12000,
      'BS02', 'Supply non-sensitive framework requirements with --brief (up to 12000 characters).');
    if (ctx.flags['dry-run']) return say('BS02', 'AI customization preview: no model contacted. A permitted model request is needed before the exact scaffold can be reviewed.');
    customization = await ctx.bootstrapModel(ctx);
  }
  const proposed = ctx.flags.ai ? customizeScaffold(customization) : scaffold(demo);
  if (customization) say('BS02', 'AI scaffold profile', pretty(customization));
  const changes = Object.entries(proposed).map(([name, after]) => ({ name, before: null, after }));
  say('BS02', changes.length, 'files. No dependency install, browser download or test run.');
  return review(ctx, makePlan(ctx, 'bootstrap', 'BS03', 'Create this Playwright project in ' + ctx.root + '?', changes, { demo, destination, ...(customization ? { customization } : {}) }));
}
