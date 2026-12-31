# Windows checkout and VS Code

The intended checkout is `D:\Codex\QA Assistant`. The original checkout used `codex/qa-assistant-foundation`; use the current `Dev` branch for integrated verification. Keep the project you test in a separate folder.

## Connect the workspace

The [Windows setup script](../scripts/Open-QAWorkspace.ps1) expects Git for Windows, access to the private repository and the VS Code command `code.cmd`. Save the script outside the checkout and review it before running it in PowerShell. The parent directory `D:\Codex` must exist.

```powershell
.\Open-QAWorkspace.ps1
```

The script clones the feature branch into a new or empty destination. On a clean checkout of the same branch it accepts only a fast-forward from the expected origin. It checks that the local and remote commits agree. If the destination already contains design files or other work, it stops and preserves the folder.

It checks for the [OpenAI Codex extension](https://marketplace.visualstudio.com/items?itemName=openai.chatgpt), installs it through the [VS Code command line](https://code.visualstudio.com/docs/configure/command-line) if missing and opens the project. Open the Codex panel and complete [sign-in](https://developers.openai.com/codex/ide/) if prompted. Opening the editor alone cannot confirm sign-in.

## Sync the integrated development branch

For an existing checkout, run the following only when `git status --short --branch` shows no uncommitted changes. If it is not clean, preserve your changes on the current branch before switching. Do not use a reset or force pull.

```powershell
Set-Location -LiteralPath 'D:\Codex\QA Assistant'
git status --short --branch
git fetch origin
git switch Dev
git pull --ff-only origin Dev
git log -1 --oneline
```

If a local `Dev` does not exist, use `git switch --track origin/Dev` instead. Verify that the resulting revision matches the intended GitHub development checkpoint.

## Check the installation

Use Node.js LTS 22 or newer and npm. In the VS Code PowerShell terminal run the following.

```powershell
Set-Location -LiteralPath 'D:\Codex\QA Assistant'
git status --short --branch
git log -1 --oneline
node --version
npm.cmd --version
npm.cmd ci --offline --ignore-scripts --no-audit --no-fund
npm.cmd test
node .\bin\qa-init.mjs self-test
```

Verify that the status line shows the development branch tracking its matching origin. Compare the commit with GitHub before starting work. The [walkthrough](USAGE.md) includes an opt-in local sample.

## Run the live Playwright checks

Run these optional checks after `npm.cmd ci`. The first command downloads test tools without changing the package manifest or lockfile. The scenarios use temporary projects and a local loopback server. The API check needs no browser.

```powershell
npm.cmd install --no-save --package-lock=false --ignore-scripts --no-audit --no-fund playwright@1.62.1 typescript@5.9.3 @types/node@24.19.5
npm.cmd run test:playwright
```

The migration check runs the complete suite of a sample configured for API and one Chromium browser. This example uses installed Microsoft Edge. For a locally installed Playwright Chromium, omit the channel setting.

```powershell
$previousChannel = $env:QA_CHANNEL
try {
    $env:QA_CHANNEL = 'msedge'
    npm.cmd run test:playwright:migration
} finally {
    $env:QA_CHANNEL = $previousChannel
}
```

The first scenario reviews and runs UI and API tests, adopts a manual change, migrates only the login specs, verifies four cases and undoes the conversion. It runs Playwright independently before conversion, after conversion and after undo. The other scenarios check missing JavaScript or TypeScript specs, project-specific type checking and TypeScript authoring/traceability. All scenarios must pass. A missing tool or browser fails the check.


## Full browser matrix, separate from the migration fixture

The migration fixture restricts its browser selection to Chromium/Edge. To verify the template's full matrix, use a new, disposable local demo project. The following commands use the latest integrated assistant; do not use any existing test suite.

```powershell
$project = Join-Path ([System.IO.Path]::GetTempPath()) ("qa-matrix-" + [guid]::NewGuid())
node .\bin\qa-init.mjs bootstrap --root "$project" --demo --interactive
npm.cmd --prefix "$project" install
```

From the generated project, install Playwright's browsers and then return to the assistant checkout.

```powershell
Push-Location -LiteralPath $project
try {
    npx.cmd playwright install chromium firefox webkit
} finally {
    Pop-Location
}
node .\bin\qa-init.mjs automate --root "$project" --demo --project api,chromium,firefox,webkit --interactive
node .\bin\qa-init.mjs execute --root "$project" --project api,chromium,firefox,webkit --interactive
npm.cmd --prefix "$project" test
```

Review both authoring gates and the exact approval. Expect four results (one API case and one UI case per browser), all passing in approved and standalone execution. A browser installation or test failure blocks the full matrix claim; a successful API case is not a UI result. Keep the temporary project until the output has been reviewed. These are the release verification instructions, not a claim that the latest matrix has already passed.

## Real model check

Use `model --name` to configure a provider selected by the project owner. Keep the actual credential in the named environment variable; never paste it into the command or brief. Run `model-check --root "$project" --dry-run` first, then `model-check --root "$project" --allow share` only after confirming the chosen provider and synthetic-only transfer. This checks the model draft contract, not full authoring or test execution.
