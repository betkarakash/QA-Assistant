import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { workspace } from '../helpers.mjs';
import { projectInstallation } from '../../src/services/installation.mjs';
import { environmentInputs, files, fingerprint, safePath } from '../../src/services/project.mjs';
import { bootstrapPreflight } from '../../src/services/preflight.mjs';

function installFixture(root) {
  const prefix = path.join(root, 'QA-Assistant');
  const pkg = path.join(prefix, 'node_modules', 'qa-assistant');
  fs.mkdirSync(path.join(pkg, 'bin'), { recursive: true });
  fs.writeFileSync(path.join(prefix, 'package.json'), JSON.stringify({ dependencies: { 'qa-assistant': 'file:bundle.tgz' } }));
  fs.writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({ name: 'qa-assistant', bin: { qa: './bin/qa-init.mjs' } }));
  fs.writeFileSync(path.join(pkg, 'bin', 'qa-init.mjs'), '// fixture');
  return prefix;
}

test('new project can bootstrap alongside a dedicated install without modifying it', t => {
  const { cli, pending, root, home } = workspace(t);
  const prefix = installFixture(root);
  const manifest = fs.readFileSync(path.join(prefix, 'package.json'), 'utf8');
  assert.match(cli(0, 'bootstrap', '--demo', '--dry-run'), /only the local QA-Assistant installation/);
  assert.deepEqual(fs.readdirSync(root), ['QA-Assistant']);
  assert.ok(!fs.existsSync(home));
  assert.ok(!fs.existsSync(path.join(prefix, 'state')));
  const token = pending('bootstrap', '--demo');
  assert.match(cli(0, 'resume', '--approve', token, '--allow', 'write'), /BS04.*Scaffold created/);
  assert.equal(fs.readFileSync(path.join(prefix, 'package.json'), 'utf8'), manifest);
  assert.match(fs.readFileSync(path.join(root, '.gitignore'), 'utf8'), /^\/QA-Assistant\//m);
  assert.ok(!Object.hasOwn(JSON.parse(fs.readFileSync(path.join(root, 'package.json'))).devDependencies, 'qa-assistant'));
  assert.ok(!files(root).some(n => n.startsWith('QA-Assistant/')));
  assert.match(cli(0, 'status'), /"ready": true/);
  assert.ok(fs.existsSync(path.join(prefix, 'state', 'projects')));
  assert.equal(fs.readFileSync(path.join(prefix, '.gitignore'), 'utf8').trim(), '*');
  assert.ok(!fs.existsSync(home));
  assert.match(cli(0, 'inspect'), /"runner": "playwright"/);
  assert.equal(projectInstallation(root).prefix, prefix);
});

test('root installation is excluded from project fingerprints, dotenv scan, and writable paths', t => {
  const { root } = workspace(t);
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(root, 'test.js'), 'project');
  const revision = fingerprint(root);
  const prefix = installFixture(root);
  fs.writeFileSync(path.join(prefix, 'node_modules', 'qa-assistant', '.env'), 'private tool input');
  assert.deepEqual(files(root), ['test.js']);
  assert.equal(fingerprint(root), revision);
  assert.deepEqual(environmentInputs(root), []);
  assert.throws(() => safePath(root, 'QA-Assistant/package.json'), { step: 'CT01' });
  assert.throws(() => safePath(root, 'qa-assistant/package.json'), { step: 'CT01' });
  // A similarly named nested user folder is not the reserved installation.
  const nested = safePath(root, 'tests/QA-Assistant/spec.js');
  fs.mkdirSync(path.dirname(nested), { recursive: true });
  fs.writeFileSync(nested, 'user code');
  assert.ok(files(root).includes('tests/QA-Assistant/spec.js'));
  const nestedRevision = fingerprint(root);
  fs.rmSync(prefix, { recursive: true });
  assert.equal(fingerprint(root), nestedRevision);
});

test('unrecognized or linked reserved folder is blocked and preserved', t => {
  const { cli, root, home } = workspace(t);
  fs.mkdirSync(root);
  const prefix = path.join(root, 'QA-Assistant');
  fs.mkdirSync(prefix);
  fs.writeFileSync(path.join(prefix, 'user.txt'), 'preserve me');
  assert.throws(() => bootstrapPreflight(root), /reserved/);
  assert.throws(() => files(root), /reserved/);
  assert.equal(fs.readFileSync(path.join(prefix, 'user.txt'), 'utf8'), 'preserve me');
  fs.rmSync(prefix, { recursive: true });
  fs.mkdirSync(home);
  fs.symlinkSync(home, prefix, 'junction');
  assert.throws(() => projectInstallation(root), /reserved/);
  assert.match(cli(2, 'bootstrap', '--dry-run'), /reserved/);
  assert.ok(fs.lstatSync(prefix).isSymbolicLink());
});

test('installation identity and other root contents remain part of Bootstrap protection', t => {
  const { cli, pending, root } = workspace(t);
  const prefix = installFixture(root);
  const token = pending('bootstrap');
  fs.renameSync(prefix, root + '-original-prefix');
  installFixture(root);
  // Even if old receipts are copied into the replacement, its identity differs.
  fs.cpSync(path.join(root + '-original-prefix', 'state'), path.join(prefix, 'state'), { recursive: true });
  assert.match(cli(2, 'resume', '--approve', token, '--allow', 'write'), /CT03.*destination/);
  assert.deepEqual(fs.readdirSync(root), ['QA-Assistant']);
  fs.writeFileSync(path.join(root, 'user.txt'), 'existing');
  assert.match(cli(2, 'bootstrap', '--dry-run'), /BS01/);
  assert.equal(fs.readFileSync(path.join(root, 'user.txt'), 'utf8'), 'existing');
});


test('local uninstall requires confirmation, exports history, and preserves the framework', t => {
  const { cli, pending, root, home } = workspace(t);
  const prefix = installFixture(root);
  assert.match(cli(0, 'uninstall', '--dry-run'), /PERMANENT REMOVAL/);
  assert.match(cli(3, 'uninstall'), /Removal not confirmed/);
  assert.deepEqual(fs.readdirSync(root), ['QA-Assistant']);
  assert.ok(!fs.existsSync(path.join(prefix, 'state')));
  const token = pending('bootstrap', '--demo');
  cli(0, 'resume', '--approve', token, '--allow', 'write');
  const revision = fingerprint(root);
  const project = path.join(prefix, 'state', 'projects');
  const state = path.join(project, fs.readdirSync(project)[0]);
  const events = fs.readdirSync(path.join(state, 'history'));
  const secret = fs.readFileSync(path.join(state, 'target-key')).toString('hex');
  assert.match(cli(0, 'uninstall', '--confirm'), /QA-Assistant removed/);
  assert.ok(!fs.existsSync(prefix));
  assert.ok(!fs.existsSync(home));
  const names = fs.readdirSync(root).filter(name => name.startsWith('qa-assistant-history-'));
  assert.equal(names.length, 1);
  const text = fs.readFileSync(path.join(root, names[0]), 'utf8');
  const archive = JSON.parse(text);
  assert.equal(archive.projects[0].records.length, events.length);
  assert.ok(archive.projects[0].records.some(record => record.event.status === 'Scaffold created'));
  assert.ok(!text.includes(secret));
  assert.equal(fingerprint(root), revision);
  assert.ok(!files(root).includes(names[0]));
  assert.throws(() => safePath(root, names[0]), { step: 'CT01' });
});

test('invalid history or a held workflow lock blocks permanent removal', t => {
  const { cli, pending, root } = workspace(t);
  const prefix = installFixture(root);
  const token = pending('bootstrap');
  cli(0, 'resume', '--approve', token, '--allow', 'write');
  const dir = path.join(prefix, 'state', 'projects');
  const state = path.join(dir, fs.readdirSync(dir)[0]);
  const broken = path.join(state, 'history', 'invalid.json');
  fs.writeFileSync(broken, 'not JSON');
  assert.match(cli(2, 'uninstall', '--confirm'), /Cannot read invalid.json/);
  assert.ok(fs.existsSync(prefix));
  assert.ok(!fs.readdirSync(root).some(n => n.startsWith('qa-assistant-history-')));
  fs.unlinkSync(broken);
  fs.writeFileSync(path.join(state, 'workflow.lock'), '{}');
  assert.match(cli(2, 'uninstall', '--confirm'), /Project busy|lock ownership unknown/);
  assert.ok(fs.existsSync(prefix));
  assert.ok(!fs.readdirSync(root).some(n => n.startsWith('qa-assistant-history-')));
});
