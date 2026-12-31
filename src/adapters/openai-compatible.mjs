import { check, error, say } from '../core/common.mjs';
import { permit } from '../core/permissions.mjs';
import { address } from '../services/preferences.mjs';

// Check only the configuration and local credential availability. This never
// probes the endpoint or exposes a key. Connectivity is checked by the
// permission-gated request, not by a hidden preflight network call.
export function modelPreflight(ctx) {
  const { profiles, active } = ctx.config;
  const client = Object.hasOwn(profiles, active) ? profiles[active] : null;
  check(client, 'AU01', 'Choose a model profile with qa model --name <name> --confirm or try --demo in the sample project.');
  check(typeof client.model === 'string' && client.model.trim() && !/[\r\n]/.test(client.model),
    'AU01', 'The selected profile needs a valid model name. Update it with qa model.');
  const endpoint = address(client.url) + '/chat/completions';
  check(!client.keyEnv || (typeof client.keyEnv === 'string' && /^[A-Za-z_][A-Za-z0-9_]*$/.test(client.keyEnv)),
    'AU01', 'The selected profile needs a valid environment variable name for its key.');
  const key = client.keyEnv ? process.env[client.keyEnv] : null;
  check(!client.keyEnv || key?.trim(), 'AU01', 'The configured key environment variable is missing or empty. Set it before authoring.');
  return { endpoint, model: client.model, key };
}


// Persist only numeric token accounting supplied by the provider. Do not
// estimate missing usage or retain arbitrary provider response fields.
export function normalizeUsage(input) {
  const result = {};
  for (const [field, name] of [['prompt_tokens', 'promptTokens'],
    ['completion_tokens', 'completionTokens'], ['total_tokens', 'totalTokens']]) {
    const value = input?.[field];
    if (Number.isSafeInteger(value) && value >= 0) result[name] = value;
  }
  return Object.keys(result).length ? result : null;
}

export async function modelCandidate(ctx, feature) {
  const { endpoint, model, key } = modelPreflight(ctx);
  const text = ctx.flags.brief;
  const language = ctx.flags.language || 'js';
  check(['js', 'ts'].includes(language), 'AU01', 'Use --language js or ts.');
  const prompt = [
    'Draft ' + (language === 'ts' ? 'TypeScript' : 'JavaScript') + ' Playwright tests using only the supplied evidence. Never invent selectors, paths, credentials, status codes or expectations.',
    'Reply in JSON with summary, criteria:[{id,evidence}], cases:[{id,layer:"api" or "ui",expect,criteriaIds:[criterion_id]}], gaps:[{criterionId,reason}], files:{relative_path:complete_source}.',
    'Each criterion evidence must quote the requirements exactly; link every case to one or more criterion IDs and mark unplanned criteria as gaps.',
    'If information is missing, reply with {"question":"what is needed"}. Include each case ID in a test title.',
    'Allowed files are tests/ui/' + feature + '.spec.' + language + ' and tests/api/' + feature + '.spec.' + language + '.',
    'Use the requested fixtures and page objects. Use relative URLs. No shell commands, secrets, skips or external setup.',
    'Feature: ' + feature, 'Requirements: ' + text
  ].join('\n');
  say('AU01', 'Destination', endpoint, 'Model', model, '\nOutgoing text\n' + prompt);
  await permit(ctx, 'share', 'Send only the displayed text to this profile. No repository files are uploaded.');
  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST', signal: AbortSignal.timeout(45000), redirect: 'error',
      headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }] })
    });
  } catch {
    throw error('AU01', 'Could not reach the selected model endpoint. Check its address, service and network. No provider switch attempted.');
  }
  check(response.ok, 'AU01', 'The selected provider returned HTTP ' + response.status + '. No provider switch attempted.');
  let payload, candidate;
  try { payload = await response.json(); }
  catch { throw error('AU06', 'Expected a JSON proposal. No project files changed.'); }
  const usage = normalizeUsage(payload?.usage);
  if (usage) {
    if (usage.totalTokens !== undefined) say('AU01', 'Total tokens', usage.totalTokens);
    ctx.onModelUsage?.(usage);
  }
  try { candidate = JSON.parse(payload.choices[0].message.content); }
  catch { throw error('AU06', 'Expected a JSON proposal. No project files changed.'); }
  check(!candidate?.question, 'AU04', 'Clarification requested. ' + String(candidate?.question).slice(0, 500), 3);
  return candidate;
}
