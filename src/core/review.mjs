import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { check, digest, error, pretty, plain, say } from './common.mjs';
import { confirm, permit } from './permissions.mjs';
import { directory, fingerprint, getText, readJSON, stat } from '../services/project.mjs';
import { bootstrapPreflight } from '../services/preflight.mjs';
import { interruptedPath, record, withReviewEffect, writeJSON } from '../services/state.mjs';
import { caseTargets } from '../workflows/automate/draft.mjs';
import { checkCaseTargets } from '../services/check-run.mjs';
import { checkTarget } from '../services/target.mjs';
import { exactSelection } from '../services/verdict.mjs';

export function makePlan(ctx, kind, gate, question, changes, extra = {}) {
  return {
    reviewId: randomUUID(), target: ctx.target, root: ctx.root, kind, gate, question, changes,
    revision: fingerprint(ctx.root), policy: digest(ctx.initialSettings), ...extra
  };
}

function verify(ctx, plan) {
  check(plan.root === ctx.root && directory(ctx.root) === ctx.root,
    'CT03', 'Project location changed. Prepare a fresh review.');
  check(plan.policy === digest(pretty(readJSON(ctx.settings, null))),
    'CT03', 'Settings changed. Prepare a fresh review.');
  if (plan.kind === 'bootstrap') {
    const { destination } = bootstrapPreflight(ctx.root, { preview: ctx.flags['dry-run'] });
    check(plan.destination === destination, 'CT03',
      'Bootstrap destination changed or this review predates the folder check. Run bootstrap again.');
  }
  checkTarget(ctx);
  check(plan.target === ctx.target, 'CT03', 'Target environment changed. Prepare a fresh review.');
  if (plan.kind === 'migrate') {
    check(plan.options?.requiredSpecs?.length, 'CT03',
      'This review predates per-file migration checks. Start the migration again.');
  }
  for (const result of [plan.baseline, plan.verification]) {
    if (result) check(exactSelection(result.selected), 'CT03',
      'This review lacks exact test paths. Start the workflow again.');
  }
  if (plan.kind === 'automate') {
    check(plan.traceability?.version === 1, 'CT03', 'This authoring review lacks criteria traceability. Start Automate again.');
    const targets = caseTargets(plan.feature, plan.language, plan.cases, plan.options?.project);
    check(targets.length && JSON.stringify(plan.options?.caseTargets) === JSON.stringify(targets),
      'CT03', 'This authoring review lacks exact generated-case targets. Start Automate again.');
    if (plan.verification) {
      const rows = plan.verification.selected.map(id => ({ project: id[0], file: id[1], title: id.at(-1) }));
      checkCaseTargets(rows, targets, 'CT03');
    }
  }
  check(plan.revision === fingerprint(ctx.root), 'CT03', 'The project changed. Prepare a fresh review.');
  for (const item of plan.changes) {
    check(getText(ctx.root, item.name) === item.before, 'CT03', 'Stale candidate for ' + item.name);
  }
}

function preview(plan) {
  say('ST01', 'Review target:', plan.root);
  say(plan.gate, plan.question);
  for (const { name, before, after } of plan.changes) {
    const action = after === null ? 'DELETE' : before === null ? 'CREATE' : 'EDIT';
    console.log('\n' + action, plain(name));
    for (const [prefix, text] of [['- ', before], ['+ ', after]]) {
      if (text !== null) console.log(plain(text).split('\n').map(line => prefix + line).join('\n'));
    }
  }
  if (plan.note) console.log(plain(plan.note));
}

const tokenFor = plan => digest(JSON.stringify(plan)).slice(0, 24);
const receiptPath = (ctx, id) => path.join(ctx.dir, 'reviews', id + '.json');

export async function resume(ctx) {
  const id = ctx.flags.approve;
  check(/^[a-f0-9]{24}$/.test(id || ''), 'CT03', 'Provide the review ID with --approve.');
  check(!stat(interruptedPath(ctx, id)), 'CT03', 'This review was interrupted. Prepare a fresh review.');
  const plan = readJSON(receiptPath(ctx, id), null);
  check(plan && tokenFor(plan) === id, 'CT03', 'Unknown, changed or already completed review.');
  return review(ctx, plan, true);
}

export async function review(ctx, plan, resuming = false) {
  verify(ctx, plan);
  const gate = ctx.gates[plan.gate];
  check(gate && gate.kind === plan.kind, 'CT03', 'Unsupported review. Prepare a new plan.');
  ctx.outcomeContext = { kind: gate.kind, gate: plan.gate, revision: plan.revision };
  const token = tokenFor(plan);
  const receipt = receiptPath(ctx, token);
  const needs = [...gate.needs];
  if (needs.includes('write') && plan.changes.some(item => item.after === null)) needs.push('remove');
  preview(plan);
  if (ctx.flags['dry-run']) return say('RP01', 'Dry run. No files changed.');
  if (!resuming && !await confirm(ctx, 'Approve ' + plan.gate + ' for ' + token + '?')) {
    if (ctx.ui) throw Object.assign(error('CT05', 'Declined. Project files unchanged.'), { declined: true });
    writeJSON(receipt, plan);
    const grants = ctx.policies.read === 'ask' ? ['read', ...needs] : needs;
    say('CT02', 'Review saved. Recheck the displayed scope before approving.');
    const quote = value => "'" + value.replaceAll("'", "''") + "'";
    console.log('node ' + quote(process.argv[1]) + ' resume --root ' + quote(ctx.root) +
      ' --approve ' + token + ' --allow ' + grants.join(','));
    record(ctx, 'Waiting for review', { ...ctx.outcomeContext, step: plan.gate, token, exitCode: 3 });
    process.exitCode = 3;
    return;
  }
  ctx.decisions.push({ gate: plan.gate, token });
  for (const action of needs) {
    const description = {
      run: 'Run trusted candidate code and project setup in a working copy. This is not a sandbox.',
      write: 'Save the reviewed files and local project settings.',
      remove: 'Remove only the listed files.'
    }[action];
    await permit(ctx, action, description);
  }
  verify(ctx, plan);
  // Verify prerequisites before consuming a pending decision. A missing local
  // dependency is retryable without replaying an approval that already ran.
  gate.preflight?.(ctx, plan);
  // Consume before the effect so a crash cannot turn a used decision into a fresh approval.
  return withReviewEffect(ctx, plan, token, () => {
    if (resuming) fs.unlinkSync(receipt);
    return gate.perform(ctx, plan);
  });
}
