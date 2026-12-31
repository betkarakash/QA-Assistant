import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { workspace } from '../helpers.mjs';
import { bootstrapPreflight, playwrightTool, typeScriptTools, selectionPreflight, executionPreflight } from '../../src/services/preflight.mjs';
import { makePlan, review } from '../../src/core/review.mjs';
import { bindTarget } from '../../src/services/target.mjs';

test('Bootstrap checks write access on the right folder and still permits a read-only preview', t => {
  const { root, base } = workspace(t);
  const checks = [];
  t.mock.method(fs, 'accessSync', (dir, mode) => {
    checks.push([dir, mode]);
    throw Object.assign(new Error('Denied'), { code: 'EACCES' });
  });
  for (const existing of [false, true]) {
    if (existing) fs.mkdirSync(root);
    const preview = bootstrapPreflight(root, { preview: true });
    assert.equal(preview.writable, false);
    assert.equal(preview.existing, existing);
    assert.throws(() => bootstrapPreflight(root), { step: 'ST02', message: /write access/ });
    assert.equal(fs.existsSync(root), existing);
  }
  assert.deepEqual(checks.map(([dir]) => dir), [base, base, root, root]);
  assert.ok(checks.every(([, mode]) => mode & fs.constants.W_OK));
  assert.deepEqual(fs.readdirSync(root), []);
});

test('Bootstrap reports an unreadable folder before presenting a plan', t => {
  const { root } = workspace(t);
  fs.mkdirSync(root);
  t.mock.method(fs, 'readdirSync', () => { throw new Error('Denied'); });
  assert.throws(() => bootstrapPreflight(root, { preview: true }), { step: 'ST02', message: /read access/ });
});

test('a changed parent invalidates review even when the project is still absent', async t => {
  const { base, home } = workspace(t);
  const parent = path.join(base, 'parent');
  fs.mkdirSync(parent);
  const root = path.join(fs.realpathSync(parent), 'new-project');
  const ctx = { root, dir: home, flags: { 'dry-run': true }, settings: path.join(home, 'manifest.json'), initialSettings: 'null\n' };
  bindTarget(ctx);
  const { destination } = bootstrapPreflight(root);
  const plan = makePlan(ctx, 'bootstrap', 'BS03', 'Create?', [], { destination });
  fs.renameSync(parent, parent + '-original');
  fs.mkdirSync(parent);
  await assert.rejects(review(ctx, plan, true), { step: 'CT03', message: /destination/ });
  assert.deepEqual(fs.readdirSync(parent), []);
});

test('old Bootstrap approvals cannot resume without a destination check', async t => {
  const { base, home } = workspace(t);
  const root = path.join(fs.realpathSync(base), 'new-project');
  const ctx = { root, dir: home, flags: { 'dry-run': true }, settings: path.join(home, 'manifest.json'), initialSettings: 'null\n' };
  bindTarget(ctx);
  const old = makePlan(ctx, 'bootstrap', 'BS03', 'Create?', []);
  await assert.rejects(review(ctx, old, true), { step: 'CT03', message: /bootstrap again/ });
  assert.ok(!fs.existsSync(root));
});

test('local tool checks require readable files and do not execute project code', t => {
  const { root } = workspace(t);
  const deps = path.join(root, 'node_modules');
  fs.mkdirSync(deps, { recursive: true });
  assert.throws(() => playwrightTool(root), { step: 'ST02', message: /npm install/ });
  assert.throws(() => typeScriptTools(root), { step: 'ST02', message: /TypeScript CLI/ });
  const cli = path.join(deps, 'playwright', 'cli.js');
  fs.mkdirSync(cli, { recursive: true });
  assert.throws(() => playwrightTool(root), { step: 'ST02' });
  fs.rmdirSync(cli);
  fs.writeFileSync(cli, 'throw new Error("Must not run");');
  assert.equal(playwrightTool(root), cli);
  const tsc = path.join(deps, 'typescript', 'bin', 'tsc');
  fs.mkdirSync(path.dirname(tsc), { recursive: true });
  fs.writeFileSync(tsc, 'throw new Error("Must not run");');
  assert.throws(() => typeScriptTools(root), { step: 'ST02', message: /type declarations/ });
  const types = path.join(deps, '@types', 'node');
  fs.mkdirSync(types, { recursive: true });
  fs.writeFileSync(path.join(types, 'package.json'), '{}');
  assert.equal(typeScriptTools(root), tsc);
});

test('selection preflight catches invalid or repeated options before project execution', () => {
  assert.doesNotThrow(() => selectionPreflight({ project: 'api,Desktop Chrome', match: 'LOGIN-01' }));
  for (const project of ['api,', 'api, chromium', 'api,api', 'bad/one', ' ']) {
    assert.throws(() => selectionPreflight({ project }), { step: 'EX02' });
  }
  assert.throws(() => selectionPreflight({ match: 'x'.repeat(121) }), { step: 'EX02' });
});

test('a replacement runner does not need local Playwright and can declare its own prerequisite hook', t => {
  const { root } = workspace(t);
  let checked = 0;
  const runner = () => assert.fail('preflight must not execute the runner');
  assert.equal(executionPreflight({ runner }, root, {}), true);
  runner.preflight = dir => { assert.equal(dir, root); checked++; };
  assert.equal(executionPreflight({ runner }, root, {}), true);
  assert.equal(checked, 1);
  assert.ok(!fs.existsSync(root));
});
