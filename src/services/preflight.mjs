import fs from 'node:fs';
import path from 'node:path';
import { check, digest, error, say } from '../core/common.mjs';
import { identity, inspect } from './project.mjs';
import { projectInstallation } from './installation.mjs';

// Bootstrap uses local templates. Check the destination without creating probe
// files, installing tools, executing project code or contacting a model.
export function bootstrapPreflight(root, { preview = false } = {}) {
  const parent = path.dirname(root);
  let folder, container, installation;
  try {
    container = inspect(parent);
    folder = inspect(root);
    check(container?.isDirectory(), 'ST02', 'Choose an existing parent folder.');
    check(!folder || folder.isDirectory(), 'BS01', 'Choose a real project folder.');
    installation = folder ? projectInstallation(root) : null;
    check(!folder || fs.readdirSync(root).every(name => name === installation?.name), 'BS01',
      'Choose a new or empty folder (the dedicated QA-Assistant installation is allowed). Use inspect for an existing suite.');
  } catch (cause) {
    if (cause.step) throw cause;
    throw error('ST02', 'Cannot inspect the Bootstrap destination. Check the path and read access.');
  }

  const writeTarget = folder ? root : parent;
  let writable = true;
  try {
    fs.accessSync(writeTarget, fs.constants.W_OK | fs.constants.X_OK);
  } catch {
    writable = false;
    if (!preview) throw error('ST02', 'Check write access to ' + writeTarget + ' or choose another folder.');
  }

  // Empty folders all have the same content fingerprint. Bind the review to
  // the parent and to the folder itself, including whether it existed at all.
  const destination = digest(JSON.stringify([identity(container), identity(folder) ?? null,
    ...(installation ? [installation.name, installation.id] : [])]));
  return { destination, existing: Boolean(folder), installed: Boolean(installation), writable };
}

// Local tool checks only inspect readable files. Do not import project code,
// invoke npm, start browsers or contact the application during preflight.
function readableFile(file) {
  try {
    if (!fs.statSync(file).isFile()) return false;
    fs.accessSync(file, fs.constants.R_OK);
    return true;
  } catch {
    return false;
  }
}

export function playwrightTool(root) {
  const entry = ['@playwright/test/cli.js', 'playwright/cli.js']
    .map(file => path.join(root, 'node_modules', file)).find(readableFile);
  check(entry, 'ST02', 'Playwright CLI is missing or unreadable. Run npm install in the test project.');
  return entry;
}

export function typeScriptTools(root) {
  const entry = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
  check(readableFile(entry), 'ST02', 'TypeScript CLI is missing or unreadable. Run npm install -D typescript @types/node in the test project.');
  check(readableFile(path.join(root, 'node_modules', '@types', 'node', 'package.json')),
    'ST02', 'Node.js type declarations are missing or unreadable. Run npm install -D @types/node in the test project.');
  return entry;
}

export function selectionPreflight({ project = '', match = '', tag = '', files } = {}) {
  if (project) {
    const names = project.split(',');
    check(names.every(name => /^[\w .-]{1,80}$/.test(name) && name.trim() === name),
      'EX02', 'Use comma-separated Playwright project names without surrounding spaces, e.g. api,chromium.');
    check(new Set(names).size === names.length, 'EX02', 'Remove duplicate Playwright project names.');
  }
  check(match.length <= 120, 'EX02', 'Use a short literal test title or case ID (up to 120 characters).');
  check(!tag || /^@[A-Za-z0-9_-]{1,64}$/.test(tag), 'EX02', 'Use one exact @tag, for example @smoke.');
  if (files !== undefined) check(Array.isArray(files) && files.length > 0 && files.length <= 100 &&
    files.every(f => typeof f === 'string' && f.length > 0 && f.length <= 250 &&
      !f.startsWith('/') && !f.includes('\\') && !f.split('/').some(part => !part || ['.', '..'].includes(part))),
    'EX02', 'Use up to 100 exact project-relative test files.');
}

// Optional adapter-level prerequisite hooks keep alternate runners independent
// of Playwright's installation layout. A draft may be reviewed before installing
// tools, but approved validation or execution requires the tools at that point.
export function executionPreflight(ctx, root, options, { typecheck = false, advisory = false } = {}) {
  selectionPreflight(options);
  try {
    ctx.runner.preflight?.(root);
    if (typecheck) typeScriptTools(root);
  } catch (cause) {
    if (!advisory || cause.step !== 'ST02') throw cause;
    say('ST02', 'Draft only. Validation will require a prerequisite: ' + cause.message);
    return false;
  }
  if (ctx.runner.preflight || typecheck) {
    say('ST02', 'Local test tools found.' + (typecheck ? ' TypeScript and Node.js declarations found.' : '') +
      ' Browser, configuration and fixture checks require permitted project execution.');
  }
  return true;
}
