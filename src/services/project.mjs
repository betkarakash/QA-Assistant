import fs from 'node:fs';
import path from 'node:path';
import { check, error, digest } from '../core/common.mjs';
import { installedProjectRoot, isInstallationName, isHistoryArchive, projectInstallation } from './installation.mjs';

const ignored = new Set([
  '.git', 'node_modules', 'playwright-report', 'test-results', 'blob-report', '.cache',
  'coverage', 'dist', '.auth', '.env', '.qa-assistant', '.ssh', '.aws', '.azure', '.npm'
]);
const sensitive = /(^|\/)(\.env|\.npmrc|auth\.json|storage[-_.]?state|credentials?|secrets?)([./_-]|$)|\.(pem|key|pfx|p12|crt)$/i;
const invalid = /[:*?"<>|\\/\x00-\x1f]|[. ]$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

export function stat(file) {
  return fs.lstatSync(file, { throwIfNoEntry: false });
}

// Use full-width filesystem identifiers for review and rollback comparisons.
export const inspect = file => fs.lstatSync(file, { bigint: true, throwIfNoEntry: false });

export function identity(info) {
  return info && [info.dev, info.ino, info.birthtimeNs].join(':');
}

export function directory(input) {
  check(input && input.trim(), 'ST01', 'Choose a project folder.');
  const root = path.resolve(input);
  check(path.dirname(root) !== root && !invalid.test(path.basename(root)),
    'ST01', 'Choose a valid project folder below the drive root.');
  const info = stat(root);
  if (!info) {
    const parent = path.dirname(root);
    check(fs.existsSync(parent) && fs.statSync(parent).isDirectory(), 'ST01', 'Choose an existing parent folder.');
    return path.join(fs.realpathSync(parent), path.basename(root));
  }
  check(info.isDirectory() && !info.isSymbolicLink(), 'ST01', 'Select a real project directory.');
  return fs.realpathSync(root);
}

// A dedicated installed CLI owns exactly one project. An explicit --root can
// restate that root (e.g. a printed resume command), but cannot change it.
// Source checkouts and legacy non-local installs keep their explicit roots.
export function bindInstalledRoot(flags) {
  const root = installedProjectRoot();
  if (!root) return undefined;
  if (flags.root !== undefined) {
    const message = 'This QA-Assistant installation is bound to ' + root + '. Install it separately in any other project.';
    let requested;
    try { requested = directory(flags.root); }
    catch { check(false, 'ST01', message); }
    const compare = value => process.platform === 'win32' ? value.toLowerCase() : value;
    check(compare(requested) === compare(root), 'ST01', message);
  }
  flags.root = root;
  return root;
}

export function safePath(root, relative) {
  check(!stat(root)?.isSymbolicLink(), 'CT01', 'Refusing a linked project root.');
  const parts = relative.split('/');
  check(!isInstallationName(parts[0]) && !isHistoryArchive(parts[0]) && parts.every(p => p && !invalid.test(p) && !ignored.has(p.toLowerCase())) && !sensitive.test(relative),
    'CT01', 'Refused an unsafe or private project path.');
  let file = root;
  for (const part of parts) {
    file = path.join(file, part);
    check(!stat(file)?.isSymbolicLink(), 'CT01', 'Refusing a linked path in ' + relative);
  }
  return file;
}

export function files(root) {
  const found = [];
  let bytes = 0;
  let installation;
  function visit(sub, depth) {
    check(depth < 25, 'ST02', 'Directory nesting exceeds the inspection limit.');
    for (const entry of fs.readdirSync(path.join(root, sub), { withFileTypes: true })) {
      const rel = sub ? sub + '/' + entry.name : entry.name;
      if ((!sub && (installation?.name === entry.name || isHistoryArchive(entry.name))) || ignored.has(entry.name.toLowerCase()) || sensitive.test(rel)) continue;
      if (entry.isSymbolicLink()) throw error('ST02', 'Linked path needs review. Check ' + rel);
      if (entry.isDirectory()) visit(rel, depth + 1);
      else if (entry.isFile()) {
        bytes += fs.statSync(safePath(root, rel)).size;
        check(bytes <= 64 * 1024 * 1024 && found.length < 5000,
          'ST02', 'Select a smaller project (up to 64 MiB and 5000 files).');
        found.push(rel);
      }
    }
  }
  if (stat(root)) {
    check(directory(root) === root, 'ST02', 'Project location changed.');
    installation = projectInstallation(root);
    visit('', 0);
    check(projectInstallation(root)?.id === installation?.id, 'ST02', 'Local installation changed during inspection. Retry.');
  }
  return found.sort();
}

// Keep private dotenv inputs out of inventory, staging and ordinary revision
// evidence. Return only internal hashes for the keyed target fingerprint.
export function environmentInputs(root) {
  const found = [];
  let bytes = 0, entries = 0;
  const dotenv = /^\.env(?:[._-]|$)/i;
  let installation;
  function visit(sub, depth) {
    check(depth < 25, 'ST02', 'Directory nesting exceeds the target inspection limit.');
    const folder = path.join(root, sub);
    const folderInfo = inspect(folder);
    check(folderInfo?.isDirectory(), 'ST02', 'Target input directory changed or is linked.');
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      check(++entries <= 10000, 'ST02', 'Too many entries for target inspection. Select a smaller project.');
      const rel = sub ? sub + '/' + entry.name : entry.name;
      if (!sub && (installation?.name === entry.name || isHistoryArchive(entry.name))) continue;
      if (dotenv.test(entry.name)) {
        const file = path.join(root, rel);
        const before = inspect(file);
        check(before?.isFile(), 'ST02', 'A dotenv input is linked or not a regular file. Review the target configuration.');
        check(before.size <= 1024n * 1024n && found.length < 100,
          'ST02', 'Too many or oversized dotenv inputs. Review the target configuration.');
        const fd = fs.openSync(file, 'r');
        let data;
        try {
          const opened = fs.fstatSync(fd, { bigint: true });
          check(opened.isFile() && identity(opened) === identity(before) && opened.size === before.size,
            'ST02', 'Dotenv input changed while being opened.');
          // Read at most the previously checked size plus one byte.
          data = Buffer.alloc(Number(before.size) + 1);
          const count = fs.readSync(fd, data, 0, data.length, 0);
          data = data.subarray(0, count);
        } finally { fs.closeSync(fd); }
        const after = inspect(file);
        bytes += data.length;
        check(after && identity(before) === identity(after) && before.size === after.size &&
          before.mtimeNs === after.mtimeNs && before.ctimeNs === after.ctimeNs &&
          BigInt(data.length) === before.size && bytes <= 16 * 1024 * 1024,
          'ST02', 'Dotenv inputs changed or exceeded the target inspection limit. Retry after review.');
        found.push([rel, digest(data)]);
        continue;
      }
      if (ignored.has(entry.name.toLowerCase()) || sensitive.test(rel)) continue;
      // Never follow a linked directory to find dotenv files.
      if (entry.isDirectory()) visit(rel, depth + 1);
    }
    check(identity(inspect(folder)) === identity(folderInfo), 'ST02', 'Target input directory changed during inspection.');
  }
  if (stat(root)) {
    check(directory(root) === root, 'ST02', 'Project location changed.');
    installation = projectInstallation(root);
    visit('', 0);
    check(projectInstallation(root)?.id === installation?.id, 'ST02', 'Local installation changed during inspection. Retry.');
  }
  return found.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
}

export function fingerprint(root) {
  const hashes = files(root).map(file => [file, digest(fs.readFileSync(safePath(root, file)))]);
  return digest(JSON.stringify(hashes));
}

export function getText(root, rel) {
  const file = safePath(root, rel);
  const info = stat(file);
  if (!info) return null;
  check(info.isFile() && info.size <= 1024 * 1024, 'CT01', 'Use a text file under 1 MiB for ' + rel);
  const data = fs.readFileSync(file);
  const text = data.toString('utf8');
  check(!text.includes('\0') && Buffer.from(text).equals(data), 'CT01', 'Expected UTF-8 text in ' + rel);
  return text;
}

export function readJSON(file, fallback) {
  if (!stat(file)) return fallback;
  check(stat(file).isFile(), 'ST02', 'Choose a regular JSON file.');
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    throw error('ST02', 'Cannot read ' + path.basename(file) + '. Check permissions and JSON syntax.');
  }
}

export function inventory(root) {
  const all = files(root);
  const pkg = readJSON(safePath(root, 'package.json'), {});
  check(pkg && typeof pkg === 'object' && !Array.isArray(pkg), 'AD01', 'Invalid package.json.');
  const dependencies = { ...pkg.dependencies, ...pkg.devDependencies };
  return {
    package: pkg.name || '(unnamed)',
    runner: ['@playwright/test', 'playwright'].find(name => Object.hasOwn(dependencies, name)) || null,
    config: all.filter(file => /^playwright\.config\.[cm]?[jt]s$/.test(file)),
    specs: all.filter(file => /\.(spec|test)\.[cm]?[jt]s$/.test(file)),
    support: all.filter(file => /(?:^|\/)(?:fixtures?|pages?|helpers?|utils?|api)\//i.test(file)),
    module: pkg.type === 'module' ? 'ES modules' : 'CommonJS',
    scripts: Object.keys(pkg.scripts || {})
  };
}
