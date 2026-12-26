# QA Assistant

QA Assistant is a Windows-first command-line tool for QA engineers who want to build and maintain Playwright suites. It will preview project changes, ask QA to review test drafts and run approved tests without requiring a model connection.

## Start here

This branch starts with the project documentation. Follow [the build tracker](document/PROGRESS.md) for implementation and validation status.

| Read | What it covers |
| --- | --- |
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
