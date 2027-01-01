import { createHash } from 'node:crypto';

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export const pretty = value => JSON.stringify(value, null, 2) + '\n';
export const slash = file => file.replaceAll('\\', '/');
export const plain = value => typeof value === 'string'
  ? value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, '?')
  : value;

export function error(step, message, code = 2) {
  return Object.assign(new Error(message), { step, code });
}

export function check(condition, step, message, code) {
  if (!condition) throw error(step, message, code);
}

export function say(step, ...messages) {
  // Format one plain string so Node cannot insert inspection colors into numeric status fields.
  console.log(['[' + step + ']', ...messages.map(value => plain(String(value)))].join(' '));
}

export function showFailure(failure) {
  const reason = failure.step ? failure.message : 'Operation failed (' + (failure.code || 'invalid input') + '). Check the command, paths and local settings.';
  console.error('[' + (failure.step || 'CT05') + '] ' + plain(reason));
  process.exitCode = typeof failure.code === 'number' ? failure.code : 2;
}
