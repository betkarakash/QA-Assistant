import { check, digest, say } from './common.mjs';
import { apply } from '../services/changes.mjs';
import { mapConventions } from '../services/conventions.mjs';
import { fingerprint, inventory } from '../services/project.mjs';
import { checkTarget } from '../services/target.mjs';
import { record } from '../services/state.mjs';

// Each workflow supplies its own post-write state transition.
export function saveGate(kind, step, title, transition) {
  return {
    kind,
    needs: ['write'],
    perform(ctx, plan) {
      apply(ctx, plan, () => {
        checkTarget(ctx);
        const next = structuredClone(ctx.config);
        if (plan.changes.length) next.lastChange = ctx.id;
        next.approved = null;
        next.target = ctx.target;
        next.selection = [];
        transition(next, plan, ctx);
        if (plan.verification || plan.baseline) {
          const result = plan.verification || plan.baseline;
          const revision = fingerprint(ctx.root);
          check(revision === result.revision, 'CT04', 'Saved files differ from the validated revision.');
          next.approved = revision;
          next.selection = result.selected;
        }
        return next;
      });
      say(step, title);
      record(ctx, title, {
        step, revision: fingerprint(ctx.root), files: plan.changes.map(c => c.name),
        verification: plan.verification, baseline: plan.baseline
      });
      if (kind === 'bootstrap') say('ST04', 'No tests run. Open the project and run npm install before authoring tests.');
    }
  };
}

export const saveGates = {
  BS03: saveGate('bootstrap', 'BS04', 'Scaffold created', (next, plan, ctx) => {
    const { config, runner } = inventory(ctx.root);
    check(config.length === 1 && runner, 'BS04', 'Scaffold is missing its Playwright configuration.');
    next.demo = plan.demo;
    next.ready = true;
    next.features = {};
    delete next.mapping;
  }),
  AD03: saveGate('adopt', 'AD04', 'Project adopted', (next, plan) => {
    next.ready = true;
    next.mapping = plan.inventory;
  }),
  MG06: saveGate('migrate', 'MG06', 'Feature converted', (next, plan, ctx) => {
    next.mapping = inventory(ctx.root);
    next.mapping.conventions = mapConventions(ctx.root, next.mapping);
    delete next.features[plan.feature];
  }),
  AU09: saveGate('automate', 'AU10', 'Scripts approved', (next, plan, ctx) => {
    next.features[plan.feature] = {
      source: plan.source, language: plan.language, traceability: plan.traceability, summary: plan.summary, cases: plan.cases,
      specs: plan.specs.map(({ name, after }) => ({ name, hash: digest(after) })),
      validation: { version: 2, project: plan.options.project || '', target: ctx.target,
        revision: plan.verification.revision, caseTargets: plan.options.caseTargets }
    };
  }),
  CT04: saveGate('undo', 'CT04', 'Changes undone', (next, plan) => {
    next.ready = Boolean(plan.prior.ready);
    next.demo = Boolean(plan.prior.demo);
    next.features = plan.prior.features || {};
    next.mapping = plan.prior.mapping;
    next.lastChange = null;
  })
};
