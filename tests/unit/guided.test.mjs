import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { guided } from '../../src/cli/guided.mjs';

function answers(values) {
  const prompts = [];
  return { prompts, async question(prompt) {
    prompts.push(prompt);
    assert.ok(values.length, 'Unexpected question: ' + prompt);
    return values.shift();
  } };
}

test('every installed guided task keeps the fixed project and never asks for another folder', async () => {
  const root = path.resolve('Installed framework');
  const scenarios = [
    ['bootstrap', ['n', 'y', 'API and Firefox framework'], { demo: false, ai: true, brief: 'API and Firefox framework' }],
    ['bootstrap', ['y'], { demo: true }],
    ['inspect', [], {}],
    ['adopt', ['api'], { project: 'api' }],
    ['automate', ['n', 'login', 'Verified login criteria', 'api'], { demo: false, feature: 'login', brief: 'Verified login criteria', project: 'api' }],
    ['execute', ['api'], { project: 'api' }],
    ['migrate', ['login'], { feature: 'login' }],
    ['status', [], {}], ['undo', [], {}], ['recover', [], {}],
    ['model', ['local', '',], { name: 'local', url: '' }],
    ['model-check', [], {}], ['uninstall', [], {}]
  ];
  for (const [task, input, expected] of scenarios) {
    const remaining = [task, ...input], ui = answers(remaining), flags = { root: 'should-not-be-used' };
    assert.equal(await guided(ui, flags, { version: 'test', installedRoot: root }), task);
    assert.equal(remaining.length, 0, 'Unused input for ' + task);
    assert.equal(flags.root, root);
    assert.equal(ui.prompts[0], 'Choose a task > ');
    assert.ok(!ui.prompts.some(prompt => /Project folder/.test(prompt)), task);
    assert.deepEqual(flags, { root, ...expected });
  }
});

test('source or legacy guided mode still accepts a new explicit project root', async () => {
  const ui = answers(['bootstrap', 'New project folder', 'n', 'n']);
  const flags = { root: 'previous-project' };
  assert.equal(await guided(ui, flags, { version: 'test' }), 'bootstrap');
  assert.equal(flags.root, 'New project folder');
  assert.equal(ui.prompts[1], 'Project folder [previous-project] > ');
  assert.equal(flags.demo, false);
  assert.equal(flags.ai, false);
});
