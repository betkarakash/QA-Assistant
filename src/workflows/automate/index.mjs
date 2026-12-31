import { check, digest, pretty, say } from '../../core/common.mjs';
import { makePlan, review } from '../../core/review.mjs';
import { checkID } from '../../services/preferences.mjs';
import { getText, fingerprint } from '../../services/project.mjs';
import { record } from '../../services/state.mjs';
import { loginCandidate } from '../../templates/login.mjs';
import { draftFiles } from './draft.mjs';
import { executionPreflight, selectionPreflight } from '../../services/preflight.mjs';

export async function automate(ctx) {
  const { flags, config, root, inventory, selection } = ctx;
  selectionPreflight(selection);
  const feature = checkID(flags.demo ? 'login' : flags.feature, 'AU01');
  check(!flags.demo || config.demo, 'AU01', 'Use --demo only in the sample scaffold.');
  check(!inventory.specs.some(n => n.split('/').at(-1) === feature + '.spec.ts'),
    'AU01', 'This feature is in TypeScript. Only JavaScript authoring is supported in this build.');
  check(!selection.match, 'AU08', 'Use --project for validation. Use --match for Execute or Adopt.');
  check(flags.demo || (flags.brief?.trim().length > 5 && flags.brief.length <= 12000),
    'AU01', 'Supply non-sensitive requirements and verified evidence with --brief.');
  check(flags.replan === undefined || flags.replan.trim(), 'AU03', 'Give a reason for replanning.');

  const source = digest(JSON.stringify({ feature, brief: flags.demo ? 'sample-v1' : flags.brief }));
  const previous = config.features[feature];
  const intact = previous?.specs.every(item => {
    const current = getText(root, item.name);
    return current !== null && digest(current) === item.hash;
  });
  if (intact && source === previous.source && !flags.replan) {
    say('AU03', 'No change. Use --replan with a reason to prepare a new draft.');
    return record(ctx, 'No change', { step: 'AU03', feature });
  }
  if (!flags.demo && flags['dry-run']) {
    return say('AU01', 'Would request a draft for ' + feature + ' from the selected provider. No data sent.');
  }

  if (!flags['dry-run']) executionPreflight(ctx, root, selection, { advisory: true });
  const start = fingerprint(root);
  const proposal = flags.demo ? loginCandidate() : await ctx.model(ctx, feature);
  check(start === fingerprint(root), 'CT03', 'Project changed while drafting.');
  const specs = draftFiles(feature, proposal);
  say('AU04', proposal.summary);
  say('AU05', pretty(proposal.cases));
  const changes = [];
  for (const { name, after } of specs) {
    const before = getText(root, name);
    if (before === after) continue;
    check(before === null || previous?.specs.some(s => s.name === name && s.hash === digest(before)),
      'AU06', 'Refused to replace a user-owned or edited spec. Check ' + name);
    changes.push({ name, before, after });
  }
  if (!changes.length) return say('AU03', 'The draft contains no new changes.');
  check(!previous || (previous.specs.every(old => specs.some(spec => spec.name === old.name)) &&
    previous.cases.every(old => proposal.cases.some(c => c.id === old.id && c.layer === old.layer))),
    'AU06', 'Removing existing cases needs a separate review.');
  const included = proposal.cases.filter(c => !selection.project ||
    selection.project.split(',').some(p => c.layer === 'api' ? p === 'api' : p !== 'api'));
  const options = { ...selection, caseIds: included.map(c => c.id) };
  check(options.caseIds.length, 'AU08', 'Select a project containing a proposed case or leave --project empty.');
  const note = proposal.summary + '\n' + pretty(proposal.cases) + '\nValidation projects ' + (options.project || 'all');
  return review(ctx, makePlan(ctx, 'automate', 'AU07', 'Review this draft before executing candidate code.', changes, {
    source, feature, specs, cases: proposal.cases, summary: proposal.summary, note, options
  }));
}
