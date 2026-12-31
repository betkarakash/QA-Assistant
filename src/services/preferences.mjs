import path from 'node:path';
import { check, pretty, say } from '../core/common.mjs';
import { confirm, permissions } from '../core/permissions.mjs';
import { recoveryStatus, writeJSON } from './state.mjs';
import { fingerprint } from './project.mjs';
import { persistedTarget } from './target.mjs';
import { exactSelection } from './verdict.mjs';

export function checkID(id, step) {
  check(/^[a-z][a-z0-9_-]{0,47}$/.test(id || '') && !Object.hasOwn(Object.prototype, id),
    step, 'Use a short lowercase name, for example login.');
  return id;
}

export function address(input) {
  let url;
  try { url = new URL(input); } catch { url = null; }
  check(url && (url.protocol === 'https:' || (url.protocol === 'http:' &&
    ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))), 'CT01', 'Use HTTPS or HTTP on loopback.');
  check(!url.username && !url.password && !url.search && !url.hash, 'CT01', 'Remove credentials and parameters from the endpoint.');
  return url.href.replace(/\/+$/, '');
}

export function status(ctx) {
  let approvalStatus = 'not-approved';
  if (ctx.config.approved) {
    if (!exactSelection(ctx.config.selection)) approvalStatus = 'needs-review';
    else if (ctx.policies.read !== 'allow' &&
      !(ctx.policies.read === 'ask' && (ctx.flags.allow || '').split(',').includes('read'))) approvalStatus = 'read-required';
    else {
      try {
        const target = persistedTarget(ctx);
        approvalStatus = ctx.config.approved !== fingerprint(ctx.root) ? 'stale-revision'
          : !target || ctx.config.target !== target ? 'stale-target' : 'current';
      } catch { approvalStatus = 'unavailable'; }
    }
  }
  say('ST04', pretty({
    project: ctx.root, ready: !!ctx.config.ready,
    approvalStatus, approvedRevision: approvalStatus === 'current' ? ctx.config.approved : null,
    profile: ctx.config.active || null, profiles: Object.keys(ctx.config.profiles), permissions: ctx.policies,
    previousChange: ctx.config.lastChange || null, history: path.join(ctx.dir, 'history'),
    recovery: recoveryStatus(ctx)
  }));
}

export async function preference(ctx, action) {
  const { config, flags } = ctx;
  if (action === 'permissions') {
    const parts = (flags.set || '').split('=');
    check(parts.length === 2, 'CT01', 'Use --set action=allow|ask|deny.');
    const [name, value] = parts;
    permissions({ [name]: value });
    config.permissions[name] = value;
    say('CT01', name, value);
  } else {
    const name = checkID(flags.name, 'ST02');
    if (flags.url) {
      check(flags.model && !/[\r\n]/.test(flags.model), 'ST02', 'Specify --model.');
      check(!flags['key-env'] || /^[A-Za-z_][A-Za-z0-9_]*$/.test(flags['key-env']),
        'ST02', 'Supply the name of an environment variable only.');
      config.profiles[name] = { url: address(flags.url), model: flags.model, keyEnv: flags['key-env'] || '' };
    }
    check(Object.hasOwn(config.profiles, name), 'ST02', 'Define the profile first with --url and --model.');
    if (config.permissions.share === 'allow') config.permissions.share = 'ask';
    config.active = name;
    say('ST02', 'Profile for this project', name, config.profiles[name].url, config.profiles[name].model);
  }
  if (!flags['dry-run']) {
    check(flags.confirm || await confirm(ctx, 'Save this project preference?'),
      'CT02', 'Pass --confirm to save the displayed preference.', 3);
    writeJSON(ctx.settings, config);
  }
}
