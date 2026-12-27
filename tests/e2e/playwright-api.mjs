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
  assert.match(cli(0, 'automate', '--demo', '--project', 'api'), /AU03/);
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
