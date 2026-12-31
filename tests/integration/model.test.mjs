import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { workspace } from '../helpers.mjs';
import { modelCandidate, normalizeUsage } from '../../src/adapters/openai-compatible.mjs';
import { loginCandidate } from '../../src/templates/login.mjs';
import { run } from '../../src/core/orchestrator.mjs';

test('only the permitted text reaches the selected profile, with no silent provider fallback', async t => {
  const requests = [];
  const server = http.createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    requests.push({ url: request.url, payload: JSON.parse(body) });
    if (request.url.startsWith('/offline')) return response.writeHead(503).end();
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(loginCandidate()) } }] }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port;
  const ctx = {
    flags: { brief: 'Check the sample form' }, policies: { share: 'ask' }, decisions: [],
    config: { profiles: { offline: { url: url + '/offline', model: 'a' }, local: { url, model: 'b' } }, active: 'local' }
  };
  await assert.rejects(modelCandidate(ctx, 'login'), { step: 'CT02' });
  assert.equal(requests.length, 0);
  ctx.flags.allow = 'share';
  assert.deepEqual(await modelCandidate(ctx, 'login'), loginCandidate());
  assert.equal(requests[0].payload.model, 'b');
  assert.equal(requests[0].url, '/chat/completions');
  assert.deepEqual(Object.keys(requests[0].payload).sort(), ['messages', 'model']);
  ctx.config.active = 'offline';
  await assert.rejects(modelCandidate(ctx, 'login'), /HTTP 503/);
  assert.equal(requests.length, 2);
  assert.equal(requests[1].payload.model, 'a');
});

test('guided mode checks the same gates with a replacement model and a read-only dry run', async t => {
  const { root, home } = workspace(t);
  const prior = process.env.QA_HOME;
  process.env.QA_HOME = home;
  t.after(() => {
    if (prior === undefined) delete process.env.QA_HOME;
    else process.env.QA_HOME = prior;
  });
  let called = 0;
  const fake = { model: async ctx => { called++; const draft = loginCandidate();
    draft.criteria[0].evidence = ctx.flags.brief; return draft; } };
  const yes = { question: async () => 'yes' };
  const no = { question: async () => 'no' };
  await assert.rejects(run('bootstrap', { root, demo: true }, no), /Declined/);
  assert.ok(!fs.existsSync(root));
  await run('bootstrap', { root, demo: true }, yes);
  const flags = { root, feature: 'login', brief: 'Reject the sample code' };
  await run('automate', { ...flags, 'dry-run': true }, yes, fake);
  assert.equal(called, 0);
  await assert.rejects(run('automate', flags, no, fake), /Declined/);
  assert.equal(called, 1);
  assert.deepEqual(fs.readdirSync(root + '/tests/api'), ['.gitkeep']);
  const broken = { model: async () => ({}) };
  await assert.rejects(run('automate', flags, yes, broken), { step: 'AU04' });
});

test('switching model profiles leaves the second project and both test directories unchanged', t => {
  const a = workspace(t);
  const b = workspace(t, a.home);
  for (const { cli } of [a, b]) {
    cli(0, 'model', '--name', 'local', '--url', 'http://127.0.0.1:1234/v1', '--model', 'a', '--confirm');
  }
  a.cli(0, 'permissions', '--set', 'share=allow', '--confirm');
  a.cli(0, 'model', '--name', 'remote', '--url', 'https://example.com/v1', '--model', 'b', '--confirm');
  const first = a.cli(0, 'status');
  assert.match(first, /"profile": "remote"/);
  assert.match(first, /"share": "ask"/);
  assert.match(b.cli(0, 'status'), /"profile": "local"/);
  assert.ok(!fs.existsSync(a.root) && !fs.existsSync(b.root));
});

test('real model preflight rejects missing profiles, invalid model settings and unavailable credentials before sharing', async () => {
  const ctx = { flags: { brief: 'Check the sample form' }, policies: { share: 'deny' }, decisions: [],
    config: { profiles: {}, active: 'local' } };
  await assert.rejects(modelCandidate(ctx, 'login'), { step: 'AU01', message: /Choose a model profile/ });
  ctx.config.profiles.local = { url: 'http://127.0.0.1:1234/v1', model: ' ' };
  await assert.rejects(modelCandidate(ctx, 'login'), { step: 'AU01', message: /valid model name/ });
  ctx.config.profiles.local.model = 'a';
  ctx.config.profiles.local.keyEnv = 'invalid=key';
  await assert.rejects(modelCandidate(ctx, 'login'), { step: 'AU01', message: /valid environment variable name/ });
  const missing = 'QA_PREFLIGHT_MISSING_KEY_' + process.pid;
  ctx.config.profiles.local.keyEnv = missing;
  await assert.rejects(modelCandidate(ctx, 'login'), { step: 'AU01', message: /key environment variable is missing/ });
  assert.deepEqual(ctx.decisions, []);
});

test('model usage accepts only provider-reported safe integer counts', () => {
  assert.deepEqual(normalizeUsage({ prompt_tokens: 0, completion_tokens: 25, total_tokens: 25,
    arbitrary: 'private payload' }), { promptTokens: 0, completionTokens: 25, totalTokens: 25 });
  assert.equal(normalizeUsage({ prompt_tokens: '20', total_tokens: -1, completion_tokens: Infinity }), null);
  assert.equal(normalizeUsage(undefined), null);
});

test('model smoke check shares only synthetic evidence after permission and records numeric usage', async t => {
  const { root, home } = workspace(t);
  const old = process.env.QA_HOME;
  process.env.QA_HOME = home;
  t.after(() => { if (old === undefined) delete process.env.QA_HOME; else process.env.QA_HOME = old; });
  const requests = [];
  const server = http.createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    requests.push(JSON.parse(body));
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ usage: { prompt_tokens: 10, completion_tokens: 4, total_tokens: 14,
      private: 'do-not-retain' }, choices: [{ message: { content: JSON.stringify(loginCandidate()) } }] }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  await run('model', { root, name: 'local', url: 'http://127.0.0.1:' + server.address().port, model: 'test', confirm: true }, null);
  await run('model-check', { root, 'dry-run': true }, null);
  assert.equal(requests.length, 0);
  await assert.rejects(run('model-check', { root }, null), { step: 'CT02' });
  assert.equal(requests.length, 0);
  await run('model-check', { root, brief: 'do-not-send-project-brief', allow: 'share' }, null);
  assert.equal(requests.length, 1);
  const text = requests[0].messages[0].content;
  assert.match(text, /Synthetic check only/);
  assert.doesNotMatch(text, /do-not-send-project-brief/);
  assert.ok(!fs.existsSync(root));
  const history = fs.readdirSync(home, { recursive: true }).filter(f => f.includes('history') && f.endsWith('.json'));
  const records = history.map(file => JSON.parse(fs.readFileSync(path.join(home, file), 'utf8')));
  assert.deepEqual(records.find(record => record.status === 'Model usage').usage,
    { promptTokens: 10, completionTokens: 4, totalTokens: 14 });
  assert.ok(records.some(record => record.status === 'Model draft check passed'));
  assert.doesNotMatch(JSON.stringify(records), /do-not-retain|Synthetic check only|do-not-send-project-brief/);
});
