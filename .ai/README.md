# OUTFIT SENSE — `.ai/` Project Memory Index

This directory is the persistent source of truth for OUTFIT SENSE development. Any AI coding agent or developer resuming work should start here before inspecting application code or making changes.

## Reading Order on Resume

1. [`CURRENT_STATE.md`](./CURRENT_STATE.md) — Exact handover point, active phase, blockers, and next action.
2. [`PROJECT_CONTEXT.md`](./PROJECT_CONTEXT.md) — Business identity, scope, source-of-truth rules, and open questions.
3. [`TASKS.md`](./TASKS.md) — Ordered work queue with task IDs, acceptance criteria, and verification evidence.
4. [`ARCHITECTURE.md`](./ARCHITECTURE.md) — Proposed vs. confirmed stack, boundaries, auth, and integrations.
5. [`DECISIONS.md`](./DECISIONS.md) — Architectural and product decision records (`DEC-xxx`).

## Complete File Directory

| File | Purpose | Primary Update Trigger |
|---|---|---|
| `README.md` | Index and onboarding reading order | Structure changes |
| `PROJECT_CONTEXT.md` | Business identity, product scope, design direction, unresolved questions | Requirement or scope change |
| `CURRENT_STATE.md` | Exact handover snapshot and next concrete action | Every work session / task boundary |
| `PROGRESS.md` | Chronological phase-by-phase progress and exit-gate status | Task or phase status change |
| `TASKS.md` | Actionable task backlog (`P1-xxx` through `P6-xxx`) | Task created, started, blocked, or done |
| `ARCHITECTURE.md` | System boundaries, stack options, data flow, integrations | Stack, boundary, or integration change |
| `DATABASE_SCHEMA.md` | Conceptual model, schema, constraints, indexes, migrations | Schema or migration change |
| `FILE_MAP.md` | Verified inventory of actual files and directories in the workspace | File/folder create, move, rename, or delete |
| `DEVELOPMENT_LOG.md` | Chronological log of work performed, commands run, and outcomes | Every meaningful task |
| `BUGS_AND_ISSUES.md` | Defect and gap tracker (open and resolved) | Issue found, investigated, or resolved |
| `DECISIONS.md` | Decision records (`DEC-xxx`) with alternatives and status | Meaningful product or technical decision |
| `TESTING.md` | Test strategy, commands, coverage, and verified test runs | Tests added, run, failed, or skipped |
| `DEPLOYMENT.md` | Environment variables (names only), hosting, migrations, backups, rollback | Hosting, CI/CD, or release change |
| `DEVELOPMENT_RULES.md` | Coding, security, accessibility, migration, and documentation standards | Standards agreed or revised |
