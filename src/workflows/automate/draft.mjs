import { check } from '../../core/common.mjs';

export function draftFiles(feature, proposal, language = 'js') {
  check(['js', 'ts'].includes(language), 'AU01', 'Use --language js or ts.');
  check(proposal && typeof proposal.summary === 'string' && proposal.summary.trim() &&
    Array.isArray(proposal.cases) && proposal.cases.length && proposal.files && typeof proposal.files === 'object',
    'AU04', 'Invalid feature brief or test plan.');
  const entries = Object.entries(proposal.files);
  check(entries.length > 0 && entries.length <= 2, 'AU06', 'Expected one or two spec files.');
  const ids = new Set();
  for (const item of proposal.cases) {
    check(typeof item?.id === 'string' && /^[A-Za-z0-9_-]{2,64}$/.test(item.id) && !ids.has(item.id) &&
      ['ui', 'api'].includes(item.layer) && typeof item.expect === 'string' && item.expect.trim(),
      'AU05', 'Every case needs a unique ID, a layer and an expected outcome.');
    const file = 'tests/' + item.layer + '/' + feature + '.spec.' + language;
    check(typeof proposal.files[file] === 'string' && proposal.files[file].includes(item.id),
      'AU05', 'Missing case in spec. Check ' + item.id);
    ids.add(item.id);
  }
  for (const [name, source] of entries) {
    check(proposal.cases.some(t => name === 'tests/' + t.layer + '/' + feature + '.spec.' + language) &&
      typeof source === 'string' && source.length < 65000 && /\bexpect\s*\(/.test(source) &&
      !/\b(?:test|describe)\s*\.\s*(?:skip|only|fixme)\b/.test(source) && !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(source),
      'AU06', 'Unexpected path, missing assertion or excluded test in proposal.');
  }
  return entries.map(([name, after]) => ({ name, after }));
}
