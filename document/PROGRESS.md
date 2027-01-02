# QA Assistant build tracker

## Step 0 · Set up the repository

The private GitHub repository began with a title and the word “Test” in the README at `5eff9c0`. The initial setup places the three design documents, development notes and this tracker in `document/`. The [README](../README.md) defines how changes reach a release.

- Seed `main` with documentation, file exclusions and line endings.
- Start `Dev` and the first feature branch, `codex/qa-assistant-foundation`, at that shared baseline.
- Develop on the feature branch. Review changes through a pull request to `Dev`.
- Sync the feature branch to Windows, open the checkout in VS Code and verify the Codex extension before confirming local setup.

**GitHub verified** · The shared baseline is `14cb83e`. All eight files matched the staged Git objects. Only the feature branch carries implementation work.

**Windows checkout verified** · The clean checkout at `D:\Codex\QA Assistant` tracked `origin/codex/qa-assistant-foundation` at `61c83eb`. GitHub reported the same commit and both `Dev` and `main` at `14cb83e`. VS Code had the checkout open and listed `openai.chatgpt@26.1218.51550`. The former checkout script passed a PowerShell syntax check and was later retired; the current Windows guide uses manual Git commands. Earlier editor sign-in remained unverified.

**Prior work** · The separate single-file 0.1.0 prototype passed its 19 embedded checks in Linux. Those checks cover templates and logic only.

## Implementation sequence

P numbers refer to development milestones. The flow IDs identify user-visible steps and stay stable across releases.

| Phase | Scope | Feature branch status |
| --- | --- | --- |
| P01 | npm package, ES modules and test harness | Implemented. No runtime dependencies. |
| P02 | CLI, project settings, permissions and preflight (ST01–ST04) | Task-specific local tool, selection and model checks are integrated in Dev. Browser and fixture availability are resolved only during permitted execution; Windows validation remains pending. |
| P03 | Orchestration, checkpoints and safe resume (CT01–CT05) | One-use checkpoints, scope checks, lock ownership, durable effect marker and manually confirmed interrupted-run recovery. No automatic partial-write repair. |
| P04 | Bootstrap, preview, review and verify JS Playwright POM and API projects (BS01–BS04) | Working JS scaffold and opt-in local sample; latest offline package and preview verified on Linux. Windows and the full browser matrix remain open. |
| P05 | Adopt existing conventions and baseline (AD01–AD04) | Static import/caller and fixture-scope hints, selected baseline and approval. One root config; controlled editing of existing shared code remains pending. |
| P06 | Migrate one JS feature with parity checks (MG01–MG06) | JS-compatible spec migration, exact discovery, project-aware type checking and static external-caller check. Complex type inference and rewriting shared modules remain pending. |
| P07 | Model connector and draft contract | Permission-gated synthetic model check and numeric provider usage history. Local mock/replacement model tested; actual provider and usage-limit decision pending. |
| P08 | Automate, two QA reviews and approved scripts (AU01–AU10) | Exact requirement quotations, criteria-to-case links, explicit gaps and optional TypeScript authoring with staged type checks. Brief input format, general framework authoring and shared-component edits remain provisional/pending. |
| P09 | Execute an approved revision and collect evidence (EX01–EX07) | Exact approval and project/title/feature/spec/tag filters; structured attempt evidence and categorical failure hints. Confirmed failure cause and ownership require QA. |
| P10 | Harden approvals, recovery and validation | Rollback verifies file and directory identities; hard-exit and replaced-lock regressions verify safe interruption handling. Recovery identifies the backup run and never asserts that partial writes were rolled back. |
| P11 | Local summaries and history (RP01–RP03) | Local outcome events distinguish waiting, declined, blocked, failed, incomplete and interrupted. History-write failure is reported separately. No external delivery. |
| P12 | Integration, Windows checks and packaging | Latest Linux regression, six browser-independent live scenarios and clean offline package verified. Windows/browser verification and actual provider remain open. |

## P04-T01 expanded · Project-local installation, AI customization and uninstall · 1 January 2027

**User-approved change** · Reopen P04-T01 before continuing the browser matrix. Install the npm package into a dedicated `QA-Assistant/` prefix in a new or existing project. The generated framework and its independent dependencies stay at the project root. The user also chose AI customization of the framework and local private state, with confirmed permanent removal after exporting history into a single root-level JSON archive. The earlier Windows API workflow was reported working by the user, but must be revalidated against the new install layout. Developed in `feature/project-local-installation` from `Dev` at `b3b2e37`. On 2 January 2027, the owner directed integration into `Dev` through [PR #18](https://github.com/betkarakash/QA-Assistant/pull/18), merged at `ffe84b8`. This is not a P04 completion or release approval. Windows and the remaining agreed acceptance checks are still required.

### P04-T01 acceptance checklist

- [x] Install a real offline tarball into `QA-Assistant/` without touching the root npm manifest (Linux package check).
- [x] Resolve the parent project and create the scaffold beside the installation; reject unrecognized/linked reserved paths and nonempty framework roots (Linux package and regression checks).
- [ ] **QA-005 / P04-T01 root binding:** user reported an unexpected scaffold destination during manual Windows UAT. A fresh package-install reproduction confirmed that the earlier CLI accepted an explicit alternate root. Fix: lock a dedicated installed CLI to its canonical parent root across all tasks; no editable root question; review displays exact destination. Linux retest: 96/96 regression tests, 21 diagnostics, offline and live packed-install scenarios, guided AI mock approval at the fixed root and guided decline (no framework created) all passed. Package version advanced to `0.2.0-dev.1` to avoid stale tarballs. Windows retest of this version remains mandatory.
- [ ] **P04 guided questionnaire review:** agree the Bootstrap question sequence with the owner, then implement/test the approved prompts. Refer to [the task questionnaire checklist](GUIDED-QUESTIONNAIRE.md) for every task grouped under its respective priority.
- [x] Protect installation, state and history archive paths from framework inventory, target fingerprints, staging and generated writes. Keep the project independently executable (Linux regression and live API check).
- [x] Store project-local state in the dedicated prefix; preserve legacy external-state mode for non-local installations. Do not silently migrate old external state.
- [x] Provide permission-gated AI customization of supported Playwright project name, description and browser/API projects, followed by exact scaffold approval (mock model QA only; not arbitrary model-generated executable code).
- [x] Require explicit removal confirmation, archive all local JSON outcome/usage/review history records, block invalid history/active locks, then delete only the tool folder. Root framework and its independent execution survive (Linux package/live API checks).
- [x] Windows regression and dedicated package installation tests reported successful by the project owner on the earlier `0.2.0-dev.0` feature-branch build; detailed transcript not supplied.
- [x] Owner reported successful Windows regression/package retest at the integrated `0.2.0-dev.1` checkpoint (terminal transcript not supplied; user-reported evidence).
- [ ] Manually exercise the installed CLI's guided AI Bootstrap at the fixed project root and confirmed archive-and-delete scenarios on Windows; retain evidence of directory placement and independent framework execution.
- [ ] Validate a real user-approved model provider and user acceptance of the bounded customization.
- [ ] Revalidate P04-T03 through P04-T09 for the project-local layout, including the full browser matrix; only then close P04.

**QA evidence** · Linux Node.js 24.24.0: 94/94 regression tests, 21/21 diagnostics, both offline and live packed-install checks, all five real API scenarios, and three browser-independent migration/TypeScript scenarios passed. The installed CLI's independent API test passed after deletion of the assistant. A separate Linux pseudo-terminal check exercised guided profile setup, AI Bootstrap against a loopback mock, review and confirmed uninstall successfully. Windows, real provider and browser-dependent checks remain open. History archives contain all regular workflow history records, not separate credential stores, backups, target keys or pending reviews. The archive may contain sensitive recorded data; keep it private. Removal blocks rather than silently truncates history above 64 MiB.

## Dev integration and QA checkpoint · 2 January 2027

- [x] Audit all 18 remote branches: the 15 other feature/fix branches were already ancestors of `Dev`; PR #18 contained the sole outstanding development branch (four commits).
- [x] Merge PR #18 to `Dev` at `ffe84b8`; confirm zero open pull requests and zero unique commits on all 16 non-core branches. Preserve `main` unchanged; it has separate release history.
- [x] Re-run Linux regression on the exact merged implementation tree: 96/96 automated checks, 21/21 built-in diagnostics, and the offline packed-CLI installation/root Bootstrap/removal scenario passed.
- [x] Remove the 16 verified merged remote branches: the owner completed the cleanup, and GitHub re-audited on 2 January 2027 lists exactly `main` and `Dev`, zero open pull requests, and the unchanged integrated checkpoint `baa8ee3`.
- [ ] Complete Windows `0.2.0-dev.1` package/root-binding/manual guided acceptance, real provider, and the full browser matrix before P04 close. Questionnaire review/approval continues separately.

## Guided questionnaire review by priority

The owner requested a review of the prompts after each task selection. Review Bootstrap first; then inspect/adopt (P05), migrate (P06), model and permissions (P07), automate (P08), execute (P09), undo/recover/resume (P10), status/reporting (P11), and package/uninstall/release (P12). Each questionnaire needs owner agreement, implementation where needed, and positive/negative/cancel QA. Existing exact approval and permission gates must stay intact. See [GUIDED-QUESTIONNAIRE.md](GUIDED-QUESTIONNAIRE.md) for the current and proposed questions. Do not treat proposed questions or pending design decisions as approved.

## P04 Windows regression follow-up · 1 January 2027

**Windows evidence on `Dev` at `ae1bd5d`** · Node.js 26.15.1, npm 11.21.3, clean checkout and offline install. Regression: 84 passed, one failed, zero skipped. All 21 built-in diagnostics passed. The Bootstrap preview printed the correct file count, but Node inserted ANSI inspection colors around the number and the exact assertion failed. The failure was reproduced on Linux with `FORCE_COLOR=1`.

**Fix branch** · `fix/p04-bootstrap-validation`. Format status messages as a single sanitized string instead of passing numeric arguments to `console.log`. Added a forced-color regression covering both fresh and empty destinations and the read-only preview invariants. The new test failed before the correction and passed after it.

**Retest** · Linux Node.js 24.24.0: 86 automated tests passed both normally and with forced color; zero failures or skips. All 21 built-in diagnostics passed. Windows regression was subsequently reported successful by the project owner, who approved PR #17; merged to `Dev` at `b3b2e37`. P04 remains open for the project-local installation change and full browser matrix.

## QA defect correction · 31 December 2026

**Audited base** · `Dev` at `6e69b7ba6de66b88be3f134fa71f81c14977526d`. A read-only audit reproduced three defects despite the green regression suite; work is isolated on `fix/qa-approval-integrity`.

| Defect | Correction and retest |
| --- | --- |
| QA-001 — false-positive authoring approval | Exact generated spec, case ID and applicable project must match before execution. A real Playwright repro previously authorized an ignored generated spec using an unrelated passing case. It now blocks discovery, refuses the generated failing test when discovered, and saves only after the real generated test passes. Duplicate or reused identities are rejected. |
| QA-002 — dotenv change did not invalidate approval | Bind the review/approval to a per-project keyed digest of the known target variables and bounded private dotenv inputs. A changed input blocks resume and execution; target changes during discovery stop launch, and changes during execution cannot pass. Private contents and individual hashes are not stored. Linked inputs are blocked; staging never copies or certifies private dotenv inputs. |
| QA-003 — stale approval shown as current | Status reports current, stale revision, stale target, needs-review, read-required, unavailable or not-approved. Only a current approval exposes an approved revision; read permission is respected. |

Follow-up QA also corrected the unchanged-content validation shortcut (scope, target, revision and exact current case evidence are now required) and reproduced/fixed the creation of new private target inputs inside staging. Older receipts and approvals need renewal, and older generated features must revalidate. See [the usage guide](USAGE.md#reviews-permissions-and-profiles) for the upgrade path.

**Final verification** · 85 automated tests (zero failed or skipped), five live API scenarios (including both defect repros), three browser-independent migration/TypeScript scenarios, 21 built-in diagnostics, and a clean offline installation of the 44-file package all passed. The demo dry run previewed 11 files and created neither project nor settings. The browser-dependent migration/undo scenario was not run.. Latest Windows, full Chromium/Firefox/WebKit and actual model-provider checks remain outstanding. This is a development-branch defect verification, not a release sign-off.

## Integrated development checkpoint · 31 December 2026

All implemented changes through P11 are integrated into `Dev` via PRs #6–#14. The tested P11 source tree was published unchanged. `main` remains at the previously validated development snapshot. No release has been promoted.

| Latest Linux verification | Result |
| --- | --- |
| Node.js 24.24.0 / npm 11.21.3, `npm test` | 76 passed, zero failed or skipped. |
| Offline built-in checks | 21 passed. |
| `npm run test:playwright`, Playwright 1.62.1 | All three live API/discovery and scope scenarios passed, including separately executed approved tests and intentionally failed assertions. |
| Selected migration/TypeScript scenarios, TypeScript 5.9.3 | All three browser-independent scenarios passed: negative migration checks, project config parity, TypeScript API authoring/traceability. The first browser-dependent migration/undo scenario was intentionally not run. |
| `npm pack` and clean offline installation | 43 packaged files; 21 installed-package checks passed. Demo preview listed 11 files and created neither destination nor settings. |

Windows/Edge was verified on an earlier build only. This Linux environment lacks runnable browser binaries; the latest UI migration/undo and Chromium/Firefox/WebKit matrix are unverified. The real provider is unverified; the connector's mock and replacement-model tests are not provider evidence. P05/P06/P08 are limited to the bounded workflows already described, not general shared-code rewriting or arbitrary framework automation. Q11–Q22 remain provisional. Do not promote this build to `main` without closing the release gates. See [Windows verification steps](WINDOWS.md).

## Local workflow outcome reporting · 31 December 2026

**RP01–RP03** · Live dispatch under the project lock records a terminal stop with action, flow step, exit code and available reviewed scope. Pending review, missing permission or confirmation, requested clarification, declined review, blocked prerequisites, failed checks and incomplete runner outcomes remain distinct. Existing detailed validation events are retained. Dry runs, inspection and status stay read-only, and failure before acquiring the workflow lock is reported only on the terminal. Unexpected exception payloads and requirement text are not copied into the stop record. Rollback records the result and unresolved count; the terminal and backup identify the affected paths.

If writing local history fails, the actual project outcome is still reported with a warning. An otherwise successful command exits 2; an already failing or paused command keeps its own outcome code. Check status and the backup rather than repeating a possibly committed action. No external delivery or retention policy adopted (Q18–Q20 provisional).

**Verification** · 76 automated tests passed, including four new history and fault-injection checks.

## Interrupted-save safety · 31 December 2026

**CT03–CT04** · Status identifies the interrupted run ID so its backup can be located. Lock cleanup preserves a replacement rather than deleting it; recovery stops if a recorded lock or review marker has changed. A hard-exit regression terminates the process after approved files and backup are written but before the manifest is committed. Recovery retains the backup, does not claim the project is ready, preserves a subsequent manual edit and blocks reuse of that approval. These are local safety checks, not automatic rollback or a guarantee against arbitrary external modification.

**Verification** · All 72 automated tests passed, including six recovery integration tests, including the actual hard exit and lock replacement. Windows verification remains pending.

## Execution selection and evidence · 31 December 2026

**EX01–EX06** · Select by project and literal title/case ID, exact feature specification names, one exact project-relative specification path, and one exact tag such as @smoke. Use either feature or spec; combine with project/tag/title. Filtered discovery must stay within both requested scope and the exact approved identity manifest before launching. Compare actual results with discovery and the filters; a scope mismatch cannot be reported as a complete pass. Untrusted or runtime-dependent configuration can still change discovery between commands; use trusted projects.

Normalize attempts, duration, expected status, tags, attachment count and categorical failure hints (assertion mismatch, timeout, setup/environment, data, code, unknown). Raw error messages/stacks and attachment paths are not retained by this evidence normalizer. A hint is not a diagnosis or a product-defect claim; QA must confirm cause and owner. No automated repair added, Q17 remains provisional.

**Verification** · Linux: 70 automated tests passed; focused results regressions passed after tag and file filter normalization. Three live API scenarios passed across the regression runs, including feature/spec/tag combinations, unmatched selection and a deliberately failed assertion with raw error redacted. Windows and full browser verification pending.

## Criteria traceability and TypeScript authoring · 31 December 2026

**AU01–AU10** · Require exact quotations from the supplied brief, unique criterion IDs, case-to-criterion links and explicit reasons for any uncovered extracted criteria. Both QA gates display the supplied evidence, links, gaps and validation results. The approved feature manifest stores the traceability map with its evidence digest and language. This proves literal attribution and planned coverage links, not that a model understood or extracted every requirement; QA must review completeness and assertions. An old pending authoring review without traceability needs a new plan; previously approved execution is unaffected. Identical user-owned specs are not claimed as assistant-owned.

Use `--language ts` for TypeScript drafts; the JavaScript default is unchanged. Verify all proposed TS files in staging using local TypeScript and the project config when present, then run the explicitly selected Playwright projects. This build still uses its scoped spec naming and does not rewrite user-owned shared modules. The scenario input decision remains open.

**Verification** · Linux: 68 automated tests, both live JS API scenarios and one live TS authoring/API scenario passed. The TS scenario type-checked both draft layers, reviewed the exact criteria at both gates, ran the approved API test and passed standalone execution. UI browsers and Windows remain pending.

## Model readiness · 31 December 2026

**AU01–AU06** · `model-check` uses only a synthetic requirement with the selected adapter, requires the usual share authorization, and validates the draft contract without saving project files or executing tests. Record numeric provider-reported prompt/completion/total counts in local history when available; never estimate missing usage or retain raw prompts, responses, or keys in the usage record. No provider fallback and no usage cap added. Q14 remains provisional.

**Verification** · 64 automated tests passed. Mock integration coverage demonstrates dry-run and denied-share behavior, synthetic-only sharing, draft validation and numeric-only history. A reachable real model profile and authorized live verification remain pending.

## Project-aware migration · 31 December 2026

**MG01–MG05** · Inspect the selected specifications' static callers; refuse a plan that would change source files referenced by unrelated project files. Unmapped/dynamic references remain a QA review concern. Where a root tsconfig.json exists, type-check the selected TypeScript specs with a temporary, no-emit configuration extending the staged project config so compiler options and aliases are respected. The temporary config is removed before staged verification and never copied to the original project. Keep the existing full-suite parity gate; without a root config, use the original isolated type-check command. Complex type inference, ambient declarations or external configuration incompatible with the staging boundary and shared-module conversion still need a separately reviewed plan.

**Verification** · 62 automated tests passed. Two browser-independent live migration scenarios passed: regression rejection cases and an API-only project config that first rejects an unused variable under the configured policy, then converts and passes standalone execution. Original tsconfig remains unchanged. Full UI and latest Windows validation remain pending.

## Adopt convention mapping · 31 December 2026

**AD01–AD04** · Inspect and Adopt now collect bounded static module, fixture, page-object, helper and specification mappings. Local imports, shared-module callers and transitive affected specifications are hints, not an authorization to edit or a proven runtime dependency graph. Scope and extension hints are visible; unresolved relative imports, aliases, dynamic calls and omitted source are counted without printing source or raw unresolved paths. Inspection is read-only and a changed inventory invalidates Adopt's review. The approved inventory is saved with the baseline and refreshed after a successful feature migration. Real fixture execution remains permission-gated.

**Verification** · Linux: 61 automated tests passed, including three new mapping tests; both live API scenarios passed. Support for editing user-owned shared fixtures and tests still requires a separate scoped authoring implementation.

## Interrupted workflow recovery · 31 December 2026

**CT02–CT05** · Before any approved gate effect starts, persist a local marker with the run and review token. If the process exits unexpectedly, a new live workflow stops rather than reusing that decision. Status lists pending review tokens and process state. `recover --dry-run` previews; `recover --confirm` records an Interrupted outcome, invalidates the interrupted token and removes only a dead same-host workflow lock and marker. Unknown and live owners are preserved. The recovery command does not modify project files. Inspect the backup and prepare a fresh review before making further changes. It does not claim that an interrupted write was automatically rolled back.

**Verification** · Linux: 58 automated tests (four new recovery regressions), 21 built-in checks and both live API scenarios passed. Latest Windows/browser-matrix validation remains pending.

## Workflow prerequisites · 31 December 2026

**Scope** · P02 only. Q11–Q22 remain provisional at the user's request. No new integration, browser installation, recovery policy or workflow has been added.

- Bootstrap and read-only previews remain offline. Inspection does not execute project configuration.
- Adopt and Execute check the locally installed Playwright CLI and selection syntax before requesting a run. Execute still requires the approved revision and exact scope first.
- Migrate checks TypeScript and Node.js type declarations as well as Playwright before the full baseline and again at approved staged validation.
- Automate can draft before tools are installed. A warning explains that the pending draft cannot be validated without the required tools. The selected real model's endpoint, model name and local key availability are checked before asking to send requirements.
- At AU07 and MG03, absent prerequisites stop validation without consuming a saved approval. A changed project or settings still require a fresh review. Actual project code runs only after permission, and once validation starts the approval remains one-use.

The checks inspect readable local paths; they do not prove browser installation, the integrity of dependencies, external service reachability, successful fixture setup or passing tests. Those must be verified by a permitted run. Replacement runners can declare an optional preflight hook without depending on Playwright's layout.

**Verification** · Linux Node.js 24.24.0: 54 automated tests passed, including seven new regressions for offline tool checks, model configuration, selection validation, missing prerequisites and unconsumed approvals. All 21 built-in diagnostics, both live API scenarios and the browser-independent migration rejection scenario also passed. Windows and full browser checks remain pending.

## Bootstrap preflight · 27 December 2026

The foundation reached `Dev` and `main` through PRs #1 and #2. The README walkthrough followed in PRs #3 and #4. Work on `feature/project-preflight` started from `Dev` at `409ffbd`.

**ST02 and BS01** · Bootstrap checks whether the target is new or empty. It checks the parent for a new folder and the folder itself for an existing target. A preview can warn about write access without creating a file or requiring npm, Playwright, a browser or a model.

**CT03** · An empty folder and an absent folder previously had the same file fingerprint. A Bootstrap plan now records a fingerprint of the parent and the destination. The CLI checks it again on resume and after the final permission prompt. Older Bootstrap reviews need a fresh plan. See [Bootstrap reviews](USAGE.md#reviews-permissions-and-profiles).

**Verification** · On Linux with Node.js 24.24.0, 47 automated tests and four Playwright scenarios passed with zero skips. The installed package passed all 21 built-in diagnostics. Interactive checks confirmed that replacing the folder during the write prompt blocked creation and that a read-only folder still allowed preview. Windows permission behavior remains to be verified.

## Recovery and execution fixes · 27 December 2026

The [project guide](QA-Assistant-Project-Guide.md) covers the 55 files in the original `5dc20ec` snapshot. Both issues identified in that review have since been fixed on the foundation branch.

**CT04** · A failed save could remove a copied file in a replacement directory. Rollback now verifies the identities of the written file and every ancestor through the project root. Tests cover identical copies, replaced files, a moved ancestor, restoration in an unchanged folder and recovery of unaffected files.

**EX01 and EX02** · A Playwright configuration could switch from an approved JavaScript test to a same-titled TypeScript test. Approvals now store exact project-relative paths, projects and nested titles. The regression changes discovery without editing the project, checks that execution stops before EX03 and confirms the original selection still works. The JS/TS comparison key is reserved for MG05. [Older approvals need a new review](USAGE.md#reviews-permissions-and-profiles).

**Linux verification** · Node.js 24.24.0, Playwright 1.62.1, headless Chromium and TypeScript 5.9.3. The new rollback and approval regressions failed on the original code. Both original reproductions also passed independently after the fixes.

| Check | Result |
| --- | --- |
| `npm test` | 40 passed, zero skipped, including the offline self-test and rejection of older approvals. |
| `npm run test:playwright` | Both scenarios passed, including the JS/TS selection change. |
| `npm run test:playwright:migration` | Both scenarios passed, including standalone execution, migration, undo and negative checks. |
| Clean offline package install | All 21 built-in checks passed. A dry run previewed 11 files and left the destination absent. |

The Windows evidence below predates these fixes. This run did not repeat the Windows checks.

## Windows verification · 26 December 2026

Windows x64 build 26300, PowerShell 5.1, Node.js 26.15.1 LTS and npm 11.21.3. The live checks used Playwright 1.62.1, Edge 159.0.4402.78, TypeScript 5.9.3 and `@types/node` 24.19.5 in temporary projects. The [reproduction steps](WINDOWS.md#run-the-live-playwright-checks) keep the CLI free of runtime dependencies.

**Before edits** · At `61c83eb` all 26 tests, 19 embedded checks, the 11-file preview, API scenario and offline package check passed. A separate loopback run exercised the UI in Edge and the independent API test, migrated both login specs and passed both tests under standalone Playwright.

**Issues reproduced** · Windows returned a namespaced path from recursive directory creation. Rollback attempted to remove existing ancestors outside the project. A regression test intercepted those calls. In a second temporary project, an unrelated passing test allowed a migration review for a login spec outside the test directory. Both defects now have regression coverage.

| Check after changes | Evidence |
| --- | --- |
| `npm.cmd ci --offline --ignore-scripts --no-audit --no-fund` and `npm.cmd test` | 33 tests passed, zero skipped. Includes rollback boundaries, replacement folders, stale reviews, exact discovery paths and the offline CLI self-test. |
| `node bin/qa-init.mjs self-test` and demo preview | 20 embedded checks passed. Preview showed all 11 files and created neither the project nor local settings. |
| `npm.cmd run test:playwright` | Real local API scenario passed, including independent execution, adoption and scope restrictions. |
| `npm.cmd run test:playwright:migration` | Two scenarios passed. The first exercised both authoring reviews, standalone JS execution, a manual fixture case, adoption, migration, approved execution and undo. All four cases passed in the converted suite and after undo. The unrelated spec stayed unchanged. The second blocked an undiscovered JS file, a type error and a TS file excluded by the Playwright config. |
| Local package | Packed 38 files, installed offline into a clean directory and ran the Windows `qa.cmd` launcher. All 20 checks and the 11-file dry run passed. |

The migration fixture configured its full suite for API and one Chromium project using installed Edge. Firefox and WebKit were outside this check. Review decisions were scripted in disposable samples. The model tests used a local mock and a test double. A user-approved live endpoint remains unverified.

## Earlier Linux verification · 26 December 2026

Test environment used Linux x64, Node.js 24.24.0 LTS, npm 11.21.3 and the locally available Playwright 1.62.1 package.

| Check | Evidence |
| --- | --- |
| `npm test` | 26 tests including dry runs, blocking stale or repeated approvals, preserving edits on rollback, excluding private files, handling incomplete results and isolating model profiles |
| `node bin/qa-init.mjs self-test` | 19 embedded template and decision checks |
| `npm run test:playwright` | One real end-to-end API scenario. It bootstraps a temporary project, stages and validates the sample, saves after both approvals, executes, verifies independent Playwright execution and adopts a manual change. It also rejects a changed target, a wider scope and a missing case. |
| Local package | Built with `npm pack`, installed offline in a clean directory, checked all templates and reran the 19 embedded checks and the 11-file dry run. |

The optional Playwright check copies installed Playwright packages into an isolated sample. To reproduce in a fresh checkout with npm access, run `npm install --no-save --package-lock=false playwright@1.62.1` before `npm run test:playwright`. No browser installation is needed for that check.

## Release boundaries

Use one local process. A generated project must work independently of this CLI. The model may propose a draft. Only QA can approve it. The initial scaffold uses Playwright JavaScript with UI page objects and independent API tests.

Keep scenario import open, exclude dedicated selector recovery and defer the application explorer. Decisions 11–22 in the MVP design remain open. Treat any inherited prototype defaults as provisional. No distribution, deployment, external notifications or automatic test repair is planned in this checkpoint.
