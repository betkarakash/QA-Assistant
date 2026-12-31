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
