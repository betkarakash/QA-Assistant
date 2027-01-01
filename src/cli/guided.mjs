import { check } from '../core/common.mjs';
import { confirm } from '../core/permissions.mjs';

export async function guided(ui, flags, { version, installedRoot } = {}) {
  console.log('QA Assistant ' + (version || ''));
  if (installedRoot) console.log('Project root (fixed by installation): ' + installedRoot);
  const menu = ['bootstrap', 'inspect', 'adopt', 'automate', 'execute', 'migrate', 'status', 'undo', 'recover', 'model', 'model-check', 'uninstall'];
  menu.forEach((task, i) => console.log((i + 1) + '. ' + task));
  const answer = (await ui.question('Choose a task > ')).trim();
  const action = menu[Number(answer) - 1] || answer;
  check(menu.includes(action), 'ST03', 'Choose a listed task.');
  if (installedRoot) {
    flags.root = installedRoot;
  } else {
    const defaultRoot = flags.root;
    const root = (await ui.question(defaultRoot ? 'Project folder [' + defaultRoot + '] > ' : 'Project folder > ')).trim() || defaultRoot;
    check(root, 'ST01', 'Choose a project folder.');
    flags.root = root.replace(/^"(.*)"$/, '$1');
  }
  if (action === 'model') {
    flags.name = (await ui.question('Profile name > ')).trim();
    flags.url = (await ui.question('Endpoint URL (blank to select an existing profile) > ')).trim();
    if (flags.url) {
      flags.model = (await ui.question('Model ID > ')).trim();
      flags['key-env'] = (await ui.question('Credential environment variable name (blank if none) > ')).trim();
    }
  }
  if (['bootstrap', 'automate'].includes(action)) {
    flags.demo = await confirm({ ui }, 'Use the offline sample login project?');
  }
  if (action === 'bootstrap' && !flags.demo) {
    flags.ai = await confirm({ ui }, 'Customize the Playwright framework with the configured AI model?');
    if (flags.ai) flags.brief = (await ui.question('Non-sensitive framework requirements > ')).trim();
  }
  if (action === 'migrate' || (action === 'automate' && !flags.demo)) {
    flags.feature = (await ui.question('Feature ID > ')).trim();
  }
  if (action === 'automate' && !flags.demo) {
    flags.brief = (await ui.question('Non-sensitive requirements and verified evidence > ')).trim();
  }
  if (['automate', 'execute', 'adopt'].includes(action)) {
    flags.project = (await ui.question('Playwright projects, e.g. api or api,chromium (blank for all) > ')).trim();
  }
  return action;
}

