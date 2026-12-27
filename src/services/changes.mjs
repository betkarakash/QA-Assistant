import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { check, say } from '../core/common.mjs';
import { getText, safePath, stat } from './project.mjs';
import { writeJSON } from './state.mjs';

export function change(ctx, name, after) {
  const before = getText(ctx.root, name);
  check(before !== after, 'CT01', 'Unchanged file ' + name);
  return { name, before, after };
}

// Keep full-width file IDs in memory for this save attempt only.
function identity(info) {
  return info && [info.dev, info.ino, info.birthtimeNs].join(':');
}

const inspect = file => fs.lstatSync(file, { bigint: true, throwIfNoEntry: false });

// Pin every ancestor, including existing folders and the project root. During
// recovery a missing or replaced directory must never be recreated or reused.
function directoriesFor(root, name, directories, verifyOnly = false) {
  const parts = name.split('/');
  for (let i = 0; i < parts.length; i++) {
    const relative = parts.slice(0, i).join('/');
    const dir = path.join(root, relative);
    const info = inspect(dir);
    const known = directories.get(relative);
    if (known || verifyOnly) {
      check(known && info?.isDirectory() && known.id === identity(info),
        'CT04', 'Directory changed. Kept ' + name);
      continue;
    }
    if (!info) fs.mkdirSync(dir);
    const current = info || inspect(dir);
    check(current?.isDirectory(), 'CT04', 'Expected a directory for ' + name);
    directories.set(relative, { id: identity(current), created: !info });
  }
}

export function put(root, item, { directories = new Map(), reverse = false, writtenId } = {}) {
  const before = reverse ? item.after : item.before;
  const after = reverse ? item.before : item.after;
  const file = safePath(root, item.name);
  check(getText(root, item.name) === before, 'CT04', 'Changed independently. Kept ' + item.name);
  function verifyLocation() {
    directoriesFor(root, item.name, directories, true);
    check(identity(inspect(file)) === writtenId, 'CT04', 'File replaced. Kept ' + item.name);
  }
  if (reverse) verifyLocation();
  else directoriesFor(root, item.name, directories);
  if (after === null) {
    fs.unlinkSync(file);
    return;
  }
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, after, { flag: 'wx', mode: stat(file)?.mode ?? 0o644 });
    const id = identity(inspect(tmp));
    if (reverse) verifyLocation();
    if (before === null) {
      // The destination must still be absent. A hard link publishes all bytes at once.
      fs.linkSync(tmp, file);
    } else {
      check(getText(root, item.name) === before, 'CT04', 'Changed during write. Kept ' + item.name);
      fs.renameSync(tmp, file);
    }
    return id;
  } finally {
    if (stat(tmp)) fs.unlinkSync(tmp);
  }
}

// Keep the old manifest until every approved byte has been verified on disk.
export function apply(ctx, plan, nextSettings) {
  if (plan.changes.length) {
    writeJSON(path.join(ctx.dir, 'backups', ctx.id + '.json'), { ...plan, prior: ctx.config });
  }
  const done = [];
  const directories = new Map();
  try {
    for (const change of plan.changes) {
      const writtenId = put(ctx.root, change, { directories });
      done.push({ change, writtenId });
    }
    for (const { change, writtenId } of done) {
      directoriesFor(ctx.root, change.name, directories, true);
      check(getText(ctx.root, change.name) === change.after &&
        identity(inspect(safePath(ctx.root, change.name))) === writtenId,
        'CT04', 'Write verification failed for ' + change.name);
    }
    const next = nextSettings();
    writeJSON(ctx.settings, next);
    ctx.config = next;
  } catch (cause) {
    const conflicts = [];
    for (const { change, writtenId } of done.reverse()) {
      try { put(ctx.root, change, { directories, reverse: true, writtenId }); }
      catch { conflicts.push(change.name); }
    }
    for (const [name, original] of [...directories].reverse()) {
      if (!original.created) continue;
      try {
        const dir = name ? safePath(ctx.root, name) : ctx.root;
        const current = inspect(dir);
        if (!current) continue;
        directoriesFor(ctx.root, name, directories, true);
        check(current.isDirectory() && identity(current) === original.id,
          'CT04', 'Directory replaced during rollback.');
        fs.rmdirSync(dir);
      } catch (e) {
        if (e.code !== 'ENOENT') conflicts.push(name || '.');
      }
    }
    say('CT04', conflicts.length ? 'Review unresolved paths ' + conflicts.join(', ') : 'Restored affected files.');
    throw cause;
  }
}
