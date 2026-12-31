import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { workspace } from '../helpers.mjs';
import { inventory } from '../../src/services/project.mjs';
import { mapConventions } from '../../src/services/conventions.mjs';

function put(root, relative, content) {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

test('static framework mapping traces fixture callers and indirect shared helper impact', t => {
  const { root } = workspace(t);
  put(root, 'package.json', '{"devDependencies":{"playwright":"1"}}');
  put(root, 'playwright.config.js', 'throw new Error("Never execute during inspection");');
  put(root, 'tests/ui/login.spec.js', "const {test}=require('../../fixtures/test');\n// require('../../fixtures/ignored')\n");
  put(root, 'tests/api/session.spec.ts', "import {test} from '../../fixtures/test.js';\nconst literal = \"require('../../fixtures/ignored')\";");
  put(root, 'fixtures/test.js', "import {helper} from '../helpers/session';\nexport const test = base.extend({ account: [async () => {}, { scope: 'worker' }] });");
  put(root, 'helpers/session.js', "export {helper} from './cycle';\nrequire(process.env.CONFIG);\nrequire('../.env.private');\nrequire('/private/outside');");
  put(root, 'helpers/cycle.js', "require('./session');");
  put(root, 'fixtures/ignored.js', 'throw new Error("not a caller");');
  put(root, '.env.private', 'DO_NOT_DISPLAY=secret');
  const map = mapConventions(root, inventory(root));
  assert.equal(map.kind, 'static hints');
  assert.deepEqual(map.modules['tests/ui/login.spec.js'].localImports, ['fixtures/test.js']);
  assert.deepEqual(map.modules['tests/api/session.spec.ts'].localImports, ['fixtures/test.js']);
  assert.equal(map.modules['fixtures/test.js'].workerScopeHints, 1);
  assert.equal(map.modules['fixtures/test.js'].extendsTestHint, true);
  assert.equal(map.modules['helpers/session.js'].dynamic, 1);
  assert.equal(map.modules['helpers/session.js'].unresolvedRelative, 1);
  assert.deepEqual(map.shared.find(row => row.file === 'helpers/cycle.js').impactedSpecs,
    ['tests/api/session.spec.ts', 'tests/ui/login.spec.js']);
  assert.ok(!map.shared.some(row => row.file === 'fixtures/ignored.js'));
  const output = JSON.stringify(map);
  for (const value of ['DO_NOT_DISPLAY', '/private/outside', '.env.private']) assert.ok(!output.includes(value));
});

test('ambiguous local paths and oversized source are reported as incomplete hints', t => {
  const { root } = workspace(t);
  put(root, 'tests/login.spec.js', "require('../helpers/util');");
  put(root, 'helpers/util.js', 'module.exports = 1;');
  put(root, 'helpers/util.ts', 'export const value = 1;');
  put(root, 'helpers/large.js', ' '.repeat(1024 * 1024 + 1));
  const map = mapConventions(root, inventory(root));
  assert.equal(map.modules['tests/login.spec.js'].unresolvedRelative, 1);
  assert.deepEqual(map.modules['tests/login.spec.js'].localImports, []);
  assert.equal(map.omitted, 1);
});
