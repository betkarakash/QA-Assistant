# QA Assistant build tracker

## Step 0 · Set up the repository

The private GitHub repository began with a title and the word “Test” in the README at `5eff9c0`. The initial setup places the three design documents, development notes and this tracker in `document/`. The [README](../README.md) defines how changes reach a release.

- Seed `main` with documentation, file exclusions and line endings.
- Start `Dev` and the first feature branch, `codex/qa-assistant-foundation`, at that shared baseline.
- Develop on the feature branch. Review changes through a pull request to `Dev`.
- Sync the feature branch to Windows, open the checkout in VS Code and verify the Codex extension before confirming local setup.

**Windows status** · Checkout, editor and native verification pending. Initial development can proceed on the feature branch in Linux.

**Prior work** · The separate single-file 0.1.0 prototype passed its 19 embedded checks in Linux. Those checks cover templates and logic only.

## Implementation sequence

P numbers refer to development milestones. The flow IDs identify user-visible steps and stay stable across releases.

| Phase | Scope | Starting status |
| --- | --- | --- |
| P01 | npm package, ES modules and test harness | Planned |
| P02 | CLI, project settings, permissions and preflight (ST01–ST04) | Planned |
| P03 | Orchestration, checkpoints and safe resume (CT01–CT05) | Planned |
| P04 | Bootstrap, preview, review and verify JS Playwright POM and API projects (BS01–BS04) | Planned |
| P05 | Adopt existing conventions and baseline (AD01–AD04) | Planned |
| P06 | Migrate one JS feature with parity checks (MG01–MG06) | Planned |
| P07 | Model connector and draft contract | Planned |
| P08 | Automate, two QA reviews and approved scripts (AU01–AU10) | Planned |
| P09 | Execute an approved revision and collect evidence (EX01–EX07) | Planned |
| P10 | Harden approvals, recovery and validation | Planned |
| P11 | Local summaries and history (RP01–RP03) | Planned |
| P12 | Integration, Windows checks and packaging | Planned |

## Release boundaries

Use one local process. A generated project must work independently of this CLI. The model may propose a draft. Only QA can approve it. The initial scaffold uses Playwright JavaScript with UI page objects and independent API tests.

Keep scenario import open, exclude dedicated selector recovery and defer the application explorer. Decisions 11–22 in the MVP design remain open. Treat any inherited prototype defaults as provisional. No distribution, deployment, external notifications or automatic test repair is planned in this checkpoint.
