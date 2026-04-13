# Squad Automated Pipeline — TDD Implementation Plan

## Project Overview

A minimal but complete pipeline orchestrator that reads Squad team charters, injects skills, validates typed artifact contracts, and runs stages sequentially. The framework bridges charter metadata (who agents are) and pipeline contracts (what stages do) to reduce prompt duplication and enable unattended automation.

**MVP Scope (P0):** Sequential-only pipeline with charter defaults, skill injection, typed artifacts, immutable run directories, and basic CLI.

---

## SDK Modules Used (Verified Against Source)

| Module | What It Does | Pipeline Usage |
|--------|------------|---|
| `agents/charter-compiler.ts` | Extracts identity, role, expertise, model preference, boundaries from charter markdown | Read charter to set agent prompt/model defaults per stage |
| `config/agent-source.ts` | Parses model/tools/skills from charter text separately | Resolve model and tool preferences |
| `skills.SkillRegistry` | Substring + exact role string matching, returns SKILL.md content | Inject relevant skills into stage agent context |
| `skills.loadSkillsFromDirectory()` | Loads `dir/*/SKILL.md`, silently skips malformed | Discover available skills at pipeline start |
| `runtime.EventBus` | In-memory pub/sub (NOT a workflow engine) | Stage completion notifications only |
| `runtime/scheduler.ts` | Schedule manifest, triggers, evaluateSchedule, executeTask | Pipeline runs AS a scheduler task type |
| `runtime/cost-tracker.ts` | Aggregates session usage events by agent/session | Per-stage cost tracking |
| `hooks.HookPipeline` | Intercepts tool calls, blocks/modifies | Enforce per-stage tool restrictions from charter boundaries |

---

## Known Gaps to Build

- Stage contract schema (typed inputs/outputs/artifacts)
- DAG dependency resolution (sequential only for MVP)
- Immutable run-scoped artifact storage
- Check vs. approval distinction
- Pipeline state machine (pending → running → passed → failed)
- Crash recovery / resume semantics
- Concurrency control / duplicate-run prevention
- Pipeline CLI

---

## P0 Features — MVP (Sequential Manual Pipeline)

### Feature 1: Type System & Stage Contracts

**Tests First:**
- `test/types.test.ts` — Stage contract schema validates typed artifacts correctly
  - Assert: Valid stage with inputs/outputs passes validation
  - Assert: Missing required input property fails with meaningful error
  - Assert: Artifact type mismatch (e.g., expects `analysis-report@v1`, gets raw string) fails
  - Assert: `dependsOn` array correctly references previous stage IDs
- `test/types.test.ts` — PipelineConfig top-level schema validates
  - Assert: Pipeline with no stages fails
  - Assert: Pipeline with duplicate stage IDs fails
  - Assert: All referenced agents exist in `dependsOn` chains

**Implementation:**
- `src/types.ts` — Define `Stage`, `Artifact`, `ArtifactContract`, `PipelineConfig`, `RunState`
- Use Zod or ts-pattern for validation (lightweight, tree-shakeable)
- Document artifact type versioning (e.g., `analysis-report@v1` = semantic versioning)

---

### Feature 2: Charter Resolution

**Tests First:**
- `test/charter-resolver.test.ts` — Reads charter.md and extracts agent defaults
  - Assert: Charter without model defaults falls back to "gpt-4"
  - Assert: Charter with expertise boundary extracts as JSON (parse `---` YAML block)
  - Assert: Role from charter matches known roles (security, testing, docs, etc.)
  - Assert: Missing charter file raises SquadError with helpful path hint
- `test/charter-resolver.test.ts` — Charter compiler integration
  - Assert: Can extract identity block from real charter markdown
  - Assert: Handles empty/minimal charters gracefully

**Implementation:**
- `src/charter-resolver.ts` — Use `agents/charter-compiler.ts` from SDK
- Read `.squad/agents/{name}/charter.md`
- Extract: `identity`, `role`, `model`, `expertise`, `boundaries`
- Cache per stage to avoid repeated I/O
- Raise `SquadError` on missing/malformed charter

---

### Feature 3: Skill Injection

**Tests First:**
- `test/skill-injector.test.ts` — Loads skills directory and matches by agent role
  - Assert: Skills from `.squad/skills/*/SKILL.md` are loaded successfully
  - Assert: `SkillRegistry.match(role="testing")` returns test-related skills
  - Assert: No skills loaded for role with no matches returns empty array
  - Assert: Skill content is concatenated into agent prompt correctly
- `test/skill-injector.test.ts` — Skill matching accuracy
  - Assert: Substring matching works (role="security-reviewer" matches "secret-scanning")
  - Assert: Exact role match takes precedence
  - Assert: Returns SKILL.md raw content for injection

**Implementation:**
- `src/skill-injector.ts` — Use `SkillRegistry` and `loadSkillsFromDirectory()` from SDK
- Load skills at pipeline startup
- Per stage: match agent role against skill registry
- Inject matched skills into stage context (passed to agent spawn)

---

### Feature 4: Artifact Manager & Immutable Run Directories

**Tests First:**
- `test/artifact-manager.test.ts` — Creates and validates immutable run directories
  - Assert: Run directory `.squad/pipelines/{runId}` is created on first stage
  - Assert: Each stage gets isolated directory `.squad/pipelines/{runId}/{stageId}`
  - Assert: Manifest written with artifact type, schema version, producer, checksum
  - Assert: Attempt to overwrite artifact in run directory fails with "immutable" error
- `test/artifact-manager.test.ts` — Validates artifact contract compliance
  - Assert: Stage output matches declared output schema (type + optional format)
  - Assert: Missing required output property fails validation
  - Assert: Checksum computed correctly (SHA256 of artifact content)

**Implementation:**
- `src/artifact-manager.ts` — Create and manage `.squad/pipelines/{runId}/{stageId}` layout
- Write `manifest.json` per stage: `{ type, schemaVersion, producer, checksum, path, timestamp }`
- Validate outputs match contract before writing
- Compute SHA256 checksum of artifacts
- Prevent overwrites (read-only after write)

---

### Feature 5: Stage Runner

**Tests First:**
- `test/stage-runner.test.ts` — Executes a single stage with charter defaults + skills injected
  - Assert: Stage runner loads charter, injects skills, spawns agent via coordinator
  - Assert: Stage waits for agent completion before returning output
  - Assert: Output artifact is validated against contract
  - Assert: Cost tracking is updated per stage (via EventBus or cost-tracker)
  - Assert: On agent error, stage fails with meaningful error message
- `test/stage-runner.test.ts` — Input artifact binding
  - Assert: Stage input can reference previous stage's output (e.g., `{analyze.findings}`)
  - Assert: Input binding fails if referenced artifact doesn't exist
  - Assert: Input artifact is validated against input contract before binding

**Implementation:**
- `src/stage-runner.ts` — Orchestrate single stage execution
- Steps: (1) Load charter → get prompt, model, boundaries; (2) Load/inject skills; (3) Resolve input artifacts; (4) Spawn agent; (5) Collect output; (6) Validate output artifact; (7) Write to immutable run dir; (8) Return output + cost
- Use coordinator fan-out to spawn agent (from SDK)
- Use EventBus for stage completion notification

---

### Feature 6: Pipeline Runner & State Machine

**Tests First:**
- `test/pipeline-runner.test.ts` — Executes stages sequentially, updates state
  - Assert: Stages run in dependency order (sequential for MVP)
  - Assert: If stage 1 fails, stages 2+ are skipped (fail-fast)
  - Assert: Run state is persisted after each stage (`.squad/pipelines/{runId}/state.json`)
  - Assert: Run state tracks stage status (pending → running → passed/failed)
  - Assert: Pipeline completion status is "passed" only if all stages passed
- `test/pipeline-runner.test.ts` — Error handling and reporting
  - Assert: If input artifact is missing, pipeline fails with clear error
  - Assert: On stage failure, error is logged and pipeline halts

**Implementation:**
- `src/pipeline-runner.ts` — Main orchestration loop
- Load pipeline config (stages)
- Initialize run state with runId (UUID)
- For each stage: (1) Check status (skip if already done); (2) Run stage-runner; (3) Update state; (4) Persist state.json; (5) If failed, halt
- Return final state: { runId, status, stages: [{ id, status, output, cost }], summary }

---

### Feature 7: Run State Persistence

**Tests First:**
- `test/run-state.test.ts` — Reads and writes state.json
  - Assert: state.json is created on pipeline start with runId
  - Assert: Each stage status update is persisted immediately
  - Assert: state.json can be read back with all stage details intact
  - Assert: Resume logic: on crash, state.json shows which stage failed

**Implementation:**
- `src/run-state.ts` — Simple state manager
- Write/read `.squad/pipelines/{runId}/state.json`
- Schema: `{ runId, startedAt, updatedAt, status, stages: [{ id, status, startedAt, completedAt, output?, error?, cost? }] }`
- Atomic writes (write to temp file, then rename)

---

### Feature 8: CLI Entry Point

**Tests First:**
- `test/cli.test.ts` — Parse command-line arguments and dispatch
  - Assert: `squad-pipeline run` with no args shows help
  - Assert: `squad-pipeline run {pipeline-path}` loads pipeline and executes
  - Assert: `squad-pipeline run --dry-run` validates pipeline without executing
  - Assert: `squad-pipeline status {runId}` reads and displays run state
  - Assert: Invalid pipeline path returns error with suggestion

**Implementation:**
- `src/cli/main.ts` — Entry point with arg parsing
- Commands: `run`, `status`, `help`
- Call `pipeline-runner.ts` to execute
- Output: status summary to stdout (JSON option for scripting)
- Exit code: 0 (success) or 1+ (failure)

---

### Feature 9: Example Pipeline + Agents

**Tests First:**
- `test/examples.test.ts` — Load and validate example pipeline
  - Assert: Examples can be loaded without errors
  - Assert: All agent charters referenced in examples exist
  - Assert: All skills referenced in examples can be loaded

**Implementation:**
- `examples/pipeline.json` — "Nightly Repo Health" pipeline from PRD
  - Stages: sentinel (security) → guardian (testing) → chronicler (docs)
  - Typed artifact contracts
- `examples/.squad/agents/sentinel/charter.md` — Security specialist
- `examples/.squad/agents/guardian/charter.md` — Tester
- `examples/.squad/agents/chronicler/charter.md` — Docs writer
- `examples/.squad/skills/secret-scanning/SKILL.md` — Sample skill
- Example minimal but complete, runnable after `npm install`

---

## Implementation Phases

### Phase 1: Core Types & Foundation (Weeks 1)
1. Feature 1: Type System
2. Feature 2: Charter Resolution
3. Feature 3: Skill Injection
4. **Validation:** Types compile, charter-resolver reads real charters, skill injector loads SkillRegistry

### Phase 2: Artifact & Execution (Weeks 2)
5. Feature 4: Artifact Manager
6. Feature 5: Stage Runner
7. **Validation:** Single stage runs end-to-end with artifact validation

### Phase 3: Pipeline & CLI (Weeks 3)
8. Feature 6: Pipeline Runner
9. Feature 7: Run State
10. Feature 8: CLI
11. **Validation:** Full pipeline runs sequentially, state persists, CLI works

### Phase 4: Examples & Documentation (Week 3)
12. Feature 9: Example Pipeline
13. README with architecture and usage examples
14. **Validation:** Examples run without errors

---

## Test Strategy

**Test Organization:**
- `test/unit/` — Pure functions (types, validation, state mutation)
- `test/integration/` — End-to-end flows (charter → skill → stage → run)
- `test/e2e/` — Full pipeline with example agents (slow, skip in watch mode)

**Fixtures:**
- `test/fixtures/sample-charter.md` — Real charter markdown for parsing tests
- `test/fixtures/sample-pipeline.json` — Minimal valid pipeline
- `test/fixtures/sample-skill.md` — Valid SKILL.md file

**Mocking:**
- Mock `CoordinatorClient` to avoid spawning real agents in unit tests
- Mock `EventBus` to verify notifications without real agents
- Real charter-compiler and SkillRegistry in integration tests (they're from SDK)

---

## Known Risks & Mitigations

| Risk | Mitigation |
|------|-----------|
| Prompt injection via artifacts | Typed artifact contracts with schema validation |
| Secrets leakage in state.json | Add secret redaction in artifact-manager |
| Crash recovery ambiguity | Explicit "completed" marker in manifest before write |
| Two charter parsers drift | Document that pipeline uses `charter-compiler.ts` only |
| Silent skill misses | Add debug logging for skill injection (% matched) |
| Concurrency collisions | Immutable run directories with run-level lock (deferred to P1) |

---

## Success Criteria

- [ ] All 9 features have passing tests (>95% coverage)
- [ ] Example pipeline runs end-to-end without errors
- [ ] CLI dispatches `squad-pipeline run` and returns correct exit codes
- [ ] Type validation catches invalid pipelines early with clear errors
- [ ] Charter resolution correctly extracts defaults from real squad charters
- [ ] Artifact manager writes immutable, validated artifacts to run directories
- [ ] Run state persists across restarts (resumable pipeline state)
- [ ] Documentation covers architecture, usage, and extending for P1

---

## Not in Scope (P1+)

- Checks/approvals
- Parallel stages (DAG parallelism)
- Conditional stages
- Retry semantics
- Schedule integration
- Cost budgets
- Pipeline history/comparison

---

## File Structure

```
src/
  index.ts               # Exports main API
  types.ts              # Stage, Artifact, PipelineConfig, RunState schemas
  charter-resolver.ts   # Reads .squad/agents/{name}/charter.md
  skill-injector.ts     # Matches skills from .squad/skills/
  artifact-manager.ts   # Creates immutable run dirs, validates artifacts
  stage-runner.ts       # Executes single stage (charter + skills + agent)
  pipeline-runner.ts    # Main orchestration loop
  run-state.ts          # Persists .squad/pipelines/{runId}/state.json
  cli/
    main.ts            # CLI entry point

test/
  unit/
    types.test.ts
    charter-resolver.test.ts
    skill-injector.test.ts
    artifact-manager.test.ts
    run-state.test.ts
  integration/
    stage-runner.test.ts
    pipeline-runner.test.ts
  e2e/
    cli.test.ts
    examples.test.ts
  fixtures/
    sample-charter.md
    sample-pipeline.json
    sample-skill.md

examples/
  pipeline.json
  .squad/
    agents/
      sentinel/
        charter.md
      guardian/
        charter.md
      chronicler/
        charter.md
    skills/
      secret-scanning/
        SKILL.md
```

---

## References

- PRD: C:\Users\diberry\project-dina\tasks\10-squad-automated-pipeline.md
- Squad SDK: @bradygaster/squad-sdk
- Example schedulers: .squad/schedule.json patterns from existing projects
