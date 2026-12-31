import { pretty, say } from '../core/common.mjs';
import { record } from '../services/state.mjs';
import { traceability } from './automate/traceability.mjs';
import { draftFiles } from './automate/draft.mjs';

const feature = 'login';
const brief = 'Synthetic check only: The sample application must reject an incorrect access code. UI displays Invalid sign-in. POST /session with an incorrect access code must return HTTP 401 and JSON message "Invalid sign-in". Use Playwright request fixture. Do not use any actual application or secret.';

export async function modelCheck(ctx) {
  say('AU01', 'Model smoke check uses only synthetic requirements, never project source.');
  if (ctx.flags['dry-run']) return say('RP01', 'Dry run. No model request or test execution.');
  // The configured adapter retains its own permission and endpoint validation.
  // No target project is inspected, written, imported or run.
  const proposal = await ctx.model({ ...ctx, flags: { ...ctx.flags, brief, language: 'js' } }, feature);
  const specs = draftFiles(feature, proposal);
  traceability(proposal, brief);
  say('AU05', pretty(proposal.cases.map(c => ({ id: c.id, layer: c.layer }))));
  record(ctx, 'Model draft check passed', { step: 'AU06', profile: ctx.config.active,
    proposedFiles: specs.map(s => s.name) });
  say('RP01', 'Model draft contract accepted. No project files written or tests run; actual test authoring still needs validation and QA approval.');
}
