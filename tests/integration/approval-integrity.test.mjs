import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { workspace } from '../helpers.mjs';
import { fingerprint } from '../../src/services/project.mjs';

function manifest(w) {
  const projects = path.join(w.home, 'projects');
  return path.join(projects, fs.readdirSync(projects)[0], 'manifest.json');
}

test('status differentiates stale code, target, unavailable permission and current approval without writing state', t => {
  const w = workspace(t);
  w.bootstrap();
  const file = path.join(w.root, 'tests/api/probe.spec.js');
  fs.writeFileSync(file, '// controlled approval fixture');
  const receipt = manifest(w);
  const config = JSON.parse(fs.readFileSync(receipt, 'utf8'));
  config.approved = fingerprint(w.root);
  config.selection = [['api', 'tests/api/probe.spec.js', 'probe']];
  fs.writeFileSync(receipt, JSON.stringify(config));
  const before = fs.readFileSync(receipt, 'utf8');
  assert.match(w.cli(0, 'status'), /"approvalStatus": "current"/);
  assert.equal(fs.readFileSync(receipt, 'utf8'), before);
  w.cli(0, 'permissions', '--set', 'read=ask', '--confirm');
  assert.match(w.cli(0, 'status'), /"approvalStatus": "read-required"/);
  assert.match(w.cli(0, 'status', '--allow', 'read'), /"approvalStatus": "current"/);
  w.cli(0, 'permissions', '--set', 'read=deny', '--confirm');
  assert.match(w.cli(0, 'status', '--allow', 'read'), /"approvalStatus": "read-required"/);
  w.cli(0, 'permissions', '--set', 'read=allow', '--confirm');
  fs.appendFileSync(file, '\n// changed');
  assert.match(w.cli(0, 'status'), /"approvalStatus": "stale-revision"/);
  fs.writeFileSync(file, '// controlled approval fixture');
  fs.writeFileSync(path.join(w.root, '.env.local'), 'private-target-fixture');
  const status = w.cli(0, 'status');
  assert.match(status, /"approvalStatus": "stale-target"/);
  assert.match(status, /"approvedRevision": null/);
  assert.doesNotMatch(status, /private-target-fixture/);
  assert.doesNotMatch(w.cli(2, 'execute', '--dry-run'), /\[EX03\]/);
});

test('dotenv in an authoring project blocks staged validation without consuming review or copying private input', t => {
  const w = workspace(t);
  w.bootstrap();
  const file = path.join(w.root, '.env');
  fs.writeFileSync(file, 'PRIVATE=synthetic-not-for-history');
  const token = w.pending('automate', '--demo', '--project', 'api');
  const blocked = w.cli(2, 'resume', '--approve', token, '--allow', 'run');
  assert.match(blocked, /Staged validation cannot reproduce private dotenv inputs/);
  assert.doesNotMatch(blocked, /synthetic-not-for-history|\[EX03\]/);
  assert.match(w.cli(0, 'status'), new RegExp(token));
  assert.ok(!fs.existsSync(path.join(w.root, 'tests/api/login.spec.js')));
  assert.equal(fs.readFileSync(file, 'utf8'), 'PRIVATE=synthetic-not-for-history');
  const jsonFiles = fs.readdirSync(w.home, { recursive: true }).filter(f => f.endsWith('.json'));
  for (const f of jsonFiles) assert.doesNotMatch(fs.readFileSync(path.join(w.home, f), 'utf8'), /synthetic-not-for-history/);
});
