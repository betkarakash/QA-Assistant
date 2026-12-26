import path from 'node:path';
import { slash } from '../core/common.mjs';

function state(test, attempts) {
  if (test.status === 'flaky' || (attempts.length > 1 && attempts.at(-1) === 'passed')) return 'flaky';
  if (test.status === 'unexpected' || attempts.some(s => s === 'failed' || s === 'timedOut')) return 'failed';
  return attempts.at(-1) || 'incomplete';
}

// Each row represents the same test across the JS and TS comparison runs.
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
      const location = source.replace(/\.(js|ts)$/, '.source');
      for (const test of spec.tests || []) {
        const attempts = test.results || [];
        const outcomes = attempts.map(r => r.status);
        const key = [test.projectName || '', location, ...titlePath, spec.title].join(' | ');
        rows.push({
          key, file: projectFile, state: state(test, outcomes), outcomes,
          title: spec.title, project: test.projectName, expected: test.expectedStatus,
          attempts: attempts.map(r => ({ status: r.status, startTime: r.startTime, duration: r.duration }))
        });
      }
    }
    for (const child of suite.suites || []) walk(child, titlePath);
  }
  walk(report);
  return rows.sort((a, b) => a.key.localeCompare(b.key));
}

export function verdict(actual, expected) {
  if (!expected.length || !actual.rows.length) return 'Incomplete';
  if (actual.rows.some(r => r.state === 'failed')) return 'Failed';
  const same = actual.rows.length === expected.length &&
    actual.rows.every((r, i) => r.key === expected[i].key && r.file === expected[i].file);
  if (actual.code !== 0 || actual.errors || !same) return 'Incomplete';
  if (actual.rows.some(r => r.state === 'flaky')) return 'Flaky';
  return actual.rows.every(r => r.state === 'passed') ? 'Passed' : 'Incomplete';
}

export const isPassing = result => result.status === 'Passed';
export function parity(before, after) {
  return isPassing(before) && isPassing(after) && before.selected.length > 0 &&
    JSON.stringify(before.selected) === JSON.stringify(after.selected);
}
