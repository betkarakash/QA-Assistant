import { readFileSync } from 'node:fs';
import { check, pretty } from '../core/common.mjs';

function template(name) {
  return readFileSync(new URL('./' + name + '.txt', import.meta.url), 'utf8');
}

export function scaffold(demo = false) {
  const variant = demo ? 'demo' : 'common';
  const files = {
    'package.json': pretty({
      name: 'qa-playwright-project',
      private: true,
      type: 'commonjs',
      scripts: { test: 'playwright test', list: 'playwright test --list' },
      devDependencies: { playwright: '^1.62.1' }
    }),
    '.gitignore': '/QA-Assistant/\n/qa-assistant-history-*.json\nnode_modules/\nplaywright-report/\ntest-results/\nblob-report/\n.env*\n.auth/\n',
    'playwright.config.js': template('common/playwright.config.js'),
    'pages/BasePage.js': template('common/pages/BasePage.js'),
    'fixtures/test.js': template(variant + '/fixtures/test.js'),
    'fixtures/api.js': template('common/fixtures/api.js'),
    'tests/ui/.gitkeep': '',
    'tests/api/.gitkeep': '',
    'README.md': [
      '# Playwright project',
      '',
      'Run npm install here. Add specs under tests/ui or tests/api. An empty suite has no test verdict.',
      'Use npm run list for discovery, npm test -- --project=api for API tests and npm test -- --project=chromium for UI tests.',
      'For UI, install the selected browser with npx playwright install chromium, firefox or webkit.',
      'Set QA_CHANNEL to chrome or msedge to use that installed browser in the chromium project.',
      demo
        ? 'The sample fixture starts its own loopback server per worker. Use Automate with --demo to draft the sample tests.'
        : 'Set QA_BASE_URL for your application. Keep credentials out of source control.',
      ''
    ].join('\n')
  };
  if (demo) {
    files['demo/server.js'] = template('demo/server.js');
    files['pages/LoginPage.js'] = template('demo/pages/LoginPage.js');
  }
  return files;
}

// Allow the model to choose a bounded configuration. It never supplies code,
// dependency versions, paths or executable npm scripts. Other framework
// strategies and arbitrary source generation need a separate reviewed design.
export function customizeScaffold(profile) {
  check(profile && typeof profile === 'object' && !Array.isArray(profile) &&
    Object.keys(profile).sort().join(',') === 'description,projectName,projects' &&
    typeof profile.projectName === 'string' && /^[a-z0-9][a-z0-9._-]{0,79}$/.test(profile.projectName) &&
    typeof profile.description === 'string' && profile.description.length <= 240 && !/[\x00-\x1f\x7f-\x9f]/.test(profile.description) &&
    Array.isArray(profile.projects) && profile.projects.length > 0 && profile.projects.length <= 4 &&
    new Set(profile.projects).size === profile.projects.length && profile.projects.every(name => ['api', 'chromium', 'firefox', 'webkit'].includes(name)),
    'BS02', 'AI proposal must contain only a valid project name, short description and supported Playwright projects. No files changed.');
  const result = scaffold(false);
  const pkg = JSON.parse(result['package.json']);
  result['package.json'] = pretty({ ...pkg, name: profile.projectName, description: profile.description });
  const config = result['playwright.config.js'];
  result['playwright.config.js'] = config.replace(/(  \])(?=\r?\n\}\);)/,
    '$1.filter(project => ' + JSON.stringify(profile.projects) + '.includes(project.name))');
  check(result['playwright.config.js'] !== config, 'BS02', 'Cannot customize this template safely.');
  result['README.md'] += '\nConfigured Playwright projects: ' + profile.projects.join(', ') + '.\n';
  return result;
}
