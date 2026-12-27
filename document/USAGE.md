# Try QA Assistant

Use Node.js LTS 22 or newer and npm. Run the PowerShell examples from the QA Assistant checkout. Use a **new sibling folder** for the sample. You can inspect a project or preview changes without a model or browser.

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

Review the UI and API changes at AU07. The focused check runs the API case against the demo server in a working copy. It expects the server to reject an incorrect access code with HTTP 401. At AU09 the approval covers the displayed files. Only the validated cases can run through Execute.

## 4. Run the approved API test

```powershell
node .\bin\qa-init.mjs execute --root "$project" --project api --interactive
```

Expect one API result. To verify independence, run the saved suite directly.

```powershell
npm.cmd --prefix "$project" test -- --project=api
```

The sample uses a disposable local service. It needs no external model, credentials or browser for this API run.

## 5. Try the other paths

- **UI** · Install the desired browser from the sample folder with `npx.cmd playwright install chromium`, or set `$env:QA_CHANNEL = 'msedge'` to use an installed Edge browser. For an existing API-only approval, use Adopt below to validate and approve the expanded selection. The generated configuration also supports Firefox and WebKit.
- **Adopt** · Inspect first. Only run trusted project code. The baseline runs before approval.
- **Migrate** · Preview an exact JavaScript feature. Live conversion needs TypeScript, `@types/node`, removal permission, a passing full baseline, staged type and parity checks, then final review. Playwright must discover tests in every selected JavaScript spec and every staged TypeScript spec. If a file is missing, check the project's test directory, match patterns and exclusions before restarting migration. This prototype preserves JS-compatible source and changes spec extensions. It cannot infer missing types or rewrite shared modules.
- **Undo** · Preview reversing the most recent assistant file change. Independent edits block restoration. File removal is denied by default. Changing a permission invalidates pending reviews.

```powershell
node .\bin\qa-init.mjs inspect --root "$project"
node .\bin\qa-init.mjs adopt --root "$project" --project api,chromium --interactive
node .\bin\qa-init.mjs migrate --root "$project" --feature login --dry-run
node .\bin\qa-init.mjs undo --root "$project" --dry-run
```

## Reviews, permissions and profiles

**Bootstrap reviews** · Leave the destination and its parent in place while reviewing. If the target was absent, let Bootstrap create it. Creating a folder manually after review, swapping an empty folder or replacing its parent requires a fresh Bootstrap plan. Reviews saved before this check also need a fresh plan. If CT03 stops the operation, rerun the preview and review the new plan.

**Upgrading from an earlier build** · Execute checks the exact file, extension, Playwright project and full test title path. If EX01 says an older approval lacks exact test paths, use Adopt to review that selection again. If CT03 rejects a pending review for the same reason, restart its workflow. Existing test files stay in place.

With no command, an interactive terminal opens a guided menu. With a command and no `--interactive`, a required review prints a one-use `resume` command. Check the path, diff, permission list and selection before using it. A permission grant alone cannot approve a change. Exit codes are 0 for completion, 1 for failed checks, 2 for a blocker and 3 for a pending decision.

```powershell
node .\bin\qa-init.mjs status --root "$project"
node .\bin\qa-init.mjs permissions --root "$project" --set share=deny --confirm
node .\bin\qa-init.mjs model --root "$project" --name local --url http://127.0.0.1:11434/v1 --model YOUR_MODEL --confirm
```

Use `model --name local --confirm` with the same root to reselect a saved profile. An optional `--key-env` accepts only the name of an environment variable. The command above keeps sharing denied. Set `share=ask` to review outgoing requests. A non-demo `automate --feature <id> --brief <text>` can request a draft from an OpenAI-compatible endpoint. The brief is provisional. Keep credentials and private information out of arguments, project names, test titles and model requests.

## Safety and current limits

If a save fails and CT04 lists unresolved paths, inspect those paths and the local backup before retrying. Automatic rollback leaves replacement files and folders alone, even when their contents match the proposed change.

The CLI stores per-project settings, checkpoints, backups and local history under `~/.qa-assistant/projects/`. Set `QA_HOME` to use another private folder outside the test project. Backups and pending changes contain source files. A working copy uses the project's installed dependencies and runs trusted code with the current user's access. Review project setup and generated code before permitting a run.

The inspector covers one root Playwright config, common project files and up to 5,000 files or 64 MiB. It excludes dependency folders, common secret files and test outputs. A changed tracked file, `QA_BASE_URL` or `QA_CHANNEL` requires a new execution approval. Changes inside dependencies, other application environment variables or external services are outside this check. Use a trusted test environment. The first version records outcomes and attempts locally. Detailed attribution of failures and automated repair are deferred.
