import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { workspace } from '../helpers.mjs';
import { directory, files, fingerprint, safePath } from '../../src/services/project.mjs';
import { apply } from '../../src/services/changes.mjs';
import { permissions, permit } from '../../src/core/permissions.mjs';
import { makePlan, review } from '../../src/core/review.mjs';
import { bindTarget } from '../../src/services/target.mjs';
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
  assert.throws(() => safePath(path.join(root, 'pages'), 'login.js'), { step: 'CT01' });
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

test('rollback restores a removal when all original directories are intact', t => {
  const { root, home } = workspace(t);
  const dir = path.join(root, 'tests', 'api');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'case.js');
  fs.writeFileSync(file, 'before');
  const ctx = { root, dir: home, id: 'restore-delete', config: {} };
  const changes = [{ name: 'tests/api/case.js', before: 'before', after: null }];
  assert.throws(() => apply(ctx, { changes }, () => {
    assert.ok(!fs.existsSync(file));
    throw new Error('save failed');
  }), /save failed/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'before');
});

test('rollback only tries to remove directories created by this write', t => {
  const { root, home } = workspace(t);
  const existing = path.join(root, 'tests');
  fs.mkdirSync(existing, { recursive: true });
  const ctx = { root, dir: home, id: 'directories', config: {} };
  const changes = [{ name: 'tests/api/login/new.js', before: null, after: 'created' }];
  const created = [path.join(existing, 'api', 'login'), path.join(existing, 'api')];
  const attempted = [];
  const remove = fs.rmdirSync;
  t.mock.method(fs, 'rmdirSync', dir => {
    attempted.push(dir);
    if (created.includes(dir)) remove(dir);
  });
  assert.throws(() => apply(ctx, { changes }, () => { throw new Error('failure'); }), /failure/);
  assert.deepEqual(attempted, created);
  assert.deepEqual(fs.readdirSync(existing), []);
});

test('rollback removes a newly created project but keeps its parent', t => {
  const { root, base, home } = workspace(t);
  const ctx = { root, dir: home, id: 'new-root', config: {} };
  const changes = [{ name: 'tests/api/new.js', before: null, after: 'created' }];
  assert.throws(() => apply(ctx, { changes }, () => { throw new Error('failure'); }), /failure/);
  assert.ok(!fs.existsSync(root));
  assert.ok(fs.existsSync(base));
});

test('rollback preserves a replacement directory and the moved files', t => {
  const { root, home } = workspace(t);
  fs.mkdirSync(root);
  const original = path.join(root, 'tests');
  const moved = path.join(root, 'moved');
  const ctx = { root, dir: home, id: 'replaced', config: {} };
  const changes = [{ name: 'tests/new.js', before: null, after: 'created' }];
  assert.throws(() => apply(ctx, { changes }, () => {
    fs.renameSync(original, moved);
    fs.mkdirSync(original);
    throw new Error('failure');
  }), /failure/);
  assert.deepEqual(fs.readdirSync(original), []);
  assert.equal(fs.readFileSync(path.join(moved, 'new.js'), 'utf8'), 'created');
});

test('rollback keeps an identical copy in a replaced directory and rolls back other files', t => {
  const { root, home } = workspace(t);
  fs.mkdirSync(root);
  const original = path.join(root, 'tests');
  const moved = path.join(root, 'moved');
  const ctx = { root, dir: home, id: 'copy', config: {} };
  const changes = [
    { name: 'other.js', before: null, after: 'unaffected' },
    { name: 'tests/new.js', before: null, after: 'created' }
  ];
  assert.throws(() => apply(ctx, { changes }, () => {
    fs.renameSync(original, moved);
    fs.cpSync(moved, original, { recursive: true });
    throw new Error('save failed');
  }), /save failed/);
  for (const dir of [original, moved]) {
    assert.equal(fs.readFileSync(path.join(dir, 'new.js'), 'utf8'), 'created');
  }
  assert.ok(!fs.existsSync(path.join(root, 'other.js')));
});

test('rollback does not overwrite an identical replacement file in the same directory', t => {
  const { root, home } = workspace(t);
  fs.mkdirSync(root);
  const file = path.join(root, 'case.js');
  fs.writeFileSync(file, 'before');
  const ctx = { root, dir: home, id: 'replace-file', config: {} };
  const changes = [{ name: 'case.js', before: 'before', after: 'after' }];
  assert.throws(() => apply(ctx, { changes }, () => {
    fs.renameSync(file, file + '.moved');
    fs.copyFileSync(file + '.moved', file);
    throw new Error('save failed');
  }), /save failed/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'after');
  assert.equal(fs.readFileSync(file + '.moved', 'utf8'), 'after');
});

test('rollback does not restore a deleted file under a replaced existing ancestor', t => {
  const { root, home } = workspace(t);
  const dir = path.join(root, 'tests', 'api');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'case.js');
  fs.writeFileSync(file, 'before');
  const ctx = { root, dir: home, id: 'replace-parent', config: {} };
  const changes = [{ name: 'tests/api/case.js', before: 'before', after: null }];
  assert.throws(() => apply(ctx, { changes }, () => {
    fs.renameSync(path.join(root, 'tests'), path.join(root, 'old'));
    fs.mkdirSync(path.join(root, 'tests'));
    fs.renameSync(path.join(root, 'old', 'api'), dir);
    throw new Error('save failed');
  }), /save failed/);
  assert.ok(!fs.existsSync(file));
});

test('deny outranks explicit grants and defaults are independent', async () => {
  const policies = permissions({ read: 'deny' });
  assert.equal(permissions({}).read, 'allow');
  await assert.rejects(permit({ policies, flags: { allow: 'read' } }, 'read'), { step: 'CT01' });
  assert.throws(() => permissions({ read: 'maybe' }));
  assert.throws(() => permissions({ deploy: 'allow' }));
});

test('old migration reviews cannot resume without per-file checks', async t => {
  const { root, home } = workspace(t);
  const ctx = { root, dir: home, flags: { 'dry-run': true }, settings: path.join(home, 'manifest.json'), initialSettings: 'null\n' };
  bindTarget(ctx);
  for (const gate of ['MG03', 'MG06']) {
    const plan = makePlan(ctx, 'migrate', gate, 'Convert?', [], { options: {} });
    await assert.rejects(review(ctx, plan, true), { step: 'CT03', message: /Start the migration again/ });
  }
});

test('pending reviews with legacy test keys need a fresh selection before saving', async t => {
  const { root, home } = workspace(t);
  const ctx = { root, dir: home, flags: { 'dry-run': true }, settings: path.join(home, 'manifest.json'), initialSettings: 'null\n' };
  bindTarget(ctx);
  const old = { selected: ['api | login.spec.source | LOGIN-01'] };
  for (const [kind, gate, result] of [['adopt', 'AD03', 'baseline'], ['automate', 'AU09', 'verification'],
    ['migrate', 'MG03', 'baseline'], ['migrate', 'MG06', 'verification']]) {
    const plan = makePlan(ctx, kind, gate, 'Approve?', [], {
      options: { requiredSpecs: ['login.spec.ts'] }, [result]: old
    });
    await assert.rejects(review(ctx, plan, true), { step: 'CT03', message: /exact test paths/ });
  }
});

test('model endpoints reject embedded credentials, query strings and remote plaintext', () => {
  assert.equal(address('http://127.0.0.1:1234/v1/'), 'http://127.0.0.1:1234/v1');
  for (const url of ['https://name:pass@example.com/v1', 'https://example.com/?key=value', 'http://example.com', 'file:///tmp']) {
    assert.throws(() => address(url), { step: 'CT01' });
  }
});
