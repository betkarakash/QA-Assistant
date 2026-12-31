import { check, digest } from '../../core/common.mjs';

const idPattern = /^[A-Za-z0-9_-]{2,64}$/;

// This verifies literal source attribution and coverage links, not whether
// the model has fully understood the brief. Human QA still reviews all claims.
export function traceability(proposal, evidence) {
  check(typeof evidence === 'string' && evidence.trim(), 'AU04', 'Missing requirement evidence.');
  check(Array.isArray(proposal?.criteria) && proposal.criteria.length > 0 && proposal.criteria.length <= 50,
    'AU04', 'A draft must identify acceptance criteria from supplied evidence.');
  const criteria = new Map();
  for (const item of proposal.criteria) {
    check(typeof item?.id === 'string' && idPattern.test(item.id) && !criteria.has(item.id) &&
      typeof item.evidence === 'string' && item.evidence.trim().length > 5 && item.evidence.length <= 2000 &&
      evidence.includes(item.evidence), 'AU04', 'Each criterion needs a unique ID and exact quoted requirement evidence.');
    criteria.set(item.id, { id: item.id, evidence: item.evidence });
  }
  check(Array.isArray(proposal.cases) && proposal.cases.length > 0 && proposal.cases.length <= 200,
    'AU05', 'Expected one to 200 planned cases.');
  const covered = new Set();
  for (const item of proposal.cases) {
    check(Array.isArray(item?.criteriaIds) && item.criteriaIds.length > 0 &&
      new Set(item.criteriaIds).size === item.criteriaIds.length && item.criteriaIds.every(id => criteria.has(id)),
      'AU05', 'Every case must map to valid, unique criterion IDs.');
    for (const id of item.criteriaIds) covered.add(id);
  }
  const gaps = proposal.gaps ?? [];
  check(Array.isArray(gaps) && gaps.length <= criteria.size, 'AU05', 'Coverage gaps must be a list of criterion IDs and reasons.');
  const gapIds = new Set();
  const cleanGaps = gaps.map(gap => {
    check(criteria.has(gap?.criterionId) && !gapIds.has(gap.criterionId) &&
      typeof gap.reason === 'string' && gap.reason.trim() && gap.reason.length <= 500,
      'AU05', 'Every coverage gap needs an existing criterion ID and a reason.');
    gapIds.add(gap.criterionId);
    return { criterionId: gap.criterionId, reason: gap.reason };
  });
  check([...criteria.keys()].every(id => covered.has(id) || gapIds.has(id)), 'AU05',
    'Each extracted criterion needs a planned case or an explicit coverage gap.');
  return { version: 1, evidenceDigest: digest(evidence), criteria: [...criteria.values()], gaps: cleanGaps,
    cases: proposal.cases.map(({ id, criteriaIds }) => ({ id, criteriaIds: [...criteriaIds] })) };
}
