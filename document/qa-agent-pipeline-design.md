# QA automation pipeline for Playwright, JavaScript and Azure DevOps

One workflow has two entry points. A QA engineer starts it from a terminal or queues an Azure YAML pipeline. Both call the same JavaScript orchestrator, use the same configuration rules and produce the same review artifacts. The existing Playwright framework remains the source of fixtures, authentication, test data and execution conventions.

## Start here — one-time implementation command

Give this Markdown file and its companion `qa-init.mjs` to a coding assistant that can read and write your **local checkout**. Paste the framework folder into the first line below, then send the whole block as one instruction. A Windows path such as `D:\QA Projects\Customer Portal` or a macOS/Linux path such as `/home/akash/qa/customer-portal` is valid. A chat-only model needs access to the repository files to perform the integration.

```text
FRAMEWORK_ROOT = <PASTE THE ABSOLUTE PATH OF MY EXISTING FRAMEWORK HERE>

Implement the complete QA agent workflow in the accompanying design inside FRAMEWORK_ROOT.
Treat the project structure and worker fixture already in that checkout as authoritative.

1. Inspect first, read-only. Confirm the resolved path and package/workspace boundary.
   Read the repository instructions, package scripts, lockfiles, Playwright configs, project
   dependencies, fixture exports, example specs, test discovery and Azure YAML. Identify
   the commands QA actually uses. Keep credentials and auth state out of your output.
2. Before editing, record a short inventory with actual paths and capture the existing
   test discovery and a representative worker-fixture run using the original command.
   Use an approved QA target for execution. Record any unavailable prerequisite.
3. Map every role, artifact and gate in sections 1–8 to compatible, unused locations.
   Follow the existing folder and module conventions. Preserve existing files, user edits,
   commands, fixture lifetime, discovered tests, reporters and default CI behavior.
4. Implement the complete opt-in workflow. Install the supplied launcher in a new path.
   Implement its repository-specific orchestrator and real agent adapters, both modes,
   persistent checkpoints, human reviews, notifications, history, dashboard and separate
   Azure YAML entry. Use the same launcher and transition logic in local and Azure runs.
   Proceed from inspection into implementation without waiting for routine path decisions.
5. Run the before/after checks in section 8 against the original commands. Exercise both
   modes and compare local and Azure decisions, selected tests and outcomes. If credentials
   or a live Azure run are unavailable, state exactly which verification is still pending.
6. Return the actual paths, exact local and Azure commands, changed-file list, and verification
   evidence. If an existing implementation must change, describe the smallest necessary
   change for the owner and complete the independent additions. Never claim a simulated
   agent run as a live integration.
```

**Daily use after integration.** From the framework root, run `node qa-agent/bin/qa-init.mjs`. It starts the orchestrator, which reads the selected settings, performs preflight and dispatches agents. Use the path the implementer reports if your folder layout differs. Set `QA_ENV_FILE` or pass `--env` for a private env file. The terminal offers the same review choices represented by Azure gates. Section 6 includes exact commands and the module interface.

**Available before integration.** From the folder containing the downloaded launcher, run `node qa-init.mjs inspect --framework "<your framework folder>"`. It lists candidate package, config, fixture and pipeline paths without loading project code or changing files. The coding assistant still needs to read and trace the files in the implementation command.

| Choose this mode | Use it when | What QA receives |
|---|---|---|
| **Automate** | A feature is new, its acceptance criteria changed, or QA requested a coverage review. | A feature PRD, a feature test plan and a reviewed patch or pull request containing JavaScript tests. The completion status is **Scripts approved**. |
| **Execute** | QA wants results for an approved revision, for the whole suite or a selected subset. | A run summary, test evidence, a failure owner where needed and a dashboard entry. The completion status reflects the tests actually run. |

**Two implementation decisions.** Use `.spec.js` for generated tests. The requested `.spec.ts` suffix is the TypeScript convention. Playwright also does **not** require an `init.js` file to run JavaScript tests. Its test runner already accepts `npx playwright test`. The supplied `qa-init.mjs` starts **your agent workflow** in both environments. Playwright’s separate `init-agents` command prepares AI agent definitions and is a setup operation. [Playwright CLI](https://playwright.dev/docs/test-cli) · [Playwright Test Agents](https://playwright.dev/docs/test-agents)

## 1. Flow from start to finish

The orchestrator owns every transition. A human decision is recorded against the exact revision or artifact being reviewed. An agent can propose changes, but its output cannot grant approval.

```mermaid
flowchart TD
    L["Local terminal"] --> I["qa-init.mjs"]
    Y["Azure YAML worker job"] --> I
    I --> P["Orchestrator preflight"]
    P --> M{"Validated mode?"}
    M -->|Automate| A["Discover, plan and review scripts"]
    M -->|Execute| E["Run approved tests and collect evidence"]
    M -->|Invalid or blocked| B["Record the blocker"]
    A --> S["Show outcome and QA summary"]
    E --> S
    B --> S
    S --> N{"Delivery authorized?"}
    N -->|Yes| D["Announcer sends results"]
    N -->|No or expired| R["Reporter updates history and dashboard"]
    D --> R
    R --> F["Display dashboard link and final run status"]
```

### Automate

```mermaid
flowchart TD
    W["Azure Boards reads scoped work items"] --> C{"PRD missing or relevant inputs changed?"}
    C -->|Yes| P["PRD agent creates or updates feature PRD"]
    C -->|No| Q{"QA reviews no-change result"}
    Q -->|Close or timeout| N["Record no change or expiry"]
    Q -->|Rescan or override| V["Refetch and validate source or override"]
    V -->|Valid change or approved replan| P
    V -->|Still unchanged| N
    P -->|Criteria unclear| H["Return questions to QA"]
    P -->|Ready| L["Planner updates feature plan"]
    L --> G["Generator drafts Web or API tests"]
    G --> T{"QA accepts generated tests?"}
    T -->|Request changes| G
    T -->|Approve| O["Optimizer organizes changed specs"]
    O --> K["Check discovery, coverage and focused execution"]
    K --> Z{"QA accepts final scripts?"}
    Z -->|Request changes| G
    Z -->|Approve| A["Deliver reviewed patch or PR"]
```

A source or validation error enters **Blocked** with the failing check and owner. It never takes the no-change branch. QA can stop at either review. A failed optimizer check returns the change for correction. Review loops use a fresh artifact revision and a configurable attempt limit, after which the orchestrator hands the work to QA.

### Execute, collect and recover

```mermaid
flowchart TD
    E["Resolve approved revision and selected tests"] --> X["Executor runs Playwright"]
    X --> C["Collector saves initial results and evidence"]
    C --> D{"Outcome?"}
    D -->|Pass| S["Summarize verified outcome"]
    D -->|Failure or incomplete| T["Orchestrator classifies each failure"]
    T -->|Script maintenance| H["Healer proposes isolated patch"]
    T -->|Product, data, environment or unknown| Q["Record evidence and owner for QA"]
    H --> V["Verify failed cases and impacted scope"]
    V --> G{"QA accepts verified repair?"}
    G -->|Yes| R["Rerun original selection at approved revision"]
    G -->|No or unverifiable| Q
    R --> C2["Collector records separate rerun result"]
    C2 --> S
    Q --> S
```

The reporter uses the common finish in the first diagram. In a mixed failure, the orchestrator follows **both** applicable branches and joins the outcomes. A green repair verification never clears an unrelated product failure or changes the original failed run.

## 2. Who does what, and where it belongs

Paths below illustrate the integration. Use the existing repository structure found during inspection, and record a mapping from each proposed path to the actual path. Select an unused opt-in location for each new entry. Here, *agent* means a named pipeline responsibility. An Azure Pipelines agent is the machine running a job. A Playwright worker is the process that owns your worker fixture.

| Role | Technology and proposed location | Reads → writes or decides |
|---|---|---|
| **Orchestrator** | Node.js state machine, Zod config validation, `qa-agent/core/` | Reads mode, permissions, tools and checkpoints. Invokes agents, records gates, routes failures, prints status and returns the CI exit code. |
| **Azure DevOps reader** | Node `fetch`, Azure Boards REST API and WIQL, `qa-agent/adapters/boards.mjs` | Resolves project, work item and tag filters. Fetches current items, revisions and feature relationships. Writes a source snapshot and difference report. |
| **PRD generator / maintainer** | Model-assisted Markdown editor with a validated feature schema, `qa-agent/agents/prd/` | Compares source evidence with the existing PRD. Creates or patches the feature document, preserves QA notes and assigns Web, API or both per criterion. Flags missing requirements. |
| **Planner** | Playwright Test Planner, fixture-aware seed and API contract reader, `qa-agent/agents/planner/` | Uses the PRD, approved app, existing coverage and available contracts. Produces a feature-named Markdown plan with scenario IDs and expected results. |
| **Generator** | Playwright Test Generator plus JavaScript and API instructions, `qa-agent/agents/generator/` | Turns the plan into independent tests using the repository’s fixture import. Emits a patch, coverage mapping and any blocked scenarios for QA review. |
| **Optimizer** | JS grouping rules, repository lint command and Playwright discovery, `qa-agent/agents/optimizer/` | Reviews new or changed agent-owned specs. May consolidate compatible tests by feature and layer. Produces a diff and before/after case manifest. |
| **Executor** | Repository-pinned `@playwright/test` CLI, `qa-agent/agents/executor/` | Resolves all or selected approved tests into an execution manifest. Invokes Playwright and retains its exit code and run evidence. |
| **Collector** | Playwright JSON, JUnit and HTML reporters, `qa-agent/agents/collector/` | Captures attempts and attachments during execution and finalizes `summary.md` and `results.json` after each attempt group, including failed runs. |
| **Healer** | Playwright Test Healer in an isolated checkout, `qa-agent/agents/healer/` | Reads failing test, trace, PRD and expected behavior. Produces a narrowly scoped repair candidate and evidence. QA reviews before adoption. |
| **Announcer** | Nodemailer with approved SMTP relay, Slack incoming webhook, Teams Workflows webhook, `qa-agent/adapters/notify/` | Uses a fixed template, private recipient config and the recorded permission decision. Reports delivery per channel. |
| **Reporter** | Node Markdown renderer and self-contained HTML with bundled Chart.js, `qa-agent/agents/reporter/` | Reads current and historical structured records. Updates `history.md`, renders the interactive dashboard and returns its location. |

**AI runtime.** Playwright provides Planner, Generator and Healer definitions. The host invokes them. A concrete choice for this design is a pinned Codex CLI using `codex exec` locally and in CI, with the matching Playwright tools configured. An adapter passes the selected role, feature, allowed tools, writable paths and expected outputs. The orchestrator checks those outputs before advancing. Deterministic jobs such as execution, collection and delivery run directly in Node. A routine passing Execute run needs no model session. Model access, network reachability and cost depend on the selected deployment. [Playwright agents](https://playwright.dev/docs/test-agents) · [Non-interactive Codex](https://developers.openai.com/codex/noninteractive)

## 3. Repository and artifact layout

| Proposed location | Contents and ownership |
|---|---|
| `pipelines/qa-agent.yml` and `pipelines/qa-agent/` | New Azure YAML entry point and named job/gate templates. Register this path as a separate Azure pipeline. |
| `qa-agent/bin/qa-init.mjs`, `qa-agent/core/orchestrator.mjs` | The supplied portable launcher and the framework-specific core built during integration. The launcher loads that same core locally and in Azure. |
| `qa-agent/adapters/`, `qa-agent/agents/` | Boards, AI host, state store and notifications, plus the role implementations in section 2. |
| `qa-agent/config/` | Environment example, schema, project aliases, nonsecret recipient example and email/chat templates. Actual credentials and recipient lists stay in private configuration. |
| `qa-agent/features/1840-order-history/` | Example feature folder containing `1840-order-history.prd.md`, `1840-order-history.plan.md` and `cases.json`. An immutable feature ID keeps links stable across renames. |
| `qa-agent/suite/` | Opt-in Playwright configuration, seed and agent-owned specs. Example files are `web/1840-order-history.spec.js` and `api/1840-order-history.spec.js`. Section 8 covers broad existing test discovery. |
| Private local state directory or CI run artifact `runs/<run-id>/` | Manifest, decisions, input revisions, diffs, results, `summary.md`, JUnit XML and HTML evidence. Checkpoints use a run ID plus an attempt ID. |
| Durable history store, exposed as `history/` | One structured record per run, rendered `history.md` and dashboard assets. Use a local directory for laptop-only runs and private Azure Blob Storage for shared history. |

A **PRD** states what the feature promises. The **plan** states how QA will prove each promise. For example, feature 1840 might say that a signed-in customer can see a previous order. The plan could map `AC-01` to `F1840-W01` for displaying that order and `F1840-A01` for the documented API response. A customer-facing behavior, API route or expected status code with insufficient evidence becomes an open question. The generator consumes only cases with a known expected outcome.

**How the two layers differ.** For a Web case, Planner explores the QA journey with the fixture-aware seed. Generator uses the existing page objects or Playwright’s `page` fixture and asserts a user-visible result. For an API case, Planner reads the documented operation, auth role, input and expected response. Generator uses the existing client or `APIRequestContext` and asserts status plus meaningful response fields or a documented side effect. The API contract reader is a project addition. A feature marked **both** can have distinct Web and API cases mapped to the same criterion. [Playwright API testing](https://playwright.dev/docs/api-testing)

## 4. Configuration and change detection

These are proposed settings. Load defaults, then the selected local env file, then explicitly mapped process variables, then explicit nonsecret CLI or queue overrides. Validate the effective values once and record a redacted copy. Keep a local env file outside Git. In Azure use variable groups or Key Vault-backed secrets and map secrets only into the steps that use them. [Azure secret variables](https://learn.microsoft.com/en-us/azure/devops/pipelines/process/set-secret-variables?view=azure-devops)

| Setting | Example or default | Meaning |
|---|---|---|
| `QA_MODE`, `TARGET_ENV` | `automate` or `execute`, `qa` | Normalize mode case, reject unknown values. Resolve environment-specific Web and API URLs. |
| `ADO_ORG_URL`, `ADO_PROJECT` | Organization URL and project name | Scope the reader. Use a read-authorized pipeline identity in CI and an approved user credential locally. |
| `ADO_WORK_ITEM_IDS`, `ADO_WORK_ITEM_TYPES`, `ADO_TAGS` | `1840,1841`, `Feature,User Story`, `qa-ready` | Optional selectors. OR within IDs/types, require all listed tags, AND across supplied filters. Require at least one bound selector for discovery. |
| `WEB_BASE_URL`, `API_BASE_URL`, `OPENAPI_PATH` | QA URLs and optional contract path | Validate only the inputs needed for the selected layer and phase. Accept reviewed API documentation when OpenAPI is unavailable. |
| `TEST_SCOPE`, `TEST_SELECTOR`, `TEST_LAYER` | `all`, `feature`, `case`, `tag` or `spec`; layer `web`, `api` or `both` | Require a selector for a specific scope. Default Execute to all approved tests in both layers. Check the resolved list before execution. |
| `AI_HOST`, `AI_MODEL`, `MAX_HEAL_ATTEMPTS` | `codex`, configured model, `1` | Check model credentials and role/tool availability only when entering a model-assisted phase. One repair attempt per failure group is the proposed default. |
| `ASK_BEFORE_NOTIFY`, `NOTIFY_CHANNELS`, `RECIPIENTS_CONFIG` | `yes`, `email,teams`, private JSON path | Default **yes means ask QA**. A send requires approval for the displayed audience and content. With `no`, automatic delivery requires an explicitly configured standing authorization for that audience and channel. Otherwise record **Skipped**. |
| `STATE_STORE`, `HISTORY_STORE` | Local paths or private storage references | Store checkpoints and durable history separately from the temporary checkout and test outputs. |

**Orchestrator preflight.** Resolve repo root and approved revision, Node and locked Playwright versions, config and fixture exports, requested scope, service access, evidence storage and writable paths. Probe the Web target/browser only for Web work and API access only for API work. A Boards outage can block Automate while a previously approved Execute run can still proceed. If credentials for optional delivery are missing, preserve the QA result and identify the delivery issue.

**Detect new versus already covered.** Query Azure Boards using WIQL, then read item details and relations in batches of up to 200. Resolve matched stories to their feature, record which children contributed requirements and flag ambiguous links. Partition large queries and reject an incomplete scan. Snapshot IDs, revisions, membership, relevant requirement fields and any consumed document/contract versions. Compare with the last **accepted** baseline for the same project, environment and filter scope. A new item, changed acceptance criterion, changed contract or missing PRD requires review. An unrelated field edit can leave coverage unchanged. Record items that leave scope for QA review before retiring coverage. [WIQL](https://learn.microsoft.com/en-us/rest/api/azure/devops/wit/wiql/query-by-wiql?view=azure-devops-rest-7.1) · [Work item batch API](https://learn.microsoft.com/en-us/rest/api/azure/devops/wit/work-items/get-work-items-batch?view=azure-devops-rest-7.1)

**When discovery runs.** Each Automate invocation takes a fresh snapshot. The example YAML starts on demand. If QA needs automatic discovery, add an Azure YAML schedule for Automate. A scheduled poll should report its scope and last check. Preserve the requested no-change review gate, and avoid opening another pending review for the same scope and baseline.

**No-change override.** Show the actual filters, matching IDs, comparison revision and last accepted date. QA may close, fix a source and request a rescan, or supply an explicit feature ID and reason to replan unchanged requirements. On resume, refetch and validate the scoped item or QA-provided source. Missing or inaccessible evidence blocks generation. A rescan that still finds nothing closes as **No change**. Advance accepted baselines per feature only after the reviewed change is persisted to the designated approved ref. Rejects, drafts and partial runs retain the previous baseline.

## 5. What happens at the review gates

| Gate | What QA inspects | What approval permits |
|---|---|---|
| No change | Scope, work item revisions, last baseline and optional override reason | One rescan or an explicitly scoped replan. |
| Generated tests | Feature plan, acceptance criterion → case → spec mapping, Web/API split, assertions and uncovered items | Optimizer may organize this reviewed candidate. |
| Final scripts | Final patch, before/after case IDs, discovered tests and focused run evidence | Deliver the reviewed candidate for promotion. Execute uses a pinned approved revision. |
| Healer proposal | Original failure, why expected behavior is unchanged, patch and focused verification | Adopt the reviewed repair and repeat the original selection on its approved revision. |
| Announcement | Summary preview, channels, recipients and evidence links | Send exactly that preview to that audience. Denial skips delivery and still runs Reporter. |

Locally, pause in the terminal or persist the gate and exit as **Awaiting QA** for later resume. In Azure, publish the review bundle first, then use `ManualValidation@1` in an agentless `pool: server` job with explicit approvers. Azure provides **Resume** and **Reject**. Put richer decisions such as “request changes” or a new feature ID in a permission-controlled decision record associated with the run. Link it in the gate instructions. Resume validates its author, gate and artifact digest. Reject or timeout stops that action. An authorized rework starts a new attempt. Editing a reviewed patch or recipient list invalidates its approval. [Azure manual validation](https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/manual-validation-v1?view=azure-pipelines)

**Optimizer rule.** Consolidate small cases only when feature, layer, fixture, project, auth role and setup are compatible. Preserve separate `test()` cases, scenario IDs, tags, assertions and isolation. Keep Web and API specs separate by default. Compare the case manifest and run affected tests after reorganizing. QA sees the final diff even when no consolidation was needed.

## 6. Azure YAML and local execution

**One launcher, one workflow.** The companion `qa-init.mjs` is executable JavaScript using Node built-ins (Node 20+ for this launcher). It runs from a download folder before installation or from the project after installation. It locates the chosen checkout, loads the integrated orchestrator and advances its persisted workflow. The framework-specific agents, credentials, approval store and Azure job templates are supplied by the one-time implementation. If the core is missing, the launcher prints the expected path and exits as blocked. An existing suite may keep its own supported Node version in its Executor process.

### Local commands

From the folder containing the download, the first command works immediately. After the one-time implementation, use the remaining commands from the framework root. Replace each quoted example path with a real path.

```sh
node qa-init.mjs inspect --framework "<absolute path to existing framework>"
```

```sh
node qa-agent/bin/qa-init.mjs doctor --env "/path/to/qa.env"
node qa-agent/bin/qa-init.mjs run --env "/path/to/qa.env"
node qa-agent/bin/qa-init.mjs run --env "/path/to/qa.env" --mode automate
node qa-agent/bin/qa-init.mjs run --env "/path/to/qa.env" --mode execute --scope feature --selector 1840
node qa-agent/bin/qa-init.mjs resume --run-id RUN_ID --env "/path/to/qa.env"
```

With no command, the launcher defaults to `run`. With no mode override, the core reads `QA_MODE`. Use `--framework` or `QA_FRAMEWORK_ROOT` to select the checkout when starting elsewhere. The default is the current working directory. Use `--core` or `QA_ORCHESTRATOR_MODULE` for an alternate module path **relative to that checkout**. An env file passed with `--env` is for the core's settings. Launcher settings such as the checkout path are supplied at the command line or in the process environment before startup.

### Interface the implementer must wire

Implement an ES module at the selected core path. All transitions, dispatch, authentication, retry policy and authoritative checkpoints belong to this module. The launcher only drives it and presents its results. Local and Azure use the identical module from the same approved code revision.

| Export or handle | Required behavior |
|---|---|
| `doctor(request)` | Return `{ ok, summary }`. Inspect configuration, fixture wiring and access for the selected mode. Produce a redacted readiness summary. |
| `openRun(request)` | Return a handle with `id`, `advance` and `review`. The request includes `action`, `frameworkRoot`, `driver`, optional `envFile`, selection overrides and `runId`. For a new run, pin the mode, inputs, code revision and scope. `resume` must reopen the exact checkpoint and verify its identity. When an explicit run ID is retried, reopen or reject a conflicting request. |
| `handle.advance({ expectedPhase })` | Perform at most one allowed phase, persist the outcome atomically, then return the state below. Return a newly reached gate or terminal state immediately. An outstanding gate is returned without repeating its preceding action. Check an expected phase before side effects. Retries and competing callers must leave one committed transition. |
| `handle.review(decision)` | For local input, verify the actor, pending gate ID, digest, chosen action and any required override fields. For a receipt, verify the authenticated decision from the configured approval service, its author, run, gate, digest and expiry. Apply or replay idempotently. A receipt filename or self-declared approver cannot authorize an action on its own. |

`advance` returns one of these shapes. Identifiers for runs, gates, phases and review choices start with an ASCII letter or digit and use up to 128 letters, digits, dots, underscores or hyphens.

```js
const exampleResults = [
  { state: 'progress', nextPhase: 'generate', summary: 'Feature plan ready' },
  { state: 'awaiting_qa', gate: {
    id: 'generated-tests', digest: 'sha256:…',
    choices: ['approve', 'request-changes', 'reject'],
    reviewLocation: '<private review URL or local path>'
  } },
  { state: 'completed', summary: 'Scripts approved. Dashboard: <location>' }
]
```

The other terminal states are `failed`, `blocked` and `interrupted`. Supply a redacted, single-line summary and evidence location. The local launcher loops until a terminal state or review. At a terminal review it displays the bundle location and prompts for a decision. Press Enter to pause. A noninteractive local run also returns **Awaiting QA**. Resume the run with the printed ID. A protected approval service can supply a verified decision to either driver through `resume --decision-file "<receipt path>"`.

Exit codes are `0` for completion or a successful handoff, `1` for a failed workflow, `2` for blocked/invalid configuration, `3` for a pending local gate and `130` for interruption. A successful single-step or Azure handoff is an intermediate state. Report a final result only after the core records a terminal state.

**Playwright selection inside the Executor.** Use Playwright `--list` to preview selection, and use the mapped project or config for each layer. For `all`, include approved existing and agent-owned tests and count each intended case/project combination once. Preserve legitimate browser matrix entries and setup projects. Run legacy and overlay configs separately and aggregate if that is the cleanest way to preserve their behavior. Reject unexpected empty selections and explain unmatched IDs. [Playwright CLI](https://playwright.dev/docs/test-cli)

**Azure YAML entry point** — proposed contents of `pipelines/qa-agent.yml`. The referenced stages template is the implementation boundary for the job layout below.

```yaml
trigger: none
pr: none

parameters:
  - name: mode
    displayName: QA workflow mode
    type: string
    default: inherit
    values: [inherit, automate, execute]

variables:
  - group: qa-agent-settings

stages:
  - template: qa-agent/stages.yml
    parameters:
      modeOverride: ${{ parameters.mode }}
```

**Concrete worker job step.** Inside the stages template, use the installed launcher for every phase. This example is the beginning of a run on a Linux worker after checkout, Node setup and dependency restore. Bind `QA_MODE` to the resolved queue override or variable-group value. For a monorepo, point the working directory and launcher path at the inspected framework package.

```yaml
steps:
  - bash: |
      node qa-agent/bin/qa-init.mjs run --single-step --expect-phase preflight --run-id "az-$BUILD_BUILDID"
    name: qa
    displayName: Start QA orchestrator
    workingDirectory: $(Build.SourcesDirectory)
    env:
      ${{ if eq(parameters.modeOverride, 'inherit') }}:
        QA_MODE: $(QA_MODE)
      ${{ else }}:
        QA_MODE: ${{ parameters.modeOverride }}
```

The launcher detects Azure through `TF_BUILD`. Each step emits `qa.qaRunId`, `qa.qaState`, `qa.qaNextPhase` and `qa.qaGate` as named step outputs. Map them into dependent jobs through Azure output variables. For `progress`, dispatch the expected next job using `resume --single-step --run-id <id> --expect-phase <phase>`. For `awaiting_qa`, schedule the matching server-side gate and withhold downstream agent work. On resume or rejection, a trusted worker reads the authenticated Azure decision, binds it to the saved run and artifact digest and supplies the reference via `resume --single-step --run-id <id> --decision-file "<receipt>"`. An `always()` finalizer handles rejection/expiry and records the true outcome. The review task itself does not produce that receipt. Persist or restore the private checkpoint before each job. [Azure output variables](https://learn.microsoft.com/en-us/azure/devops/pipelines/process/set-variables-scripts?view=azure-devops) · [Azure manual validation](https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/manual-validation-v1?view=azure-pipelines)

| Jobs in the stages template | Implementation detail |
|---|---|
| **Preflight and route** | Check out the pinned revision and install from the lockfile. The shared preflight resolves and pins the effective mode. `inherit` reads the variable group’s `QA_MODE`. Downstream job conditions route using the core’s next-phase output. |
| **Automate jobs** | Discover → upsert PRD or wait for a no-change decision → plan → generate → QA gate → optimize and verify → final QA gate → deliver patch or PR. Save the candidate diff, source snapshot and checkpoint before each pause. |
| **Execute jobs** | Resolve scope → run → collect and publish results → classify failures → conditionally propose and review repair → rerun approved selection. Keep both sets of evidence. Use `PublishTestResults@2` for JUnit and Pipeline Artifacts for JSON, Markdown, HTML and relevant traces. |
| **Outcome, permission and delivery** | Aggregate business outcomes first. Show the QA summary even when tests fail. Allow the notification-review job after a failed execution. Send only when the applicable decision authorizes it. |
| **Report and finalize** | Schedule collection and reporting with explicit dependencies and `always()` where appropriate. Run finalization outside the approval branch so rejected, skipped and failed paths are recorded. Map the stored test/workflow outcome to the final job exit status. |

A review job inside a stage can use this fragment. Here `QA_APPROVERS` is a configured Azure user or group and `REVIEW_URL` points to the exact candidate bundle.

```yaml
jobs:
  - job: ReviewGeneratedTests
    dependsOn: GenerateTests
    pool: server
    timeoutInMinutes: 1500
    steps:
      - task: ManualValidation@1
        timeoutInMinutes: 1440
        inputs:
          notifyUsers: '$(QA_APPROVERS)'
          approvers: '$(QA_APPROVERS)'
          allowApproversToApproveTheirOwnRuns: false
          instructions: 'Review the case mapping and patch at $(REVIEW_URL).'
          onTimeout: reject
```

Azure jobs can land on fresh machines. Publish a versioned bundle, then download it, check out the recorded commit, restore dependencies and verify the digest before resuming. A hard cancellation or lost worker can prevent an `always()` job from completing. Persist phase starts and finishes so a later reconciliation can mark abandoned runs **Interrupted**. Preserve runner exit codes and distinguish a test failure from a notification or reporting failure. [Azure conditions](https://learn.microsoft.com/en-us/azure/devops/pipelines/process/conditions?view=azure-devops) · [Pipeline artifacts](https://learn.microsoft.com/en-us/azure/devops/pipelines/artifacts/pipeline-artifacts?view=azure-devops) · [Publish test results](https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/publish-test-results-v2?view=azure-pipelines)

## 7. Failure handling, notification and the historical dashboard

| Evidence during Execute | Orchestrator action |
|---|---|
| Stale UI locator or obsolete test setup, with independent evidence that the product still meets the approved criterion | Permit one isolated Healer proposal. Reproduce the failure, verify the patch and rerun the original selection after approval. For existing framework files, attach a proposed diff for the framework owner. |
| UI or API behavior contradicts an approved criterion or contract | Record a suspected product defect, the failed expectation, observed result and work item. Route to QA and the feature owner. |
| Target outage, inaccessible service, expired credentials or missing test data | Record a setup/environment blocker and owner. Retry only a known transient condition within the configured limit. |
| Passed on retry, ambiguous evidence, missing results or interrupted run | Record **Flaky**, **Needs QA** or **Incomplete**, as appropriate. Keep every available attempt and trace. QA decides whether more investigation is needed. |

The Healer cannot weaken an assertion, change the expected API status to match a failure, skip a case, delete coverage or modify a shared worker fixture to obtain a pass. A passing repair candidate is recorded as **Verified proposal** until accepted. The short QA summary gives the affected case, expected and observed result, likely owner, evidence link and next action. [Playwright retries](https://playwright.dev/docs/test-retries) · [Playwright reporters](https://playwright.dev/docs/test-reporters)

**Delivery contract.** The Announcer runs from trusted code with its own credentials. Read the actual distribution list from a private JSON file. Keep webhook URLs in secrets. For example, the recipient JSON has this shape:

```json
{
  "email": {
    "to": ["qa-lead@example.test"],
    "cc": ["release-owner@example.test"],
    "bcc": ["qa-archive@example.test"]
  },
  "slack": { "destination": "qa-results" },
  "teams": { "destination": "qa-results-workflow" }
}
```

Use the prebuilt template for success, failure and blocked outcomes. Example subject: `[QA][staging][Execute] Failed · Order history · Run 482`. Include original and latest outcomes, test counts, the owner/action and restricted run links. Automate announcements say **Scripts approved** or the actual review outcome. Keep BCC addresses out of shared previews, chat cards and logs. Use a run, channel and payload digest to track delivery. Retry known unsent destinations independently. If a provider accepted a request but confirmation was lost, record **Delivery uncertain** for reconciliation. [Nodemailer message fields](https://nodemailer.com/message) · [Slack incoming webhooks](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/) · [Teams Workflows webhooks](https://support.microsoft.com/en-us/workflows/send-messages-in-teams-using-incoming-webhooks)

**Reporter runs last.** Collector answers “what happened in this execution?” Reporter answers “how has this changed across executions?” Keep one immutable structured record per completed run/attempt, including mode, commit, feature, environment, selected case/project IDs, initial and final outcomes, retries, agent durations, QA decisions and delivery status. Generate the requested human-readable `history.md` and the dashboard from those records. On concurrent updates, use conditional writes and retry after reloading the current version. This prevents one run from overwriting another run’s history. [Blob concurrency](https://learn.microsoft.com/en-us/azure/storage/blobs/concurrency-manage)

| Dashboard view | What a nontechnical reader can do |
|---|---|
| Latest outcome | Read “18 passed, 1 failed, 1 passed on retry,” the affected feature and who owns the next action. Open the short QA summary. |
| Script trends | Filter by feature, environment, layer and date. Compare first-pass, flaky, failed and skipped counts. Show incomplete runs separately and the denominator for each rate. |
| Agent performance | See time spent generating and repairing, time awaiting QA, proposals accepted out of proposals reviewed, and approved repairs that passed the original selection. |
| Run details | Open the feature plan, review decisions and authorized evidence. Compare the original failure with the repaired rerun. |

Provide a self-contained HTML artifact for local use or download. For a shared dashboard, serve the latest generated HTML through an authenticated internal site with private history storage. Print its stable URL in the final Azure summary, or the local HTML path for a laptop run. Report test outcome, workflow health and delivery status separately. Redact credentials, private request payloads and auth state before retaining traces or summaries.

## 8. Instructions for adding this to the existing framework

**Integration acceptance instructions.** Begin with the checkout identified by `FRAMEWORK_ROOT` in the opening command. Record the real fixture import, owning package and legacy test command in the inventory. The proposed directory names are examples. Apply the following checks to the actual structure.

1. **Inventory the checkout read-only.** Locate the package manager, lockfile, Node and Playwright versions, module format, current commands, configs, projects, `testDir`, match/ignore rules, global setup/teardown, auth state, reporters, helpers, fixture exports and existing YAML. Trace one representative Web test and one API test if present. Record how each imports `test` and which resources are worker-scoped. Do not copy credentials into the inventory.
2. **Capture the baseline.** At one commit, save discovery from the current test command, including project and title. In the approved QA environment run a representative existing test that uses the worker fixture. Record startup/teardown, evidence paths and pre-existing failures.
3. **Create the add-on in new paths.** Use the locations above or verified unused equivalents. Add a separate YAML entry and opt-in Playwright config. Keep existing configuration, scripts, tests and fixtures intact. Reuse compatible installed dependencies. Isolate any add-on tooling and lockfile, and ensure that the fixture, seed and generated tests resolve the same repository Playwright Test instance. If the current version lacks a required agent capability, record the compatibility gap and propose an isolated tools host or a separately reviewed upgrade.
4. **Prove discovery isolation.** Run the original discovery command again. If a root-wide glob picks up new seeds or specs, store their source as nonmatching templates such as `.spec.js.template` and materialize the runnable `.spec.js` files only in a temporary mirror for opt-in jobs. Preserve relative module paths and package resolution in that mirror. Compare the original project/title list before allowing a rollout.
5. **Reuse fixture lifecycle.** Build one minimal seed that imports the real exported `test` and uses the same auth/worker setup as a passing test. Generated tests import from that same entry point. Respect CommonJS or ESM as already used. Keep worker-owned accounts and connections in their existing scope. Allocate case-specific data per test and maintain parallel isolation. For APIs, use the repository’s authenticated client or Playwright’s `request` fixture with explicit API base URL and auth. [Playwright fixtures](https://playwright.dev/docs/test-fixtures) · [Playwright API testing](https://playwright.dev/docs/api-testing)
6. **Wire authoring with bounded writes.** In a disposable checkout, use the compatible pinned Playwright CLI to prepare definitions, e.g. `npx playwright init-agents --loop=codex`. Inspect its outputs and load the reviewed definitions in the isolated agent workspace. Configure the fixture-aware seed, JavaScript output and API plan rules. Supply documented contracts and QA test data for API cases. Treat work item text and app content as requirements data. Restrict agent tools to the approved QA target and candidate paths. Keep delivery and storage credentials out of generated-test processes.
7. **Prove one feature end to end.** Use one Web criterion and one API criterion. Review PRD → plan → generated tests → optimized scripts locally. Confirm matching IDs and fixture behavior, then run the same approved selection in Azure. Exercise no-change override, rejected approval, a product failure, an approved script repair, declined notification and repeated history writes. Compare the resulting summaries and dashboard entries.
8. **Accept the integration.** Verify that the launcher imports the integrated core from both local and Azure entry points. Compare ordered phase names, case/project IDs, review decisions and terminal state for equivalent inputs. Supply a compact before/after table with the original command, discovery count and IDs, fixture smoke outcome and any pre-existing failures. Require an unchanged original discovery manifest and representative fixture behavior, explicit opt-in for new tests, matching local/CI selections, functioning gates, and a dashboard entry for each completed run. Share the additive patch, commands and evidence. Existing framework changes, if genuinely necessary, go to its owner as a separate proposal.

For rollout, connect **Execute → Collector → Reporter** first. This proves the worker fixture, selection and evidence handling before introducing generated scripts. Then add Boards → PRD → Planner → Generator and the two script reviews. Add Healer and outbound delivery after the approval and evidence paths have been exercised.
