import fs from 'node:fs';
import path from 'node:path';
import { check } from '../../core/common.mjs';
import { permit } from '../../core/permissions.mjs';
import { makePlan, review } from '../../core/review.mjs';
import { checkID } from '../../services/preferences.mjs';
import { getText, fingerprint } from '../../services/project.mjs';
import { change } from '../../services/changes.mjs';
import { checkRun } from '../../services/check-run.mjs';
import { describeSelection, isPassing } from '../../services/verdict.mjs';
import { record } from '../../services/state.mjs';

export async function migrate(ctx) {
  const feature = checkID(ctx.flags.feature, 'MG01');
  check(!ctx.selection.project && !ctx.selection.match, 'MG02', 'This version compares the full suite.');
  const specs = ctx.inventory.specs.filter(file => path.posix.basename(file) === feature + '.spec.js');
  check(specs.length, 'MG01', 'No exact <feature>.spec.js files found.');
  const changes = [];
  for (const file of specs) {
    const next = file.slice(0, -2) + 'ts';
    check(getText(ctx.root, next) === null, 'MG01', 'An existing TypeScript file would be overwritten.');
    changes.push(change(ctx, next, getText(ctx.root, file)), change(ctx, file, null));
  }
  const converted = changes.filter(c => c.after !== null).map(c => c.name);
  const plan = makePlan(ctx, 'migrate', 'MG03', 'Stage these files as TypeScript with their existing logic?',
    changes, { feature, options: { ...ctx.selection, requiredSpecs: converted } });
  if (!ctx.flags['dry-run']) {
    check(ctx.policies.remove !== 'deny', 'CT01', 'Migration needs permission to remove superseded JS files.');
    check(fs.existsSync(path.join(ctx.root, 'node_modules', 'typescript', 'bin', 'tsc')),
      'MG02', 'Install TypeScript and @types/node in the project first.');
    await permit(ctx, 'run', 'Run the full pre-migration suite.');
    check(fingerprint(ctx.root) === plan.revision, 'CT03', 'Project changed before the baseline.');
    plan.baseline = checkRun(ctx, ctx.root, { ...ctx.selection, requiredSpecs: specs });
    record(ctx, 'Migration baseline', { step: 'MG02', result: plan.baseline });
    check(isPassing(plan.baseline), 'MG02', 'The full baseline did not pass. Conversion stopped.');
    plan.note = 'Full suite passed before migration\n' + describeSelection(plan.baseline.selected);
  }
  return review(ctx, plan);
}
