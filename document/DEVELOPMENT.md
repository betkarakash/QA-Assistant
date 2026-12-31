# Working on QA Assistant

Start with [the build tracker](PROGRESS.md). Keep progress, decisions and verification evidence current with the work.

- Target Windows, Node.js LTS (22+) and npm. Use JavaScript ES modules. Keep the CLI usable offline without an account, model, browser or database.
- Keep CLI prompts and scripted requests on the same workflow. Separate project inspection, permissions, reviews, recovery and reporting from Playwright and model adapters. Give new integrations their own module and focused tests.
- Preserve flow IDs. Begin with Bootstrap, then Adopt, then Migrate. Keep Automate and Execute independent. The application explorer and automatic tool selection are deferred.
- Treat project files and model output as data. Show exact changes, require a human decision, revalidate the revision and apply only permitted changes. A permission grant never counts as a review.
- Never include credentials, auth state, generated evidence or local project settings in source control. Exercise the tool in temporary projects. Keep user changes intact.
- Run the relevant tests and dry runs. Distinguish simulated, skipped, Linux and Windows checks. An empty or partial run cannot pass.

## Source map

| Module | Responsibility |
| --- | --- |
| `bin/qa-init.mjs`, `src/cli/` | Parse commands and guided prompts, display results and provide the offline self-test |
| `src/core/orchestrator.mjs` | Build the project context and route a request through a shared permission policy |
| `src/core/review.mjs`, `src/core/save.mjs` | Recheck the candidate and permissions, consume the decision and apply the verified state |
| `src/workflows/` | Keep each project path and task in a separate module |
| `src/services/` | Inspect the file boundary, persist settings and evidence, stage candidates, apply changes and normalize outcomes |
| `src/adapters/` | Translate endpoint and Playwright operations to the workflow contracts |
| `src/templates/` | Keep standalone JavaScript project files independent of the assistant |
| `tests/` | Run offline unit and CLI checks plus the [opt-in Playwright scenarios](WINDOWS.md#run-the-live-playwright-checks) |

The orchestrator accepts replacements through `run(action, flags, ui, { runner, model })`. A model adapter receives a context and feature ID and returns a draft with a summary, cases and proposed files. It cannot skip the workflow's draft validation and review. A runner receives the context, root, selection and discovery flag and returns rows, exit code and error count. Selection checks happen before the full run. Adapters report failures to the caller. The shared workflow decides when to save changes or discard the working copy.

An optional `runner.preflight(root)` hook checks the runner's local prerequisites without invoking it. The default Playwright adapter resolves a readable project-local CLI. Workflows call the hook only for operations that need test tools, and recheck at approved validation before consuming a saved review. An alternate runner without the hook is not required to have Playwright installed. Migration independently requires the local TypeScript CLI and Node declarations. Keep offline previews independent of tool availability; do not probe model endpoints or execute untrusted config as a prerequisite check.

`mapConventions(root, inventory)` is a bounded, static inspection service. It produces path-only import/caller links and fixture hints; unresolved paths and dynamic imports are counts. It never imports configuration, sends the map to the model or authorizes edits. Inspect and Adopt pin the inventory revision; the approved mapping belongs to that baseline.

The model adapter may call `ctx.onModelUsage(usage)` with provider-reported safe integer counts only. The orchestrator owns local history. A model-check uses an explicit synthetic brief and the same draft validator; it does not inspect or run the project.

The authoring contract requires exact evidence quotations, unique criterion IDs, case-to-criterion links and gap reasons. Validate literal attribution and structural coverage before presenting the first review. Save the traceability map with the approved feature and show it again after validation. Bind every generated case ID to its exact scoped spec path and relevant projects before discovery can authorize execution. Require one distinct matching test per planned case in each applicable project; unrelated files and ambiguous matches cannot substitute. Persist the exact validation contract with approved features. An unchanged source is not enough to skip validation if the target, revision, selected projects or approved case scope changed or the prior contract is legacy. Avoid claiming user-owned files even when candidate bytes match. TypeScript authoring uses the same staged type-check service as migration.

Execute resolves feature/spec filters from inventory, validates exact tags from reported metadata and checks all discovery rows against the requested and approved scope. The adapter uses literal-escaped CLI filters, then verifies actual results. Normalize failure messages into bounded categorical hints; retain attempt status/duration and attachment counts, not raw errors, stack traces or paths. Hints are not confirmed attribution.

Every runner row carries an `identity` array with the Playwright project, exact project-relative file (forward slashes and extension), enclosing suite titles and test title, in that order. Keep these fields separate when comparing selections. The CLI displays them joined for readability. Reviews and the project manifest store the arrays. Execute checks each discovered identity against the approved selection before launch, then compares the run with discovery.

Keep `file` for exact per-spec discovery and reserve the stable `key` for comparing JS with TS at MG05. The migration workflow lists source files for baseline discovery and destination files for staged discovery in `requiredSpecs`. Discovery must find every listed file. Only the cross-language comparison treats the two extensions as equivalent. When tsconfig.json exists, type-check selected converted specs with a temporary staged configuration extending it, disabling emit and build caches. Remove the overlay before fingerprint comparison. Static external caller detection blocks unrelated impact; it does not prove dynamic imports safe.

Persist an effect marker before consuming a review; clear it after normal completion. A hard process exit leaves the marker and workflow lock. Recovery requires an explicit decision and a confirmed dead local owner; record the interruption and deny replay before releasing the lock. Never automatically alter project files during recovery. Status exposes the validated run ID for locating its backup. Preserve replaced locks and stop recovery if its recorded ownership changes. Serialize recovery and live workflow startup; retain unknown or live locks for manual inspection.

When a save fails, verify the file and its entire directory chain before reversing each change. A different file can have identical text. Keep conflicting paths intact, report them at CT04 and continue restoring independent changes. Remove only empty directories created by the failed attempt.


Record terminal stops in the orchestrator after live dispatch acquires its lock. Keep coded step/exit information and explicit reviewed scope; do not persist arbitrary exception messages. Individual workflows record real validation and save events; they should not duplicate the orchestrator stop. Keep history writes separate from project commits. A failed history write warns and sets a nonzero status if the operation would otherwise report success; do not automatically undo the effect or mask a prior failure.


The target integrity service initializes a random local target-key under the workflow lock after read permission. Dry runs use an ephemeral key when no persisted key exists; Status never creates keys. HMAC the known environment selectors and privately computed dotenv input hashes; do not include individual hashes, content, or the key in a review, manifest, history, runner or model payload. The keyed identifier is local state, not a credential vault or proof of arbitrary runtime target identity. Recheck at review gates, before and after discovery, after execution and before committing the manifest. A changed input cannot report a passing complete run. Staging refuses private dotenv configurations because the working copy deliberately excludes them. Check that the staging directory itself did not acquire private inputs during discovery or execution. Keep Status read-only and permission-aware; report a current approval only if both the revision and target match and the stored identities are exact.
