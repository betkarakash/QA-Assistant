import path from 'node:path';
import { files, getText, safePath, stat } from './project.mjs';

const source = /\.[cm]?[jt]sx?$/i;
const extensions = ['.js', '.ts', '.mjs', '.cjs', '.mts', '.cts', '.jsx', '.tsx'];
const maximumFiles = 500;
const maximumBytes = 8 * 1024 * 1024;

// A deliberately conservative static scanner, not a JavaScript/TypeScript
// parser. Skip ordinary strings and comments when looking for import tokens;
// template expressions, aliases, reexports and runtime config need QA review.
function tokens(text) {
  const result = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (text.startsWith('//', i)) {
      const end = text.indexOf('\n', i + 2);
      i = end < 0 ? text.length : end + 1; continue;
    }
    if (text.startsWith('/*', i)) {
      const end = text.indexOf('*/', i + 2);
      i = end < 0 ? text.length : end + 2; continue;
    }
    if (["'", '"', '`'].includes(ch)) {
      const start = ++i;
      let escaped = false;
      while (i < text.length && text[i] !== ch) {
        if (text[i] === '\\') { escaped = true; i += 2; }
        else i++;
      }
      result.push({ kind: ch === '`' || escaped ? 'unknown' : 'literal', value: text.slice(start, i) });
      i++;
      continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      const start = i++;
      while (i < text.length && /[\w$]/.test(text[i])) i++;
      result.push({ kind: 'word', value: text.slice(start, i) });
      continue;
    }
    result.push({ kind: 'symbol', value: ch });
    i++;
  }
  return result;
}

function resolveLocal(file, requested, known) {
  const rel = path.posix.normalize(path.posix.join(path.posix.dirname(file), requested));
  if (rel === '..' || rel.startsWith('../') || path.posix.isAbsolute(rel)) return null;
  const candidates = [rel, ...extensions.map(ext => rel + ext),
    ...extensions.map(ext => path.posix.join(rel, 'index' + ext))].filter(p => known.has(p));
  // Ambiguous extensionless imports are hints, not verified resolutions.
  return candidates.length === 1 ? candidates[0] : null;
}

function inspectSource(file, text, known) {
  const ts = tokens(text);
  const local = new Set();
  let unresolvedRelative = 0, externalOrAlias = 0, dynamic = 0;
  let extendsTest = false, workerScopeHints = 0, testScopeHints = 0;
  const word = (i, value) => ts[i]?.kind === 'word' && ts[i].value === value;
  const symbol = (i, value) => ts[i]?.kind === 'symbol' && ts[i].value === value;
  function reference(token) {
    if (token?.kind !== 'literal') { dynamic++; return; }
    if (!/^\.\.?\//.test(token.value)) { externalOrAlias++; return; }
    const resolved = resolveLocal(file, token.value, known);
    if (resolved) local.add(resolved);
    else unresolvedRelative++;
  }
  for (let i = 0; i < ts.length; i++) {
    if ((word(i, 'require') || word(i, 'import')) && symbol(i + 1, '(') && !symbol(i - 1, '.')) {
      reference(symbol(i + 3, ')') ? ts[i + 2] : null);
    } else if ((word(i, 'import') || word(i, 'export')) && !symbol(i - 1, '.')) {
      if (word(i, 'import') && ts[i + 1]?.kind === 'literal') reference(ts[i + 1]);
      else {
        for (let j = i + 1; j < Math.min(ts.length, i + 100); j++) {
          if (symbol(j, ';') || word(j, 'import') || word(j, 'export')) break;
          if (word(j, 'from') && ts[j + 1]?.kind === 'literal') { reference(ts[j + 1]); break; }
        }
      }
    }
    if (symbol(i, '.') && word(i + 1, 'extend') && (symbol(i + 2, '(') || symbol(i + 2, '<'))) extendsTest = true;
    if ((word(i, 'scope') || (ts[i]?.kind === 'literal' && ts[i].value === 'scope')) &&
        symbol(i + 1, ':') && ts[i + 2]?.kind === 'literal') {
      if (ts[i + 2].value === 'worker') workerScopeHints++;
      if (ts[i + 2].value === 'test') testScopeHints++;
    }
  }
  return { localImports: [...local].sort(), unresolvedRelative, externalOrAlias, dynamic,
    extendsTestHint: extendsTest, workerScopeHints, testScopeHints };
}

function role(file, inventory) {
  if (inventory.config.includes(file)) return 'configuration';
  if (inventory.specs.includes(file)) return 'spec';
  if (/(?:^|\/)fixtures?\//i.test(file)) return 'fixture';
  if (/(?:^|\/)pages?\//i.test(file)) return 'page object';
  if (/(?:^|\/)(?:helpers?|utils?|api)\//i.test(file)) return 'helper';
  return 'module';
}

export function mapConventions(root, inventory) {
  const known = new Set(files(root).filter(file => source.test(file) || file.endsWith('.json')));
  const specs = new Set(inventory.specs);
  const candidates = [...new Set([...inventory.config, ...inventory.specs, ...inventory.support,
    ...known])].filter(file => source.test(file));
  const modules = {};
  let bytes = 0, omitted = 0;
  for (const file of candidates) {
    const size = stat(safePath(root, file))?.size;
    if (size === undefined || size > 1024 * 1024 || bytes + size > maximumBytes ||
        Object.keys(modules).length >= maximumFiles) { omitted++; continue; }
    let text;
    try { text = getText(root, file); }
    catch { omitted++; continue; }
    if (text === null) { omitted++; continue; }
    bytes += size;
    modules[file] = { role: role(file, inventory), ...inspectSource(file, text, known) };
  }
  const callers = new Map();
  for (const [file, data] of Object.entries(modules)) for (const dep of data.localImports) {
    if (!callers.has(dep)) callers.set(dep, []);
    callers.get(dep).push(file);
  }
  function impacted(start) {
    const seen = new Set([start]), queue = [start], found = new Set();
    for (let i = 0; i < queue.length; i++) {
      for (const caller of callers.get(queue[i]) || []) {
        if (seen.has(caller)) continue;
        seen.add(caller); queue.push(caller);
        if (specs.has(caller)) found.add(caller);
      }
    }
    return [...found].sort();
  }
  const shared = [...callers].filter(([file]) => !specs.has(file)).map(([file, from]) => ({
    file, role: role(file, inventory), directCallers: [...from].sort(), impactedSpecs: impacted(file)
  })).sort((a, b) => a.file.localeCompare(b.file));
  return {
    version: 1, kind: 'static hints', scanned: Object.keys(modules).length, omitted,
    limitation: 'Hints only: validate aliases, dynamic imports, actual fixture ownership, configuration and worker lifetimes with QA. This map does not authorize edits.',
    modules, shared
  };
}
