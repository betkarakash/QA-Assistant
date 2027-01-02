import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { files, fingerprint } from '../../src/services/project.mjs';
import { copyPlaywright } from '../helpers.mjs';

const source = fileURLToPath(new URL('../../', import.meta.url));

test('packed CLI bootstraps and inspects project-local installations; removal preserves the framework', t => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-package-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const home = path.join(base, 'private');
  const env = { ...process.env, QA_HOME: home, QA_BASE_URL: '', QA_CHANNEL: '' };
  // npm sets npm_execpath when invoking this script, including on Windows.
  // Execute the JS entry directly; no command shell or network is required.
  const npm = process.env.npm_execpath;
  assert.ok(npm && fs.existsSync(npm), 'Run npm run test:package.');
  function command(cwd, args, expected = 0) {
    const result = spawnSync(process.execPath, args, { cwd, env, encoding: 'utf8', timeout: 120000 });
    assert.ifError(result.error);
    const text = result.stdout + result.stderr;
    assert.equal(result.status, expected, text);
    return text;
  }
  const pack = spawnSync(process.execPath, [npm, 'pack', '--offline', '--ignore-scripts', '--json', '--pack-destination', base],
    { cwd: source, env, encoding: 'utf8', timeout: 120000 });
  assert.ifError(pack.error);
  assert.equal(pack.status, 0, pack.stdout + pack.stderr);
  const packed = JSON.parse(pack.stdout);
  assert.equal(packed.length, 1);
  const tarball = path.join(base, packed[0].filename);
  assert.ok(fs.existsSync(tarball));
  function install(root) {
    const prefix = path.join(root, 'QA-Assistant');
    fs.mkdirSync(prefix);
    command(root, [npm, 'install', '--prefix', prefix, '--offline', '--ignore-scripts', '--no-audit', '--no-fund', tarball]);
    const entry = path.join(prefix, 'node_modules', 'qa-assistant', 'bin', 'qa-init.mjs');
    // Deliberately run from a different cwd; the package selects its own parent project.
    return { prefix, cli: (code, ...args) => command(base, [entry, ...args], code) };
  }

  const root = path.join(base, 'New framework');
  fs.mkdirSync(root);
  const { prefix, cli } = install(root);
  assert.deepEqual(fs.readdirSync(root), ['QA-Assistant']);
  assert.match(cli(0, 'self-test'), /21 built-in checks passed/);
  // Project-local means bound, not merely a default. A different explicit
  // target must fail before any project state, model request or file write.
  const foreign = path.join(base, 'Unapproved framework');
  assert.match(cli(2, 'bootstrap', '--demo', '--dry-run', '--root', foreign), /ST01.*bound to/);
  assert.match(cli(2, 'bootstrap', '--demo', '--allow', 'write', '--root', foreign), /ST01.*bound to/);
  assert.match(cli(2, 'bootstrap', '--demo', '--dry-run', '--root', path.join(root, 'child')), /ST01.*bound to/);
  assert.match(cli(2, 'status', '--root', foreign), /ST01.*bound to/);
  assert.match(cli(2, 'uninstall', '--confirm', '--root', foreign), /ST01.*bound to/);
  assert.ok(!fs.existsSync(foreign));
  assert.ok(!fs.existsSync(path.join(prefix, 'state')));
  assert.ok(!fs.existsSync(home));
  assert.match(cli(0, 'bootstrap', '--demo', '--dry-run', '--root', root), /11 files/);

  const preview = cli(0, 'bootstrap', '--demo', '--dry-run');
  assert.ok(preview.includes(root));
  assert.match(preview, /11 files/);
  assert.deepEqual(fs.readdirSync(root), ['QA-Assistant']);
  assert.ok(!fs.existsSync(home));
  const pending = cli(3, 'bootstrap', '--demo');
  const token = pending.match(/--approve ([0-9a-f]{24}) /)?.[1];
  assert.ok(token, pending);
  assert.match(cli(0, 'resume', '--approve', token, '--allow', 'write'), /BS04.*Scaffold created/);
  assert.match(cli(0, 'status'), /"ready": true/);
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json')));
  assert.deepEqual(pkg.devDependencies, { playwright: '^1.62.1' });
  assert.equal(pkg.scripts.test, 'playwright test');
  assert.match(cli(0, 'inspect'), /"runner": "playwright"/);
  assert.equal(files(root).length, 11);
  assert.ok(fs.existsSync(path.join(prefix, 'state', 'projects')));
  assert.ok(!fs.existsSync(home));
  const live = process.env.QA_PACKAGE_LIVE === '1';
  if (live) {
    copyPlaywright(root);
    const draft = cli(3, 'automate', '--demo', '--project', 'api').match(/--approve ([a-f0-9]{24}) /)?.[1];
    assert.ok(draft);
    const final = cli(3, 'resume', '--approve', draft, '--allow', 'run').match(/--approve ([a-f0-9]{24}) /)?.[1];
    assert.ok(final);
    assert.match(cli(0, 'resume', '--approve', final, '--allow', 'write'), /AU10/);
    assert.match(cli(0, 'execute', '--project', 'api', '--allow', 'run'), /Passed \| 1 of 1/);
  }
  const revision = fingerprint(root);
  const count = files(root).length;
  assert.match(cli(0, 'uninstall', '--confirm'), /QA-Assistant removed/);
  assert.ok(!fs.existsSync(prefix));
  assert.equal(fingerprint(root), revision);
  assert.equal(files(root).length, count);
  const archiveName = fs.readdirSync(root).find(name => name.startsWith('qa-assistant-history-'));
  assert.ok(archiveName);
  assert.ok(JSON.parse(fs.readFileSync(path.join(root, archiveName))).projects[0].records.length > 0);
  if (live) assert.match(command(root, ['node_modules/playwright/cli.js', 'test', '--project=api']), /1 passed/);

  // A real, pre-existing Playwright project receives only the tool directory.
  const existing = path.join(base, 'Existing framework');
  fs.mkdirSync(path.join(existing, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(existing, 'package.json'), '{"name":"existing","dependencies":{"playwright":"^1.62.1"}}');
  fs.writeFileSync(path.join(existing, 'playwright.config.js'), 'module.exports = { testDir: "./tests" };');
  fs.writeFileSync(path.join(existing, 'tests', 'existing.spec.js'), '// existing test');
  const original = fingerprint(existing);
  const installed = install(existing);
  assert.equal(fingerprint(existing), original);
  const inspection = installed.cli(0, 'inspect');
  assert.match(inspection, /tests\/existing\.spec\.js/);
  assert.doesNotMatch(inspection, /QA-Assistant\/node_modules/);
  assert.match(installed.cli(0, 'adopt', '--dry-run'), /AD03/);
  assert.match(installed.cli(2, 'bootstrap', '--dry-run'), /BS01/);
  assert.equal(fingerprint(existing), original);
  assert.match(installed.cli(0, 'uninstall', '--confirm'), /QA-Assistant removed/);
  assert.equal(fingerprint(existing), original);
});
