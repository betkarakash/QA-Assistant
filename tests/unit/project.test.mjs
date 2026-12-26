import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { workspace } from '../helpers.mjs';
import { directory, files, fingerprint, safePath } from '../../src/services/project.mjs';
import { apply } from '../../src/services/changes.mjs';
import { permissions, permit } from '../../src/core/permissions.mjs';
import { address } from '../../src/services/preferences.mjs';

test('refuses traversal, private files, reserved Windows paths and drives', t => {
  const { root } = workspace(t);
  assert.throws(() => directory(path.parse(root).root));
  for (const name of ['../x', '/tmp/test', 'C:/secret', 'con.txt', 'foo. ', 'nul', '.git/config',
    'id.key', '.env.local', '.npmrc', 'storageState.json', 'dir\\file', 'dir//file', 'tests/../.auth/user']) {
    assert.throws(() => safePath(root, name), { step: 'CT01' });
  }
  assert.equal(safePath(root, 'tests/api/case.js'), path.join(root, 'tests/api/case.js'));
});

test('inventory excludes credentials, test output and git metadata', t => {
  const { root } = workspace(t);
  for (const name of ['.auth/user.json', 'test-results/a', '.git/config', 'node_modules/a', '.env', '.env.local', '.env.dev.local', 'feature.txt']) {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, 'one');
  }
  assert.deepEqual(files(root), ['feature.txt']);
  const revision = fingerprint(root);
  fs.writeFileSync(path.join(root, '.env'), 'two');
  assert.equal(fingerprint(root), revision);
  fs.writeFileSync(path.join(root, 'feature.txt'), 'two');
  assert.notEqual(fingerprint(root), revision);
});

test('refuses linked directories even when the parent is in scope', t => {
  const { root, home } = workspace(t);
  fs.mkdirSync(root);
  fs.mkdirSync(home);
  fs.symlinkSync(home, path.join(root, 'pages'), 'junction');
  assert.throws(() => safePath(root, 'pages/login.js'), { step: 'CT01' });
  assert.throws(() => files(root), { step: 'ST02' });
});

test('rollback removes new files and keeps an independent edit on write conflict', t => {
  const { root, home } = workspace(t);
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(root, 'user.js'), 'manual edit');
  const ctx = { root, dir: home, id: 'rollback', config: {} };
  const changes = [
    { name: 'tests/first.js', before: null, after: 'created' },
    { name: 'user.js', before: 'original', after: 'proposed' }
  ];
  assert.throws(() => apply(ctx, { changes }, () => assert.fail('cannot commit')), { step: 'CT04' });
  assert.deepEqual(fs.readdirSync(root), ['user.js']);
  assert.equal(fs.readFileSync(path.join(root, 'user.js'), 'utf8'), 'manual edit');
});

test('rollback restores initial content if the final verification fails', t => {
  const { root, home } = workspace(t);
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(root, 'case.js'), 'before');
  const ctx = { root, dir: home, id: 'verify', config: {} };
  const changes = [{ name: 'case.js', before: 'before', after: 'after' }];
  assert.throws(() => apply(ctx, { changes }, () => { throw new Error('failure'); }), /failure/);
  assert.equal(fs.readFileSync(path.join(root, 'case.js'), 'utf8'), 'before');
});

test('deny outranks explicit grants and defaults are independent', async () => {
  const policies = permissions({ read: 'deny' });
  assert.equal(permissions({}).read, 'allow');
  await assert.rejects(permit({ policies, flags: { allow: 'read' } }, 'read'), { step: 'CT01' });
  assert.throws(() => permissions({ read: 'maybe' }));
  assert.throws(() => permissions({ deploy: 'allow' }));
});

test('model endpoints reject embedded credentials, query strings and remote plaintext', () => {
  assert.equal(address('http://127.0.0.1:1234/v1/'), 'http://127.0.0.1:1234/v1');
  for (const url of ['https://name:pass@example.com/v1', 'https://example.com/?key=value', 'http://example.com', 'file:///tmp']) {
    assert.throws(() => address(url), { step: 'CT01' });
  }
});
