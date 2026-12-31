import { check, pretty, say } from '../../core/common.mjs';
import { permit } from '../../core/permissions.mjs';
import { makePlan, review } from '../../core/review.mjs';
import { checkRun } from '../../services/check-run.mjs';
import { fingerprint } from '../../services/project.mjs';
import { describeSelection, isPassing } from '../../services/verdict.mjs';
import { record } from '../../services/state.mjs';
import { executionPreflight, selectionPreflight } from '../../services/preflight.mjs';

export async function adopt(ctx) {
  const inventory = ctx.inventory;
  selectionPreflight(ctx.selection);
  const plan = makePlan(ctx, 'adopt', 'AD03', 'Approve these conventions and this selection for execution?', [],
    { inventory, note: pretty(inventory) });
  check(ctx.inventoryRevision === plan.revision, 'CT03', 'Project changed after mapping. Inspect again.');
  if (!ctx.flags['dry-run']) {
    executionPreflight(ctx, ctx.root, ctx.selection);
    await permit(ctx, 'run', 'Discover and run selected existing tests, including project setup code.');
    check(fingerprint(ctx.root) === plan.revision, 'CT03', 'Project changed before the baseline.');
    const result = checkRun(ctx, ctx.root, ctx.selection);
    record(ctx, 'Adoption baseline', { step: 'AD02', result });
    check(isPassing(result), 'AD02', 'Resolve baseline failures before adopting this selection.');
    plan.baseline = result;
    plan.note += '\nBaseline passed for the following selection\n' + describeSelection(result.selected);
  }
  return review(ctx, plan);
}
