# Try QA Assistant

Use Node.js LTS 22 or newer and npm. Run the PowerShell examples from the QA Assistant checkout. Use a **new sibling folder** for the sample. You can inspect a project or preview changes without a model or browser.

## Project-local installation

Pack the trusted source checkout with `npm.cmd pack --ignore-scripts --pack-destination <existing-artifact-folder>`. Keep the tarball **outside** the target project. From the target project's root, create the isolated npm prefix (stop if one already exists):

```powershell
$tarball = 'D:\Codex\QA-Assistant-Artifacts\qa-assistant-0.2.0-dev.1.tgz'
if (Test-Path -LiteralPath '.\QA-Assistant') { throw 'Inspect the existing folder first.' }
New-Item -ItemType Directory -Path '.\QA-Assistant'
npm.cmd install --prefix '.\QA-Assistant' --offline --ignore-scripts --no-audit --no-fund "$tarball"
$qa = Join-Path $PWD.Path 'QA-Assistant\node_modules\.bin\qa.cmd'
& $qa self-test
& $qa
```

The dedicated installed CLI is bound to its parent project even when invoked from another working directory. Its guided menu displays the fixed project root and never asks for another folder. An explicit `--root` may restate that same canonical root (including printed resume commands) but any other path is rejected before workflow state or files can be written. Source checkouts and non-dedicated legacy installs still accept explicit project roots. The guided menu operates one task at a time; select `model` to configure or select a named profile, then reopen the menu and choose `bootstrap` and opt into AI customization. `model-check` is optional and sends synthetic evidence only. A profile stores the **name** of the environment variable, not a credential value. Set the actual credential securely in the process environment before a model request.

**New project:** the parent root may contain only the recognized dedicated `QA-Assistant/` npm installation before Bootstrap. A name collision, linked or malformed installation, or any additional root file blocks Bootstrap. The framework's `package.json`, `playwright.config.js`, `tests/`, `pages/`, and dependencies are created in the parent, not under `QA-Assistant/`. The installed tool owns its separate npm manifest, `node_modules/` and private `state/`; `QA_HOME` only applies to legacy/source installations without this prefix. Previous external settings are not silently migrated. Tool state, the installation, and recognized history archives are excluded from project revision/target scanning, staging and proposed writes.

**Existing project:** install using the same prefix without changing the existing npm manifest. Add `/QA-Assistant/` and `/qa-assistant-history-*.json` to your project's `.gitignore` or local Git exclusions yourself, before adopting. The CLI writes a private `*` ignore file inside the dedicated prefix before live state writes; it never edits existing root Git settings automatically. Already tracked files are not untracked by an ignore rule. Use `inspect` followed by `adopt` after installing the framework's own dependencies. Linked or unrecognized reserved directories block inspection instead of hiding user files.

### AI-customized Bootstrap

The model can propose a JavaScript Playwright project name, a short description, and a nonempty set of `api`, `chromium`, `firefox`, `webkit` projects. QA Assistant translates those values to its existing POM/API templates. Arbitrary model-written shell scripts, dependency changes, paths, other frameworks and executable source are not accepted. The supported UI/API options do not guarantee that an actual application will work. User evidence and code still require individual review and validation.

```powershell
& $qa model --name local --url http://127.0.0.1:11434/v1 --model YOUR_MODEL --interactive
& $qa bootstrap --ai --brief 'Use an accounts automation project with API and Firefox coverage' --interactive
```

Provide only non-sensitive requirements. The exact outgoing text is displayed before permission to share. A dry run (`bootstrap --ai --brief '...' --dry-run`) never calls the model and cannot preview the exact AI-customized files until a permitted response exists. Failed or unsupported model proposals stop without writing framework files; the offline `bootstrap --demo` or plain `bootstrap` remains independent of any provider. Review the exact file plan and approve the write. Connectivity and real-model quality need separate QA.

### Permanently remove the project-local installation

```powershell
& $qa uninstall --dry-run
& $qa uninstall --interactive
```

The command displays the exact installation and export destination, and requires confirmation. After confirmation it acquires the local workflow lock, writes and flushes a single `qa-assistant-history-<run-id>.json` file directly under the project root, and removes only the recognized `QA-Assistant/` directory. An incomplete archive, invalid history, active/interrupted workflow or changed installation blocks deletion. If filesystem removal fails, the archive is retained and the folder may be partially removed; inspect both before retrying. Keep the archive private: it contains all regular JSON workflow outcome/usage/review history records, including possible internal test paths and names. It does not separately collect API credential stores, target keys, raw model settings, pending review bodies or source backups. These local state items are permanently lost with the installation; raw history records may themselves contain sensitive text. Very large history (over 64 MiB) blocks deletion rather than truncating the export. Do not run concurrent tools during removal. For a script, use `--confirm` only after reviewing the dry-run warning. The root framework continues to run with its own Playwright dependencies and `npm test`.

To validate packaging from the source checkout, run `npm.cmd run test:package`. It uses an actual offline tarball install in temporary new and existing project directories. With Playwright available in the source checkout, set `$env:QA_PACKAGE_LIVE = '1'` before that command to also author and run the sample API test before uninstalling and run it independently afterward; remove the variable after testing.

## Source checkout walkthrough

## 1. Preview the project

```powershell
$project = Join-Path (Split-Path -Parent $PWD.Path) 'QA-Assistant-Demo'
node .\bin\qa-init.mjs bootstrap --root "$project" --demo --dry-run
```

Check the destination printed beside ST01. At ST02 Bootstrap identifies a new folder or an existing empty folder and checks write access to the location it would use. A read-only preview can still display the plan if writing is unavailable. Choose a writable destination before creating files. The check uses filesystem metadata and creates no probe files. It cannot guarantee that a later write will succeed.

The preview shows the exact source of each proposed file. No folder, history or dependencies are created by a dry run.

## 2. Create the project

```powershell
node .\bin\qa-init.mjs bootstrap --root "$project" --demo --interactive
npm.cmd --prefix "$project" install
```

The first command asks for approval and permission to write. Run the second command only after BS04 reports that the scaffold was created. This separate npm install downloads Playwright. The generated project has page objects, API helpers and a temporary loopback login service. The suite is initially empty.

## 3. Verify a sample case

```powershell
node .\bin\qa-init.mjs automate --root "$project" --demo --project api --interactive
```

Review the UI and API changes, exact quoted criteria, planned case links and explicit coverage gaps at AU07. Confirm that all supplied requirements have been considered; structural traceability alone does not prove semantic coverage. The focused check runs the API case against the demo server in a working copy. It expects the server to reject an incorrect access code with HTTP 401. At AU09 the approval covers the displayed files. Only the validated cases can run through Execute.

For TypeScript, use a fresh feature/project and install TypeScript plus Node.js declarations locally:
```powershell
npm.cmd --prefix "$project" install -D typescript @types/node
node .\bin\qa-init.mjs automate --root "$project" --demo --language ts --project api --interactive
```
The TypeScript draft is checked in staging before selected tests run. A feature already using JS needs explicit migration before TS authoring. Do not select the TS option for an existing JS feature. Older pending authoring reviews require a fresh traceable plan.

## 4. Run the approved API test

```powershell
node .\bin\qa-init.mjs execute --root "$project" --project api --interactive
```

Expect one API result. Additional Execute filters are available; they always operate inside the approved selection:
```powershell
node .\bin\qa-init.mjs execute --root "$project" --feature login --project api --interactive
node .\bin\qa-init.mjs execute --root "$project" --spec tests/api/login.spec.js --interactive
node .\bin\qa-init.mjs execute --root "$project" --tag '@smoke' --interactive
```
The tag must exist in the approved suite; the demo has no @smoke tag by default. Do not combine feature and spec; either can be combined with project, literal match and tag. Discovery must return the requested exact files/projects/tags/titles. Results include categorical hints and attempt/attachment counts without storing raw error messages or attachment paths. QA must confirm suspected causes. To verify independence, run the saved suite directly.

```powershell
npm.cmd --prefix "$project" test -- --project=api
```

The sample uses a disposable local service. It needs no external model, credentials or browser for this API run.

## 5. Try the other paths

- **UI** · Install the desired browser from the sample folder with `npx.cmd playwright install chromium`, or set `$env:QA_CHANNEL = 'msedge'` to use an installed Edge browser. For an existing API-only approval, use Adopt below to validate and approve the expanded selection. The generated configuration also supports Firefox and WebKit.
- **Adopt** · Inspect first. Review static import links, fixture-scope hints, shared callers and affected specifications. They are bounded hints, not a full JavaScript parser, verified runtime graph or permission to modify shared files. Only run trusted project code. The baseline runs before approval.
- **Migrate** · Preview an exact JavaScript feature. Live conversion needs TypeScript, `@types/node`, removal permission, a passing full baseline, staged type and parity checks, then final review. Playwright must discover tests in every selected JavaScript spec and every staged TypeScript spec. If a file is missing, check the project's test directory, match patterns and exclusions before restarting migration. Where a root tsconfig.json exists, staged type checks extend it using a temporary no-emit configuration scoped to converted specs. A mapped external caller blocks migration so unrelated files stay unchanged. Static checks cannot prove every runtime reference, and ambient declarations or external configs may require a fresh plan. This prototype preserves JS-compatible source and changes spec extensions; it cannot infer missing types or rewrite shared modules.
- **Undo** · Preview reversing the most recent assistant file change. Independent edits block restoration. File removal is denied by default. Changing a permission invalidates pending reviews.

```powershell
node .\bin\qa-init.mjs inspect --root "$project"
node .\bin\qa-init.mjs adopt --root "$project" --project api,chromium --interactive
node .\bin\qa-init.mjs migrate --root "$project" --feature login --dry-run
node .\bin\qa-init.mjs undo --root "$project" --dry-run
```

## Task-specific prerequisite checks

Before live work, ST02 reports locally missing prerequisites and how to resolve them. Run the install commands in the test project, not in the assistant checkout.

| Task | Local prerequisites |
| --- | --- |
| Bootstrap | New or empty destination (recognized local QA-Assistant prefix allowed) and writable parent/folder. Offline templates need no npm install, browser or AI; opt-in AI customization requires a configured model and share permission. |
| Inspect / dry run / status | Relevant readable project or settings. No project code, Playwright, browser or AI execution. |
| Adopt / Execute | Declared Playwright dependency, one root config and the readable local Playwright CLI. Run `npm install` if missing. Execute also requires a current approved revision and selection. |
| Migrate | Adopt prerequisites, compatible JS files, removal permission, and local TypeScript plus Node declarations (`npm install -D typescript @types/node`). |
| Automate | A demo scaffold or a valid feature and brief. Real model authoring requires a configured model profile and its key variable, if specified. Missing Playwright is a draft-only warning; validation cannot start without it. |
| Undo | Most recent project backup and permitted, reviewed file changes; no model or runner required. |

Use comma-separated project names without surrounding spaces or duplicates (e.g. `api,chromium`). Execute's literal `--match` accepts up to 120 characters. Local metadata checks do not execute configuration, probe a model endpoint or download a browser. The appropriate browser and fixtures are checked during the permitted test run; API tests do not automatically require a browser.

If AU07 or MG03 cannot start validation because a required local tool is missing, the saved review remains pending. Install the tool and retry the same review only if the project and settings are unchanged. An npm install may change a tracked lockfile and invalidate the review; in that case, prepare a fresh plan. A validation that actually started still consumes its approval.

## Reviews, permissions and profiles

**Bootstrap reviews** · Leave the destination and its parent in place while reviewing. If the target was absent, let Bootstrap create it. Creating a folder manually after review, swapping an empty folder or replacing its parent requires a fresh Bootstrap plan. Reviews saved before this check also need a fresh plan. If CT03 stops the operation, rerun the preview and review the new plan.

**Upgrading from an earlier build** · Existing approvals and pending reviews created before the keyed target and generated-case checks require a fresh review. Use Adopt to revalidate an existing suite; for previously generated features, rerun Automate (use `--replan` if appropriate) and inspect each case's exact validation evidence. Existing test files stay in place. A match in an unrelated specification cannot validate a generated case. With explicit API/UI project selection, each applicable case must be found in each selected project; with the default selection, require each case in every discovered project for its layer. The unchanged-content shortcut applies only while the exact validation scope, revision and target remain current.

**Approval status** · `status` reports `approvalStatus` as `current`, `not-approved`, `stale-revision`, `stale-target`, `needs-review`, `read-required` or `unavailable`. Only a current approval exposes `approvedRevision`; `ready` means the project has been set up, not that its tests are approved. When read permission is ask, use `status --allow read` to check freshness. Status never overrides a deny or writes settings.

With no command, an interactive terminal opens a guided menu. With a command and no `--interactive`, a required review prints a one-use `resume` command. Check the path, diff, permission list and selection before using it. A permission grant alone cannot approve a change. Exit codes are 0 for completion, 1 for failed checks, 2 for a blocker and 3 for a pending decision.

```powershell
node .\bin\qa-init.mjs status --root "$project"
node .\bin\qa-init.mjs permissions --root "$project" --set share=deny --confirm
node .\bin\qa-init.mjs model --root "$project" --name local --url http://127.0.0.1:11434/v1 --model YOUR_MODEL --confirm
```

Use `model --name local --confirm` with the same root to reselect a saved profile. An optional `--key-env` accepts only the name of an environment variable. The command above keeps sharing denied. Set `share=ask` to review outgoing requests. A non-demo `automate --feature <id> --brief <text>` can request a draft from an OpenAI-compatible endpoint. The brief is provisional. Keep credentials and private information out of arguments, project names, test titles and model requests.

## Check a configured model without using project evidence

```powershell
node .\bin\qa-init.mjs model-check --root "$project" --dry-run
node .\bin\qa-init.mjs model-check --root "$project" --allow share
```

The first command is offline; the second uses the active model profile and sends only a built-in synthetic requirement after the project's share permission allows it. It validates the returned draft contract without applying the proposed files, running the test suite or contacting an application. It is not proof that generation for a real feature or the generated tests will pass. Keep the API key in its configured environment variable. Local JSON history records only numeric token counts reported by providers, if present, and the selected profile; no raw response, API key or prompt is saved by usage logging. Usage limits remain provisional (Q14).

## Recover an interrupted workflow

Use the following commands from the assistant checkout:

```powershell
node .\bin\qa-init.mjs status --root "$project"
node .\bin\qa-init.mjs recover --root "$project" --dry-run
node .\bin\qa-init.mjs recover --root "$project" --confirm
```

Status lists pending review tokens and the workflow, effect and recovery lock states without displaying candidate source. Recovery only clears a lock whose recorded process on this machine is confirmed dead. Live processes, foreign hosts, unrecognized legacy locks and a recovery operation's own lock are not removed automatically. If the recovery command itself is interrupted, inspect the local recovery lock and confirm its owner is no longer running before manually addressing it; never delete a live lock.

At an approved gate, the assistant persists an effect marker before consuming the review. When that effect is interrupted, recovery records it as **Interrupted** and prevents replay of its token, even if the old receipt still exists. A separately saved pending review remains available but must pass the usual revision and permission checks. No project files are changed during recovery. Use the runId in status to locate the corresponding file in the local backups directory; review that backup, inspect partial changes and start a fresh plan. Recovery does not claim that an interrupted save was committed or rolled back.

## Safety and current limits

If a save fails and CT04 lists unresolved paths, inspect those paths and the local backup before retrying. Automatic rollback leaves replacement files and folders alone, even when their contents match the proposed change.

A dedicated project-local installation stores per-project settings, checkpoints, backups and history under `QA-Assistant/state/projects/`. A legacy/source installation stores them under `~/.qa-assistant/projects/`; set `QA_HOME` to another private folder outside the project in that mode. Backups and pending changes contain source files. A working copy uses the project's installed dependencies and runs trusted code with the current user's access. Review project setup and generated code before permitting a run.

The inspector covers one root Playwright config, common project files and up to 5,000 files or 64 MiB. It excludes dependency folders, common secret files and test outputs. A changed tracked file, `QA_BASE_URL`, `QA_CHANNEL`, or project-local regular `.env` / `.env.*` / `.env-*` / `.env_*` input requires a new execution approval. The assistant hashes these inputs locally after project-read permission, then binds them into a keyed target fingerprint with a random key stored privately outside the project. It does not log, upload or copy the dotenv contents or their individual hashes. Preserve the local target key with the other private settings; a missing or invalid key requires review. The inputs are bounded (100 files, 1 MiB per file, 16 MiB total) and linked or non-regular dotenv inputs are blocked. Adopt and Execute check the real project. Staged authoring/migration validation refuses to run when such inputs are present or newly created in staging rather than copying private files or certifying a mismatched environment; use an explicitly configured, disposable test project for that validation. Changes inside ignored directories/dependencies, other application environment variables, transient changes between snapshots, or external services remain outside this check. Use a trusted test environment. The first version records outcomes and attempts locally. Confirmed attribution of failures and automated repair are deferred. Execution provides triage hints only.


## Read local outcome history

Use `status` to find the project's local history directory. Each regular event is a JSON file with a run ID and a unique attempt ID; recovery separately records the interrupted run. Use the run ID to group related review/validation events. Waiting for review and permission, declined, blocked, failed, incomplete and interrupted outcomes are distinct from the successful validation or save events. A stopped workflow is not a passing test run. History is not a complete audit: dry runs and reports before the project lock are terminal-only. Do not store sensitive data in test names, paths or briefs.

If RP03 reports a history-write failure, inspect local storage and the project status before retrying. Files and the manifest may already have been committed; an exit code of 2 in that case does not imply a rollback. A failing test run retains its nonzero outcome. No external reports are sent.
