import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { describeSelection, results, verdict, parity } from '../../src/services/verdict.mjs';
import { checkRun } from '../../src/services/check-run.mjs';
import { loginCandidate } from '../../src/templates/login.mjs';
import { draftFiles } from '../../src/workflows/automate/draft.mjs';
import { workspace } from '../helpers.mjs';

function report(statuses, ext = 'js') {
  const file = 'login.spec.' + ext;
  const runner = { projectName: 'api', status: 'expected', results: statuses.map(status => ({ status })) };
  return { suites: [{ title: file, file, specs: [{ file, title: 'LOGIN-API-10', tests: [runner] }] }] };
}

for (const [status, attempts] of [
  ['Passed', ['passed']], ['Failed', ['failed']], ['Incomplete', ['interrupted']],
  ['Incomplete', ['skipped']], ['Flaky', ['failed', 'passed']], ['Failed', ['timedOut']]
]) {
  test('normalizes ' + attempts.join(' then ') + ' as ' + status, () => {
    assert.equal(verdict({ rows: results(report(attempts)), code: 0 }, results(report([]))), status);
  });
}

test('empty, missing and nonzero runs cannot pass', () => {
  const rows = results(report(['passed']));
  for (const attempt of [{ rows: [] }, { rows, errors: 1 }, { rows, code: 1 }]) {
    assert.equal(verdict({ code: 0, ...attempt }, rows), 'Incomplete');
  }
  assert.equal(verdict({ rows, code: 0 }, [...rows, ...rows]), 'Incomplete');
});

test('migration compares stable identities, rejects missing cases and empty baselines', () => {
  const before = { status: 'Passed', rows: results(report([])) };
  const after = { status: 'Passed', rows: results(report([], 'ts')) };
  assert.ok(parity(before, after));
  assert.ok(!parity(before, { ...after, rows: [] }));
  assert.ok(!parity({ ...before, rows: [] }, { ...after, rows: [] }));
  const changed = report([], 'ts');
  changed.suites[0].specs[0].title = 'OTHER-CASE';
  assert.ok(!parity(before, { ...after, rows: results(changed) }));
});

test('migration preserves exact project files within each run and stable keys across runs', t => {
  const { root } = workspace(t);
  function rows(ext) {
    const source = report(['passed'], ext);
    source.config = { rootDir: path.join(root, 'tests', 'api') };
    return results(source, root);
  }
  const js = rows('js');
  const ts = rows('ts');
  assert.equal(js[0].file, 'tests/api/login.spec.js');
  assert.equal(ts[0].file, 'tests/api/login.spec.ts');
  assert.equal(js[0].key, ts[0].key);
  assert.notDeepEqual(js[0].identity, ts[0].identity);
  assert.equal(verdict({ rows: js, code: 0 }, ts), 'Incomplete');
});

test('only the approved path, extension, project and title hierarchy can launch', t => {
  const { root } = workspace(t);
  let runs = 0;
  let source = report(['passed']);
  const ctx = { runner: (_, __, options, list) => {
    if (!list) runs++;
    return { rows: results(source, root), code: 0 };
  } };
  source.config = { rootDir: path.join(root, 'tests', 'api') };
  source.suites[0].specs[0].title = 'login | LOGIN-API-10';
  const original = structuredClone(source);
  const { selected } = checkRun(ctx, root, {});
  assert.equal(describeSelection(selected), 'api | tests/api/login.spec.js | login | LOGIN-API-10');
  const approved = JSON.parse(JSON.stringify(selected));
  for (const change of [
    r => { r.suites[0].specs[0].file = 'login.spec.ts'; },
    r => { r.config.rootDir = path.join(root, 'other'); },
    r => { r.suites[0].specs[0].tests[0].projectName = 'other'; },
    r => {
      r.suites[0].specs[0].title = 'LOGIN-API-10';
      r.suites[0].title = 'login';
    }
  ]) {
    source = structuredClone(original);
    change(source);
    assert.throws(() => checkRun(ctx, root, {}, approved), { step: 'EX02', message: /exceeds the approved/ });
    assert.equal(runs, 1);
  }
  source = original;
  assert.equal(checkRun(ctx, root, {}, approved).status, 'Passed');
  assert.equal(runs, 2);
});

test('migration requires discovery of every selected file before running tests', t => {
  const { root } = workspace(t);
  for (const ext of ['js', 'ts']) {
    const file = 'login.spec.' + ext;
    const ctx = { runner: (_, __, options, list) => {
      assert.ok(list, 'must stop before running an unrelated or partial suite');
      return { rows: results(report([], ext)), code: 0 };
    } };
    assert.throws(() => checkRun(ctx, root, { requiredSpecs: [file, 'ui/' + file] }),
      { step: 'EX02', message: /No tests discovered in ui\/login/ });
  }
});

test('discovery refuses partial IDs and out-of-scope cases before launch', t => {
  const { root } = workspace(t);
  const ctx = { runner: (_, __, options, list) => {
    assert.ok(list, 'must not launch');
    return { rows: results(report([])), code: 0 };
  } };
  assert.throws(() => checkRun(ctx, root, { caseIds: ['LOGIN-API-1'] }), { step: 'AU08' });
  assert.throws(() => checkRun(ctx, root, {}, ['another case']), { step: 'EX02' });
  assert.throws(() => checkRun(ctx, root, { project: 'api,chromium' }), { step: 'EX02' });
});

test('invalid proposals cannot become reviewable drafts', () => {
  const proposal = loginCandidate();
  assert.equal(draftFiles('login', proposal).length, 2);
  const name = 'tests/api/login.spec.js';
  for (const change of [
    { cases: [...proposal.cases, proposal.cases[0]] },
    { files: { ...proposal.files, '../package.json': 'overwritten' } },
    { files: { ...proposal.files, [name]: proposal.files[name].replace('test(', 'test.skip(') } },
    { files: { ...proposal.files, [name]: '// LOGIN-API-01' } }
  ]) assert.throws(() => draftFiles('login', { ...proposal, ...change }));
});

test('discovery and actual run must honor exact file, project, title and tag filters', t => {
  const { root } = workspace(t);
  const spec = report(['passed']);
  spec.suites[0].specs[0].tags = ['smoke'];
  const rows = results(spec, root);
  const approved = rows.map(row => row.identity);
  let launched = 0;
  let changeTag = false;
  const ctx = { runner: (_, __, options, list) => {
    if (!list) launched++;
    return { rows: !list && changeTag ? rows.map(r => ({ ...r, tags: ['@other'] })) : rows, code: 0 };
  } };
  for (const options of [{ files: ['other.spec.js'] }, { tag: '@other' }, { project: 'other' }, { match: 'NO-SUCH' }]) {
    assert.throws(() => checkRun(ctx, root, options, approved), { step: 'EX02', message: /outside the requested/ });
  }
  assert.equal(launched, 0);
  assert.equal(checkRun(ctx, root, { files: ['login.spec.js'], tag: '@smoke', project: 'api', match: 'LOGIN-API-10' }, approved).status, 'Passed');
  changeTag = true;
  assert.equal(checkRun(ctx, root, { tag: '@smoke' }, approved).status, 'Incomplete');
});

test('failure evidence is categorical and never stores raw error or attachment paths', () => {
  const input = report(['failed']);
  const attempt = input.suites[0].specs[0].tests[0].results[0];
  attempt.error = { message: 'AssertionError: Expected: ok Received: SECRET_VALUE', stack: 'PRIVATE_STACK' };
  attempt.attachments = [{ path: '/private/trace.zip' }];
  const [row] = results(input);
  assert.deepEqual(row.failureHints, ['Assertion mismatch (QA triage)']);
  assert.equal(row.attempts[0].attachmentCount, 1);
  assert.doesNotMatch(JSON.stringify(row), /SECRET_VALUE|PRIVATE_STACK|private\/trace/);
  attempt.error.message = 'Error: ECONNREFUSED';
  assert.deepEqual(results(input)[0].failureHints, ['Environment/setup indicator']);
});
