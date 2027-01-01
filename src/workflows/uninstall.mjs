import fs from 'node:fs';
import path from 'node:path';
import { check, error, pretty, say } from '../core/common.mjs';
import { confirm } from '../core/permissions.mjs';
import { projectInstallation } from '../services/installation.mjs';
import { identity, inspect, readJSON } from '../services/project.mjs';
import { withLock } from '../services/state.mjs';

// The archive contains local outcome/usage/review history records, never the
// target key, credential values, private model settings, source backups or
// pending proposal bodies. Fail closed rather than truncating history.
function history(ctx) {
  const projects = path.join(ctx.installation.state, 'projects');
  const result = [];
  let bytes = 0;
  if (!inspect(projects)) return result;
  check(inspect(projects).isDirectory(), 'CT04', 'Local state is linked or invalid. Removal blocked.');
  for (const key of fs.readdirSync(projects).sort()) {
    const dir = path.join(projects, key);
    check(/^[a-f0-9]{64}$/.test(key) && inspect(dir)?.isDirectory(), 'CT04', 'Unrecognized project state. Removal blocked.');
    // Our current project is already locked by withLock. Never delete another
    // active/interrupted workflow (including state retained from a moved root).
    if (dir !== ctx.dir) check(!['workflow.lock', 'recovery.lock', 'active-review.json'].some(name => inspect(path.join(dir, name))),
      'CT04', 'Another project has an active or interrupted workflow. Resolve it before removal.');
    const events = path.join(dir, 'history');
    const records = [];
    if (inspect(events)) {
      check(inspect(events).isDirectory(), 'CT04', 'Linked or invalid history. Removal blocked.');
      for (const file of fs.readdirSync(events).sort()) {
        const target = path.join(events, file), info = inspect(target);
        check(file.endsWith('.json') && info?.isFile() && info.size <= 32n * 1024n * 1024n,
          'CT04', 'Unexpected history file. Removal blocked; inspect the state folder.');
        bytes += Number(info.size);
        check(bytes <= 64 * 1024 * 1024, 'CT04', 'History exceeds the export limit. Removal blocked; preserve the state folder.');
        const event = readJSON(target, null);
        check(event && typeof event === 'object' && !Array.isArray(event) && identity(inspect(target)) === identity(info),
          'CT04', 'Invalid or changed history. Removal blocked.');
        records.push({ file, event });
      }
    }
    result.push({ projectKey: key, records });
  }
  return result;
}

function saveArchive(file, data) {
  const fd = fs.openSync(file, 'wx', 0o600);
  try {
    fs.writeFileSync(fd, pretty(data), { encoding: 'utf8' });
    fs.fsyncSync(fd);
  } catch (cause) {
    // Leave the possible incomplete file as evidence, but never delete the tool.
    throw error('CT04', 'History archive could not be completed. Installation preserved: ' + file);
  } finally { fs.closeSync(fd); }
}

export async function uninstall(ctx) {
  const install = ctx.installation;
  check(install, 'ST02', 'Uninstall only supports a recognized project-local QA-Assistant installation.');
  const archive = path.join(ctx.root, 'qa-assistant-history-' + ctx.id + '.json');
  say('CT04', 'PERMANENT REMOVAL:', install.prefix);
  say('CT04', 'Create history archive:', archive);
  say('CT04', 'The tool, local settings, backups and pending reviews will be permanently deleted. The framework stays in place.');
  say('CT04', 'The archive may contain internal test evidence and paths. Keep it private. Credential stores, target keys, backup source and pending review bodies are not collected; review the exported history for sensitive text.');
  if (ctx.flags['dry-run']) return say('RP01', 'Dry run. No files changed.');
  check(ctx.flags.confirm || await confirm(ctx, 'Permanently archive history and delete the QA-Assistant folder?'),
    'CT02', 'Removal not confirmed. No files changed.', 3);
  // Confirmation precedes the lock, so a declined request creates nothing.
  return withLock(ctx, () => {
    check(projectInstallation(ctx.root)?.id === install.id, 'CT03', 'Installation changed. Preview removal again.');
    const projects = history(ctx);
    saveArchive(archive, { version: 1, project: ctx.root, exportedAt: new Date().toISOString(),
      scope: 'All regular JSON workflow history records from this local installation; does not collect credential stores, target keys, backups or pending review bodies', projects });
    say('RP03', 'History archive saved:', archive);
    check(projectInstallation(ctx.root)?.id === install.id, 'CT03', 'Installation changed after export; removal blocked. Archive retained.');
    try { fs.rmSync(install.prefix, { recursive: true, force: false, maxRetries: 2, retryDelay: 100 }); }
    catch { throw error('CT04', 'History archive saved, but removal may be incomplete. Inspect the installation and archive before retrying.'); }
    check(!inspect(install.prefix), 'CT04', 'Removal incomplete. History archive retained.');
    ctx.uninstalled = true;
    say('CT04', 'QA-Assistant removed. Framework files preserved.');
  }, 'uninstall');
}
