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

// Record only successful creations. On Windows recursive mkdir can return a
// namespaced path that doesn't compare equal to the ordinary project path.
function prepareDirectories(root, name, createdDirs) {
  const parts = name.split('/');
  for (let i = 0; i < parts.length; i++) {
    const relative = parts.slice(0, i).join('/');
    const dir = path.join(root, relative);
    const info = stat(dir);
    if (info) {
      check(info.isDirectory(), 'CT04', 'Expected a directory for ' + name);
      continue;
    }
    fs.mkdirSync(dir);
    createdDirs.set(relative, stat(dir));
  }
}

export function put(root, item, reverse = false, createdDirs = new Map()) {
  const before = reverse ? item.after : item.before;
  const after = reverse ? item.before : item.after;
  const file = safePath(root, item.name);
  check(getText(root, item.name) === before, 'CT04', 'Changed independently. Kept ' + item.name);
  if (after === null) {
    fs.unlinkSync(file);
    return;
  }
  prepareDirectories(root, item.name, createdDirs);
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, after, { flag: 'wx', mode: stat(file)?.mode ?? 0o644 });
    if (before === null) {
      // The destination must still be absent. A hard link publishes all bytes at once.
      fs.linkSync(tmp, file);
    } else {
      check(getText(root, item.name) === before, 'CT04', 'Changed during write. Kept ' + item.name);
      fs.renameSync(tmp, file);
    }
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
  const createdDirs = new Map();
  try {
    for (const change of plan.changes) {
      put(ctx.root, change, false, createdDirs);
      done.push(change);
    }
    for (const change of done) {
      check(getText(ctx.root, change.name) === change.after, 'CT04', 'Write verification failed for ' + change.name);
    }
    const next = nextSettings();
    writeJSON(ctx.settings, next);
    ctx.config = next;
  } catch (cause) {
    const conflicts = [];
    for (const change of done.reverse()) {
      try { put(ctx.root, change, true); } catch { conflicts.push(change.name); }
    }
    for (const [name, original] of [...createdDirs].reverse()) {
      try {
        const dir = name ? safePath(ctx.root, name) : ctx.root;
        const current = stat(dir);
        if (!current) continue;
        check(current.isDirectory() && current.dev === original.dev && current.ino === original.ino,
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
