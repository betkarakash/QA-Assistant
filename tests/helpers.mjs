import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const entry = fileURLToPath(new URL('../bin/qa-init.mjs', import.meta.url));
const require = createRequire(import.meta.url);

export function copyPlaywright(root, extra = []) {
  for (const pkg of ['playwright', 'playwright-core', ...extra]) {
    const src = path.dirname(require.resolve(pkg + '/package.json'));
    fs.cpSync(src, path.join(root, 'node_modules', pkg), { recursive: true });
  }
}

export function workspace(t, sharedHome) {
  const env = { QA_BASE_URL: '', QA_CHANNEL: '' };
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-test-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const home = sharedHome || path.join(base, 'private');
  const root = path.join(base, 'QA sample');
  function cli(exitCode, ...args) {
    const proc = spawnSync(process.execPath, [entry, ...args, '--root', root], {
      env: { ...process.env, ...env, QA_HOME: home }, encoding: 'utf8', cwd: base, timeout: 120000
    });
    const output = proc.stdout + proc.stderr;
    assert.ifError(proc.error);
    assert.equal(proc.status, exitCode, output);
    return output;
  }
  function pending(...args) {
    const output = cli(3, ...args);
    const token = output.match(/--approve ([0-9a-f]{24}) /)?.[1];
    assert.ok(token, output);
    return token;
  }
  function bootstrap() {
    const token = pending('bootstrap', '--demo');
    const output = cli(0, 'resume', '--approve', token, '--allow', 'write');
    assert.match(output, /BS04/);
    return token;
  }
  return { base, root, home, cli, pending, bootstrap, env };
}
