import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from '../core/common.mjs';

// A project-local npm prefix is deliberately separate from the project's npm
// manifest and dependencies. Only the reserved root-level directory is special.
export const installationName = 'QA-Assistant';
export const isInstallationName = name => name.toLowerCase() === installationName.toLowerCase();
const stat = file => fs.lstatSync(file, { bigint: true, throwIfNoEntry: false });
const identity = info => info && [info.dev, info.ino, info.birthtimeNs].join(':');
const allowed = new Set(['package.json', 'package-lock.json', 'node_modules', 'state', '.gitignore']);
export const isHistoryArchive = name => /^qa-assistant-history-[a-f0-9-]{36}\.json$/i.test(name);
const collision = 'QA-Assistant is reserved for a dedicated local npm installation. Preserve or rename the existing folder; never overwrite it.';

function manifest(file) {
  const info = stat(file);
  check(info?.isFile() && info.size <= 1024n * 1024n, 'ST02', collision);
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch { check(false, 'ST02', collision); }
}

export function projectInstallation(root) {
  if (!stat(root)) return null;
  const names = fs.readdirSync(root).filter(isInstallationName);
  if (!names.length) return null;
  check(names.length === 1 && (names[0] === installationName || process.platform === 'win32'), 'ST02', collision);
  const name = names[0], prefix = path.join(root, name);
  const info = stat(prefix), deps = path.join(prefix, 'node_modules');
  const pkg = path.join(deps, 'qa-assistant');
  check(info?.isDirectory() && stat(deps)?.isDirectory() && stat(pkg)?.isDirectory() &&
    stat(path.join(pkg, 'bin'))?.isDirectory() && stat(path.join(pkg, 'bin', 'qa-init.mjs'))?.isFile(), 'ST02', collision);
  check(fs.readdirSync(prefix).every(entry => allowed.has(entry)), 'ST02', collision);
  const ignore = path.join(prefix, '.gitignore');
  check(!stat(ignore) || (stat(ignore).isFile() && stat(ignore).size <= 1024n && fs.readFileSync(ignore, 'utf8').trim() === '*'),
    'ST02', 'Use a dedicated installation with its private .gitignore containing only *.');
  const state = path.join(prefix, 'state');
  check(!stat(state) || stat(state).isDirectory(), 'ST02', 'Refusing linked or invalid local assistant state.');
  const host = manifest(path.join(prefix, 'package.json'));
  const installed = manifest(path.join(pkg, 'package.json'));
  check(host && Object.keys(host.dependencies || {}).length === 1 &&
    typeof host.dependencies?.['qa-assistant'] === 'string' && !Object.keys(host.devDependencies || {}).length &&
    installed?.name === 'qa-assistant' && installed.bin?.qa === './bin/qa-init.mjs', 'ST02', collision);
  check(identity(stat(prefix)) === identity(info), 'ST02', 'Local installation changed while being inspected. Retry.');
  return { name, prefix, state, id: identity(info) };
}

// Derive the default project from the running installed package, not from cwd
// or from arbitrary files in a user project. Source checkouts and other npm
// installation layouts continue to accept explicit project roots.
export function installedProjectRoot() {
  const pkg = path.dirname(fileURLToPath(new URL('../../package.json', import.meta.url)));
  const deps = path.dirname(pkg), prefix = path.dirname(deps);
  if (path.basename(pkg) !== 'qa-assistant' || path.basename(deps) !== 'node_modules' ||
      !isInstallationName(path.basename(prefix))) return undefined;
  const root = fs.realpathSync(path.dirname(prefix));
  const installation = projectInstallation(root);
  check(installation && fs.realpathSync(installation.prefix) === fs.realpathSync(prefix), 'ST01', collision);
  return root;
}

// Protect the prefix even in an existing Git project that has not yet added a
// root-level exclusion. This modifies only the dedicated installation, never
// the framework's Git files. It is not a remedy for already tracked secrets.
export function protectInstallation(installation) {
  if (!installation) return;
  const ignore = path.join(installation.prefix, '.gitignore');
  if (!stat(ignore)) {
    try { fs.writeFileSync(ignore, '*\n', { flag: 'wx', mode: 0o600 }); }
    catch (cause) { if (cause.code !== 'EEXIST') throw cause; }
  }
  check(stat(ignore)?.isFile() && stat(ignore).size <= 1024n && fs.readFileSync(ignore, 'utf8').trim() === '*',
    'ST02', 'Local installation ignore file changed. Inspect before saving private state.');
}
