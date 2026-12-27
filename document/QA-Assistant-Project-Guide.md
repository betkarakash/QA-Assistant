# QA Assistant · Project walkthrough

**27 December 2026** · Development build 0.2.0-dev.0 · [GitHub snapshot 5dc20ec](https://github.com/betkarakash/QA-Assistant/tree/5dc20ec61aa1968c1e56886b77122368522fd0b2) · 55 tracked files

**Current result** — We can create a standalone Playwright project, review sample UI and API tests, execute them, adopt changes, migrate a compatible login feature to TypeScript and undo the migration. The next priority is to close two reproducible defects in recovery and approval before the first merge.

The code is on `codex/qa-assistant-foundation`. Both `Dev` and `main` point to the initial documentation at `14cb83e`. The last commit removed shared VS Code settings and added `.vscode/` to Git exclusions. The tracker records a prior Windows checkout at `D:\Codex\QA Assistant` with the extension installed. Its current sync and sign-in state were not checked in this review.

[Follow a requirement](#follow-a-requirement) · [Find a file](#file-by-file) · [Check progress](#milestones) · [Read test evidence](#verification) · [Decide what comes next](#recommended-order)

## Follow a requirement

A user enters the wrong access code. The application should reject it. How do we prove that?

1. **Choose the starting point.** Bootstrap prepares a new, empty project. Adopt establishes what already works in an existing suite. Migrate is for a project that is ready to convert one feature. A verified project can skip setup.
2. **Translate the requirement into observable behavior.** In the demo, `AC-01` becomes `LOGIN-UI-01` and `LOGIN-API-01`. The first checks the visible message. The second checks the HTTP response and JSON body. A page can display an error while its API still returns a success code, so both checks have value.
3. **Review twice.** QA reviews the proposed tests at `AU07`. With run permission, the assistant checks the selected tests in a temporary working copy at `AU08`. QA then reviews the files and evidence at `AU09`. The approved changes are saved at `AU10`.
4. **Execute separately.** A user can request a run of the approved selection. The project’s own Playwright installation performs the run. Authoring approval and an execution result answer different questions. The report must show the cases that actually ran.
5. **Check independence.** The end-to-end test runs the suite directly with Playwright, adds another login case, adopts the change, converts the two login specs and reverses that conversion. The unrelated session test stays in JavaScript.

The demo uses prepared cases. The model path is separate and has only been exercised with simulated providers. A passing demo proves the workflow works for this example. Real requirement interpretation still needs evaluation.

### What lives where

| Location | What belongs there |
| --- | --- |
| QA-Assistant repository | The CLI, workflow code, templates, development tests and design documents described below. |
| Separate Playwright project | The generated or adopted tests, fixtures, page objects, configuration and installed dependencies. The suite can run without the assistant or a model. |
| Private project state | By default, `~/.qa-assistant/projects/<project-key>/` holds `manifest.json`, pending reviews, backups and run history. A temporary lock protects active work. `QA_HOME` can change the base directory. |

## File by file

Each filename opens the reviewed version on GitHub. Use your signed-in account for this private repository. In VS Code, press **Ctrl+P** and type the path to open it in your own checkout. **Ctrl+Shift+V** opens the Markdown preview.

**Suggested reading path** — Start with `bin/qa-init.mjs`, follow `src/cli/main.mjs` to `src/core/orchestrator.mjs`, then read `src/workflows/automate/index.mjs`. Compare what you find with `tests/e2e/playwright-api.mjs`.

### 1. Repository and Windows setup

These files make the assistant installable and keep development machines consistent. The project you generate will have a different `package.json`.

| File | What it does and why it matters |
| --- | --- |
| [README.md](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/README.md) | Start here to run the assistant or understand the branch policy. Its quick start points to the sample and the recorded checks. |
| [.gitattributes](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/.gitattributes) | Standardizes line endings. JavaScript, JSON and Markdown use LF. PowerShell uses CRLF so a Windows checkout stays predictable. |
| [.gitignore](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/.gitignore) | Leaves `.vscode/`, installed packages, credentials, local state and test reports out of new Git changes. You can still keep your own editor settings. |
| [package.json](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/package.json) | Defines the development version, Node.js 22 minimum, `qa` command, package contents and npm scripts. The assistant itself has no runtime npm dependencies. |
| [package-lock.json](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/package-lock.json) | Records the CLI package and the npm dependency tree for repeatable installation. Each generated Playwright suite manages its dependencies separately. |
| [scripts/Open-QAWorkspace.ps1](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/scripts/Open-QAWorkspace.ps1) | Clones or fast-forwards the correct clean branch, checks for the Codex extension and opens VS Code. It stops if it finds conflicting local work. Only the script syntax was verified. |
| [bin/qa-init.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/bin/qa-init.mjs) | Starts the CLI. It passes the arguments after `qa` to the command parser and displays a consistent failure if anything throws. |

### 2. Command line · src/cli

Guided prompts and typed commands enter the same workflows. This is the first place to look if a flag behaves differently from a menu choice.

| File | What it does and why it matters |
| --- | --- |
| [src/cli/main.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/cli/main.mjs) | Checks Node, parses arguments, shows the menu and help, and asks for a root folder and task options. For example, `--project api` selects the API project. |
| [src/cli/diagnostics.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/cli/diagnostics.mjs) | Runs the 20 built-in checks on templates and workflow decisions. These checks work without launching a browser or contacting a model. |

### 3. Shared decisions · src/core

The workflows share these rules. Permission to write answers whether the tool may edit files. A QA review answers whether these particular edits should be accepted.

| File | What it does and why it matters |
| --- | --- |
| [src/core/orchestrator.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/core/orchestrator.mjs) | Builds the project context, selects the model and runner, obtains a lock for changes and routes the command. The test suite can substitute a fake model here. |
| [src/core/permissions.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/core/permissions.mjs) | Applies Allow, Ask or Deny to each action. Current defaults allow reading, ask before writing, running or sharing, and deny removal. |
| [src/core/review.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/core/review.mjs) | Shows exact file changes and saves a one-use review ID for scripted runs. It checks the folder, revision, settings and target again before resuming. |
| [src/core/save.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/core/save.mjs) | Applies the accepted plan and updates project state. For example, Bootstrap marks the project ready, while Automate records the reviewed feature, files and validated selection. |
| [src/core/common.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/core/common.mjs) | Provides shared formatting, fingerprints, checks, step labels and error handling. It makes a failure point such as `CT03` recognizable across commands. |

### 4. Project operations · src/services

These modules do the work that several workflows need. Follow the last three files together to understand why a candidate passed or failed.

| File | What it does and why it matters |
| --- | --- |
| [src/services/project.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/services/project.mjs) | Checks paths, skips known private files, inventories the project and computes a fingerprint from file paths and contents. That fingerprint lets a later review detect edits. |
| [src/services/preferences.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/services/preferences.mjs) | Handles project status, permission changes and model profiles. Stores the name of the environment variable for an API key. Changing the model affects this project only. |
| [src/services/state.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/services/state.mjs) | Creates a private directory for each project and stores its manifest, lock and attempt history. The lock prevents two assistant operations from writing concurrently. |
| [src/services/changes.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/services/changes.mjs) | Backs up previous contents, applies changes and attempts recovery if a save fails. **Open CT04 issue** — a replacement folder can lose a copied file during rollback. |
| [src/services/staging.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/services/staging.mjs) | Tries changes in a temporary copy that links to installed dependencies. For migration it also runs the TypeScript compiler. It returns passing changes for final review. Only trusted code should run here. |
| [src/services/check-run.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/services/check-run.mjs) | Asks Playwright to list tests, checks the selection, then runs and compares the results. **Open EX02 issue** — saved approval can match the same test name under a different extension. |
| [src/services/verdict.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/services/verdict.mjs) | Reads test attempts and returns Passed, Failed, Flaky or Incomplete. It creates a common JS/TS identity for comparing a migration. Ordinary approval needs an exact file identity as well. |

### 5. Integrations · src/adapters

An adapter translates the assistant’s requests into the format expected by a particular tool. A new provider can implement this interface while approvals stay in the core.

| File | What it does and why it matters |
| --- | --- |
| [src/adapters/openai-compatible.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/adapters/openai-compatible.mjs) | Displays the outgoing brief and endpoint, checks sharing permission, calls `/chat/completions` and reads a structured draft or question. Tests used a local mock and a substitute model. |
| [src/adapters/playwright.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/adapters/playwright.mjs) | Starts the test project's installed Playwright CLI. It lists or runs tests, applies project and literal text filters, and reads a JSON report with the process exit code. |

### 6. User tasks · src/workflows

Bootstrap, Adopt and Migrate solve different setup problems. An approved existing project can go straight to Execute. Generating tests again is optional.

| File | What it does and why it matters |
| --- | --- |
| [src/workflows/bootstrap/index.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/workflows/bootstrap/index.mjs) | Checks for an empty destination and previews a standard or demo Playwright project. After approval, the save step creates it. Installing dependencies is a separate action. |
| [src/workflows/adopt/index.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/workflows/adopt/index.mjs) | Presents the inventory of an existing suite. With permission it runs the chosen tests to establish a baseline. QA then confirms the selection. Current support assumes one root configuration. |
| [src/workflows/migrate/index.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/workflows/migrate/index.mjs) | Finds exact `<feature>.spec.js` matches and proposes their existing code as `.ts` files. It takes a passing baseline first. Staging checks types and test parity. Complex rewrites remain open. |
| [src/workflows/automate/index.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/workflows/automate/index.mjs) | Checks whether a feature brief changed, requests a draft or loads the demo, protects manually edited specs and starts the first review. Authoring currently targets JavaScript. |
| [src/workflows/automate/draft.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/workflows/automate/draft.mjs) | Checks each case ID, UI or API layer, expected result and proposed filename. Rejects missing assertion patterns and common skip markers. QA still needs to judge whether the assertion proves the requirement. |
| [src/workflows/execute/index.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/workflows/execute/index.mjs) | Checks the approved revision and target before running the chosen tests. Records the result without calling a model. A failed run asks for QA review. |
| [src/workflows/undo.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/workflows/undo.mjs) | Reads the most recent assistant backup and proposes the reverse changes for review. This is a deliberate action after a save. Automatic rollback happens during a failed save. |

### 7. Generated project · src/templates

The assistant reads the `.txt` templates as text. It writes ordinary JavaScript into a separate Playwright project after review. The two test specs arrive during Automate, so a fresh Bootstrap has zero test results.

| File | What it does and why it matters |
| --- | --- |
| [src/templates/scaffold.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/templates/scaffold.mjs) | Assembles nine starter files, including two placeholders for empty test folders. Demo mode adds a server and a login page object for a total of eleven. |
| [src/templates/login.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/templates/login.mjs) | Defines the example requirement `AC-01` and its two cases, `LOGIN-UI-01` and `LOGIN-API-01`. It reads the prepared test templates so the demo is repeatable offline. |
| [src/templates/common/playwright.config.js.txt](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/templates/common/playwright.config.js.txt) | Separates API specs from UI specs. Defines Chromium, Firefox and WebKit projects and a Chromium channel option for Edge or Chrome. Configuring a browser alone does not verify it. |
| [src/templates/common/fixtures/test.js.txt](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/templates/common/fixtures/test.js.txt) | Exports the standard `test` and `expect` helpers through a project-owned file, giving tests a shared place to import them. |
| [src/templates/common/fixtures/api.js.txt](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/templates/common/fixtures/api.js.txt) | Wraps HTTP GET and POST calls. An API case can call the service directly without opening the UI. |
| [src/templates/common/pages/BasePage.js.txt](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/templates/common/pages/BasePage.js.txt) | Stores a Playwright page and provides navigation common to all page objects. A page object groups the actions a user can take on one screen. |
| [src/templates/demo/server.js.txt](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/templates/demo/server.js.txt) | Provides a temporary local sign-in page and `POST /session` endpoint. This lets the sample exercise a real HTTP request without external accounts. |
| [src/templates/demo/fixtures/test.js.txt](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/templates/demo/fixtures/test.js.txt) | Starts the local service for a Playwright worker, provides its base URL and closes the service afterward. A fixture manages reusable setup and cleanup. |
| [src/templates/demo/pages/LoginPage.js.txt](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/templates/demo/pages/LoginPage.js.txt) | Encapsulates how to fill Account and Access code, click Sign in and read the status. A button label change would usually be handled here. |
| [src/templates/demo/tests/ui/login.spec.js.txt](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/templates/demo/tests/ui/login.spec.js.txt) | Simulates an incorrect code in a browser and expects the status to read **Invalid sign-in**. The page object handles the clicks. |
| [src/templates/demo/tests/api/login.spec.js.txt](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/src/templates/demo/tests/api/login.spec.js.txt) | Posts a wrong code directly to `/session` and checks both HTTP 401 and the response message. This catches a wrong status even when the UI looks correct. |

### 8. Tests for the assistant · tests

These files verify QA Assistant itself. The demo specs above verify the sample application. Keeping those two purposes separate matters when interpreting the test counts.

| File | What it does and why it matters |
| --- | --- |
| [tests/helpers.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/tests/helpers.mjs) | Creates disposable projects, runs CLI subprocesses and prepares test tools. It lets each scenario start with predictable files and settings. |
| [tests/unit/project.test.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/tests/unit/project.test.mjs) | Exercises path boundaries, private files, permissions, stale reviews and rollback. Add the copied replacement-file regression here. |
| [tests/unit/results.test.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/tests/unit/results.test.mjs) | Checks verdicts, migration comparisons, individual file discovery, selection boundaries and invalid drafts. This is a good home for exact approval identity tests. |
| [tests/integration/cli.test.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/tests/integration/cli.test.mjs) | Runs commands together to verify previews, permission gates, one-use reviews, changed settings, sample authoring, Undo and migration previews. |
| [tests/integration/model.test.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/tests/integration/model.test.mjs) | Tests the permitted prompt, a simulated provider, a substitute model and isolation between projects. It cannot establish the quality of a real model's drafts. |
| [tests/e2e/playwright-api.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/tests/e2e/playwright-api.mjs) | Uses real Playwright against the local API. Exercises the reviews, Execute, independent execution, adoption and blocking stale or broader selections. |
| [tests/e2e/playwright-migration.mjs](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/tests/e2e/playwright-migration.mjs) | Runs UI and API cases, adds a manual case, adopts the suite, migrates login, executes and undoes it. Also verifies rejection of missing source or destination tests and TypeScript errors. |

### 9. Design and instructions · document

For the intended product, start with the MVP. For implementation progress, compare the tracker with the code and the newer checks in this guide.

| File | What it does and why it matters |
| --- | --- |
| [document/QA-Assistant-Vision.md](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/document/QA-Assistant-Vision.md) | Explains whom we want to help, the original goals and the problems manual testers encounter. |
| [document/QA-Assistant-MVP.md](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/document/QA-Assistant-MVP.md) | Defines the agreed MVP, 43 flow steps and decisions still open. The opening sentence about development having yet to start predates the implementation. |
| [document/qa-agent-pipeline-design.md](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/document/qa-agent-pipeline-design.md) | Preserves the earlier pipeline proposal, including Azure DevOps ideas. A proposal here does not mean the integration ships in the CLI. |
| [document/DEVELOPMENT.md](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/document/DEVELOPMENT.md) | Defines boundaries between modules, how to substitute model and runner adapters, and how contributors should verify changes. |
| [document/PROGRESS.md](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/document/PROGRESS.md) | Maps P01–P12 to implemented work and records Windows and Linux evidence. The two additional findings in this guide came after those recorded checks. |
| [document/USAGE.md](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/document/USAGE.md) | Walks through preview, setup, test authoring, review, execution and the other project paths with example commands. |
| [document/WINDOWS.md](https://github.com/betkarakash/QA-Assistant/blob/5dc20ec61aa1968c1e56886b77122368522fd0b2/document/WINDOWS.md) | Explains Windows prerequisites, checkout, npm setup and how to repeat the live Playwright checks with Edge. |

## Milestones

P numbers identify engineering milestones. Codes such as BS03 and AU07 identify decisions or operations a user encounters. They can be used to request specific changes.

| Milestone | Achieved on the feature branch | Still needed or limited |
| --- | --- | --- |
| Step 0 · Repository | GitHub branches, documentation, exclusions, Windows checkout and VS Code extension recorded | Current Windows sync and signed-in editor session unverified |
| P01 · Foundation | Modular Node.js CLI, npm commands, tests and independent package | Maintain the working base as features change |
| P02 · Setup | Guided and scripted commands, project settings and permission rules | Finish prerequisite checks for each operation and compare both interaction modes |
| P03 · Reviews | Project lock, single-use saved decisions and stale review checks | Improve clarification, interruption and recovery paths |
| P04 · Bootstrap | Preview, review and create a working JavaScript structure with page objects and independent API tests | Verify setup across supported targets. Dependency installation remains a separate step |
| P05 · Adopt | Inspect an existing project, capture a passing selection and review it | Identify shared fixture and helper dependencies, affected tests and permitted edits in larger suites |
| P06 · Migrate | Compare the complete configured suite, check types and verify each selected spec in the sample | Handle dependencies and features requiring real code or type changes beyond a compatible filename conversion |
| P07 · Model connector | Project-specific profiles, permission before sharing and tested mock responses | Evaluate real drafts against an approved provider, including clarification, errors and switching |
| P08 · Automate | Prepared demo, provisional brief input, draft checks, two QA reviews and verified save | Trace real criteria through cases and scripts, handle ambiguous requirements and support reviewed revisions |
| P09 · Execute | Project and literal title selection, Playwright runs and basic verdicts | Fix exact approval matching, broaden selection and explain likely causes of failures |
| P10 · Recovery and safeguards | Backups, reviewed Undo, automatic rollback and validation checks | Close the two findings below and add regression coverage |
| P11 · Reporting | Terminal output and local JSON history by attempt | Present redacted evidence, expected and actual results, issue owner and next action per case |
| P12 · Release checks | Local packaging, Windows Edge evidence and Linux Chromium validation | Complete browser coverage and the release exercise on a clean machine. Decide distribution before sharing |

## Verification

| Check | Result and limits |
| --- | --- |
| Linux automated suite | 33 passed with zero skipped. This includes a test of the offline diagnostics command. |
| Built-in diagnostics | All 20 checks passed. They overlap with the automated suite and should not be added to its total. |
| Playwright API | One end-to-end scenario passed against a local service. It covers independent execution, adoption and selection checks. |
| Playwright migration | Two scenarios passed. Four cases passed after conversion and again after Undo. Other checks caught missing source and destination specs and a type error. |
| Recorded Windows results | The tracker records Edge, API, packaging and the Windows launcher. The fresh run for this review used Linux with headless Chromium. Firefox, WebKit and a live model remain unverified here. |

### Two extra checks that exposed defects

**CT04 · Protect files in a replaced directory.** In a disposable project, a second operation moved a directory and copied it back before a simulated save failure. Rollback removed the copied file before checking the directory identity. The moved original remained intact. A regression test should require both copies to survive and the conflict to be reported. Check ownership of the affected paths before reversing file changes.

**EX01–EX02 · Bind approval to the exact test.** A project contained two identically titled login tests, one in JavaScript and one in TypeScript. The project chose between them through an environment variable. After approving the JS selection, changing that variable allowed the TS selection to run. Ordinary execution should require the exact relative path, extension, project and test identity. Only the migration comparison should treat JS and TS as equivalent. Older ambiguous approvals should require review again.

## Recommended order

1. **Fix the two defects first.** Add failing regression tests for both examples, fix the code, then repeat the offline and Playwright checks. Review the foundation pull request into `Dev` after these pass.
2. **Complete project preparation.** Finish task-specific checks and safe resume, verify Bootstrap on clean machines, then deepen Adopt before extending Migrate. Mapping dependencies first tells us what a conversion could break.
3. **Validate real model-assisted authoring.** With an approved endpoint, take a fresh, non-sensitive requirement through clarification, expected results, draft, both human reviews and independent execution. Keep scenario import undecided until its design is ready.
4. **Finish execution and evidence.** Make all, feature, case, tag and spec selection explicit. Demonstrate that missing, skipped, flaky and failing cases remain visible. Keep the original run when a corrected test is rerun.
5. **Rehearse the release.** Repeat the same feature across setup, authoring, adoption, migration and recovery on Windows and the supported browser targets. Record time to first passing test, manual corrections, unrelated changes and skipped checks. Cut a release branch from `Dev`. Bring fixes back to `Dev` and merge the validated revision into `main` only after release checks succeed.

**Open decisions** — Questions 11–22 still cover migration scope, model profiles, credentials and usage, permissions, approval lifetime, failure handling, recovery, reporting, integrations, demo choice and distribution. Current defaults are provisional.

**Future work** — Application Explorer and automatic framework recommendations are deferred. Dedicated selector recovery is excluded from MVP 1.0. Azure DevOps synchronization and external notifications remain proposals. The present implementation runs as one local CLI with replaceable modules.
