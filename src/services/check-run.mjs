import { check, plain, say } from '../core/common.mjs';
import { fingerprint } from './project.mjs';
import { checkTarget, targetUnchanged } from './target.mjs';
import { exactSelection, verdict } from './verdict.mjs';

function matchesFilters(rows, options) {
  return rows.every(row => (!options.files || options.files.includes(row.file)) &&
    (!options.tag || row.tags?.includes(options.tag)) &&
    (!options.project || options.project.split(',').includes(row.project)) &&
    (!options.match || row.identity?.slice(2).join(' ').includes(options.match)));
}

// Validate every generated case in its own spec. If all projects were
// selected, require the case in every discovered project for its layer.
// A same-ID test in another file/project cannot substitute for it.
export function checkCaseTargets(rows, targets, step = 'AU08') {
  const claimed = new Set();
  for (const target of targets) {
    const fileRows = rows.filter(row => row.file === target.file);
    const layer = target.file.slice(0, target.file.lastIndexOf('/') + 1);
    const projects = target.projects.length ? target.projects :
      [...new Set(rows.filter(row => row.file.startsWith(layer)).map(row => row.project))];
    check(projects.length, step, 'Generated specification was not discovered: ' + target.file);
    for (const project of projects) {
      const matches = fileRows.filter(row => row.project === project &&
        row.title.split(/[^a-zA-Z0-9_-]/).includes(target.id));
      check(matches.length === 1, step, 'Missing or ambiguous generated case ' + target.id + ' in ' + target.file + ' (' + project + ').');
      check(!claimed.has(matches[0]), step, 'A single test cannot validate multiple generated cases in ' + target.file + ' (' + project + ').');
      claimed.add(matches[0]);
    }
  }
}

export function checkRun(ctx, root, options, approved) {
  const before = fingerprint(root);
  if (ctx.targetKey) checkTarget(ctx, root);
  const selection = ctx.runner(ctx, root, options, true);
  check(selection.code === 0 && selection.rows.length && !selection.errors,
    'EX02', 'Discovery failed or the selection matched no tests.');
  check(matchesFilters(selection.rows, options), 'EX02', 'Discovery returned tests outside the requested file, title, project or tag filter.');
  const selected = selection.rows.map(row => row.identity);
  check(exactSelection(selected), 'EX02', 'Discovery did not identify the exact test files.');
  for (const id of selected) console.log('  ' + plain(id.join(' | ')));
  const keys = selected.map(id => JSON.stringify(id));
  check(new Set(keys).size === selected.length, 'EX02', 'Ambiguous duplicate test identities.');
  if (options.requiredSpecs) {
    const discovered = new Set(selection.rows.map(row => row.file));
    for (const file of options.requiredSpecs) {
      check(discovered.has(file), 'EX02', 'No tests discovered in ' + file + '. Check the Playwright configuration.');
    }
  }
  if (approved) {
    const accepted = new Set(approved.map(id => JSON.stringify(id)));
    check(keys.every(key => accepted.has(key)), 'EX02', 'Selection exceeds the approved test scope. Review with Adopt.');
  }
  if (options.project) {
    for (const name of options.project.split(',')) {
      check(selection.rows.some(r => r.project === name), 'EX02', 'No tests matched ' + name);
    }
  }
  if (options.caseTargets) checkCaseTargets(selection.rows, options.caseTargets);
  for (const id of options.caseIds || []) {
    check(selection.rows.some(row => row.title.split(/[^a-zA-Z0-9_-]/).includes(id)),
      'AU08', 'Missing generated case in discovery. Check ' + id);
  }
  check(before === fingerprint(root), 'CT03', 'Project changed during discovery. Review again.');
  if (ctx.targetKey) checkTarget(ctx, root);
  const actual = ctx.runner(ctx, root, options, false);
  const scopeVerified = matchesFilters(actual.rows, options);
  const outcome = verdict(actual, selection.rows);
  const unchanged = before === fingerprint(root) && (!ctx.targetKey || targetUnchanged(ctx, root));
  const status = outcome === 'Failed' ? outcome : scopeVerified && unchanged ? outcome : 'Incomplete';
  if (!unchanged) say('CT03', 'Project or target changed during execution. Review required.');
  for (const row of actual.rows) say('EX04', row.state, row.identity.join(' | '),
    ...(row.failureHints?.length ? ['Hints: ' + row.failureHints.join(', ')] : []));
  say('EX05', status, '|', actual.rows.length, 'of', selected.length, 'results');
  return { ...actual, status, selected, scopeVerified, revision: before };
}
