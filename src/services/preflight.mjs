import fs from 'node:fs';
import path from 'node:path';
import { check, digest, error } from '../core/common.mjs';
import { identity, inspect } from './project.mjs';

// Bootstrap uses local templates. Check the destination without creating probe
// files, installing tools, executing project code or contacting a model.
export function bootstrapPreflight(root, { preview = false } = {}) {
  const parent = path.dirname(root);
  let folder, container;
  try {
    container = inspect(parent);
    folder = inspect(root);
    check(container?.isDirectory(), 'ST02', 'Choose an existing parent folder.');
    check(!folder || folder.isDirectory(), 'BS01', 'Choose a real project folder.');
    check(!folder || fs.readdirSync(root).length === 0, 'BS01',
      'Choose a new or empty folder. Use inspect for an existing suite.');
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
  const destination = digest(JSON.stringify([identity(container), identity(folder) ?? null]));
  return { destination, existing: Boolean(folder), writable };
}
