import test from 'node:test';
import assert from 'node:assert/strict';
import { demoEvidence, loginCandidate } from '../../src/templates/login.mjs';
import { traceability } from '../../src/workflows/automate/traceability.mjs';
import { draftFiles } from '../../src/workflows/automate/draft.mjs';

test('traceability links exact evidence to stable case IDs and explicit gaps', () => {
  const proposal = loginCandidate();
  const extra = 'Account lockout must be defined before more tests can be planned.';
  proposal.criteria.push({ id: 'AC-02', evidence: extra });
  assert.throws(() => traceability(proposal, demoEvidence + '\n' + extra), { step: 'AU05', message: /coverage gap/ });
  proposal.gaps.push({ criterionId: 'AC-02', reason: 'Lockout duration unspecified' });
  const result = traceability(proposal, demoEvidence + '\n' + extra);
  assert.deepEqual(result.cases.map(c => c.criteriaIds), [['AC-01'], ['AC-01']]);
  assert.deepEqual(result.gaps, [{ criterionId: 'AC-02', reason: 'Lockout duration unspecified' }]);
});

test('invented criterion quotations, unknown links and duplicate IDs cannot enter review', () => {
  const proposal = loginCandidate();
  const invalid = [
    { ...proposal, criteria: [{ id: 'AC-01', evidence: 'Invented expected behavior' }] },
    { ...proposal, criteria: [...proposal.criteria, ...proposal.criteria] },
    { ...proposal, cases: [{ ...proposal.cases[0], criteriaIds: ['AC-99'] }] },
    { ...proposal, cases: [{ ...proposal.cases[0], criteriaIds: [] }] },
    { ...proposal, gaps: [{ criterionId: 'AC-99', reason: 'not in brief' }] }
  ];
  for (const candidate of invalid) assert.throws(() => traceability(candidate, demoEvidence));
});

test('TypeScript drafts validate only against the chosen language and safe target paths', () => {
  const proposal = loginCandidate('ts');
  assert.deepEqual(draftFiles('login', proposal, 'ts').map(s => s.name).sort(),
    ['tests/api/login.spec.ts', 'tests/ui/login.spec.ts']);
  assert.throws(() => draftFiles('login', proposal, 'js'), { step: 'AU05' });
});
