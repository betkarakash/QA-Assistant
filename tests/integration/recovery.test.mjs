import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { workspace } from '../helpers.mjs';
import { writeJSON } from '../../src/services/state.mjs';

const stateURL = new URL('../../src/services/state.mjs', import.meta.url).href;

function projectState(home) {
  const projects = path.join(home, 'projects');
  return path.join(projects, fs.readdirSync(projects)[0]);
}

test('an interrupted approved effect is recorded without replay or project mutation', t => {
  const { cli, root, home, pending, env } = workspace(t);
  const token = pending('bootstrap');
  const state = projectState(home);
  const receipt = path.join(state, 'reviews', token + '.json');
  // Simulate an abrupt exit at the boundary immediately before consuming a
  // saved review, i.e. the case where replay used to be possible.
  const killed = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { context, withLock, withReviewEffect } from ${JSON.stringify(stateURL)};
    const ctx = context(${JSON.stringify(root)}, {}, null);
    await withLock(ctx, () => withReviewEffect(ctx, { kind: 'bootstrap', gate: 'BS03' },
      ${JSON.stringify(token)}, () => process.exit(87)), 'resume');
  `], { env: { ...process.env, ...env, QA_HOME: home }, encoding: 'utf8' });
  assert.equal(killed.status, 87, killed.stderr);
  assert.ok(fs.existsSync(receipt));
  assert.match(cli(2, 'resume', '--approve', token, '--allow', 'write'), /interrupted workflow/);
  const info = cli(0, 'status');
  assert.match(info, /"state": "dead"/);
  assert.match(info, new RegExp(token));
  assert.match(cli(0, 'recover', '--dry-run'), /Recovery state unchanged/);
  assert.ok(fs.existsSync(path.join(state, 'workflow.lock')));
  assert.ok(!fs.existsSync(root));
  assert.match(cli(3, 'recover'), /Pass --confirm/);
  assert.match(cli(0, 'recover', '--confirm'), /Interrupted workflow recorded/);
  for (const name of ['workflow.lock', 'recovery.lock', 'active-review.json']) {
    assert.ok(!fs.existsSync(path.join(state, name)), name);
  }
  const blocked = cli(2, 'resume', '--approve', token, '--allow', 'write');
  assert.match(blocked, /This review was interrupted/);
  assert.ok(!fs.existsSync(root));
  assert.match(cli(0, 'recover', '--confirm'), /No interrupted workflow/);
  const history = fs.readdirSync(path.join(state, 'history')).filter(f => f.startsWith('interrupted-'));
  assert.equal(history.length, 1);
  assert.equal(JSON.parse(fs.readFileSync(path.join(state, 'history', history[0]))).status, 'Interrupted');
  const fresh = pending('bootstrap');
  assert.notEqual(fresh, token);
  assert.match(cli(0, 'resume', '--approve', fresh, '--allow', 'write'), /BS04/);
});

test('recovery refuses live, foreign-host and unrecognized locks', t => {
  const { cli, home, pending, root } = workspace(t);
  pending('bootstrap');
  const lock = path.join(projectState(home), 'workflow.lock');
  const data = { version: 1, host: os.hostname(), pid: process.pid, runId: 'active', action: 'bootstrap' };
  for (const entry of [data, { ...data, host: 'another-host' }, process.pid]) {
    writeJSON(lock, entry);
    const before = fs.readFileSync(lock, 'utf8');
    assert.match(cli(2, 'recover', '--confirm'), /live or ownership is unknown/);
    assert.equal(fs.readFileSync(lock, 'utf8'), before);
  }
  assert.ok(!fs.existsSync(root));
});

test('normal command completion leaves no review marker and read-only recovery creates no state', t => {
  const { cli, bootstrap, home } = workspace(t);
  assert.match(cli(0, 'recover', '--dry-run'), /No interrupted workflow/);
  assert.ok(!fs.existsSync(home));
  bootstrap();
  const state = projectState(home);
  assert.ok(!fs.existsSync(path.join(state, 'active-review.json')));
  assert.ok(!fs.existsSync(path.join(state, 'workflow.lock')));
  assert.match(cli(0, 'status'), /"pendingReviews": \[\]/);
});

test('recovery reports an interrupted change without replacing independently edited project files', t => {
  const { cli, root, home, env, bootstrap } = workspace(t);
  bootstrap();
  const killed = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { context, withLock } from ${JSON.stringify(stateURL)};
    const ctx = context(${JSON.stringify(root)}, {}, null);
    await withLock(ctx, () => process.exit(87), 'execute');
  `], { env: { ...process.env, ...env, QA_HOME: home }, encoding: 'utf8' });
  assert.equal(killed.status, 87, killed.stderr);
  const file = path.join(root, 'README.md');
  fs.appendFileSync(file, '\nIndependent change\n');
  const before = fs.readFileSync(file, 'utf8');
  assert.match(cli(0, 'recover', '--confirm'), /Interrupted workflow recorded/);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
  assert.match(cli(0, 'inspect'), /AD01/);
});

test('hard exit inside an approved save leaves backup and files intact without claiming commit or rollback', t => {
  const { cli, root, home, pending, env } = workspace(t);
  const token = pending('bootstrap');
  const state = projectState(home);
  const receipt = path.join(state, 'reviews', token + '.json');
  const changesURL = new URL('../../src/services/changes.mjs', import.meta.url).href;
  const interrupted = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import fs from 'node:fs';
    import { context, withLock, withReviewEffect } from ${JSON.stringify(stateURL)};
    import { apply } from ${JSON.stringify(changesURL)};
    const ctx = context(${JSON.stringify(root)}, {}, null);
    const receipt = ${JSON.stringify(receipt)};
    const plan = JSON.parse(fs.readFileSync(receipt));
    await withLock(ctx, () => withReviewEffect(ctx, plan, ${JSON.stringify(token)}, () => {
      fs.unlinkSync(receipt);
      // The save has actually written its approved files and backup, but the
      // process dies immediately before writing the project manifest.
      apply(ctx, plan, () => process.exit(87));
    }), 'resume');
  `], { env: { ...process.env, ...env, QA_HOME: home }, encoding: 'utf8' });
  assert.equal(interrupted.status, 87, interrupted.stderr);
  const effect = JSON.parse(fs.readFileSync(path.join(state, 'active-review.json')));
  const backup = path.join(state, 'backups', effect.runId + '.json');
  assert.ok(fs.existsSync(backup));
  assert.ok(fs.existsSync(path.join(root, 'package.json')));
  assert.ok(!fs.existsSync(path.join(state, 'manifest.json')));
  assert.match(cli(0, 'status'), new RegExp(effect.runId));
  const readme = path.join(root, 'README.md');
  fs.appendFileSync(readme, '\nManual change after crash\n');
  const current = fs.readFileSync(readme, 'utf8');
  assert.match(cli(0, 'recover', '--confirm'), /Interrupted workflow recorded/);
  assert.equal(fs.readFileSync(readme, 'utf8'), current);
  assert.ok(fs.existsSync(backup));
  assert.match(cli(2, 'resume', '--approve', token, '--allow', 'write'), /This review was interrupted/);
  assert.match(cli(0, 'status'), /"ready": false/);
});

test('workflow cleanup preserves a replaced lock instead of deleting it', async t => {
  const { root, home } = workspace(t);
  const prior = process.env.QA_HOME;
  process.env.QA_HOME = home;
  t.after(() => { if (prior === undefined) delete process.env.QA_HOME; else process.env.QA_HOME = prior; });
  const { context, withLock } = await import(stateURL);
  const ctx = context(fs.realpathSync(path.dirname(root)) + path.sep + path.basename(root), {}, null);
  await withLock(ctx, () => {
    const lock = path.join(ctx.dir, 'workflow.lock');
    fs.renameSync(lock, lock + '.old');
    fs.writeFileSync(lock, 'replacement');
  });
  assert.equal(fs.readFileSync(path.join(ctx.dir, 'workflow.lock'), 'utf8'), 'replacement');
});
