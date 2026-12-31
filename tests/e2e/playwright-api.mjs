// Opt in with npm run test:playwright when the Playwright package is available.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { copyPlaywright, workspace } from '../helpers.mjs';

test('approving JS never authorizes a same-titled TS test when discovery changes', t => {
  const { root, bootstrap, env, pending, cli, base } = workspace(t);
  bootstrap();
  copyPlaywright(root);
  const marker = path.join(base, 'ran-ts');
  env.QA_TEST_MARKER = marker;
  fs.writeFileSync(path.join(root, 'playwright.config.js'), `
    module.exports = {
      testDir: './tests',
      projects: [{ name: 'api', testMatch: '**/*.spec.' + process.env.QA_TEST_EXTENSION }]
    };
  `);
  for (const ext of ['js', 'ts']) {
    fs.writeFileSync(path.join(root, 'tests/api/login.spec.' + ext), `
      const { test } = require('playwright/test');
      test('LOGIN-01', async () => {
        if (__filename.endsWith('.ts')) require('node:fs').writeFileSync(process.env.QA_TEST_MARKER, 'ran');
      });
    `);
  }
  env.QA_TEST_EXTENSION = 'js';
  const approval = pending('adopt', '--allow', 'run');
  cli(0, 'resume', '--approve', approval, '--allow', 'write');
  env.QA_TEST_EXTENSION = 'ts';
  const blocked = cli(2, 'execute', '--allow', 'run');
  assert.match(blocked, /EX02.*exceeds the approved/);
  assert.doesNotMatch(blocked, /\[EX03\]/);
  assert.ok(!fs.existsSync(marker));
  env.QA_TEST_EXTENSION = 'js';
  assert.match(cli(0, 'execute', '--allow', 'run'), /Passed \| 1 of 1/);
});

test('real local API flow, scope checks, independent execution, adoption and stale approval', t => {
  const { root, bootstrap, pending, cli, home, env } = workspace(t);
  bootstrap();
  copyPlaywright(root);
  const spec = path.join(root, 'tests/api/login.spec.js');
  const draft = pending('automate', '--demo', '--project', 'api');
  const final = pending('resume', '--approve', draft, '--allow', 'run');
  assert.notEqual(draft, final);
  assert.ok(!fs.existsSync(spec), 'candidate must stay in staging until second review');
  assert.match(cli(0, 'resume', '--approve', final, '--allow', 'write'), /AU10/);
  assert.ok(fs.existsSync(spec));
  env.QA_BASE_URL = 'https://example.org';
  assert.match(cli(2, 'execute', '--project', 'api', '--allow', 'run'), /EX01/);
  env.QA_BASE_URL = '';
  assert.match(cli(0, 'automate', '--demo', '--project', 'api'), /AU03.*Current exact-case validation/);
  // An expanded/different scope needs an explicit draft review even though
  // the already saved scripts and requirement brief have not changed.
  assert.match(pending('automate', '--demo', '--project', 'chromium'), /^[a-f0-9]{24}$/);
  assert.match(cli(0, 'execute', '--project', 'api', '--allow', 'run'), /Passed \| 1 of 1/);
  assert.match(cli(2, 'execute', '--project', 'chromium', '--allow', 'run'), /exceeds the approved/);
  assert.match(cli(2, 'execute', '--project', 'api', '--match', 'NO-SUCH-CASE', '--allow', 'run'), /EX02/);

  // Run the saved test with the project's own CLI, independent of Assistant.
  const direct = spawnSync(process.execPath, ['node_modules/playwright/cli.js', 'test', '--project=api'], {
    cwd: root, encoding: 'utf8', timeout: 90000
  });
  assert.equal(direct.status, 0, direct.stdout + direct.stderr);
  assert.match(direct.stdout, /1 passed/);

  fs.appendFileSync(spec, '\n// manual edit\n');
  assert.match(cli(2, 'execute', '--project', 'api', '--allow', 'run'), /EX01/);
  assert.match(cli(2, 'automate', '--demo'), /user-owned or edited/);
  const baseline = pending('adopt', '--project', 'api', '--allow', 'run');
  assert.match(cli(0, 'resume', '--approve', baseline, '--allow', 'write'), /AD04/);
  assert.match(cli(0, 'execute', '--project', 'api', '--dry-run'), /No tests run/);
  const history = fs.readdirSync(home, { recursive: true }).filter(f => f.includes('history') && f.endsWith('.json'));
  const records = history.map(file => JSON.parse(fs.readFileSync(path.join(home, file), 'utf8')));
  assert.ok(records.some(r => r.status === 'Passed' && r.result.code === 0));
  assert.ok(records.some(r => r.status === 'Project adopted'));
});

test('Execute filters exact features, paths and tags and records redacted failure hints', t => {
  const { root, bootstrap, cli, pending, env, home } = workspace(t);
  bootstrap();
  copyPlaywright(root);
  fs.writeFileSync(path.join(root, 'tests/api/login.spec.js'), `
    const { test, expect } = require('playwright/test');
    test('LOGIN-API-01', { tag: '@smoke' }, () => {
      expect(process.env.QA_FAIL_CASE === 'yes' ? 'SECRET_VALUE' : 'ok').toBe('ok');
    });
    test('LOGIN-API-02', { tag: '@regression' }, () => expect(1).toBe(1));
  `);
  fs.writeFileSync(path.join(root, 'tests/api/session.spec.js'), `
    const { test, expect } = require('playwright/test');
    test('SESSION-API-01', { tag: '@smoke' }, () => expect(1).toBe(1));
  `);
  const approval = pending('adopt', '--project', 'api', '--allow', 'run');
  cli(0, 'resume', '--approve', approval, '--allow', 'write');
  const feature = cli(0, 'execute', '--feature', 'login', '--project', 'api', '--allow', 'run');
  assert.match(feature, /Passed \| 2 of 2/);
  assert.doesNotMatch(feature, /SESSION-API-01/);
  assert.match(cli(0, 'execute', '--spec', 'tests/api/session.spec.js', '--allow', 'run'), /Passed \| 1 of 1/);
  assert.match(cli(0, 'execute', '--tag', '@smoke', '--allow', 'run'), /Passed \| 2 of 2/);
  const combined = cli(0, 'execute', '--feature', 'login', '--tag', '@smoke', '--match', 'LOGIN-API-01', '--allow', 'run');
  assert.match(combined, /Passed \| 1 of 1/);
  assert.doesNotMatch(combined, /LOGIN-API-02|SESSION-API-01/);
  const missing = cli(2, 'execute', '--tag', '@missing', '--allow', 'run');
  assert.doesNotMatch(missing, /\[EX03\]/);
  env.QA_FAIL_CASE = 'yes';
  const failed = cli(1, 'execute', '--tag', '@smoke', '--spec', 'tests/api/login.spec.js', '--allow', 'run');
  assert.match(failed, /Assertion mismatch \(QA triage\)/);
  assert.doesNotMatch(failed, /SECRET_VALUE/);
  const history = fs.readdirSync(home, { recursive: true }).filter(f => f.includes('history') && f.endsWith('.json'));
  const records = history.map(f => JSON.parse(fs.readFileSync(path.join(home, f))));
  assert.ok(records.some(r => r.status === 'Failed' && r.result.rows.some(row => row.failureHints.includes('Assertion mismatch (QA triage)'))));
  assert.doesNotMatch(JSON.stringify(records), /SECRET_VALUE/);
});

test('QA-001: unrelated matching case cannot approve an undiscovered generated spec', async t => {
  const w = workspace(t);
  w.bootstrap();
  copyPlaywright(w.root);
  const config = path.join(w.root, 'playwright.config.js');
  const before = fs.readFileSync(config, 'utf8');
  fs.appendFileSync(config, "\nmodule.exports.testIgnore = '**/novel.spec.js';\n");
  fs.writeFileSync(path.join(w.root, 'tests/api/other.spec.js'),
    "const {test,expect}=require('playwright/test'); test('NEW-API-01 unrelated',()=>expect(1).toBe(1));");
  const brief = 'The local example must verify a value of two.';
  const file = 'tests/api/novel.spec.js';
  const proposed = path.join(w.root, file);
  const proposal = {
    summary: 'Verify the example value', criteria: [{ id: 'AC-01', evidence: brief }],
    cases: [{ id: 'NEW-API-01', layer: 'api', expect: 'Value is two', criteriaIds: ['AC-01'] }], gaps: [],
    files: { [file]: "const {test,expect}=require('playwright/test'); test('NEW-API-01 generated',()=>expect(1).toBe(2));" }
  };
  const { run } = await import('../../src/core/orchestrator.mjs');
  const savedEnv = { QA_HOME: process.env.QA_HOME, QA_BASE_URL: process.env.QA_BASE_URL, QA_CHANNEL: process.env.QA_CHANNEL };
  Object.assign(process.env, w.env, { QA_HOME: w.home });
  t.after(() => { for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  } });
  const author = () => run('automate', { root: w.root, feature: 'novel', brief, project: 'api', allow: 'run,write' },
    { question: async () => 'yes' }, { model: async () => proposal });
  await assert.rejects(author(), { step: 'AU08' });
  assert.ok(!fs.existsSync(proposed));
  fs.writeFileSync(config, before);
  await assert.rejects(author(), { step: 'CT04', code: 1 });
  assert.ok(!fs.existsSync(proposed));
  proposal.files[file] = proposal.files[file].replace('expect(1)', 'expect(2)');
  await author();
  assert.ok(fs.existsSync(proposed));
  assert.match(w.cli(0, 'execute', '--project', 'api', '--spec', file, '--allow', 'run'), /Passed \| 1 of 1/);
  // A legacy feature that otherwise matches the current source must reverify,
  // not use the unchanged-content shortcut. Preserve approved source bytes.
  const projectDir = path.join(w.home, 'projects', fs.readdirSync(path.join(w.home, 'projects'))[0]);
  const manifest = path.join(projectDir, 'manifest.json');
  const legacy = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  delete legacy.features.novel.validation;
  fs.writeFileSync(manifest, JSON.stringify(legacy));
  fs.appendFileSync(config, "\nmodule.exports.testIgnore = '**/novel.spec.js';\n");
  await assert.rejects(author(), { step: 'AU08' });
  assert.equal(fs.readFileSync(proposed, 'utf8'), proposal.files[file]);
});

test('QA-002/003: environment and source changes invalidate saved approval and status', t => {
  const w = workspace(t);
  w.bootstrap();
  copyPlaywright(w.root);
  const spec = path.join(w.root, 'tests/api/target-check.spec.js');
  const envFile = path.join(w.root, '.env');
  fs.writeFileSync(envFile, 'TARGET=original-fixture\n');
  fs.writeFileSync(spec, `
    const fs = require('node:fs');
    const { test, expect } = require('playwright/test');
    test('local target value is recognized', () => {
      expect(['TARGET=original-fixture','TARGET=changed-fixture']).toContain(fs.readFileSync('.env','utf8').trim());
    });
  `);
  const approve = () => w.cli(0, 'resume', '--approve', w.pending('adopt', '--project', 'api', '--allow', 'run'), '--allow', 'write');
  approve();
  const oldReview = w.pending('adopt', '--project', 'api', '--allow', 'run');
  fs.writeFileSync(envFile, 'TARGET=changed-fixture\n');
  assert.match(w.cli(2, 'resume', '--approve', oldReview, '--allow', 'write'), /Target environment changed/);
  assert.match(w.cli(0, 'status'), new RegExp(oldReview));
  const blocked = w.cli(2, 'execute', '--project', 'api', '--allow', 'run');
  assert.doesNotMatch(blocked, /\[EX03\]/);
  assert.match(w.cli(0, 'status'), /"approvalStatus": "stale-target"/);
  assert.match(w.cli(0, 'status'), /"approvedRevision": null/);
  approve();
  assert.match(w.cli(0, 'status'), /"approvalStatus": "current"/);
  assert.match(w.cli(0, 'execute', '--project', 'api', '--allow', 'run'), /Passed \| 1 of 1/);
  fs.appendFileSync(spec, '\n// source edit\n');
  const status = w.cli(0, 'status');
  assert.match(status, /"approvalStatus": "stale-revision"/);
  assert.match(status, /"approvedRevision": null/);
  assert.doesNotMatch(status, /original-fixture|changed-fixture/);
  assert.doesNotMatch(w.cli(2, 'execute', '--project', 'api', '--allow', 'run'), /\[EX03\]/);
});
