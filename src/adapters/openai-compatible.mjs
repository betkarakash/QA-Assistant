import { check, error, say } from '../core/common.mjs';
import { permit } from '../core/permissions.mjs';
import { address } from '../services/preferences.mjs';

export async function modelCandidate(ctx, feature) {
  const client = ctx.config.profiles[ctx.config.active];
  check(client, 'AU01', 'Choose a model profile or try --demo in the sample project.');
  const endpoint = address(client.url) + '/chat/completions';
  const text = ctx.flags.brief;
  const key = client.keyEnv ? process.env[client.keyEnv] : null;
  check(!client.keyEnv || key, 'AU01', 'The configured key variable is missing.');
  const prompt = [
    'Draft JavaScript Playwright tests using only the supplied evidence. Never invent selectors, paths, credentials, status codes or expectations.',
    'Reply in JSON with summary, cases:[{id,layer:"api" or "ui",expect}], files:{relative_path:complete_js_source}.',
    'If information is missing, reply with {"question":"what is needed"}. Include each case ID in a test title.',
    'Allowed files are tests/ui/' + feature + '.spec.js and tests/api/' + feature + '.spec.js.',
    'Use the requested fixtures and page objects. Use relative URLs. No shell commands, secrets, skips or external setup.',
    'Feature: ' + feature, 'Requirements: ' + text
  ].join('\n');
  say('AU01', 'Destination', endpoint, 'Model', client.model, '\nOutgoing text\n' + prompt);
  await permit(ctx, 'share', 'Send only the displayed text to this profile. No repository files are uploaded.');
  const response = await fetch(endpoint, {
    method: 'POST', signal: AbortSignal.timeout(45000), redirect: 'error',
    headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) },
    body: JSON.stringify({ model: client.model, messages: [{ role: 'user', content: prompt }] })
  });
  check(response.ok, 'AU01', 'The selected provider returned HTTP ' + response.status + '. No provider switch attempted.');
  let candidate;
  try {
    const payload = await response.json();
    if (payload.usage?.total_tokens) say('AU01', 'Total tokens', payload.usage.total_tokens);
    candidate = JSON.parse(payload.choices[0].message.content);
  } catch {
    throw error('AU06', 'Expected a JSON proposal. No project files changed.');
  }
  check(!candidate?.question, 'AU04', 'Clarification requested. ' + String(candidate?.question).slice(0, 500), 3);
  return candidate;
}
