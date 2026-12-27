import { Script } from 'node:vm';
import { scaffold } from '../templates/scaffold.mjs';
import { loginCandidate } from '../templates/login.mjs';
import { draftFiles } from '../workflows/automate/draft.mjs';
import { exactSelection, results, verdict, parity } from '../services/verdict.mjs';
import { check, say } from '../core/common.mjs';

function sampleReport(extension, attempts) {
  const file = 'login.spec.' + extension;
  const test = { projectName: 'chromium', status: 'expected', results: attempts.map(status => ({ status })) };
  return { suites: [{ title: file, file, specs: [{ title: 'LOGIN-UI-01', file, tests: [test] }] }] };
}

export function selfTest() {
  let count = 0;
  function assert(condition, label) {
    check(condition, 'ST02', 'Failed check. ' + label);
    count++;
  }
  const project = scaffold(true);
  const plan = loginCandidate();
  const specs = Object.fromEntries(draftFiles('login', plan).map(item => [item.name, item.after]));
  assert(JSON.parse(project['package.json']).private, 'Private scaffold');
  assert(project['pages/LoginPage.js'], 'Page Object Model');
  assert(!scaffold(false)['demo/server.js'], 'Sample is opt-in');
  for (const [filename, source] of Object.entries({ ...project, ...specs })) {
    if (filename.endsWith('.js')) {
      // Compile bundled templates without executing them.
      new Script(source, { filename });
      count++;
    }
  }
  const expected = results(sampleReport('js', []));
  const converted = results(sampleReport('ts', []));
  const after = results(sampleReport('ts', ['passed']));
  assert(expected[0].key === converted[0].key, 'Preserve logical ID');
  assert(exactSelection([expected[0].identity]) && !exactSelection([expected[0].key]), 'Require exact approvals');
  assert(verdict({ rows: after, code: 0 }, converted) === 'Passed', 'Complete pass');
  assert(verdict({ rows: after, code: 0 }, expected) === 'Incomplete', 'Changed file after discovery');
  assert(verdict({ rows: [], code: 0 }, expected) === 'Incomplete', 'Empty run');
  for (const [attempts, outcome] of [
    [['failed', 'passed'], 'Flaky'], [['failed'], 'Failed'], [['skipped'], 'Incomplete']
  ]) {
    const rows = results(sampleReport('js', attempts));
    assert(verdict({ rows, code: 0 }, expected) === outcome, outcome);
  }
  assert(!parity({ status: 'Passed', rows: expected }, { status: 'Passed', rows: [] }), 'Missing tests');
  let rejected = false;
  try {
    draftFiles('login', { ...plan, files: { '../other.js': 'bad' } });
  } catch (error) {
    rejected = error.step === 'AU05' || error.step === 'AU06';
  }
  assert(rejected, 'Reject unexpected files');
  say('ST02', count + ' built-in checks passed. Playwright was not invoked.');
}
