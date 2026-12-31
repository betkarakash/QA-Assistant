import { check, digest, pretty, say } from '../../core/common.mjs';
import { makePlan, review } from '../../core/review.mjs';
import { checkID } from '../../services/preferences.mjs';
import { getText, fingerprint } from '../../services/project.mjs';
import { record } from '../../services/state.mjs';
import { demoEvidence, loginCandidate } from '../../templates/login.mjs';
import { traceability } from './traceability.mjs';
import { caseTargets, draftFiles } from './draft.mjs';
import { exactSelection } from '../../services/verdict.mjs';
import { checkCaseTargets } from '../../services/check-run.mjs';
import { executionPreflight, selectionPreflight } from '../../services/preflight.mjs';

export async function automate(ctx) {
  const { flags, config, root, inventory, selection } = ctx;
  selectionPreflight(selection);
  const feature = checkID(flags.demo ? 'login' : flags.feature, 'AU01');
  check(!flags.demo || config.demo, 'AU01', 'Use --demo only in the sample scaffold.');
  const language = flags.language || 'js';
  check(['js', 'ts'].includes(language), 'AU01', 'Use --language js or ts.');
  const other = language === 'js' ? 'ts' : 'js';
  check(!inventory.specs.some(n => n.split('/').at(-1) === feature + '.spec.' + other),
    'AU01', 'This feature uses another language. Choose the matching --language or review migration first.');
  check(!selection.match, 'AU08', 'Use --project for validation. Use --match for Execute or Adopt.');
  check(flags.demo || (flags.brief?.trim().length > 5 && flags.brief.length <= 12000),
    'AU01', 'Supply non-sensitive requirements and verified evidence with --brief.');
  check(flags.replan === undefined || flags.replan.trim(), 'AU03', 'Give a reason for replanning.');

  const evidence = flags.demo ? demoEvidence : flags.brief;
  const source = digest(JSON.stringify({ feature, language, evidence, contract: 2 }));
  const previous = config.features[feature];
  const intact = previous?.specs.every(item => {
    const current = getText(root, item.name);
    return current !== null && digest(current) === item.hash;
  });
  // A source match alone does not prove the requested cases are still covered.
  // Older feature receipts and a different project/target/revision require
  // staged verification again, even if the proposed bytes are identical.
  const validation = previous?.validation;
  let currentCoverage = false;
  if (intact && previous.traceability && source === previous.source && !flags.replan &&
      validation?.version === 2 && validation.project === selection.project &&
      validation.target === ctx.target && validation.revision === config.approved &&
      validation.revision === fingerprint(root) && config.target === ctx.target && exactSelection(config.selection)) {
    const targets = caseTargets(feature, language, previous.cases, selection.project);
    try {
      check(targets.length && JSON.stringify(validation.caseTargets) === JSON.stringify(targets),
        'AU08', 'Prior coverage needs revalidation.');
      checkCaseTargets(config.selection.map(id => ({ project: id[0], file: id[1], title: id.at(-1) })), targets);
      currentCoverage = true;
    } catch {}
  }
  if (currentCoverage) {
    say('AU03', 'No change. Current exact-case validation covers this selection. Use --replan with a reason to prepare a new draft.');
    return record(ctx, 'No change', { step: 'AU03', feature });
  }
  if (!flags.demo && flags['dry-run']) {
    return say('AU01', 'Would request a draft for ' + feature + ' from the selected provider. No data sent.');
  }

  if (!flags['dry-run']) executionPreflight(ctx, root, selection, { advisory: true, typecheck: language === 'ts' });
  const start = fingerprint(root);
  const proposal = flags.demo ? loginCandidate(language) : await ctx.model(ctx, feature);
  check(start === fingerprint(root), 'CT03', 'Project changed while drafting.');
  const specs = draftFiles(feature, proposal, language);
  const trace = traceability(proposal, evidence);
  say('AU04', proposal.summary);
  say('AU05', pretty(proposal.cases));
  const changes = [];
  for (const { name, after } of specs) {
    const before = getText(root, name);
    check(before === null || previous?.specs.some(s => s.name === name && s.hash === digest(before)),
      'AU06', 'Refused to replace or claim a user-owned or edited spec. Check ' + name);
    if (before === after) continue;
    changes.push({ name, before, after });
  }
  check(!previous || (previous.specs.every(old => specs.some(spec => spec.name === old.name)) &&
    previous.cases.every(old => proposal.cases.some(c => c.id === old.id && c.layer === old.layer))),
    'AU06', 'Removing existing cases needs a separate review.');
  const targets = caseTargets(feature, language, proposal.cases, selection.project);
  const options = { ...selection, caseTargets: targets,
    ...(language === 'ts' ? { typecheckSpecs: specs.map(s => s.name) } : {}) };
  check(targets.length, 'AU08', 'Select a project containing a proposed case or leave --project empty.');
  const note = 'Supplied evidence:\n' + evidence + '\n' + proposal.summary + '\n' +
    pretty({ traceability: trace, cases: proposal.cases }) + '\nValidation projects ' + (options.project || 'all');
  return review(ctx, makePlan(ctx, 'automate', 'AU07', 'Review this draft before executing candidate code.', changes, {
    source, feature, language, traceability: trace, specs, cases: proposal.cases, summary: proposal.summary, note, options
  }));
}
