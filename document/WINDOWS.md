# Windows checkout and VS Code

The intended checkout is `D:\Codex\QA Assistant`. Use the first feature branch, `codex/qa-assistant-foundation`. Keep the project you test in a separate folder.

## Connect the workspace

The [Windows setup script](../scripts/Open-QAWorkspace.ps1) expects Git for Windows, access to the private repository and the VS Code command `code.cmd`. Save the script outside the checkout and review it before running it in PowerShell. The parent directory `D:\Codex` must exist.

```powershell
.\Open-QAWorkspace.ps1
```

The script clones the feature branch into a new or empty destination. On a clean checkout of the same branch it accepts only a fast-forward from the expected origin. It checks that the local and remote commits agree. If the destination already contains design files or other work, it stops and preserves the folder.

It checks for the [OpenAI Codex extension](https://marketplace.visualstudio.com/items?itemName=openai.chatgpt), installs it through the [VS Code command line](https://code.visualstudio.com/docs/configure/command-line) if missing and opens the project. Open the Codex panel and complete [sign-in](https://developers.openai.com/codex/ide/) if prompted. Opening the editor alone cannot confirm sign-in.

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

Verify that the status line shows the feature branch tracking its matching origin. Compare the commit with GitHub before starting work. The [walkthrough](USAGE.md) includes an opt-in local sample.
