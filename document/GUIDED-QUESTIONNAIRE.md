# Guided task questionnaire review

**Scope:** a working design checklist, not approval to alter MVP workflow decisions. QA should review each task's current prompts in its implementation priority, agree its exact questions, defaults, conditional branches and cancellation behavior, then implement and verify the agreed questionnaire. Keep all existing permission, exact-review and recovery gates separate from input collection.

## Common project-local rules (P04-T01 / ST01–ST04)

- [x] Dedicated package installation has one fixed canonical parent project root; display it rather than requesting a different folder. The installed CLI rejects explicit `--root` pointing elsewhere, including child or sibling roots, before a workflow can write state or files. Source and legacy installations retain explicit root selection.
- [x] Show the exact project root alongside each file/scope review; Bootstrap's approval names its destination.
- [ ] Agree task selection wording and how to return, cancel or revise input; do not interpret blank input as consent to share, execute, overwrite or remove files.
- [ ] For every questionnaire, test required/invalid input, defaults, conditional prompts, cancellation and that no external effect happens before the existing approval/permission gate.

## P04 — Bootstrap (first questionnaire to review)

**Current:** offline sample yes/no; AI customization yes/no when sample is declined; non-sensitive requirements when AI is selected. For source/legacy installs only, an explicit project folder is requested. The fixed-root correction removes that question for dedicated installations.

**Proposed decision sequence — pending user review:**

1. `P04-Q01` — Choose standard Playwright JavaScript, AI-customized Playwright JavaScript, or offline login demo. Explain that only the currently supported Playwright template is in MVP; arbitrary technology selection or code generation is not included.
2. `P04-Q02` — For AI mode, select an existing model profile or configure one if needed. Show profile name/model/endpoint and request only the credential environment-variable name, never an actual key in the questionnaire.
3. `P04-Q03` — For AI mode, gather desired project name/description, UI/API scope, requested browsers and non-sensitive requirements. Agree whether each is a separate question or inferred from a free-text brief. Do not send the brief without the existing share permission.
4. `P04-Q04` — Preview the resulting exact root, file paths, project config, dependencies and proposed changes. Confirm the scaffold (BS03), then explicitly allow write (CT01). No automatic dependency/browser installation. Show readiness and the next available task after BS04.

- [ ] Review this sequence with the owner before changing the Bootstrap questions.
- [ ] Implement agreed questions, branches and tests; repeat the installed Bootstrap scenarios on Windows and with a real approved model.

## P05 — Inspect / Adopt (AD01–AD04)

**Current:** Inspect is read-only; Adopt asks Playwright project selection (blank for all), performs the permitted baseline and review.
- [ ] Agree questions for inspecting framework conventions, test scope, existing shared components, baseline selection, reuse and changes allowed. Distinguish read-only mapping from approved editing and execution; review advanced shared-code changes as part of P05.
- [ ] Implement and test agreed questions and gates.

## P06 — Migrate (MG01–MG06)

**Current:** feature ID; full baseline and candidate validation through existing reviews.
- [ ] Agree questions for existing language, exact feature/spec selection, target TypeScript, affected shared modules, full-suite parity, type checks, deletion permission and accept/discard/undo. Keep the parity policy provisional until explicitly decided.
- [ ] Implement and test agreed questions and gates.

## P07 — Model / Model check / Permissions (ST02 / CT01)

**Current:** named profile; URL or blank to select saved profile; model ID and credential environment-variable name for new profile; model check uses synthetic evidence and share permission. Permissions currently use a direct command.
- [ ] Agree questions for profile selection/configuration, endpoint format, model ID, credential environment-variable name, synthetic connectivity check, local/remote sharing and usage limits; decide how permissions are exposed in the guided menu.
- [ ] Implement and test agreed questions and gates, including one actual provider; no credential values in logs or questions.

## P08 — Automate (AU01–AU10)

**Current:** offline demo vs model, feature ID and brief for model authoring, Playwright project selection. Language and replan reason are currently direct-command options.
- [ ] Agree questions for feature/requirements, test layers, JavaScript/TypeScript, model profile, existing coverage and replan reason, clarification, exact criteria-to-case links and explicit gaps, staged validation and final script approval. Shared-file editing belongs to the P05/P08 scope decisions.
- [ ] Implement and test agreed questions and both existing approval gates.

## P09 — Execute (EX01–EX07)

**Current:** Playwright project selection; feature/spec/title/tag filters are direct-command options; approved revision and target are checked by workflow.
- [ ] Agree questions for current approval and target environment, project/browser scope, feature or exact spec, literal title and tag filters, run permission and result presentation. Do not expand scope or silently repair tests.
- [ ] Implement and test agreed questions and exact approved execution boundaries.

## P10 — Undo / Recover / Resume (CT02–CT05)

**Current:** guided Undo and Recover select the task and then existing review/confirmation gates; resume uses a one-use direct-command approval token.
- [ ] Agree questions for change/run identity, current state and backup, proposed reversal/removal permission, dead workflow recovery or fresh review, cancellation and interrupted effect evidence. Do not replay an approval or claim automatic recovery of partial writes.
- [ ] Implement and test agreed questions and recovery/rollback gates.

## P11 — Status / Reporting (RP01–RP03)

**Current:** status and local history are read-only; no prompted delivery destination.
- [ ] Agree questions for local status, run/history selection, results/evidence inspection and privacy. External delivery/reporting remains deferred unless separately approved.
- [ ] Implement and test agreed questions without rewriting local state during inspection.

## P12 — Installation / Uninstall / Release

**Current:** install with npm into the dedicated prefix; uninstall displays exact prefix and archive destination, requires confirmation and blocks if a complete export is not possible.
- [ ] Review any guided installation verification, archive destination/readiness, permanent deletion warning, explicit confirmation and success or partial-failure reporting. Keep removal bound to this installation and archive directly in its parent root. Never delete the framework or automatically remove an unexpected scaffold.
- [ ] Verify package-installation, uninstall and independent framework execution acceptance on the intended platform before release.
