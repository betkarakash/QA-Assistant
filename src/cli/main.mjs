import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { readFileSync } from 'node:fs';
import { check } from '../core/common.mjs';
import { defaults } from '../core/permissions.mjs';
import { run } from '../core/orchestrator.mjs';
import { selfTest } from './diagnostics.mjs';
import { bindInstalledRoot } from '../services/project.mjs';
import { guided } from './guided.mjs';

const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

function help() {
  console.log(`QA Assistant ${version} | local Playwright CLI

qa                                      Guided menu
qa self-test                            Offline checks
qa <task> [--root <folder>] [options]

bootstrap [--demo | --ai --brief <text>]  Preview a new project, sample, or AI-customized scaffold
inspect                                 Inspect a suite without executing it
adopt [--project <names>]               Record a passing baseline for review
automate --demo [--language js|ts]       Draft sample login tests
automate --feature <id> --brief <text> [--language js|ts]
                                        Draft from supplied evidence using the active model
execute [--project api,chromium] [--match <literal title text>]
        [--feature <id> | --spec <relative path>] [--tag @smoke]
migrate --feature <id>                  Stage matching JS specs for TypeScript checks
undo                                    Review the most recent file change
resume --approve <id>                   Accept one exact saved review
status                                  Show project settings, pending reviews and recovery status
recover --dry-run | --confirm           Inspect or record a dead workflow without changing project files
uninstall --dry-run | --interactive    Archive local history and permanently remove the dedicated installation
model-check --dry-run | --allow share    Check selected model with synthetic requirements only
model --name <name> [--url <base/v1> --model <id> --key-env <variable>] --confirm
permissions --set <action>=<allow|ask|deny> --confirm

A dedicated QA-Assistant/ npm prefix is bound to its parent project.
--root may restate that project, but cannot select a different destination.
Use --dry-run for a local preview or --interactive for prompts.
--allow read,write,run,share,remove grants named actions for one command, subject to policy.
Only use trusted projects. Exit 0 completed, 1 tests failed, 2 blocked, 3 waiting for QA.`);
}

export async function main(argv) {
  check(Number(process.versions.node.split('.')[0]) >= 22, 'ST02', 'Use Node.js 22 or newer.');
  const options = {};
  for (const name of ['demo', 'ai', 'help', 'version', 'interactive', 'dry-run', 'confirm']) options[name] = { type: 'boolean' };
  for (const name of ['root', 'allow', 'project', 'match', 'approve', 'name', 'url', 'model', 'key-env', 'set', 'feature', 'brief', 'replan', 'language', 'tag', 'spec']) {
    options[name] = { type: 'string' };
  }
  const { values: flags, positionals } = parseArgs({ args: argv, options, allowPositionals: true });
  let [action] = positionals;
  if (flags.version) return console.log(version);
  if (flags.help || action === 'help' || (!action && !process.stdin.isTTY)) return help();
  check(positionals.length <= 1, 'ST01', 'Provide one task at a time.');
  if (action === 'self-test') return selfTest();
  const installedRoot = bindInstalledRoot(flags);
  check(!flags.allow || flags.allow.split(',').every(k => Object.hasOwn(defaults, k)),
    'CT01', 'Unknown permission. See --help.');
  const ui = (!action || flags.interactive) && process.stdin.isTTY
    ? createInterface({ input: process.stdin, output: process.stdout }) : null;
  try {
    if (!action) action = await guided(ui, flags, { version, installedRoot });
    check(action === 'bootstrap' || !flags.ai, 'BS02', '--ai is a Bootstrap option.');
    check(action === 'execute' || (!flags.tag && !flags.spec), 'EX02', '--tag and --spec are Execute options.');
    return await run(action, flags, ui);
  } finally {
    ui?.close();
  }
}
