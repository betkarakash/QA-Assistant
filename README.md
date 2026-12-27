# QA Assistant

QA Assistant is a Windows-first command-line tool for QA engineers who build and maintain Playwright suites. Preview changes, review drafts and run approved tests locally. Routine execution works without a model connection.

**Development build 0.2.0-dev.0** · The sample uses a local sign-in service. Start with the API example to try the complete review and execution cycle without a browser.

## Start here

Use Node.js LTS 22 or newer and npm. After [setting up the Windows checkout](document/WINDOWS.md), run these commands from the repository root.

```powershell
npm.cmd ci --offline --ignore-scripts --no-audit --no-fund
npm.cmd test
node .\bin\qa-init.mjs self-test
node .\bin\qa-init.mjs bootstrap --demo --dry-run --root "..\QA-Assistant-Demo"
```

The preview leaves the destination untouched. Follow the [sample walkthrough](document/USAGE.md) to create a project and try the two review gates. See [the build tracker](document/PROGRESS.md) for test evidence, limitations and what still needs verification.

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
| `main` | Initial documentation and successful releases |
| `Dev` | Integration branch. Merge features here through reviewed pull requests after checks pass. |
| `codex/qa-assistant-foundation` | First feature branch, based on the same initial documentation as `Dev` |
| `feature/*` | Subsequent features branch from `Dev` and target `Dev` in their pull requests. |
| `release/*` | Cut from `Dev` for release validation. Bring any release fixes back to `Dev`. |

After a successful release, merge the validated revision of `Dev` into `main`. Keep unreleased feature work out of that merge.
