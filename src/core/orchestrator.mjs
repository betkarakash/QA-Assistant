import { existsSync } from 'node:fs';
import { check, pretty, say } from './common.mjs';
import { permit } from './permissions.mjs';
import { resume } from './review.mjs';
import { saveGates } from './save.mjs';
import { validationGates } from '../services/staging.mjs';
import { mapConventions } from '../services/conventions.mjs';
import { bindInstalledRoot, directory, fingerprint, inventory } from '../services/project.mjs';
import { context, record, recover, withLock } from '../services/state.mjs';
import { bindTarget } from '../services/target.mjs';
import { preference, status } from '../services/preferences.mjs';
import { bootstrap } from '../workflows/bootstrap/index.mjs';
import { adopt } from '../workflows/adopt/index.mjs';
import { migrate } from '../workflows/migrate/index.mjs';
import { automate } from '../workflows/automate/index.mjs';
import { execute } from '../workflows/execute/index.mjs';
import { undo } from '../workflows/undo.mjs';
import { uninstall } from '../workflows/uninstall.mjs';
import { playwright } from '../adapters/playwright.mjs';
import { modelCheck } from '../workflows/model-check.mjs';
import { modelCandidate, bootstrapCandidate } from '../adapters/openai-compatible.mjs';

const tasks = { bootstrap, adopt, migrate, automate, execute, undo, resume, status, recover, uninstall, 'model-check': modelCheck };
export const actions = [...Object.keys(tasks), 'permissions', 'model', 'inspect'];

async function dispatch(ctx, action) {
  if (action === 'status') return status(ctx);
  if (action === 'recover') return recover(ctx);
  if (action === 'uninstall') return uninstall(ctx);
  if (action === 'model-check') return modelCheck(ctx);
  if (action === 'model' || action === 'permissions') return preference(ctx, action);
  await permit(ctx, 'read', 'Read relevant project files in ' + ctx.root);
  if (action !== 'inspect') bindTarget(ctx);
  if (action === 'bootstrap' || action === 'resume') return tasks[action](ctx);
  check(existsSync(ctx.root), 'ST02', 'Project folder does not exist.');
  if (action === 'undo') return undo(ctx);
  const inspectConventions = action === 'inspect' || action === 'adopt';
  if (inspectConventions) ctx.inventoryRevision = fingerprint(ctx.root);
  ctx.inventory = inventory(ctx.root);
  if (inspectConventions) {
    ctx.inventory.conventions = mapConventions(ctx.root, ctx.inventory);
    check(ctx.inventoryRevision === fingerprint(ctx.root), 'CT03', 'Project changed during inspection. Inspect again.');
    say('AD01', pretty(ctx.inventory));
  }
  if (action === 'inspect') return;
  check(ctx.inventory.runner, 'AD01', 'The project package.json must declare playwright or @playwright/test.');
  check(ctx.inventory.config.length === 1, 'AD01',
    'Expected exactly one root Playwright configuration. Use inspect to check the project layout.');
  if (action !== 'adopt') check(ctx.config.ready, 'ST04', 'Bootstrap or adopt this project first.');
  ctx.selection = { project: ctx.flags.project || '', match: ctx.flags.match || '' };
  return tasks[action](ctx);
}

// Record the terminal stop without persisting arbitrary exception text, prompts,
// stack traces or requirement briefs. Existing successful milestones keep their
// own detailed evidence. A lock failure before dispatch cannot write history.
async function reportStops(ctx, action) {
  try {
    return await dispatch(ctx, action);
  } catch (cause) {
    const step = typeof cause?.step === 'string' && /^(ST|CT|BS|AD|MG|AU|EX|RP)\d{2}$/.test(cause.step) ? cause.step : 'CT05';
    const code = [1, 2, 3].includes(cause?.code) ? cause.code : 2;
    const status = code === 3 ? (cause?.clarification || step === 'AU04' ? 'Waiting for clarification' : 'Waiting for permission or confirmation')
      : cause?.declined === true ? 'Declined'
      : step === 'EX04' ? 'Incomplete'
      : code === 1 || !cause?.step || ctx.rollback ? 'Failed'
      : 'Blocked';
    record(ctx, status, { ...ctx.outcomeContext, step, exitCode: code, ...(ctx.rollback ? { rollback: ctx.rollback } : {}) });
    throw cause;
  }
}

export async function run(action, flags, ui, { runner = playwright, model = modelCandidate, bootstrapModel = bootstrapCandidate } = {}) {
  check(actions.includes(action), 'ST03', 'Unknown task. See --help.');
  bindInstalledRoot(flags);
  check(flags.root || action !== 'bootstrap', 'BS01', 'Provide --root for a new project.');
  const ctx = context(directory(flags.root || '.'), flags, ui);
  ctx.action = action;
  ctx.gates = { ...saveGates, ...validationGates };
  ctx.runner = runner;
  ctx.model = model;
  ctx.bootstrapModel = bootstrapModel;
  ctx.onModelUsage = usage => record(ctx, 'Model usage', { step: action === 'bootstrap' ? 'BS02' : 'AU01', profile: ctx.config.active, usage });
  say('ST01', ctx.root);
  if (flags['dry-run'] || action === 'inspect' || action === 'status' || action === 'recover' || action === 'uninstall') return dispatch(ctx, action);
  return withLock(ctx, () => reportStops(ctx, action), action);
}
