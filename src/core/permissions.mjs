import { check, say } from './common.mjs';

export const defaults = Object.freeze({
  read: 'allow', write: 'ask', run: 'ask', share: 'ask', remove: 'deny'
});

export function permissions(overrides) {
  const policies = { ...defaults, ...overrides };
  for (const [name, policy] of Object.entries(policies)) {
    check(Object.hasOwn(defaults, name) && ['allow', 'ask', 'deny'].includes(policy),
      'CT01', 'Invalid permission setting for ' + name);
  }
  return policies;
}

export async function confirm(ctx, question) {
  if (!ctx.ui) return false;
  const answer = await ctx.ui.question(question + ' [y/N] ');
  return /^y(es)?$/i.test(answer.trim());
}

export async function permit(ctx, key, description) {
  const policy = ctx.policies[key];
  check(policy === 'allow' || policy === 'ask', 'CT01', key + ' is denied by project policy.');
  if (policy === 'allow') return;
  say('CT01', description);
  const granted = (ctx.flags.allow || '').split(',').includes(key);
  check(granted || await confirm(ctx, 'Allow ' + key + ' for this operation?'),
    'CT02', 'Review the action and use --allow ' + key + ' to grant permission.', 3);
  ctx.decisions.push({ permission: key });
}
