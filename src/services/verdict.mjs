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
        const identity = [project, projectFile, ...titlePath, spec.title];
        const key = JSON.stringify([project, location, ...titlePath, spec.title]);
        rows.push({
          identity, key, file: projectFile, state: state(test, outcomes), outcomes,
          title: spec.title, project: test.projectName, expected: test.expectedStatus,
          attempts: attempts.map(r => ({ status: r.status, startTime: r.startTime, duration: r.duration }))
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
