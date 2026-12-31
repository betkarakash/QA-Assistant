import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { check, say } from '../core/common.mjs';
import { review } from '../core/review.mjs';
import { files, fingerprint, safePath, stat } from './project.mjs';
import { put } from './changes.mjs';
import { record } from './state.mjs';
import { checkRun } from './check-run.mjs';
import { describeSelection, parity, isPassing } from './verdict.mjs';
import { child } from '../adapters/playwright.mjs';
import { executionPreflight, typeScriptTools } from './preflight.mjs';

function verifyTypeScript(ctx, root, plan) {
  const step = plan.kind === 'migrate' ? 'MG05' : 'AU08';
  const selected = plan.kind === 'migrate' ? plan.options.requiredSpecs : plan.options.typecheckSpecs;
  check(selected?.length, step, 'No TypeScript files selected for type checking.');
  const converted = selected.map(file => './' + file);
  const existing = path.join(root, 'tsconfig.json');
  const entry = typeScriptTools(root);
  // No project config: retain the original standalone type-check contract.
  if (!stat(existing)) {
    const args = ['--noEmit', '--target', 'ES2022', '--module', 'Node16', '--moduleDetection', 'force',
      '--types', 'node', '--allowJs', '--skipLibCheck', ...converted];
    check(child(ctx, root, entry, args).status === 0,
      step, 'Type checking failed. Check imports and types. No changes applied.');
    return;
  }
  // Extending the staged project's own config preserves module resolution,
  // path aliases, target and strictness. Limit root files to this conversion.
  // Disable emit/build caches; this overlay never reaches the real project.
  const name = '.qa-migrate-' + randomUUID() + '.json';
  const overlay = path.join(root, name);
  fs.writeFileSync(overlay, JSON.stringify({
    extends: './tsconfig.json',
    compilerOptions: { noEmit: true, allowJs: true, checkJs: false, incremental: false, composite: false },
    files: converted, include: [], exclude: []
  }), { flag: 'wx' });
  try {
    say(step, 'Type checking selected specs with the project tsconfig.json in staging.');
    check(child(ctx, root, entry, ['--project', overlay]).status === 0,
      step, 'Type checking failed using project tsconfig.json. Check compiler settings, imports and types. No changes applied.');
  } finally {
    fs.unlinkSync(overlay);
  }
}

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
    if (plan.kind === 'migrate' || plan.language === 'ts') verifyTypeScript(ctx, scratch, plan);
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
      check(!ctx.environmentInputCount, 'ST02', 'Staged validation cannot reproduce private dotenv inputs. Use a disposable project with an explicitly configured target; no private inputs are copied.');
      executionPreflight(ctx, ctx.root, plan.options, { typecheck: kind === 'migrate' || plan.language === 'ts' });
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
      const note = (plan.note ? plan.note + '\n\n' : '') + checks + '\n' + describeSelection(result.selected) +
        '\nOnly these tests were verified. Approval saves the displayed patch.';
      return review(ctx, { ...plan, gate: finalGate, question: 'Accept these verified changes?', note, verification: result });
    }
  };
}

export const validationGates = {
  MG03: validationGate('migrate', 'MG04', 'MG06'),
  AU07: validationGate('automate', 'AU08', 'AU09')
};
