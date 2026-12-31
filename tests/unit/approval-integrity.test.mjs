import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { workspace } from '../helpers.mjs';
import { checkCaseTargets, checkRun } from '../../src/services/check-run.mjs';
import { bindTarget, checkTarget, persistedTarget, targetUnchanged } from '../../src/services/target.mjs';
import { fingerprint } from '../../src/services/project.mjs';
import { makePlan, review } from '../../src/core/review.mjs';

const row = (file, title, project = 'api') => ({
  file, title, project, identity: [project, file, title], state: 'passed', tags: []
});
const api = 'tests/api/login.spec.js', ui = 'tests/ui/login.spec.js';
const t1 = { id: 'LOGIN-01', file: api, projects: ['api'] };
function setup(t) {
  const w = workspace(t);
  fs.mkdirSync(w.root);
  fs.mkdirSync(w.home);
  const ctx = { root: w.root, dir: w.home, flags: {}, settings: path.join(w.home, 'manifest.json'), initialSettings: 'null\n' };
  return { ...w, ctx };
}

test('generated case targets reject substitute files, projects, duplicate IDs and reused tests', () => {
  for (const rows of [
    [row('tests/api/other.spec.js', 'LOGIN-01')],
    [row(api, 'LOGIN-01', 'chromium')],
    [row(api, 'LOGIN-010')],
    [row(api, 'LOGIN-01'), row(api, 'LOGIN-01 second')]
  ]) assert.throws(() => checkCaseTargets(rows, [t1]), { step: 'AU08' });
  assert.throws(() => checkCaseTargets([row(api, 'LOGIN-01 LOGIN-02')], [t1, { ...t1, id: 'LOGIN-02' }]),
    { step: 'AU08', message: /single test/ });
  assert.doesNotThrow(() => checkCaseTargets([row(api, 'LOGIN-01'), row('tests/api/other.spec.js', 'LOGIN-01')], [t1]));
});

test('selected and default UI projects cannot substitute an unrelated case', () => {
  const first = { id: 'LOGIN-UI-01', file: ui, projects: ['chromium', 'firefox'] };
  const defaultTarget = { ...first, projects: [] };
  const rows = [row(ui, 'LOGIN-UI-01', 'chromium'), row('tests/ui/other.spec.js', 'LOGIN-UI-01', 'firefox')];
  for (const target of [first, defaultTarget]) assert.throws(() => checkCaseTargets(rows, [target]), { step: 'AU08' });
  rows.push(row(ui, 'LOGIN-UI-01', 'firefox'));
  for (const target of [first, defaultTarget]) assert.doesNotThrow(() => checkCaseTargets(rows, [target]));
});

test('keyed target detects creation, changes, and deletion of nested dotenv without adding them to revision', t => {
  const { root, home, ctx } = setup(t);
  const nested = path.join(root,'tests');
  fs.mkdirSync(nested);
  const file = path.join(nested, '.env.test');
  const revision = fingerprint(root);
  bindTarget(ctx);
  assert.match(ctx.target, /^v2:[a-f0-9]{64}$/);
  assert.equal(persistedTarget(ctx), ctx.target);
  assert.equal(fs.readFileSync(path.join(home, 'target-key')).length, 32);
  fs.writeFileSync(file, 'SECRET=synthetic-one');
  assert.equal(fingerprint(root), revision);
  assert.equal(targetUnchanged(ctx), false);
  assert.throws(() => checkTarget(ctx), { step: 'CT03' });
  bindTarget(ctx);
  assert.equal(ctx.environmentInputCount, 1);
  fs.writeFileSync(file, 'SECRET=synthetic-two');
  assert.equal(targetUnchanged(ctx), false);
  bindTarget(ctx);
  fs.unlinkSync(file);
  assert.equal(targetUnchanged(ctx), false);
  assert.equal(fingerprint(root), revision);
  fs.unlinkSync(path.join(home, 'target-key'));
  assert.equal(persistedTarget(ctx), null);
  assert.equal(targetUnchanged(ctx), false);
  assert.throws(() => checkTarget(ctx), { step: 'CT03' });
});

test('a dry run without target state is ephemeral and rejects linked dotenv inputs', t => {
  const w = workspace(t);
  const ctx = { root: w.root, dir: w.home, flags: { 'dry-run': true } };
  bindTarget(ctx);
  assert.ok(!fs.existsSync(w.home));
  checkTarget(ctx);
  fs.mkdirSync(w.root);
  const privateFile = path.join(w.base, 'outside.txt');
  fs.writeFileSync(privateFile, 'private fixture');
  // A linked directory is rejected without needing Windows file-symlink privileges.
  const other = path.join(w.base, 'outside-dir');
  fs.mkdirSync(other);
  fs.symlinkSync(other, path.join(w.root, '.env.local'), process.platform === 'win32' ? 'junction' : 'dir');
  assert.throws(() => checkTarget(ctx), { step: 'ST02' });
  assert.ok(!fs.existsSync(w.home));
});

test('environment changes during discovery block launch and changes during execution cannot pass', t => {
  const { root, ctx } = setup(t);
  const file = path.join(root, '.env');
  fs.writeFileSync(file, 'TARGET=original');
  bindTarget(ctx);
  let launched = false;
  ctx.runner = (_, __, ___, list) => {
    if (!list) launched = true;
    fs.writeFileSync(file, 'TARGET=new');
    return { rows: [row(api, 'LOGIN-01')], code: 0 };
  };
  assert.throws(() => checkRun(ctx, root, {}), { step: 'CT03' });
  assert.equal(launched, false);
  bindTarget(ctx);
  ctx.runner = (_, __, ___, list) => {
    if (!list) fs.writeFileSync(file, 'TARGET=during-run');
    return { rows: [row(api, 'LOGIN-01')], code: 0 };
  };
  assert.equal(checkRun(ctx, root, {}).status, 'Incomplete');
});

test('a current-target legacy authoring receipt still needs exact case targets', async t => {
  const { ctx } = setup(t);
  bindTarget(ctx);
  const plan = makePlan(ctx, 'automate', 'AU07', 'Review?', [], {
    feature: 'login', language: 'js', cases: [{ id: 'LOGIN-01', layer: 'api' }],
    traceability: { version: 1 }, options: { project: 'api', caseIds: ['LOGIN-01'] }
  });
  await assert.rejects(review(ctx, plan, true), { step: 'CT03', message: /exact generated-case targets/ });
});

test('staged validation cannot substitute a newly created private target input', t => {
  const { base, ctx } = setup(t);
  const scratch = path.join(base, 'stage');
  fs.mkdirSync(scratch);
  bindTarget(ctx);
  const privateFile = path.join(scratch, '.env');
  let launched = false;
  ctx.runner = (_, __, ___, list) => {
    if (!list) launched = true;
    fs.writeFileSync(privateFile, 'TARGET=unexpected-stage-target');
    return { rows: [row(api, 'LOGIN-01')], code: 0 };
  };
  assert.throws(() => checkRun(ctx, scratch, {}), { step: 'CT03' });
  assert.equal(launched, false);
  fs.unlinkSync(privateFile);
  ctx.runner = (_, __, ___, list) => {
    if (!list) fs.writeFileSync(privateFile, 'TARGET=unexpected-stage-target');
    return { rows: [row(api, 'LOGIN-01')], code: 0 };
  };
  assert.equal(checkRun(ctx, scratch, {}).status, 'Incomplete');
});
