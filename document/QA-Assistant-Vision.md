# QA Assistant: Refined Product Vision and MVP Discovery Prompt

**Status:** Discovery draft, not a finalized specification  
**Product:** QA Assistant  
**Primary audience:** Manual QAs, automation QAs, QA leads, and engineering teams

## 1. Refined vision

Build a **human-supervised, agentic QA engineering assistant** that helps teams create, extend, maintain, understand, and migrate test automation without requiring every QA to become a framework expert. The assistant must work with existing project assets, respect local conventions, produce reviewable changes, and remain removable without breaking the resulting tests or pipelines.

**North star:** Reduce repetitive technical effort while preserving QA ownership, transparency, portability, and control.

## 2. Problems to solve

1. **Automation from zero:** A manual-QA-led team has a large backlog, limited engineering experience, and no budget for a dedicated automation engineer. It needs guided automation setup and test creation with minimal prerequisite learning.
2. **Reduced team capacity:** A mature QA team loses staffing while its existing framework, regression suite, and CI/CD process must continue. It needs assistance turning validated manual scenarios into maintainable automated tests and handling routine upkeep.
3. **Technology transition:** A team has a working legacy framework and needs to move to a new language or tool without losing behavior, coverage, conventions, or confidence. It needs controlled migration, not a series of disconnected prompts.
4. **Continuous change:** Teams may switch issue trackers, reporting tools, notification channels, or other integrations. These changes should be isolated from test logic.

## 3. Product principles

- **Human in the loop:** The assistant proposes, explains, and validates. Humans approve consequential edits, destructive actions, and external side effects.
- **No runtime lock-in:** Generated frameworks, tests, fixtures, and CI jobs should run through their standard tools without QA Assistant installed, unless an optional capability is explicitly documented as requiring it.
- **Composable blocks:** Integrations and capabilities expose versioned contracts, lifecycle hooks, and declared dependencies; swapping a block should not force unrelated changes.
- **Orchestrator-first:** One orchestration layer plans tasks, invokes blocks and agents, records decisions, and enforces permissions.
- **Brownfield-friendly:** Inspect and preserve existing architecture, coding standards, test IDs, naming, selectors, fixtures, and execution workflows before editing.
- **Evidence before confidence:** Prefer executable checks, diff review, traceability, and explicit uncertainty over unverified claims of success.
- **Secure by default:** Least-privilege access, secret redaction, scoped filesystem access, and explicit approval for network calls and repository writes.
- **Incremental delivery:** MVP proves a small number of valuable end-to-end workflows before adding new frameworks or integrations.

## 4. MVP boundaries

### In scope (proposed)

- Installable **Node.js CLI package**, with an optional local web UI deferred unless essential for a selected workflow.
- **Playwright + JavaScript** as the initial automation stack.
- Three entry modes: **Bootstrap** (new repository), **Adopt** (existing Playwright JavaScript repository), and **Migrate** (JavaScript to TypeScript in an existing Playwright project).
- Repository discovery and a **read-only assessment** before making changes.
- Generation of maintainable tests from QA-provided scenarios and acceptance criteria, with human review.
- Assistance with updates to existing tests following discovered project conventions.
- JavaScript-to-TypeScript migration that aims to preserve observable behavior and uses TypeScript typing where safe; behavioral equivalence must be validated, not assumed.
- Dry-run, change plan, diff preview, approval gate, backup/rollback strategy, and test/lint/type-check validation where configured.
- Configurable model/provider adapter and a small plugin interface, even if only one implementation ships initially.
- A single human-editable **manifest** for wiring blocks, with validation and safe defaults. Secrets remain outside the manifest.

### Out of scope for initial MVP (proposed)

- Universal migration across arbitrary languages and testing frameworks.
- Autonomous production deployment or unattended modification of protected branches.
- Guaranteed exhaustive exploration of every application state and test combination.
- Full Jira/Azure DevOps/Slack/reporting integration marketplace from day one.
- Replacing manual exploratory judgment or QA sign-off.

## 5. Proposed architecture

```text
CLI (initial) / Optional Web UI
            |
     Orchestrator
     |  Task planning & execution state
     |  Approval and permission policies
     |  Context and project rules
     |  Validation, audit trail, rollback
            |
      Capability contracts
       /       |        \
  Project    QA Agents    Integrations
  adapters   - inspect    - issue tracker
  - Playwright - generate - reporting
  - JS/TS     - maintain  - notifications
              - migrate
            |
   Standard repository outputs
   (tests, config, fixtures, CI files)
```

**Key design distinction:** The manifest is the *single source of connection declarations*, not a giant file containing all implementation code, secrets, or runtime state. Plugins implement stable contracts; the orchestrator does not hard-code vendor-specific behavior.

### Example manifest (illustrative, subject to discovery)

```yaml
schemaVersion: 1
project:
  root: .
  framework: playwright
  language: javascript
orchestrator:
  approvalMode: review-before-write
  allowNetwork: false
capabilities:
  repository:
    provider: local-filesystem
  testGenerator:
    provider: playwright-js
  migration:
    provider: js-to-ts
  issueTracker:
    enabled: false
  reporting:
    enabled: false
  notifications:
    enabled: false
ai:
  provider: configurable
  model: configured-externally
security:
  secretsSource: environment
```

### Plugin contract expectations

Each block should declare an ID, version, supported capabilities, input/output schema, dependencies, permissions, compatibility requirements, health check, and failure behavior. The orchestrator should support register, configure, enable, disable, replace, and validate operations. Removing an optional reporting or notification block must not affect test execution.

## 6. End-to-end MVP workflows and acceptance criteria

### A. Bootstrap a new Playwright JavaScript project

1. QA supplies application URL or target environment, test scenarios, and preferences.
2. Assistant proposes project structure, dependencies, conventions, and execution commands.
3. QA reviews the plan; assistant generates standard Playwright files.
4. Assistant runs available checks and presents results plus unresolved assumptions.

**Done when:** A QA can execute the generated tests using standard Playwright commands after removing QA Assistant, and inspect a clear mapping from scenarios to tests.

### B. Adopt an existing Playwright JavaScript project

1. Read repository, config, fixtures, utilities, tests, package scripts, and project rules without modifying them.
2. Summarize patterns, risks, missing context, and a proposed implementation plan.
3. Add or modify a selected test following existing conventions, with a reviewable diff.
4. Run relevant checks and report changes, failures, and skipped validations.

**Done when:** Existing tests remain runnable, unrelated files are unchanged, and the new test follows the project's conventions.

### C. Migrate Playwright JavaScript to TypeScript

1. Inventory JavaScript sources, config, module system, dependencies, and CI scripts.
2. Produce a migration plan with file mapping, risk classification, and rollback path.
3. Apply changes in reviewable batches, preserving test intent and selectors.
4. Add TypeScript configuration and types without unnecessary architectural rewrites.
5. Run type checking, test discovery, and relevant test suites; document any behavior or API differences.

**Done when:** The migrated project passes agreed validation gates and can run independently of QA Assistant. Failed or unverified cases are explicitly listed, not silently marked complete.

## 7. Future capability: Application Explorer

A supervised explorer may inspect pages, components, navigations, states, forms, and business flows; propose scenario combinations; and build a traceable application map. **Do not promise exhaustive coverage:** dynamic state spaces, authorization, test data, and environment constraints require user guidance and explicit coverage limits.

Potential artifacts: component inventory, flow map, candidate scenarios, coverage matrix, selectors with confidence notes, and human-reviewed test cases. This is a later milestone unless discovery establishes it as essential to the MVP.

## 8. Suggested MVP delivery order

1. **Foundation:** CLI, manifest schema, plugin contract, permissions, project scanner, audit log.
2. **Adopt:** Read-only analysis, project conventions, plan/diff/approval workflow, one maintain-test path.
3. **Bootstrap:** Scaffold standard Playwright JavaScript project and generate tests from supplied scenarios.
4. **Migrate:** JavaScript-to-TypeScript conversion with explicit validation and rollback.
5. **Hardening:** Integration tests, adversarial repository fixtures, documentation, package install/uninstall checks.

This order is a recommendation, not a fixed commitment. Prioritize by the answers below.

## 9. Copy-paste master prompt for product and architecture discussions

> **Role:** Act as a principal QA automation architect, agentic AI systems designer, developer-experience engineer, and pragmatic product manager. Challenge assumptions respectfully. Optimize for a working, maintainable MVP rather than an impressive but fragile demo.
>
> **Context:** We are designing **QA Assistant**, a locally installable, modular, human-supervised agentic QA tool. It supports teams starting Playwright JavaScript automation from zero, teams extending existing Playwright JavaScript frameworks, and teams migrating Playwright JavaScript projects to TypeScript. Manual QAs should be able to accomplish useful tasks without first mastering automation engineering. The generated project must continue functioning when the assistant is removed.
>
> **Architecture constraints:** Use an orchestrator with capability-based plugin blocks; a single editable manifest for block connections; separate secret storage; a CLI-first interface; clear boundaries between AI planning, deterministic tooling, repository edits, and test execution. Enforce approvals, dry-runs, auditable diffs, validation, and rollback. Avoid hard-coding future issue trackers, reporting tools, and model providers into the core.
>
> **Your job:**
> 1. Interview me in **small, prioritized batches**. Ask the highest-impact unresolved questions first and wait for my answers before making irreversible architectural choices.
> 2. Distinguish confirmed requirements, assumptions, open decisions, and recommendations.
> 3. Define 2-3 realistic user personas and exact end-to-end journeys for Bootstrap, Adopt, and Migrate.
> 4. Turn each journey into user stories, acceptance criteria, failure paths, and measurable success metrics.
> 5. Propose a minimal architecture with explicit interfaces for the orchestrator, project scanner, agents, model adapter, plugin registry, manifest, security policy, and validation engine.
> 6. Specify the package structure, CLI commands, configuration schema, data flow, permissions, error handling, and testing strategy.
> 7. Separate capabilities that require LLM reasoning from deterministic operations; keep standard Playwright code portable.
> 8. Plan JavaScript-to-TypeScript migration as an incremental, test-validated transformation rather than blind rewriting.
> 9. Identify technical risks, product risks, security risks, dependencies, and scope traps. State trade-offs and offer a recommended default for each decision.
> 10. Produce a phased build plan with small demonstrable milestones, implementation tasks, and a strict MVP definition of done.
>
> **Output format for each round:** (A) Current understanding, (B) Questions ranked by impact, (C) Recommended defaults and trade-offs, (D) Updated decision log, (E) Next concrete deliverable. Do not jump into generating a full codebase before the core decisions are resolved. Never claim that generated code, migrations, or tests were validated unless checks actually ran.
>
> **First response:** Ask only the **five most consequential MVP questions**, each with 2-4 answer options and your recommended default. Focus on the target user, initial operating environment, AI provider/privacy boundary, acceptable autonomy/approval level, and which workflow must work first.

## 10. First five questions for you

**Q1. Who is the first primary user?**  
A. Manual QA with little coding knowledge  
B. Automation QA maintaining an existing repo  
C. QA lead onboarding multiple projects  
**Recommendation:** A, while retaining an expert review path.

**Q2. Where must the first version run?**  
A. Local developer machine only  
B. Local machine plus CI integration  
C. Centrally hosted service  
**Recommendation:** A initially; design adapters for B.

**Q3. Which AI/data boundary is acceptable?**  
A. Cloud model API with explicit approval for repository context sharing  
B. Local/offline model only  
C. Enterprise-approved model gateway  
D. Multiple configurable options from day one  
**Recommendation:** Configurable interface, one approved provider in the MVP; no automatic source-code uploads.

**Q4. What level of autonomy is allowed?**  
A. Read-only recommendations  
B. Draft files and show diffs; write only after approval  
C. Automatically edit within a scoped workspace, with checkpoints  
**Recommendation:** B.

**Q5. Which journey must succeed first?**  
A. Bootstrap from zero  
B. Adopt and extend an existing Playwright JavaScript repository  
C. Migrate Playwright JavaScript to TypeScript  
**Recommendation:** B as the engineering foundation, then A, then C. If manual-QA adoption is the immediate business proof, choose A instead.

## 11. Follow-up discovery backlog

- What operating systems, Node.js versions, package managers, and IDEs must be supported?
- Is the application under test a web UI only, or are API and mobile tests required?
- What inputs can a manual QA provide: plain English, Gherkin, test-case files, screenshots, or issue IDs?
- Does the MVP need browser-based exploration or only scenario-to-test generation?
- Which existing Playwright patterns must be preserved: page objects, fixtures, test data, custom reporters?
- How should credentials, environments, and sensitive test data be handled?
- What is the maximum acceptable model cost per task, and are usage logs needed?
- What constitutes migration success: compilation, discovery, full regression, or agreed coverage parity?
- Which plugin is the first proof of plug-and-play: reporting, issue tracker, or notifications?
- What is the desired licensing/distribution model: internal tool, open source, or commercial package?
- What benchmark repositories and sample scenarios will be used to demonstrate success?

## 12. Explicit success measures to agree on

Track: time from install to first executable test; percent of generated changes accepted without major rewrite; number of manual interventions; regression pass rate; unchanged-test coverage after migration; number of unrelated files modified; rollback success; ability to run without the assistant; and time to enable/disable an optional plugin. **Targets should be set after a baseline is measured**, not invented now.

---

*This document is a refined working prompt and discovery framework. It intentionally leaves consequential product decisions open for your answers.*
