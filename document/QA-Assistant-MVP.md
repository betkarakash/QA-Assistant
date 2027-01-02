# QA Assistant | MVP 1.0

**Working design · 26 December 2026 · Flow map v1**  
This document brings the product vision, the agreed MVP choices and the automation pipeline into one proposal. Development has not started. The flow order and review points are open for feedback. Questions 11–22 remain undecided.

## The MVP in one minute

A manual QA uses one local CLI to prepare a Playwright project, turn known acceptance criteria into reviewable UI and API tests, and run approved tests. The project keeps working when QA Assistant is removed.

**Choose one project path when needed.** Bootstrap starts a new project. Adopt maps an existing suite and its conventions. Migrate converts one JavaScript feature to TypeScript. An already verified project can go directly to the task menu.

**Choose a task independently.** Automate creates or updates tests and ends at **Scripts approved**. Execute runs an approved revision and reports actual results. Either can be used alone. After Automate, QA can explicitly request Execute. A focused validation run during authoring does not count as a full execution.

| Starting situation | Prepare the project | Next action |
| --- | --- | --- |
| New, empty folder | Bootstrap at `BS01` | Automate at `AU01`. Execute after scripts are approved. |
| Existing Playwright suite | Adopt at `AD01` | Go straight to `EX01` for approved tests, or `AU01` for changed coverage. |
| Existing JavaScript feature | Migrate at `MG01` | Compare behavior and accept the feature before choosing another task. |
| Already verified project | Recheck at `ST02` and bypass setup via `ST03` | Pick Automate, Execute or finish at `ST04`. |

## Approved P04-T01 scope change · 1 January 2027

Use a dedicated `QA-Assistant/` npm prefix inside a new or existing project. The framework remains in the parent project root and retains its own npm manifest, dependencies and standalone execution. Bootstrap may start in a folder containing only this recognized installation; never overwrite an existing project. A dedicated installed CLI is bound to the parent project across tasks, shows that fixed root instead of prompting for another folder, supports selecting a model profile, and can use AI to propose a bounded JavaScript Playwright configuration before the usual scaffold review. Arbitrary generated framework code and technology selection remain separate extensions. Offline Bootstrap is still available.

Store local private state inside the installation by default. Provide a deliberate, confirmed uninstall operation that first exports the installation's workflow history records to one JSON archive at the project root, then permanently deletes only the recognized tool directory. Preserve the framework. Do not export credentials, target keys, source backups or pending review bodies. Block removal if a complete history export cannot be made. This is a user-approved change to installation and cleanup scope, not acceptance of unrelated provisional Q11–Q22 choices.

## Integrated flow

This overview shows the main handoffs. The detailed routes below define each step, including exceptions. The companion [QA-Assistant-Flows.pdf](https://chatgpt.com/library?file_id=libfile_2f32e32a8b908191a441c4a0bd69090d&account_id=personal) puts all 43 IDs on the first page. Select a step there to open its detailed route.

```mermaid
flowchart TD
    ST01["ST01 Open project"] --> ST02["ST02 Check prerequisites"]
    ST02 --> ST03{"ST03 Project path?"}
    ST03 -->|New| BS01["BS01 Bootstrap"]
    ST03 -->|Existing| AD01["AD01 Adopt"]
    ST03 -->|Convert| MG01["MG01 Migrate"]
    ST03 -->|Already verified| ST04{"ST04 Next task?"}
    BS01 --> BS04["BS04 Verify setup"]
    AD01 --> AD04["AD04 Reuse conventions"]
    MG01 --> MG06{"MG06 Accept feature?"}
    BS04 --> ST04
    AD04 --> ST04
    MG06 -->|Accept| ST04
    MG06 -->|Discard| CT04["CT04 Undo changes"]
    ST04 -->|Create or update| AU01["AU01 Automate"]
    ST04 -->|Approved tests| EX01["EX01 Execute"]
    ST04 -->|Finish setup| RP01["RP01 Summarize"]
    AU01 -->|Reviewed and saved| AU10["AU10 Scripts approved"]
    AU10 -->|Explicit run request| EX01
    AU10 -->|Done| RP01
    EX01 --> EX04["EX04 Collect evidence"]
    EX04 -->|After classification| RP01
    CT04 --> CT05["CT05 Explain stop"]
    CT05 --> RP01
    RP01 -->|Local only| RP03["RP03 Finish"]
    RP01 -->|Optional| RP02{"RP02 Delivery allowed?"}
    RP02 -->|Record decision| RP03
```

### How to request a change

Use **step ID + action + desired outcome**. To change only one branch, give its label and destination. For example, “At `AU07`, send **Revise** to `AU05` so QA can change the plan before regenerating tests.” To insert a check, say “Between `EX02` and `EX03`, require QA to confirm the target environment.”

Each ID always refers to the same point. Keep IDs when wording or order changes. Give additions a new unused ID, such as `AU11`, and mark removed IDs as retired. Never reuse a retired ID. Run IDs, case IDs and question numbers are separate.

## Step register

All actions use the project permission check at `CT01`. A review applies to the exact candidate. Pauses go to `CT02`, and changed inputs require a fresh review. A rejected or blocked operation goes to `CT05` after `CT04` if writes need recovery. A dry run shows a plan without applying changes and finishes at `RP01`.

### Start and select a task

| ID | Step | Action and evidence | Next |
| --- | --- | --- | --- |
| `ST01` | **Open the project** | Choose the project root and use guided prompts or a script. A saved run must reopen its checkpoint. | Start → `ST02` · Resume → `CT03` |
| `ST02` | **Check prerequisites** | Check the folder boundary, settings and required tools. Check credentials, a browser or a model only when the task needs them. | Ready → `ST03` · Blocked → `CT05` |
| `ST03` | **Choose a project path** | Choose Bootstrap for a new project, Adopt for an existing suite or Migrate for a JS feature. Skip setup only for a verified project whose settings are still valid. | New → `BS01` · Existing → `AD01` · Convert → `MG01` · Ready → `ST04` |
| `ST04` | **Choose the next task** | Create or change coverage, run an approved revision, or finish setup. A new empty suite must gain approved tests before Execute. | Author → `AU01` · Run → `EX01` · Setup only → `RP01` |

### Bootstrap · create a project

```mermaid
flowchart TD
    BS01["BS01 Check folder"] -->|Safe| BS02["BS02 Preview scaffold"]
    BS01 -->|Existing suite| AD01["AD01 Inspect suite"]
    BS02 --> BS03{"BS03 Approve?"}
    BS03 -->|Revise| BS02
    BS03 -->|Yes| BS04["BS04 Create and verify"]
    BS03 -->|Decline| CT05["CT05 Explain stop"]
    BS04 -->|Ready| ST04["ST04 Choose task"]
    BS04 -->|Write failed| CT04["CT04 Undo changes"]
```

| ID | Step | Action and evidence | Next |
| --- | --- | --- | --- |
| `BS01` | **Check the destination** | Confirm the intended folder, target environment and UI or API needs. Never overwrite an existing suite. | Safe → `BS02` · Choose Adopt → `AD01` · Conflict → `CT05` |
| `BS02` | **Preview the scaffold** | Show the proposed npm dependencies, Playwright configuration, UI page objects, API fixtures and file changes. | Review → `BS03` · Dry run → `RP01` |
| `BS03` | **Approve the scaffold?** | QA reviews the exact file plan, dependencies and commands. Apply only the scope permitted for this project. | Approve → `BS04` · Revise → `BS02` · Decline → `CT05` |
| `BS04` | **Create and verify** | Create the approved JavaScript scaffold. Run permitted setup checks. An empty new suite is ready for authoring, with no test verdict. | Ready → `ST04` · Undo writes → `CT04` |

### Adopt · work with an existing suite

```mermaid
flowchart TD
    AD01["AD01 Inspect repository"] --> AD02["AD02 Capture baseline"]
    AD02 -->|Available| AD03{"AD03 Confirm scope?"}
    AD02 -->|Blocked| CT05["CT05 Explain stop"]
    AD03 -->|Agree| AD04["AD04 Reuse conventions"]
    AD03 -->|Recheck| AD01
    AD03 -->|Decline| CT05
    AD04 --> ST04["ST04 Choose task"]
```

| ID | Step | Action and evidence | Next |
| --- | --- | --- | --- |
| `AD01` | **Inspect the existing suite** | Read rules, modules, package scripts, Playwright projects, page objects, fixtures, auth boundaries, helpers and reporters without running project code. | Mapped → `AD02` · Unsupported → `CT05` |
| `AD02` | **Capture the baseline** | With permission, record discovered IDs and a representative fixture run. Keep prior failures and skipped checks visible. | Evidence → `AD03` · Blocked → `CT05` |
| `AD03` | **Confirm the scope?** | Review conventions and risks with QA. Identify permitted tests, shared helpers and fixtures plus the callers a change could affect. | Agree → `AD04` · Recheck → `AD01` · Decline → `CT05` |
| `AD04` | **Reuse project conventions** | Save the agreed project mapping. Preserve worker lifetimes, test IDs, browser settings and existing commands. Existing tests still need an approved revision to run. | Ready → `ST04` |

### Migrate · one feature at a time

```mermaid
flowchart TD
    MG01["MG01 Select feature"] --> MG02["MG02 Record JS baseline"]
    MG02 --> MG03{"MG03 Approve plan?"}
    MG03 -->|Revise| MG01
    MG03 -->|Approve| MG04["MG04 Stage TypeScript"]
    MG04 --> MG05{"MG05 Matches baseline?"}
    MG05 -->|Mismatch| CT04["CT04 Discard or undo"]
    MG05 -->|Yes| MG06{"MG06 Accept feature?"}
    MG06 -->|Discard| CT04
    MG06 -->|Accept| ST04["ST04 Choose task"]
    MG06 -->|Accept and repeat| MG01
```

| ID | Step | Action and evidence | Next |
| --- | --- | --- | --- |
| `MG01` | **Select one feature** | Locate the feature's JavaScript tests, shared imports, configuration and dependents. Flag cross-feature changes for separate review. | Bounded → `MG02` · Unclear → `CT02` |
| `MG02` | **Record JS behavior** | Pin the revision, case IDs, browser projects, fixtures and results for the agreed comparison scope. Keep pre-existing failures visible. | Baseline → `MG03` · Missing evidence → `CT05` |
| `MG03` | **Approve the conversion?** | Review the file map, type and configuration changes, impact on shared code and undo plan. Leave unrelated features alone. | Approve → `MG04` · Revise → `MG01` · Decline → `CT05` |
| `MG04` | **Stage TypeScript changes** | Convert only the chosen feature in a working copy. Preserve selectors, assertions, data, IDs and fixture lifetimes. | Staged → `MG05` · Discard → `CT04` |
| `MG05` | **Compare with baseline** | Type-check, compare discovery and rerun the agreed selection. Missing IDs, new failures or unverified required checks prevent acceptance. | Matches → `MG06` · Mismatch → `CT04` |
| `MG06` | **Accept this feature?** | Review the final diff and comparison. Apply only the accepted version. Verify the saved change. Discard or undo on rejection or failure. Repeat only if QA chooses. | Accepted → `ST04` · Discard → `CT04` · Next → `MG01` |

### Automate · turn requirements into reviewed tests

```mermaid
flowchart TD
    AU01["AU01 Read evidence"] --> AU02{"AU02 New or changed?"}
    AU02 -->|No| AU03{"AU03 Review no change"}
    AU03 -->|Close| RP01["RP01 Summarize"]
    AU03 -->|Rescan| AU01
    AU03 -->|Replan| AU04["AU04 Update feature brief"]
    AU02 -->|Yes| AU04
    AU04 --> AU05["AU05 Map cases to criteria"]
    AU05 --> AU06["AU06 Draft tests"]
    AU06 --> AU07{"AU07 Approve draft?"}
    AU07 -->|Revise| AU06
    AU07 -->|Approve| AU08["AU08 Organize and validate"]
    AU08 -->|Correct| AU06
    AU08 -->|Verified| AU09{"AU09 Approve final scripts?"}
    AU09 -->|Revise| AU06
    AU09 -->|Approve| AU10["AU10 Save approved scripts"]
    AU10 -->|Finish| RP01
    AU10 -->|Run requested| EX01["EX01 Select approved tests"]
```

| ID | Step | Action and evidence | Next |
| --- | --- | --- | --- |
| `AU01` | **Read feature evidence** | Read the scoped feature, acceptance criteria and available contracts. Keep the input format open. Compare only against the last accepted feature revision. | Valid → `AU02` · Unavailable → `CT05` |
| `AU02` | **New or changed?** | Compare the relevant requirements, contracts and existing coverage. A missing feature brief also calls for planning. Incomplete evidence is a blocker. | Yes → `AU04` · No → `AU03` · Invalid → `CT05` |
| `AU03` | **Review no change** | Show the compared scope. QA may close, rescan, or explicitly replan the same feature with a reason after revalidating the evidence. | Close → `RP01` · Rescan → `AU01` · Replan → `AU04` |
| `AU04` | **Update the feature brief** | Record what the feature promises in a short requirements document (PRD). Preserve QA notes and pause on unclear expected behavior. | Clear → `AU05` · Clarify → `CT02` |
| `AU05` | **Map cases to criteria** | Plan each case with a stable ID, criterion, UI or API layer, inputs and expected outcome. Mark gaps explicitly. | Ready → `AU06` · Missing facts → `CT02` |
| `AU06` | **Draft the test changes** | Propose separate UI and API specs as needed. Reuse page objects, API clients and fixtures. Match the feature's language. Show shared-file impact. | Draft → `AU07` · Blocked → `CT05` |
| `AU07` | **Approve the draft?** | QA checks coverage, case IDs, expected results and assertions. Approval allows the draft to advance to validation. | Approve → `AU08` · Revise → `AU06` · Decline → `CT05` |
| `AU08` | **Organize and validate** | Group compatible cases while keeping IDs and isolation intact. Check discovery, compare coverage and run focused checks on the candidate. | Verified → `AU09` · Correct → `AU06` · Blocked → `CT05` |
| `AU09` | **Approve final scripts?** | Review the final diff, coverage gaps, affected tests and actual check results. Any change to the reviewed version requires a fresh decision. | Approve → `AU10` · Revise → `AU06` · Decline → `CT05` |
| `AU10` | **Save approved scripts** | Apply the approved diff with permission. Pin the revision and update the baseline only after saving. Record approval even if QA requests a separate run. | Approved → `RP01` · Run requested → `EX01` · Write failed → `CT04` |

### Execute · run approved tests

```mermaid
flowchart TD
    EX01["EX01 Select approved tests"] --> EX02{"EX02 Valid selection?"}
    EX02 -->|Invalid| CT05["CT05 Explain stop"]
    EX02 -->|Valid| EX03["EX03 Run Playwright"]
    EX03 -->|Any outcome| EX04["EX04 Collect evidence"]
    EX04 --> EX05{"EX05 Complete and passed?"}
    EX05 -->|Yes| RP01["RP01 Summarize"]
    EX05 -->|Issue| EX06["EX06 Classify issues"]
    EX06 -->|Report| RP01
    EX06 -->|Test code issue| EX07{"EX07 Request a fix?"}
    EX07 -->|Finish| RP01
    EX07 -.->|Optional after report| AU06["AU06 Open linked draft"]
```

| ID | Step | Action and evidence | Next |
| --- | --- | --- | --- |
| `EX01` | **Select approved tests** | Pin an approved revision, target and test scope. Choose all, feature, case, tag or spec and UI, API or both. A routine execution needs no model. | Chosen → `EX02` · Unapproved → `CT05` |
| `EX02` | **Check the selection** | Preview the resolved case and browser list. Check required fixtures, environment and permissions. Stop on zero matches or missing requested IDs. | Valid → `EX03` · Invalid → `CT05` |
| `EX03` | **Run Playwright** | Use the project's own runner and fixtures for the chosen scope. Keep the exit code. A failed or interrupted run still needs evidence collection. | Any outcome → `EX04` |
| `EX04` | **Collect the evidence** | Record selected and observed IDs, attempts, timestamps, expected and actual results, redacted logs and evidence paths. Keep the original run intact. | Collected → `EX05` |
| `EX05` | **Complete and passed?** | Check all selected cases. Record flaky, skipped and incomplete outcomes separately. Do not mark a partial or empty run as passed. | All passed → `RP01` · Any issue → `EX06` |
| `EX06` | **Classify each issue** | Separate suspected product, test code, environment, data and unknown causes. Keep evidence and an owner for each, including mixed failures. | Report → `RP01` · Script issue → `EX07` |
| `EX07` | **Request a reviewed fix?** | Optional under Q17. Save the original outcome first. If QA requests a fix, use the accepted intent for a new draft. Rerun the original scope separately after approval. | Finish → `RP01` · After report → `AU06` |

### Permissions, review and recovery

An **Allow** decision at `CT01` continues the requesting step. A valid `CT03` returns to the saved step. The chart shows pauses and stops that need a separate route.

```mermaid
flowchart TD
    CT01{"CT01 Action allowed?"} -->|Ask| CT02["CT02 Pause for QA"]
    CT01 -->|Deny| CT05["CT05 Explain stop"]
    CT02 -->|Respond| CT03{"CT03 Resume valid?"}
    CT03 -->|Stale| CT02
    CT03 -->|Reject| CT05
    CT04["CT04 Discard or restore"] --> CT05
    CT05 --> RP01["RP01 Summarize"]
    RP01 -->|Local| RP03["RP03 Record and finish"]
    RP01 -->|Optional| RP02{"RP02 Authorize delivery?"}
    RP02 -->|Send or skip| RP03
```

| ID | Step | Action and evidence | Next |
| --- | --- | --- | --- |
| `CT01` | **Check project permissions** | Before each action, apply Allow, Ask or Deny to its project, files and destination. Human review gates remain separate. Allow continues at the requesting step. | Allow → Return · Ask → `CT02` · Deny → `CT05` |
| `CT02` | **Pause for QA** | Save the run, step ID, pending question, scope and revision. Show what needs a decision. Scripted runs pause if approval or clarification is required. | Respond → `CT03` · Cancel → `CT05` |
| `CT03` | **Verify and resume** | Recheck the checkpoint, revision and approval scope. Resume the saved step once when valid. Never replay a completed write. Stale decisions need review. | Valid → Resume · Changed → `CT02` · Reject → `CT05` |
| `CT04` | **Discard or roll back** | Discard staging or restore only this attempt's authorized edits. Preserve unrelated work. Stop on a conflict and record anything left unresolved. | Record outcome → `CT05` |
| `CT05` | **Explain the stop** | Record the failing step ID, owner, reason and remedy. Distinguish blocked, declined, interrupted and rolled back. Recover partial changes through CT04 first. | Summarize → `RP01` |

### Results and history

| ID | Step | Action and evidence | Next |
| --- | --- | --- | --- |
| `RP01` | **Summarize the outcome** | Show the setup, authoring or test outcome with evidence, pending checks and the next action. Keep script approval separate from the execution result. | Local only → `RP03` · Sharing enabled → `RP02` |
| `RP02` | **Authorize delivery?** | Optional under Q20. Show the exact redacted summary, audience and channel. Send only with permission. Record sent, skipped, failed or uncertain separately. | Any decision → `RP03` |
| `RP03` | **Record history and finish** | Save the run and attempt IDs, step decisions, selected cases, evidence and outcome locally. Keep previous attempts. A reporting problem cannot turn a failed test green. | End |

### Review and exception rules

- **No change.** A valid comparison is required. A failed source read at `AU01` is blocked. Closing at `AU03` records **No change** without generating scripts. Replanning needs a feature and reason.
- **Permission and approval.** Permission to run a command is separate from QA accepting a test. A model cannot approve a change. A revised draft returns through both reviews. A repeated review pauses for QA at the configured attempt limit.
- **Failure and rerun.** At `EX06`, record every cause and owner. A service outage, missing data or a suspected product defect stays visible. If repair is enabled, `EX07` finishes the original report through `RP03` before starting a linked draft at `AU06`. Verify it through `AU07`–`AU10` and request a new `EX01` run of the original selection. Never weaken an assertion, change expected behavior, skip a case or overwrite the initial result to get a pass.
- **Evidence.** Keep one redacted record per run and attempt. Include the flow ID, project, feature, input revision, selection, QA decisions, changes, checks, errors, owner and next step. A notification failure cannot change a test verdict.

## MVP architecture and boundaries

One local Node.js process owns the workflow. The external model drafts content only when needed. Reading the project, enforcing permissions, applying changes, executing tests and recording results are deterministic operations. The planner, generator and optimizer are responsibilities within the CLI. They do not require separate services. The project controls browser selection. The assistant only needs to run the requested browsers, and API tests must be able to run independently.

| Proposed module | Flow points | What crosses the boundary |
| --- | --- | --- |
| CLI and orchestrator | ST01–ST04, CT01–CT05 | Request and project settings in. Next step, permission decision, saved checkpoint or stop reason out. |
| Project tools | BS01–BS04, AD01–AD04, MG01–MG06 | Scoped project files in. Inventory, proposed diff, before/after evidence and recovery point out. |
| Model connector and authoring | AU01–AU10 | Only permitted context goes to the selected model. The CLI validates the returned feature brief, case plan and test patch. |
| Playwright runner and collector | EX01–EX07 | Approved revision, scope and environment in. Selected case IDs, exit status and evidence out. Routine runs need no AI call. |
| Local reporter | RP01–RP03 | Results, reviews and blockers in. Redacted summary and local history out. Optional delivery is independent. |

### How to keep modules replaceable

Give each module one responsibility and document its inputs, outputs and errors. Workflows call those interfaces. Adapters translate tool-specific commands, responses and errors. The orchestrator retains control of permissions, approvals and recovery. Keep these boundaries inside the existing Node.js process.

**Proposed review check.** Replace the model connector with a test double that returns a known draft. Verify that the same validation and QA reviews apply. Then disconnect the model and run approved tests. Execution and reporting should work unchanged. If a connector change requires edits to unrelated workflows, review the interface before merging.

### What the pipeline design adds

The proposed core keeps change detection, a short feature brief, a test plan, two QA reviews, selection checks, evidence collection and resumable decisions. It reuses the project's existing fixtures and execution commands. A project manifest declares connections and permission preferences. Keep secrets and run history separate from it.

The following are **optional extensions**. The local route works without them. The user has deferred the scenario input method and excluded a dedicated selector-recovery flow.

| Hook | Potential extension | Local behavior |
| --- | --- | --- |
| `ST01` | Azure Pipelines entry | Guided CLI or scripted request |
| `AU01` | Azure Boards or another work tracker | Input method stays open under Q6 |
| `AU10` | Pull request publication | Save an approved local change or patch |
| `EX07` | Reviewed repair suggestion | Stop and explain unless enabled under Q17 |
| `RP02` | Email, Teams or Slack | Skip delivery unless explicitly authorized |
| `RP03` | HTML history dashboard | Terminal summary and local history proposed under Q19 |

### Future development · `FUT-01` · Application Explorer

**Deferred beyond MVP 1.0.** Explore the application with permission after the destination check at `BS01` and before the scaffold preview at `BS02`. Separate verified findings from assumptions, then ask QA about missing requirements, team skills and constraints. Recommend a tool and language based on the required tests, target platforms and those answers. The UI framework alone cannot settle the choice.

Keep discovery separate from recommendations so other workflows can reuse the findings. QA can choose an alternative and validate a critical journey before approving the scaffold. The current Bootstrap path stays on Playwright and JavaScript and needs no Explorer.

### Example trace for design review

A login feature can use `AC-01` for a single requirement, `LOGIN-UI-01` and `LOGIN-API-01` for its two cases, and a separate execution ID for each attempt. These are illustrative identifiers. They do not decide how scenarios are imported.

1. Bootstrap once at `BS01`. A manual QA reviews the folder plan before creation.
2. Automate at `AU01`. Use known selectors and documented API behavior. QA compares both cases to the requirement at `AU07`, then reviews the verified patch at `AU09`.
3. Select Execute at `EX01`. If the UI passes and the API fails, keep both results. Record the failed expectation and owner at `EX06`.
4. Later, use Adopt at `AD01` for an existing suite or Migrate at `MG01` to convert the login feature. Neither is a prerequisite for repeating Execute.

## Confirmed decisions

| Decision | Agreement |
| --- | --- |
| Primary user | A manual QA with little coding experience. Explain each proposed change in plain language. |
| Delivery | A lightweight Node.js command-line tool installed on the user's machine. |
| AI | Bring Your Own Model (BYOM). The model runs separately, locally or remotely. MVP 1.0 uses one OpenAI-compatible API connector. |
| Switching models | Each project has its own active model. Changing the model or provider affects only the current project and requires no reinstall, code edits or test changes. |
| Autonomy | Permissions govern every action. Each project starts with the same defaults. Users can override individual permissions for that project without changing any other project. |
| Modularity across releases | Keep modules independently testable and replaceable. Adding an integration should leave unrelated workflows and existing projects unchanged. |
| Release | MVP 1.0 includes all three workflows. Build Bootstrap first, Adopt second and Migrate third. |

## MVP selections 1–10

| # | Area | Decision |
| --- | --- | --- |
| 1 | Platform | Windows first. |
| 2 | Tooling | Node.js LTS with npm only. |
| 3 | CLI | Support guided prompts and scriptable commands. Both use the same project permissions. |
| 4 | Test scope | Web UI and API tests. |
| 5 | Browsers | Support every browser target available to the project's Playwright version on the supported platform. Keep browser selection configurable. |
| 6 | Scenario input | Deferred. The user has a separate plan. Leave the input format and import flow undecided. |
| 7 | Missing selectors | Excluded from MVP 1.0. No dedicated selector discovery, recovery or prompting workflow. |
| 8 | Bootstrap | Use the Page Object Model (POM) for UI tests from the start. |
| 9 | Adopt | May edit selected tests, shared helpers and fixtures, subject to project permissions. |
| 10 | Migrate | Convert JavaScript to TypeScript one feature at a time. |

## How BYOM works

QA Assistant ships without model weights or an inference engine. The user supplies a running endpoint and a model name. An endpoint can run on the same machine or be hosted elsewhere. It must support the API features the assistant uses. Other API formats require a compatible gateway or a future connector.

The model proposes changes. The CLI controls project access, permissions, file changes, commands and validation. Generated Playwright tests must run without a model connection.

**Proposed switching experience.** Save named profiles such as `local` and `cloud`. Each holds an endpoint, model name and, if needed, the name of an environment variable for the API key. Running `qa model use local` selects the local profile for the current project only. Show the destination before sending project data. If the endpoint fails, explain the failure and never silently switch providers.

**Proposed acceptance check.** Start projects A and B on the local profile. Switch A to the cloud profile and reopen both projects. Verify that A sends its next approved request only to the cloud endpoint and B still uses only the local endpoint. Neither project's tests, fixtures or dependencies should change.

## Proposed permission defaults

Each action can be set to **Allow**, **Ask** or **Deny**. The starting values below are proposed.

**Proposed acceptance check.** Start two projects with the same defaults. Change one permission in project A. Reopen both projects and verify that only A retains the override.

| Action | Default |
| --- | --- |
| Read relevant, non-sensitive files in the selected project and prepare a local preview | Allow |
| Send selected context to a model or contact an external service | Ask |
| Create or edit files, install dependencies, run commands or access the application under test | Ask |
| Delete files, access unrelated paths or publish changes remotely | Deny |

Show what each request covers. If permission is denied, explain what remains undone. Keep a dry run available and show the proposed diff before changes. A skipped check never counts as a pass.

## Remaining MVP decisions

Questions 11–22 are unanswered. The first option is a recommendation only. Each question also accepts a custom answer.

| # | Question | A · Recommended | B |
| --- | --- | --- | --- |
| 11 | Migration verification? | Compare the full regression suite | Compare affected tests and flag the rest |
| 12 | How to switch models? | Named profiles | Edit the project configuration |
| 13 | Where to store credentials? | Environment variables | OS credential store |
| 14 | Model usage limits? | Log usage when available | Also cap tokens per task |
| 15 | Default permissions? | Allow safe reads, ask before sharing, editing or running, deny deletes | Ask before reads too |
| 16 | How long does approval last? | One action | Same action and scope for the session |
| 17 | What if a test fails? | Stop and explain | Also suggest one fix for review |
| 18 | How to undo edits? | Local file backups | Git checkpoints |
| 19 | Run results? | Terminal and local log | Also generate HTML |
| 20 | External integrations? | Defer to a later release | Name one for MVP 1.0 |
| 21 | First demo? | Sample login app | Your chosen test app |
| 22 | Initial distribution? | Private package | Open source |

### Open choices and release checks

- **Migration (Q11).** Both options compare discovered tests and check types. A partial run cannot establish full regression parity. A missing baseline, unexpected missing case or changed behavior blocks acceptance.
- **Delivery and access (Q13–Q20).** Keep secrets out of logs, prompts and the manifest. Approval applies only to the stated action, files and destination. Recheck permissions if the endpoint changes. Recovery preserves unrelated edits.
- **Demo and distribution (Q21–Q22).** Login is only an example. The demo application and distribution model are still open. Defer a separate UI, IDE extension, hosted service and automatic application exploration. Publication requires separate permission.

## Proposed release evidence

Use one feature across the three project paths. After Bootstrap, use Automate to add one UI test and one independent API test. Run them with standard Playwright commands. In Adopt, add a second case using a shared fixture. Migrate the feature together, compare results and verify unrelated features remain unchanged. Check rollback and rerun without QA Assistant or an AI connection.

Confirm that guided and scripted runs enforce the same permission rules. Record time to first passing test, manual corrections, unrelated files changed and skipped checks. Set numerical targets after measuring a baseline. No product tests have been run during this design review.
