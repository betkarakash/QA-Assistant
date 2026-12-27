import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { workspace } from '../helpers.mjs';
import { bootstrapPreflight } from '../../src/services/preflight.mjs';
import { makePlan, review } from '../../src/core/review.mjs';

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
  const ctx = { root, flags: {}, settings: path.join(home, 'manifest.json'), initialSettings: 'null\n' };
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
  const ctx = { root, flags: {}, settings: path.join(home, 'manifest.json'), initialSettings: 'null\n' };
  const old = makePlan(ctx, 'bootstrap', 'BS03', 'Create?', []);
  await assert.rejects(review(ctx, old, true), { step: 'CT03', message: /bootstrap again/ });
  assert.ok(!fs.existsSync(root));
});
