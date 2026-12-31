import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import fs from 'node:fs';
import { workspace } from '../helpers.mjs';
import { modelCandidate } from '../../src/adapters/openai-compatible.mjs';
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
  const fake = { model: async () => { called++; return loginCandidate(); } };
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
