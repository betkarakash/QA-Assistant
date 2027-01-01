import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { workspace } from '../helpers.mjs';
import { run } from '../../src/core/orchestrator.mjs';
import { customizeScaffold } from '../../src/templates/scaffold.mjs';

const profile = { projectName: 'account-api-checks', description: 'Account API checks', projects: ['api', 'firefox'] };

test('AI scaffold profile permits only supported declarative selections, not code or paths', () => {
  const result = customizeScaffold(profile);
  const pkg = JSON.parse(result['package.json']);
  assert.equal(pkg.name, profile.projectName);
  assert.equal(pkg.description, profile.description);
  assert.deepEqual(pkg.devDependencies, { playwright: '^1.62.1' });
  const module = { exports: null };
  runInNewContext(result['playwright.config.js'], { module, process: { env: {} }, require: () => ({ defineConfig: value => value }) });
  assert.equal(JSON.stringify(module.exports.projects.map(p => p.name)), JSON.stringify(profile.projects));
  for (const bad of [null, undefined, { ...profile, files: { '../bad.js': 'bad' } }, { ...profile, projectName: '../bad' },
    { ...profile, projects: ['selenium'] }, { ...profile, projects: [] }, { ...profile, projects: ['api', 'api'] },
    { ...profile, description: 'new\nline' }]) assert.throws(() => customizeScaffold(bad), { step: 'BS02' });
});

test('AI Bootstrap shares only the explicit brief, reviews a deterministic scaffold, and never falls back', async t => {
  const { root, home } = workspace(t);
  const originalHome = process.env.QA_HOME;
  process.env.QA_HOME = home;
  t.after(() => { if (originalHome === undefined) delete process.env.QA_HOME; else process.env.QA_HOME = originalHome; });
  let proposal = profile, requests = [];
  const server = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    requests.push(JSON.parse(body));
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ usage: { total_tokens: 23 }, choices: [{ message: { content: JSON.stringify(proposal) } }] }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  await run('model', { root, name: 'test', url: 'http://127.0.0.1:' + server.address().port, model: 'mock', confirm: true }, null);
  const flags = { root, ai: true, brief: 'Customize a Playwright project for accounts API and Firefox UI.' };
  await run('bootstrap', { ...flags, 'dry-run': true }, null);
  assert.equal(requests.length, 0);
  assert.ok(!fs.existsSync(root));
  await assert.rejects(run('bootstrap', flags, null), { step: 'CT02' });
  assert.equal(requests.length, 0);
  const no = { question: async () => 'no' };
  await assert.rejects(run('bootstrap', { ...flags, allow: 'share' }, no), /Declined/);
  assert.equal(requests.length, 1);
  assert.ok(!fs.existsSync(root));
  assert.ok(requests[0].messages[0].content.includes(flags.brief));
  assert.doesNotMatch(requests[0].messages[0].content, /qa-test-|target-key/);
  proposal = { ...profile, files: { 'unknown.js': 'candidate code' } };
  const yes = { question: async () => 'yes' };
  await assert.rejects(run('bootstrap', { ...flags, allow: 'share,write' }, yes), { step: 'BS02' });
  assert.ok(!fs.existsSync(root));
  proposal = 'not-a-profile';
  await assert.rejects(run('bootstrap', { ...flags, allow: 'share,write' }, yes), { step: 'BS02' });
  assert.ok(!fs.existsSync(root));
  proposal = profile;
  await run('bootstrap', { ...flags, allow: 'share,write' }, yes);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'package.json'))).name, profile.projectName);
  assert.match(fs.readFileSync(path.join(root, 'playwright.config.js'), 'utf8'), /\["api","firefox"\]\.includes/);
  assert.ok(!fs.existsSync(path.join(root, 'node_modules')));
  assert.equal(requests.length, 4);
  const logs = fs.readdirSync(home, { recursive: true }).filter(f => f.includes('history') && f.endsWith('.json'));
  const records = logs.map(f => JSON.parse(fs.readFileSync(path.join(home, f), 'utf8')));
  assert.ok(records.some(r => r.status === 'Model usage' && r.step === 'BS02' && r.usage.totalTokens === 23));
});
