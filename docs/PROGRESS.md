# QA Assistant build tracker

## Step 0 · Repository baseline

Initialized 26 December 2026 before implementation. The available plan begins with P01. This checkpoint records the repository, constraints and starting evidence separately from product flow ST01.

| Check | Result |
| --- | --- |
| Source | Private repository `betkarakash/QA-Assistant`, branch `codex/qa-assistant-foundation` from `main` at `5eff9c0` |
| Existing contents | Only `README.md` with the title and “Test”. No package, scripts, test baseline or local contributor rules. |
| Prior work | The separate QA Assistant 0.1.0 single-file prototype passed its 19 embedded checks here. These cover templates and logic only. |
| Build environment | Linux x64, Node.js 24.24.0 LTS, npm 11.21.3 and Git 2.56.1. GitHub branch creation and readback verified. |
| Pending | Native Windows checkout and validation. No Windows machine is attached to this build session. |
| Guardrails | [Contributor guidance](../AGENTS.md), secrets and output exclusions, line endings. Work is isolated from main. |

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
