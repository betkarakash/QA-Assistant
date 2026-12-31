import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { check, say } from '../core/common.mjs';
import { review } from '../core/review.mjs';
import { files, fingerprint, safePath, stat } from './project.mjs';
import { put } from './changes.mjs';
import { record } from './state.mjs';
import { checkRun } from './check-run.mjs';
import { describeSelection, parity, isPassing } from './verdict.mjs';
import { child } from '../adapters/playwright.mjs';
import { executionPreflight, typeScriptTools } from './preflight.mjs';

function stage(ctx, plan) {
  const deps = path.join(ctx.root, 'node_modules');
  check(stat(deps)?.isDirectory(), 'ST02', 'Install local dependencies before checking candidate code.');
  const temp = fs.realpathSync(os.tmpdir());
  const relative = path.relative(ctx.root, temp);
  check(path.isAbsolute(relative) || relative === '..' || relative.startsWith('..' + path.sep),
    'CT01', 'Select a project outside the temporary directory root.');
  const scratch = fs.mkdtempSync(path.join(temp, 'qa-review-'));
  const linked = path.join(scratch, 'node_modules');
  try {
    for (const rel of files(ctx.root)) {
      const dest = safePath(scratch, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(safePath(ctx.root, rel), dest);
    }
    fs.symlinkSync(deps, linked, process.platform === 'win32' ? 'junction' : 'dir');
    for (const item of plan.changes) put(scratch, item);
    const before = fingerprint(scratch);
    if (plan.kind === 'migrate') {
      const args = [
        '--noEmit', '--target', 'ES2022', '--module', 'Node16', '--moduleDetection', 'force',
        '--types', 'node', '--allowJs', '--skipLibCheck',
        ...plan.options.requiredSpecs.map(file => './' + file)
      ];
      const tsc = child(ctx, scratch, typeScriptTools(scratch), args);
      check(tsc.status === 0, 'MG05', 'Type checking failed. Check imports and types. No changes applied.');
    }
    const result = checkRun(ctx, scratch, plan.options);
    check(fingerprint(scratch) === before, 'CT04', 'The staged project changed while running tests.');
    return result;
  } finally {
    if (stat(linked)?.isSymbolicLink()) fs.unlinkSync(linked);
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

function validationGate(kind, step, finalGate) {
  return {
    kind,
    needs: ['run'],
    preflight(ctx, plan) {
      executionPreflight(ctx, ctx.root, plan.options, { typecheck: kind === 'migrate' });
    },
    async perform(ctx, plan) {
      say(step, 'Verifying in a temporary working copy.');
      const result = stage(ctx, plan);
      const ok = kind === 'migrate' ? parity(plan.baseline, result) : isPassing(result);
      if (!ok) record(ctx, 'Candidate rejected', { step, result });
      check(ok, 'CT04', 'Candidate checks failed. Staged changes discarded.', 1);
      const checks = kind === 'migrate'
        ? 'Type checking passed for ' + plan.options.requiredSpecs.join(', ') + '.\nFull suite matched the JavaScript baseline'
        : 'Passed checks';
      const note = checks + '\n' + describeSelection(result.selected) +
        '\nOnly these tests were verified. Approval saves the displayed patch.';
      return review(ctx, { ...plan, gate: finalGate, question: 'Accept these verified changes?', note, verification: result });
    }
  };
}

export const validationGates = {
  MG03: validationGate('migrate', 'MG04', 'MG06'),
  AU07: validationGate('automate', 'AU08', 'AU09')
};
