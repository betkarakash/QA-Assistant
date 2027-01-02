# QA Assistant

QA Assistant is a Windows-first Node.js CLI for creating and maintaining Playwright projects. You review proposed files before they are saved. Once created, the test suite can run directly with Playwright.

**Private development build `0.2.0-dev.1`** · Install QA Assistant in a dedicated project-local npm prefix. Your Playwright project retains its own files and dependencies. The offline Bootstrap scaffold needs no model or browser; AI customization is opt-in.

## Install QA Assistant inside a project

Use a trusted tarball packaged from this repository. Store it outside the project. From a fresh, empty project root (or a trusted existing Playwright project), create a dedicated directory and install there, not in the framework's own npm manifest:

```powershell
$tarball = 'D:\Codex\QA-Assistant-Artifacts\qa-assistant-0.2.0-dev.1.tgz'
if (Test-Path -LiteralPath '.\QA-Assistant') { throw 'Choose a new installation folder or inspect the existing one first.' }
New-Item -ItemType Directory -Path '.\QA-Assistant'
npm.cmd install --prefix '.\QA-Assistant' --offline --ignore-scripts --no-audit --no-fund "$tarball"
& .\QA-Assistant\node_modules\.bin\qa.cmd
```

The installed guided menu is locked to the parent project; it displays the project root instead of asking for another folder. Choose `model` to configure or select a named model profile, then reopen the menu and choose `bootstrap` with AI customization, or `adopt` for an existing suite. The AI proposes a name, description and supported Playwright projects; QA reviews the concrete local template files before saving. The offline demo remains available. For an existing Git repo, add `/QA-Assistant/` and `/qa-assistant-history-*.json` to your Git exclusions before adoption; the installer does not edit existing framework files. See [installation, AI and removal instructions](document/USAGE.md#project-local-installation).

## Developer walkthrough: try Bootstrap from the source checkout

Use Node.js LTS 22 or newer. Open a PowerShell terminal in your QA Assistant checkout, in the folder containing `bin`, `src` and `package.json`. For example, if your checkout is at `D:\Codex\QA Assistant`, run the following.

```powershell
Set-Location -LiteralPath 'D:\Codex\QA Assistant'
node --version
node ./bin/qa-init.mjs --help
node ./bin/qa-init.mjs self-test
```

### 1. Preview a new project

Choose a new or empty folder beside the checkout. Its parent must already exist. Keep this terminal open so the following commands use the same `$project` variable.

```powershell
$project = Join-Path (Split-Path -Parent $PWD.Path) 'QA-Assistant-Demo'
node ./bin/qa-init.mjs bootstrap --root "$project" --demo --dry-run
```

Check the destination printed at `ST01`. Expect **11 files** at `BS02` and a dry-run message at `RP01`. The preview leaves the destination and local settings untouched.

### 2. Create the files

```powershell
node ./bin/qa-init.mjs bootstrap --root "$project" --demo --interactive
```

Review the proposed changes. If the location and files look right, enter `y` at the `BS03` approval prompt and again when asked to allow the write. Wait for **`[BS04] Scaffold created`** before continuing.

```powershell
node ./bin/qa-init.mjs status --root "$project"
Get-ChildItem -LiteralPath $project -Force
```

Expect `"ready": true`, a Playwright configuration, page objects, fixtures, a local demo server and empty UI and API test folders. An empty suite has no test result. **You can stop here to test Bootstrap alone.**

For a clean project without the login demo, omit `--demo` in **both** Bootstrap commands and choose a fresh folder. The standard preview contains **9 files**, including placeholders for the two test directories.

### 3. Optional · Run the first API test

The demo includes a local sign-in service. Install Playwright in the generated project using npm. The install needs network access unless the packages are cached. No browser or AI credentials are needed for this API example.

```powershell
npm.cmd --prefix "$project" install
node ./bin/qa-init.mjs automate --root "$project" --demo --project api --interactive
```

Review the UI and API drafts at `AU07`. Allow the run to check the API case in a temporary working copy. Review the evidence at `AU09` and allow the write if satisfied. After `AU10`, run the approved API case and then run it independently with Playwright.

```powershell
node ./bin/qa-init.mjs execute --root "$project" --project api --interactive
npm.cmd --prefix "$project" test -- --project=api
```

Expect one passing test. `LOGIN-API-01` submits a wrong access code and checks for HTTP 401 and the message `Invalid sign-in`. Only the API selection was verified here. See [the walkthrough](document/USAGE.md) for browser setup and approving a wider selection.

## Other ways to use the CLI

Run `node ./bin/qa-init.mjs` for the guided menu, or use `node ./bin/qa-init.mjs <command> --root "$project"` with the commands below.

| Command | When to use it |
| --- | --- |
| `inspect` | Inventory an existing project without executing its code. |
| `adopt` | Capture a passing baseline and review an existing suite or an expanded selection. |
| `migrate --feature login` | Preview with `--dry-run` before converting compatible login specs to TypeScript. |
| `automate` | Draft from supplied evidence; review criteria links and gaps, then final scripts. JavaScript by default; specify `--language ts` for TypeScript. |
| `execute` | Run an approved selection. Filter by project, literal match, feature, exact spec or tag. |
| `status` | View project readiness, current/stale approval, permissions and local history. |
| `model-check` | Validate a configured model's draft response using synthetic requirements only, without writing project files. |
| `undo` | Review a reversal of the most recent assistant file change. |
| `recover --dry-run` | Inspect an interrupted workflow; use `--confirm` to record and clear a verified dead lock without changing project files. |

Use `--interactive` for prompts. A scripted review pauses with exit code `3` and prints a one-use `resume` command. Review its scope before accepting. Exit code `0` means completed, `1` means failed checks and `2` means blocked. [Permissions and model profiles](document/USAGE.md#reviews-permissions-and-profiles) are specific to each project.

## Troubleshooting and known limitations

| Symptom | What to do |
| --- | --- |
| Node cannot find `qa-init.mjs` | Open the assistant checkout and confirm `Test-Path ./bin/qa-init.mjs` returns `True`. Keep the generated project separate. |
| `ST01` or `BS01` stops Bootstrap | Check the parent path and choose a new or empty folder. Use `inspect` for an existing suite. Keep existing files intact. |
| No tests after Bootstrap | Bootstrap prepares the folders. Use Automate to add the first reviewed tests. |
| `ST02` reports missing project tools | Run `npm install` in the generated project. Migration also requires `npm install -D typescript @types/node`. Draft previews remain available; a blocked validation review can be retried if the project and settings are unchanged. |
| `CT03` rejects a stale review | Restart the relevant workflow and review the changed inputs. |
| A workflow is interrupted or busy | Use `status` and `recover --dry-run`. Clear only a verified dead lock after reviewing the recovery plan. |
| `CT04` lists unresolved paths | Inspect the listed files and the local backup before retrying. Rollback preserves independent replacements. |
| `EX01` or `EX02` blocks execution | Check the target, project, exact file and test title. Use Adopt to review a changed selection or target; revalidate generated cases with Automate. Older approvals need a fresh review. |

Only run code you trust. A temporary working copy uses your account's permissions. Target validation tracks local dotenv changes without storing their contents; staged validation blocks private dotenv inputs instead of copying them. See the [review and safety guidance](document/USAGE.md#safety-and-current-limits). Keep credentials out of briefs and version control. Settings, reviews, backups and history live under `~/.qa-assistant/projects/` by default.

Adopt currently expects one root Playwright config. Migration preserves compatible JavaScript logic and checks TypeScript parity. It cannot rewrite complex shared modules. Model tests use a mock. Live-provider validation, Windows revalidation of the latest fixes, Firefox and WebKit are still pending.

## Remaining release gates

Development priorities P02–P11 have been integrated into `Dev` with local regression coverage. P04 has a working scaffold; P05–P08 still have intentionally bounded capabilities. This is a development checkpoint, not a release.

| Priority | What remains |
| --- | --- |
| P04 / P12 | Revalidate the latest integrated code on Windows, including the browser-dependent scenario, and exercise Chromium, Firefox and WebKit in a disposable sample. |
| P07 | Configure and explicitly permit a real model profile for a synthetic-only contract check. A mock does not prove actual endpoint compatibility. |
| P05 / P06 / P08 | Review real existing-project conventions and scope before adding controlled shared-code authoring and more complex migration. |
| Release | Review the provisional MVP decisions before promoting a verified revision to `main`. No external integrations or distribution added. |

See the [build tracker](document/PROGRESS.md) for verification evidence and the [Windows guide](document/WINDOWS.md) for the remaining platform checks.

## Design documents

| Read | What it covers |
| --- | --- |
| [File-by-file guide](document/QA-Assistant-Project-Guide.md) | Walkthrough of the 55 files at `5dc20ec`. The [build tracker](document/PROGRESS.md) records the subsequent fixes. |
| [MVP 1.0](document/QA-Assistant-MVP.md) | Current scope, stable workflow IDs and open decisions |
| [Product vision](document/QA-Assistant-Vision.md) | Original goals, design principles and discovery questions |
| [Pipeline design](document/qa-agent-pipeline-design.md) | Earlier design for Playwright and Azure DevOps, including optional integrations |
| [Development guide](document/DEVELOPMENT.md) | Module boundaries, review requirements and testing expectations |

Use the MVP for current decisions where earlier proposals differ. The commands in the design documents describe proposed interfaces.

## Branches and releases

| Branch | Purpose |
| --- | --- |
| `main` | Validated foundation and subsequent releases |
| `Dev` | Integration branch. Merge features here through reviewed pull requests after checks pass. |
| `codex/qa-assistant-foundation` | Original foundation, merged through PRs #1 and #2 |
| `feature/*` and `fix/*` | Features and defect fixes branch from `Dev`; target `Dev` in their pull requests after regression verification. |
| `release/*` | Cut from `Dev` for release validation. Bring any release fixes back to `Dev`. |

After a successful release, merge the validated revision of `Dev` into `main`. Keep unreleased feature work out of that merge.
