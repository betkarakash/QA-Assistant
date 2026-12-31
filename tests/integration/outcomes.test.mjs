import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { workspace } from '../helpers.mjs';
import { fingerprint } from '../../src/services/project.mjs';

const orchestrator = new URL('../../src/core/orchestrator.mjs', import.meta.url).href;
const common = new URL('../../src/core/common.mjs', import.meta.url).href;
function state(home) {
  const projects = path.join(home, 'projects');
  return path.join(projects, fs.readdirSync(projects)[0]);
}
function history(home) {
  const folder = path.join(state(home), 'history');
  return fs.readdirSync(folder).map(f => JSON.parse(fs.readFileSync(path.join(folder, f), 'utf8')));
}
function injected({ root, home, env }, command) {
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { run } from ${JSON.stringify(orchestrator)};
    import { error, showFailure } from ${JSON.stringify(common)};
    const root = ${JSON.stringify(root)};
    try { ${command} } catch (cause) { showFailure(cause); }
  `], { env: { ...process.env, ...env, QA_HOME: home }, encoding: 'utf8' });
  assert.ifError(result.error);
  return result;
}

test('workflow history distinguishes review, permission, success and blocked replay; reads do not add history', t => {
  const { pending, cli, home } = workspace(t);
  const token = pending('bootstrap');
  cli(3, 'resume', '--approve', token);
  cli(0, 'resume', '--approve', token, '--allow', 'write');
  cli(2, 'resume', '--approve', token, '--allow', 'write');
  const records = history(home);
  assert.equal(records.length, 4);
  for (const [status, action, exitCode] of [
    ['Waiting for review', 'bootstrap', 3],
    ['Waiting for permission or confirmation', 'resume', 3],
    ['Scaffold created', 'resume', undefined],
    ['Blocked', 'resume', 2]
  ]) {
    const result = records.find(r => r.status === status);
    assert.equal(result?.action, action);
    assert.equal(result?.exitCode, exitCode);
  }
  cli(0, 'inspect');
  cli(0, 'status');
  cli(2, 'execute', '--dry-run');
  assert.deepEqual(history(home), records);
});

test('decline, unexpected failure and clarification have separate stop records without raw payloads', t => {
  const w = workspace(t);
  const decline = injected(w, "await run('bootstrap', {root}, {question: async () => 'no'})");
  assert.equal(decline.status, 2);
  assert.ok(!fs.existsSync(w.root));
  const failed = injected(w, "await run('model-check', {root}, null, {model: async () => {throw new Error('private-provider-body')}})");
  assert.equal(failed.status, 2);
  const clarification = injected(w, "await run('model-check', {root}, null, {model: async () => {throw error('AU04', 'private-question', 3)}})");
  assert.equal(clarification.status, 3);
  const records = history(w.home);
  assert.deepEqual(records.map(r => r.status).sort(), ['Declined', 'Failed', 'Waiting for clarification']);
  assert.doesNotMatch(JSON.stringify(records), /private-provider-body|private-question/);
  assert.ok(!fs.existsSync(w.root));
});

test('unavailable history storage reports a committed save separately and preserves an existing failure exit', t => {
  const w = workspace(t);
  const token = w.pending('bootstrap');
  const folder = path.join(state(w.home), 'history');
  fs.renameSync(folder, folder + '-original');
  fs.writeFileSync(folder, 'not a directory');
  const output = w.cli(2, 'resume', '--approve', token, '--allow', 'write');
  assert.match(output, /Scaffold created/);
  assert.match(output, /History write failed/);
  assert.match(w.cli(0, 'status'), /"ready": true/);
  assert.ok(fs.existsSync(path.join(w.root, 'package.json')));
  const failure = injected(w, "await run('model-check', {root}, null, {model: async () => {throw error('AU06', 'Draft rejected', 1)}})");
  assert.equal(failure.status, 1);
  assert.match(failure.stdout, /History write failed/);
  assert.match(failure.stderr, /Draft rejected/);
  assert.equal(fs.readFileSync(folder, 'utf8'), 'not a directory');
});

test('Execute records an incomplete runner exactly once with the selected revision and without raw errors', t => {
  const w = workspace(t);
  w.bootstrap();
  const name = 'tests/api/probe.spec.js';
  fs.writeFileSync(path.join(w.root, name), '// fixture for injected runner');
  const manifest = path.join(state(w.home), 'manifest.json');
  const config = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  config.approved = fingerprint(w.root);
  config.selection = [['api', name, 'Probe']];
  fs.writeFileSync(manifest, JSON.stringify(config));
  const result = injected(w, "await run('execute', {root, allow: 'run', project: 'api'}, null, {runner: () => {throw error('EX04', 'private-runner-output')}})");
  assert.equal(result.status, 2);
  const records = history(w.home).filter(r => r.action === 'execute');
  assert.equal(records.length, 1);
  assert.equal(records[0].status, 'Incomplete');
  assert.equal(records[0].revision, config.approved);
  assert.equal(records[0].selection.project, 'api');
  assert.doesNotMatch(JSON.stringify(records), /private-runner-output/);
});
