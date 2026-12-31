import { check, pretty, say } from '../../core/common.mjs';
import { permit } from '../../core/permissions.mjs';
import { fingerprint } from '../../services/project.mjs';
import { record } from '../../services/state.mjs';
import { checkRun } from '../../services/check-run.mjs';
import { executionPreflight, selectionPreflight } from '../../services/preflight.mjs';
import { executeScope } from './scope.mjs';
import { targetUnchanged } from '../../services/target.mjs';
import { exactSelection, isPassing } from '../../services/verdict.mjs';

export async function execute(ctx) {
  const revision = fingerprint(ctx.root);
  check(ctx.config.approved === revision && ctx.config.target === ctx.target && ctx.config.selection?.length,
    'EX01', 'No approved revision for these files and target. Review with Adopt or approve scripts first.');
  check(exactSelection(ctx.config.selection), 'EX01',
    'This approval lacks exact test paths. Review the selection again with Adopt.');
  const selection = executeScope(ctx);
  selectionPreflight(selection);
  ctx.outcomeContext = { revision, selection };
  say('EX01', revision.slice(0, 12), pretty(selection));
  if (ctx.flags['dry-run']) return say('RP01', 'No tests run. Discovery also requires running project code.');
  executionPreflight(ctx, ctx.root, selection);
  await permit(ctx, 'run', 'Run selected tests and project setup in ' + ctx.root);
  check(fingerprint(ctx.root) === revision, 'CT03', 'Project changed before launch.');
  const result = checkRun(ctx, ctx.root, selection, ctx.config.selection);
  if (fingerprint(ctx.root) !== revision || !targetUnchanged(ctx)) result.status = 'Incomplete';
  if (!isPassing(result)) {
    say('EX06', 'QA triage required. Failure hints are indicators, not confirmed causes. No automatic fixes.');
    process.exitCode = 1;
  }
  record(ctx, result.status, { step: 'EX05', revision, selection, result, exitCode: isPassing(result) ? 0 : 1 });
}
