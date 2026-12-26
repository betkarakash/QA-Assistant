import test from 'node:test';
import assert from 'node:assert/strict';
import { results, verdict, parity } from '../../src/services/verdict.mjs';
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
  const before = { status: 'Passed', selected: results(report([])).map(r => r.key) };
  const after = { status: 'Passed', selected: results(report([], 'ts')).map(r => r.key) };
  assert.ok(parity(before, after));
  assert.ok(!parity(before, { ...after, selected: [] }));
  assert.ok(!parity({ ...before, selected: [] }, { ...after, selected: [] }));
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
