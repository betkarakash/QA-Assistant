# QA Assistant build tracker

## Step 0 · Set up the repository

The private GitHub repository began with a title and the word “Test” in the README at `5eff9c0`. The initial setup places the three design documents, development notes and this tracker in `document/`. The [README](../README.md) defines how changes reach a release.

- Seed `main` with documentation, file exclusions and line endings.
- Start `Dev` and the first feature branch, `codex/qa-assistant-foundation`, at that shared baseline.
- Develop on the feature branch. Review changes through a pull request to `Dev`.
- Sync the feature branch to Windows, open the checkout in VS Code and verify the Codex extension before confirming local setup.

**GitHub verified** · The shared baseline is `14cb83e`. All eight files matched the staged Git objects. Only the feature branch carries implementation work.

**Windows pending** · The [checkout guide](WINDOWS.md) and VS Code extension recommendation are ready. The PowerShell script, local checkout, editor sign-in and native tests still need a connected Windows session.

**Prior work** · The separate single-file 0.1.0 prototype passed its 19 embedded checks in Linux. Those checks cover templates and logic only.

## Implementation sequence

P numbers refer to development milestones. The flow IDs identify user-visible steps and stay stable across releases.

| Phase | Scope | Feature branch status |
| --- | --- | --- |
| P01 | npm package, ES modules and test harness | Implemented. No runtime dependencies. |
| P02 | CLI, project settings, permissions and preflight (ST01–ST04) | Implemented for the current workflows. |
| P03 | Orchestration, checkpoints and safe resume (CT01–CT05) | One-use checkpoints, scope checks and project lock. |
| P04 | Bootstrap, preview, review and verify JS Playwright POM and API projects (BS01–BS04) | Working JS scaffold and opt-in local sample. |
| P05 | Adopt existing conventions and baseline (AD01–AD04) | Read-only map, selected baseline and approval. One root config. |
| P06 | Migrate one JS feature with parity checks (MG01–MG06) | Preview and parity logic tested. Live TypeScript conversion pending. |
| P07 | Model connector and draft contract | Local mock endpoint and replacement model tested. Live provider pending. |
| P08 | Automate, two QA reviews and approved scripts (AU01–AU10) | Sample flow tested. Brief input is provisional. |
| P09 | Execute an approved revision and collect evidence (EX01–EX07) | API execution and scope checks tested. Failure classification remains manual. |
| P10 | Harden approvals, recovery and validation | Rollback, stale approval and permission tests included. Further hardening planned. |
| P11 | Local summaries and history (RP01–RP03) | Terminal output and local JSON records. No external delivery. |
| P12 | Integration, Windows checks and packaging | Linux checks in place. Windows and browser runs pending. |

## Verification · 26 December 2026

Test environment used Linux x64, Node.js 24.24.0 LTS, npm 11.21.3 and the locally available Playwright 1.62.1 package.

| Check | Evidence |
| --- | --- |
| `npm test` | 26 tests including dry runs, blocking stale or repeated approvals, preserving edits on rollback, excluding private files, handling incomplete results and isolating model profiles |
| `node bin/qa-init.mjs self-test` | 19 embedded template and decision checks |
| `npm run test:playwright` | One real end-to-end API scenario. It bootstraps a temporary project, stages and validates the sample, saves after both approvals, executes, verifies independent Playwright execution and adopts a manual change. It also rejects a changed target, a wider scope and a missing case. |
| Local package | Built with `npm pack`, installed offline in a clean directory, checked all templates and reran the 19 embedded checks and the 11-file dry run. |
| Still to verify | Windows setup, real browser interaction, live TypeScript migration and a user-approved live model endpoint |

The optional Playwright check copies installed Playwright packages into an isolated sample. To reproduce in a fresh checkout with npm access, run `npm install --no-save --package-lock=false playwright@1.62.1` before `npm run test:playwright`. No browser installation is needed for that check.

## Release boundaries

Use one local process. A generated project must work independently of this CLI. The model may propose a draft. Only QA can approve it. The initial scaffold uses Playwright JavaScript with UI page objects and independent API tests.

Keep scenario import open, exclude dedicated selector recovery and defer the application explorer. Decisions 11–22 in the MVP design remain open. Treat any inherited prototype defaults as provisional. No distribution, deployment, external notifications or automatic test repair is planned in this checkpoint.
