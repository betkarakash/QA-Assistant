import path from 'node:path';
import { check } from '../../core/common.mjs';
import { permit } from '../../core/permissions.mjs';
import { makePlan, review } from '../../core/review.mjs';
import { checkID } from '../../services/preferences.mjs';
import { mapConventions } from '../../services/conventions.mjs';
import { getText, fingerprint } from '../../services/project.mjs';
import { change } from '../../services/changes.mjs';
import { checkRun } from '../../services/check-run.mjs';
import { describeSelection, isPassing } from '../../services/verdict.mjs';
import { record } from '../../services/state.mjs';
import { executionPreflight } from '../../services/preflight.mjs';

export async function migrate(ctx) {
  const feature = checkID(ctx.flags.feature, 'MG01');
  check(!ctx.selection.project && !ctx.selection.match, 'MG02', 'This version compares the full suite.');
  const specs = ctx.inventory.specs.filter(file => path.posix.basename(file) === feature + '.spec.js');
  check(specs.length, 'MG01', 'No exact <feature>.spec.js files found.');
  const revision = fingerprint(ctx.root);
  const conventions = mapConventions(ctx.root, ctx.inventory);
  check(revision === fingerprint(ctx.root), 'CT03', 'Project changed during migration inspection.');
  const selected = new Set(specs);
  const callers = Object.entries(conventions.modules)
    .filter(([file, data]) => !selected.has(file) && data.localImports.some(dep => selected.has(dep)))
    .map(([file]) => file);
  check(!callers.length, 'MG01', 'Other project files reference the selected JS specs. Review dependent files separately: ' + callers.join(', '));
  const changes = [];
  for (const file of specs) {
    const next = file.slice(0, -2) + 'ts';
    check(getText(ctx.root, next) === null, 'MG01', 'An existing TypeScript file would be overwritten.');
    changes.push(change(ctx, next, getText(ctx.root, file)), change(ctx, file, null));
  }
  const converted = changes.filter(c => c.after !== null).map(c => c.name);
  const plan = makePlan(ctx, 'migrate', 'MG03', 'Stage these files as TypeScript with their existing logic?',
    changes, { feature, options: { ...ctx.selection, requiredSpecs: converted },
      note: 'Static import check found no mapped external callers. Dynamic and unresolved references still need QA review.' });
  check(plan.revision === revision, 'CT03', 'Project changed during migration planning.');
  if (!ctx.flags['dry-run']) {
    check(ctx.policies.remove !== 'deny', 'CT01', 'Migration needs permission to remove superseded JS files.');
    executionPreflight(ctx, ctx.root, ctx.selection, { typecheck: true });
    await permit(ctx, 'run', 'Run the full pre-migration suite.');
    check(fingerprint(ctx.root) === plan.revision, 'CT03', 'Project changed before the baseline.');
    plan.baseline = checkRun(ctx, ctx.root, { ...ctx.selection, requiredSpecs: specs });
    record(ctx, 'Migration baseline', { step: 'MG02', result: plan.baseline });
    check(isPassing(plan.baseline), 'MG02', 'The full baseline did not pass. Conversion stopped.');
    plan.note += '\nFull suite passed before migration\n' + describeSelection(plan.baseline.selected);
  }
  return review(ctx, plan);
}
