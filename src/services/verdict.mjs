import path from 'node:path';
import { slash } from '../core/common.mjs';

function state(test, attempts) {
  if (test.status === 'flaky' || (attempts.length > 1 && attempts.at(-1) === 'passed')) return 'flaky';
  if (test.status === 'unexpected' || attempts.some(s => s === 'failed' || s === 'timedOut')) return 'failed';
  return attempts.at(-1) || 'incomplete';
}

// Keep the project, exact file and nested titles as separate fields. A title
// containing the display separator must not change the identity of a test.
export function exactSelection(selected) {
  return Array.isArray(selected) && selected.length > 0 && selected.every(id =>
    Array.isArray(id) && id.length >= 3 && id.every(part => typeof part === 'string') && id[1].length > 0);
}

export function describeSelection(selected) {
  return selected.map(id => id.join(' | ')).join('\n');
}

// Categorize only recognizable evidence; never copy error messages, stacks,
// screenshots, traces or attachment paths into local assistant history.
function failureHint(attempt) {
  if (attempt.status === 'passed') return null;
  if (attempt.status === 'skipped' || attempt.status === 'interrupted') return 'Incomplete attempt';
  if (attempt.status === 'timedOut') return 'Timeout indicator';
  const errors = [...(Array.isArray(attempt.errors) ? attempt.errors : []), attempt.error].filter(Boolean);
  const message = errors.map(e => typeof e.message === 'string' ? e.message : '').join(' ').slice(0, 16000);
  if (/ECONNREFUSED|ENOTFOUND|net::ERR_|executable doesn.t exist|browserType\.launch/i.test(message)) return 'Environment/setup indicator';
  if (/missing test data|test data (?:missing|unavailable)/i.test(message)) return 'Data/setup indicator';
  if (/AssertionError|expect\(|Expected:|Received:/i.test(message)) return 'Assertion mismatch (QA triage)';
  if (/TypeError|ReferenceError|SyntaxError/i.test(message)) return 'Test/fixture code indicator';
  return 'Unknown failure (QA triage)';
}

export function results(report, root) {
  const rows = [];
  function walk(suite, parent = []) {
    const file = slash(suite.file || '');
    const isFile = file && (file === slash(suite.title || '') || file.endsWith('/' + suite.title));
    const titlePath = suite.title && !isFile ? parent.concat(suite.title) : parent;
    for (const spec of suite.specs || []) {
      // Playwright reports files relative to its test directory. Keep the exact
      // project path for discovery checks and the stable key for JS/TS parity.
      const source = slash(spec.file || file);
      const projectFile = root && source
        ? slash(path.relative(root, path.resolve(root, report.config?.rootDir || '.', source)))
        : source;
      const location = projectFile.replace(/\.(js|ts)$/, '.source');
      for (const test of spec.tests || []) {
        const attempts = test.results || [];
        const outcomes = attempts.map(r => r.status);
        const project = test.projectName || '';
        const tags = (Array.isArray(spec.tags) ? spec.tags : [])
          .filter(tag => typeof tag === 'string' && /^@?[A-Za-z0-9_-]{1,64}$/.test(tag))
          .map(tag => tag.startsWith('@') ? tag : '@' + tag);
        const failureHints = [...new Set(attempts.map(failureHint).filter(Boolean))];
        const identity = [project, projectFile, ...titlePath, spec.title];
        const key = JSON.stringify([project, location, ...titlePath, spec.title]);
        rows.push({
          identity, key, file: projectFile, state: state(test, outcomes), outcomes, tags, failureHints,
          title: spec.title, project: test.projectName, expected: test.expectedStatus,
          attempts: attempts.map(r => ({ status: r.status, startTime: r.startTime, duration: r.duration,
            hint: failureHint(r), attachmentCount: Array.isArray(r.attachments) ? r.attachments.length : 0 }))
        });
      }
    }
    for (const child of suite.suites || []) walk(child, titlePath);
  }
  walk(report);
  return rows.sort((a, b) => JSON.stringify(a.identity).localeCompare(JSON.stringify(b.identity)));
}

export function verdict(actual, expected) {
  if (!expected.length || !actual.rows.length) return 'Incomplete';
  if (actual.rows.some(r => r.state === 'failed')) return 'Failed';
  const same = actual.rows.length === expected.length &&
    actual.rows.every((r, i) => r.file === expected[i].file &&
      JSON.stringify(r.identity) === JSON.stringify(expected[i].identity));
  if (actual.code !== 0 || actual.errors || !same) return 'Incomplete';
  if (actual.rows.some(r => r.state === 'flaky')) return 'Flaky';
  return actual.rows.every(r => r.state === 'passed') ? 'Passed' : 'Incomplete';
}

export const isPassing = result => result.status === 'Passed';
export function parity(before, after) {
  // MG05 alone may compare the same test across different source extensions.
  const keys = result => result.rows.map(row => row.key).sort();
  return isPassing(before) && isPassing(after) && before.rows.length > 0 &&
    JSON.stringify(keys(before)) === JSON.stringify(keys(after));
}
