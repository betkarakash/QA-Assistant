import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { workspace } from '../helpers.mjs';
import { writeJSON } from '../../src/services/state.mjs';
import { fingerprint } from '../../src/services/project.mjs';

test('offline self-test checks bundled templates and verdicts without creating project state', t => {
  const { cli, root, home } = workspace(t);
  assert.match(cli(0, 'self-test'), /built-in checks passed\. Playwright was not invoked/);
  assert.ok(!fs.existsSync(root));
  assert.ok(!fs.existsSync(home));
});

test('dry run and read-only inspection do not create local state or execute project scripts', t => {
  const { cli, root, home } = workspace(t);
  const preview = cli(0, 'bootstrap', '--dry-run', '--demo');
  assert.match(preview, /CREATE pages\/LoginPage.js/);
  assert.match(preview, /CREATE fixtures\/api.js/);
  assert.ok(!fs.existsSync(root));
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(root, 'playwright.config.js'), 'throw new Error("do not load");');
  fs.writeFileSync(path.join(root, 'package.json'), '{"scripts":{"test":"exit 9"}}');
  assert.match(cli(0, 'inspect'), /playwright.config.js/);
  assert.match(cli(2, 'bootstrap'), /BS01/);
  // A blocked live request may reserve the lock folder but cannot create a manifest.
  assert.deepEqual(fs.readdirSync(root).sort(), ['package.json', 'playwright.config.js']);
  assert.ok(!fs.existsSync(home) || !fs.readdirSync(home, { recursive: true }).some(f => f.endsWith('.json')));
});

test('permission alone cannot approve writes, and saved decisions cannot be replayed', t => {
  const { cli, pending, root } = workspace(t);
  const id = pending('bootstrap', '--allow', 'write');
  assert.ok(!fs.existsSync(root));
  assert.match(cli(3, 'resume', '--approve', id), /CT02/);
  assert.ok(!fs.existsSync(root));
  assert.match(cli(0, 'resume', '--approve', id, '--allow', 'write'), /BS04/);
  assert.match(cli(2, 'resume', '--approve', id, '--allow', 'write'), /CT03/);
  assert.match(cli(2, 'execute', '--allow', 'run'), /EX01/);
  assert.ok(!fs.existsSync(path.join(root, 'demo')));
});

test('Bootstrap checks both destination types offline and keeps the preview read-only', t => {
  const { cli, pending, root, home } = workspace(t);
  const fresh = cli(0, 'bootstrap', '--dry-run');
  assert.match(fresh, /\[ST02\] New folder/);
  assert.match(fresh, /\[BS02\] 9 files/);
  assert.ok(!fs.existsSync(root));
  fs.mkdirSync(root);
  const empty = cli(0, 'bootstrap', '--demo', '--dry-run');
  assert.match(empty, /\[ST02\] Empty folder/);
  assert.match(empty, /\[BS02\] 11 files/);
  assert.deepEqual(fs.readdirSync(root), []);
  assert.ok(!fs.existsSync(home));
  const id = pending('bootstrap');
  assert.match(cli(0, 'resume', '--approve', id, '--allow', 'write'), /BS04/);
  assert.ok(fs.existsSync(path.join(root, 'playwright.config.js')));
});

test('Bootstrap cannot resume against a replacement empty directory', t => {
  const { cli, pending, root } = workspace(t);
  fs.mkdirSync(root);
  const id = pending('bootstrap');
  fs.renameSync(root, root + '-original');
  fs.mkdirSync(root);
  assert.match(cli(2, 'resume', '--approve', id, '--allow', 'write'), /CT03.*destination/);
  assert.deepEqual(fs.readdirSync(root), []);
  assert.deepEqual(fs.readdirSync(root + '-original'), []);
});

test('a folder created after review requires a fresh Bootstrap plan', t => {
  const { cli, pending, root } = workspace(t);
  const id = pending('bootstrap');
  fs.mkdirSync(root);
  assert.match(cli(2, 'resume', '--approve', id, '--allow', 'write'), /CT03.*destination/);
  assert.deepEqual(fs.readdirSync(root), []);
  const fresh = pending('bootstrap');
  assert.match(cli(0, 'resume', '--approve', fresh, '--allow', 'write'), /BS04/);
});

test('Execute rejects an older ambiguous approval before Playwright discovery', t => {
  const { cli, root, home, bootstrap } = workspace(t);
  bootstrap();
  const projects = path.join(home, 'projects');
  const settings = path.join(projects, fs.readdirSync(projects)[0], 'manifest.json');
  const config = JSON.parse(fs.readFileSync(settings, 'utf8'));
  config.approved = fingerprint(root);
  config.selection = ['api | login.spec.source | LOGIN-01'];
  writeJSON(settings, config);
  assert.match(cli(0, 'status'), /"approvedRevision": null/);
  const blocked = cli(2, 'execute', '--allow', 'run');
  assert.match(blocked, /EX01.*exact test paths.*Adopt/);
  assert.doesNotMatch(blocked, /EX02|EX03/);
});

test('stale folder and settings invalidate pending reviews', t => {
  const { cli, pending, root } = workspace(t);
  const id = pending('bootstrap');
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(root, '.env.local'), 'do not change');
  assert.match(cli(2, 'resume', '--approve', id, '--allow', 'write'), /BS01/);
  assert.equal(fs.readFileSync(path.join(root, '.env.local'), 'utf8'), 'do not change');
  cli(0, 'permissions', '--set', 'write=deny', '--confirm');
  assert.match(cli(2, 'resume', '--approve', id, '--allow', 'write'), /CT03/);
});

test('settings are project specific. Deny cannot be overridden on the command line', t => {
  const a = workspace(t);
  const b = workspace(t, a.home);
  // Use one settings home and two distinct folders.
  a.cli(0, 'permissions', '--set', 'write=deny', '--confirm');
  const id = a.pending('bootstrap');
  assert.match(a.cli(2, 'resume', '--approve', id, '--allow', 'write'), /denied/);
  assert.match(a.cli(0, 'status'), /"write": "deny"/);
  assert.match(b.cli(0, 'status'), /"write": "ask"/);
  assert.ok(!fs.existsSync(a.root));
});

test('sample authoring and Undo honor validation, deletion policy and manual edits', t => {
  const { bootstrap, root, cli, pending } = workspace(t);
  bootstrap();
  const draft = pending('automate', '--demo', '--project', 'api');
  assert.match(cli(2, 'resume', '--approve', draft, '--allow', 'run'), /ST02/);
  assert.ok(!fs.existsSync(path.join(root, 'tests/api/login.spec.js')));
  const undo = pending('undo');
  assert.match(cli(2, 'resume', '--approve', undo, '--allow', 'write,remove'), /denied/);
  cli(0, 'permissions', '--set', 'remove=ask', '--confirm');
  const fresh = pending('undo');
  fs.appendFileSync(path.join(root, 'README.md'), 'User change');
  assert.match(cli(2, 'resume', '--approve', fresh, '--allow', 'write,remove'), /CT03/);
  assert.match(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), /User change/);
});

test('migration preview scopes one feature and blocks conflicting TS files', t => {
  const { cli, root, bootstrap } = workspace(t);
  bootstrap();
  fs.writeFileSync(path.join(root, 'tests/ui/login.spec.js'), 'test("login", () => {});');
  fs.writeFileSync(path.join(root, 'tests/ui/search.spec.js'), 'test("search", () => {});');
  const args = ['migrate', '--feature', 'login', '--dry-run'];
  const preview = cli(0, ...args);
  assert.match(preview, /CREATE tests\/ui\/login.spec.ts/);
  assert.doesNotMatch(preview, /search.spec.js/);
  fs.writeFileSync(path.join(root, 'tests/ui/login.spec.ts'), 'keep me');
  assert.match(cli(2, ...args), /MG01/);
  assert.equal(fs.readFileSync(path.join(root, 'tests/ui/login.spec.ts'), 'utf8'), 'keep me');
});
