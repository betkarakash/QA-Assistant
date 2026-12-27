import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { check, error, say } from '../core/common.mjs';
import { results } from '../services/verdict.mjs';

export function child(ctx, root, entry, args) {
  check(fs.existsSync(entry), 'ST02', 'Missing project tool. Install project dependencies first.');
  const env = { ...process.env };
  const hidden = new Set(ctx.protectedKeys.map(key => key.toUpperCase()));
  for (const key of Object.keys(env)) {
    if (/^PLAYWRIGHT_JSON_|^PW_TEST_REPORTER|^QA_HOME$/i.test(key) || hidden.has(key.toUpperCase())) delete env[key];
  }
  const result = spawnSync(process.execPath, [entry, ...args], {
    cwd: root, env, encoding: 'utf8', shell: false, windowsHide: true,
    timeout: 240000, maxBuffer: 32 * 1024 * 1024
  });
  if (result.error) throw error('EX04', 'Runner could not finish (' + result.error.code + ').');
  return result;
}

export function playwright(ctx, root, options, list = false) {
  const cli = ['@playwright/test/cli.js', 'playwright/cli.js']
    .map(f => path.join(root, 'node_modules', f)).find(f => fs.existsSync(f));
  check(cli, 'ST02', 'Install Playwright locally in the test project with npm install.');
  const args = ['test', '--reporter=json', '--workers=1'];
  if (list) args.push('--list');
  if (options.project) {
    for (const name of options.project.split(',')) {
      check(/^[\w .-]{1,80}$/.test(name), 'EX02', 'Invalid Playwright project name.');
      args.push('--project=' + name);
    }
  }
  if (options.match) {
    check(options.match.length <= 120, 'EX02', 'Use a short literal test title or case ID.');
    args.push('--grep=' + options.match.replace(/[.*+?^$()|[\]\\]/g, '\\$&'));
  }
  say(list ? 'EX02' : 'EX03', args.join(' '));
  const output = child(ctx, root, cli, args);
  let report;
  try { report = JSON.parse(output.stdout); } catch {
    throw error('EX04', 'Missing JSON report (exit ' + output.status + '). Check the project runner and configuration.');
  }
  return { rows: results(report, root), code: output.status, errors: report.errors?.length || 0 };
}
