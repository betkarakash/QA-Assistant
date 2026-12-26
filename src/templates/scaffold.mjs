import { readFileSync } from 'node:fs';
import { pretty } from '../core/common.mjs';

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
    '.gitignore': 'node_modules/\nplaywright-report/\ntest-results/\nblob-report/\n.env*\n.auth/\n',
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
