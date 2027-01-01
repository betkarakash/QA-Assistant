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
  const files = fs.readdirSync(home, { recursive: true }).filter(f => f.endsWith('.json'));
  assert.equal(files.length, 1);
  const outcome = JSON.parse(fs.readFileSync(path.join(home, files[0])));
  assert.equal(outcome.status, 'Blocked');
  assert.equal(outcome.step, 'BS01');
  assert.equal(outcome.action, 'bootstrap');
  assert.equal(outcome.exitCode, 2);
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

test('Bootstrap preview keeps numeric status messages plain with forced terminal colors', t => {
  const { cli, root, home, env } = workspace(t);
  env.FORCE_COLOR = '1';
  assert.match(cli(0, 'bootstrap', '--dry-run'), /^\[BS02\] 9 files\./m);
  assert.ok(!fs.existsSync(root));
  fs.mkdirSync(root);
  assert.match(cli(0, 'bootstrap', '--demo', '--dry-run'), /^\[BS02\] 11 files\./m);
  assert.deepEqual(fs.readdirSync(root), []);
  assert.ok(!fs.existsSync(home));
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

test('Adopt and Execute check prerequisites before starting Playwright but permit offline previews', t => {
  const { cli, root, home, bootstrap } = workspace(t);
  bootstrap();
  fs.writeFileSync(path.join(root, 'playwright.config.js'), 'throw new Error("Must not run");');
  assert.match(cli(0, 'adopt', '--dry-run'), /Dry run/);
  const adopt = cli(2, 'adopt');
  assert.match(adopt, /ST02.*Playwright CLI.*npm install/);
  assert.doesNotMatch(adopt, /\[EX03\]|\[CT02\]/);
  const projects = path.join(home, 'projects');
  const manifest = path.join(projects, fs.readdirSync(projects)[0], 'manifest.json');
  const config = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  config.approved = fingerprint(root);
  config.selection = [['api', 'tests/api/login.spec.js', 'LOGIN-01']];
  writeJSON(manifest, config);
  assert.match(cli(0, 'execute', '--dry-run'), /No tests run/);
  const execute = cli(2, 'execute');
  assert.match(execute, /ST02.*Playwright CLI.*npm install/);
  assert.doesNotMatch(execute, /\[EX03\]|\[CT02\]/);
});

test('authoring warns about missing tools; validation keeps a blocked approval available', t => {
  const { cli, root, home, bootstrap } = workspace(t);
  bootstrap();
  const draft = cli(3, 'automate', '--demo', '--project', 'api');
  assert.match(draft, /ST02.*Draft only.*Playwright CLI/);
  const id = draft.match(/--approve ([a-f0-9]{24}) /)[1];
  const projects = path.join(home, 'projects');
  const receipt = path.join(projects, fs.readdirSync(projects)[0], 'reviews', id + '.json');
  const before = fs.readFileSync(receipt, 'utf8');
  const blocked = cli(2, 'resume', '--approve', id, '--allow', 'run');
  assert.match(blocked, /ST02.*Playwright CLI/);
  assert.doesNotMatch(blocked, /\[AU08\]|\[EX03\]/);
  assert.equal(fs.readFileSync(receipt, 'utf8'), before);
  assert.ok(!fs.existsSync(path.join(root, 'tests/api/login.spec.js')));
  assert.match(cli(2, 'automate', '--demo', '--project', 'api,api'), /EX02.*duplicate/);
});

test('migration checks TypeScript and type declarations before the live baseline', t => {
  const { cli, root, bootstrap } = workspace(t);
  bootstrap();
  fs.writeFileSync(path.join(root, 'tests/api/login.spec.js'), 'test("login", () => {});');
  cli(0, 'permissions', '--set', 'remove=ask', '--confirm');
  const deps = path.join(root, 'node_modules');
  const runner = path.join(deps, 'playwright', 'cli.js');
  fs.mkdirSync(path.dirname(runner), { recursive: true });
  fs.writeFileSync(runner, 'throw new Error("Must not run");');
  assert.match(cli(0, 'migrate', '--feature', 'login', '--dry-run'), /Dry run/);
  const missingTS = cli(2, 'migrate', '--feature', 'login');
  assert.match(missingTS, /ST02.*TypeScript CLI/);
  assert.doesNotMatch(missingTS, /\[EX03\]|\[CT02\]/);
  const tsc = path.join(deps, 'typescript', 'bin', 'tsc');
  fs.mkdirSync(path.dirname(tsc), { recursive: true });
  fs.writeFileSync(tsc, 'throw new Error("Must not run");');
  const missingTypes = cli(2, 'migrate', '--feature', 'login');
  assert.match(missingTypes, /ST02.*type declarations/);
  assert.doesNotMatch(missingTypes, /\[EX03\]|\[CT02\]/);
  assert.ok(fs.existsSync(path.join(root, 'tests/api/login.spec.js')));
});

test('Inspect and Adopt preview map fixture conventions without executing or sharing source', t => {
  const { cli, root, bootstrap } = workspace(t);
  bootstrap();
  fs.writeFileSync(path.join(root, 'tests/api/login.spec.js'),
    "const { test } = require('../../fixtures/test');\nthrow new Error('Do not execute or display this source');");
  for (const args of [['inspect'], ['adopt', '--dry-run']]) {
    const output = cli(0, ...args);
    assert.match(output, /"kind": "static hints"/);
    assert.match(output, /"workerScopeHints": 1/);
    assert.match(output, /"impactedSpecs": \[\s*"tests\/api\/login.spec.js"/);
    assert.doesNotMatch(output, /Do not execute or display this source/);
  }
});

test('migration preview refuses selecting JS specs referenced by unrelated modules', t => {
  const { cli, root, bootstrap } = workspace(t);
  bootstrap();
  fs.writeFileSync(path.join(root, 'tests/api/login.spec.js'), 'test("login", () => {});');
  fs.writeFileSync(path.join(root, 'tests/api/other.spec.js'), 'require("./login.spec.js");');
  const blocked = cli(2, 'migrate', '--feature', 'login', '--dry-run');
  assert.match(blocked, /MG01.*dependent files separately.*tests\/api\/other.spec.js/);
  assert.ok(fs.existsSync(path.join(root, 'tests/api/login.spec.js')));
  assert.ok(!fs.existsSync(path.join(root, 'tests/api/login.spec.ts')));
});

test('traceability-only authoring does not claim identical user-owned specs', t => {
  const { cli, root, bootstrap } = workspace(t);
  bootstrap();
  const source = fs.readFileSync(new URL('../../src/templates/demo/tests/api/login.spec.js.txt', import.meta.url), 'utf8');
  fs.writeFileSync(path.join(root, 'tests/api/login.spec.js'), source);
  assert.match(cli(2, 'automate', '--demo', '--project', 'api'), /AU06.*user-owned or edited spec/);
  assert.equal(fs.readFileSync(path.join(root, 'tests/api/login.spec.js'), 'utf8'), source);
});
