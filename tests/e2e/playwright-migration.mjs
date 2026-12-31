// Opt in with npm run test:playwright:migration. See document/WINDOWS.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fingerprint } from '../../src/services/project.mjs';
import { copyPlaywright, workspace } from '../helpers.mjs';

const migrate = ['migrate', '--feature', 'login', '--allow', 'run'];
const session = `
const { test, expect } = require('../../fixtures/test');
test('SESSION-API-01 serves the sign-in page', async ({ request }) => {
  expect((await request.get('/')).status()).toBe(200);
});
`;

function sample(t) {
  const project = workspace(t);
  const { root, env, bootstrap, cli } = project;
  env.QA_CHANNEL = process.env.QA_CHANNEL || '';
  env.NODE_PATH = '';
  bootstrap();
  copyPlaywright(root, ['typescript', '@types/node', 'undici-types']);
  // This fixture's entire regression suite uses one installed browser and API.
  fs.appendFileSync(path.join(root, 'playwright.config.js'),
    "\nmodule.exports.projects = module.exports.projects.filter(p => ['api', 'chromium'].includes(p.name));\n");
  cli(0, 'permissions', '--set', 'remove=ask', '--confirm');
  return project;
}

function standalone(root, env, count) {
  const direct = spawnSync(process.execPath, ['node_modules/playwright/cli.js', 'test', '--reporter=json'], {
    cwd: root, env: { ...process.env, ...env }, encoding: 'utf8', timeout: 90000
  });
  assert.ifError(direct.error);
  assert.equal(direct.status, 0, direct.stdout + direct.stderr);
  const { stats, errors } = JSON.parse(direct.stdout);
  assert.deepEqual(errors, []);
  assert.equal(stats.expected, count);
  assert.equal(stats.skipped + stats.flaky + stats.unexpected, 0);
}

test('review UI and API, adopt a fixture case, migrate login, execute and undo', t => {
  const { root, cli, pending, env } = sample(t);
  const draft = pending('automate', '--demo', '--project', 'api,chromium');
  const scripts = pending('resume', '--approve', draft, '--allow', 'run');
  assert.match(cli(0, 'resume', '--approve', scripts, '--allow', 'write'), /AU10/);
  standalone(root, env, 2);

  fs.appendFileSync(path.join(root, 'tests/api/login.spec.js'), `
test('LOGIN-API-02 accepts the sample account', async ({ request }) => {
  const response = await api(request).post('/session', { account: 'sample', code: 'demo-ok' });
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ message: 'Welcome' });
});
`);
  const unrelated = path.join(root, 'tests/api/session.spec.js');
  fs.writeFileSync(unrelated, session);
  const adopt = pending('adopt', '--allow', 'run');
  assert.match(cli(0, 'resume', '--approve', adopt, '--allow', 'write'), /AD04/);

  const before = fingerprint(root);
  const specs = ['api', 'ui'].map(layer => path.join(root, 'tests', layer, 'login.spec'));
  const originals = specs.map(file => fs.readFileSync(file + '.js'));
  const plan = pending(...migrate);
  const verified = pending('resume', '--approve', plan, '--allow', 'run');
  assert.notEqual(plan, verified);
  assert.equal(fingerprint(root), before, 'staging must leave the JS project unchanged');
  assert.match(cli(3, 'resume', '--approve', verified, '--allow', 'write'), /--allow remove/);
  assert.equal(fingerprint(root), before);
  const saved = cli(0, 'resume', '--approve', verified, '--allow', 'write,remove');
  assert.match(saved, /Type checking passed for tests\/api\/login.spec.ts, tests\/ui\/login.spec.ts/);
  assert.match(saved, /Full suite matched the JavaScript baseline/);
  assert.match(saved, /Feature converted/);
  for (const [index, file] of specs.entries()) {
    assert.ok(!fs.existsSync(file + '.js'));
    assert.deepEqual(fs.readFileSync(file + '.ts'), originals[index]);
  }
  assert.equal(fs.readFileSync(unrelated, 'utf8'), session);
  assert.match(cli(0, 'execute', '--allow', 'run'), /Passed \| 4 of 4/);
  standalone(root, env, 4);

  const undo = pending('undo');
  assert.match(cli(0, 'resume', '--approve', undo, '--allow', 'write,remove'), /Changes undone/);
  assert.equal(fingerprint(root), before);
  standalone(root, env, 4);
});

test('unrelated results and failed type checks cannot authorize a conversion', t => {
  const { root, cli, pending } = sample(t);
  fs.writeFileSync(path.join(root, 'tests/api/session.spec.js'), session);
  const ignored = path.join(root, 'login.spec.js');
  fs.writeFileSync(ignored, '// outside testDir');
  assert.match(cli(2, ...migrate), /No tests discovered in login\.spec\.js/);
  fs.unlinkSync(ignored);

  const login = path.join(root, 'tests/api/login.spec.js');
  fs.writeFileSync(login, session.replace('SESSION-API-01', 'LOGIN-API-01') +
    "\nlet value = 1; value = 'invalid TypeScript assignment';\n");
  const before = fingerprint(root);
  const plan = pending(...migrate);
  assert.match(cli(2, 'resume', '--approve', plan, '--allow', 'run'), /MG05.*Type checking failed/);
  assert.equal(fingerprint(root), before);
  assert.match(cli(2, 'resume', '--approve', plan, '--allow', 'run'), /CT03/);

  fs.writeFileSync(login, session.replace('SESSION-API-01', 'LOGIN-API-01'));
  fs.appendFileSync(path.join(root, 'playwright.config.js'),
    "\nmodule.exports.projects[0].testMatch = '**/api/*.spec.js';\n");
  const jsOnly = pending(...migrate);
  const unchanged = fingerprint(root);
  const output = cli(2, 'resume', '--approve', jsOnly, '--allow', 'run');
  assert.match(output, /No tests discovered in tests\/api\/login\.spec\.ts/);
  assert.equal(fingerprint(root), unchanged);
});

test('migration respects project tsconfig and keeps its temporary type-check config out of the real project', t => {
  const { root, cli, pending, env } = sample(t);
  // The complete suite in this disposable project is API-only, so no browser
  // installation is needed for this scenario.
  fs.appendFileSync(path.join(root, 'playwright.config.js'),
    "\nmodule.exports.projects = module.exports.projects.filter(p => p.name === 'api');\n");
  const login = path.join(root, 'tests/api/login.spec.js');
  const config = path.join(root, 'tsconfig.json');
  fs.writeFileSync(login, session.replace('SESSION-API-01', 'LOGIN-API-01') +
    "\nconst unused = 1;\n");
  const originalConfig = JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'CommonJS',
    moduleResolution: 'Node', skipLibCheck: true, noUnusedLocals: true, moduleDetection: 'force' } });
  fs.writeFileSync(config, originalConfig);
  const plan = pending(...migrate);
  const before = fingerprint(root);
  assert.match(cli(2, 'resume', '--approve', plan, '--allow', 'run'), /MG05.*Type checking failed using project tsconfig/);
  assert.equal(fingerprint(root), before);
  fs.writeFileSync(login, session.replace('SESSION-API-01', 'LOGIN-API-01'));
  const fresh = pending(...migrate);
  const final = pending('resume', '--approve', fresh, '--allow', 'run');
  assert.match(cli(0, 'resume', '--approve', final, '--allow', 'write,remove'), /Feature converted/);
  assert.ok(fs.existsSync(path.join(root, 'tests/api/login.spec.ts')));
  assert.equal(fs.readFileSync(config, 'utf8'), originalConfig);
  assert.ok(!fs.readdirSync(root).some(f => f.startsWith('.qa-migrate-')));
  standalone(root, env, 1);
});

test('author TypeScript API and UI drafts with criteria traceability and execute the approved API selection', t => {
  const { root, cli, env } = sample(t);
  const draft = cli(3, 'automate', '--demo', '--language', 'ts', '--project', 'api');
  assert.match(draft, /Supplied evidence/);
  assert.match(draft, /"criteriaIds"/);
  assert.match(draft, /CREATE tests\/api\/login.spec.ts/);
  const id = draft.match(/--approve ([a-f0-9]{24}) /)[1];
  const validation = cli(3, 'resume', '--approve', id, '--allow', 'run');
  assert.match(validation, /Supplied evidence/);
  assert.match(validation, /"criteriaIds"/);
  const final = validation.match(/--approve ([a-f0-9]{24}) /)[1];
  assert.match(cli(0, 'resume', '--approve', final, '--allow', 'write'), /Scripts approved/);
  assert.ok(fs.existsSync(path.join(root, 'tests/api/login.spec.ts')));
  assert.ok(!fs.existsSync(path.join(root, 'tests/api/login.spec.js')));
  assert.match(cli(0, 'execute', '--project', 'api', '--allow', 'run'), /Passed \| 1 of 1/);
  const direct = spawnSync(process.execPath, ['node_modules/playwright/cli.js', 'test', '--project=api'], {
    cwd: root, env: { ...process.env, ...env }, encoding: 'utf8', timeout: 90000
  });
  assert.equal(direct.status, 0, direct.stdout + direct.stderr);
  assert.match(direct.stdout, /1 passed/);
});
