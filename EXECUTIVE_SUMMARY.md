# Squad Automated Pipeline — Executive Summary

**One-liner:** Run multi-agent pipelines where agent behavior is defined by team charters, not hardcoded prompts.

---

## The Problem

Organizations building AI agent workflows face a recurring issue: agent prompts, model preferences, and behavioral boundaries are scattered across pipeline configs, hardcoded in orchestration code, or duplicated between systems. When a team's security expert changes their approach, someone must update every pipeline that uses that agent.

## The Opportunity

**Charters as configuration, not just documentation.** The Squad Automated Pipeline reads each agent's charter (`charter.md`) at runtime and uses it to set prompt defaults, model preferences, and behavioral boundaries. Skills (reusable capability definitions) are auto-matched by agent role and injected into the prompt.

This means:
- Update the charter once → every pipeline that uses that agent picks up the change
- Add a new skill → agents with matching roles automatically receive it
- Pipeline configs stay focused on **what** to do, not **how** each agent should behave

## Who Benefits

| Role | Value |
|------|-------|
| **Platform teams** | Standardize agent behavior across all automation pipelines |
| **Security teams** | Define boundaries once in charters, enforced everywhere |
| **Developers** | Write pipeline configs that reference agents by name, not by prompt |
| **Engineering managers** | Audit agent capabilities through readable charter files |

## What You'll Learn About Squad SDK

This example demonstrates real Squad SDK patterns:
- **Charter compilation** — parsing markdown charters into structured agent defaults
- **Skill registry** — loading and matching skills from a directory structure
- **Typed artifact contracts** — declaring what each stage produces and consumes
- **Immutable run directories** — traceable, auditable pipeline execution history

## Key Differentiator

Most pipeline tools treat agents as interchangeable executors with inline prompts. Squad treats agents as **team members with persistent identities**. The charter defines who the agent is; the pipeline defines what it should do. This separation means:

- Charters evolve independently of pipelines
- The same agent can participate in multiple pipelines with consistent behavior
- Boundaries and expertise are inspectable, not buried in code

## Build vs. Buy Signals

This example is ideal if you:
- ✅ Already use or plan to use Squad SDK for agent orchestration
- ✅ Have multiple agents that participate in different workflows
- ✅ Want auditable, reproducible pipeline runs with typed artifacts
- ✅ Need agent behavior governed by team-owned charter files

It may not be the right fit if you:
- Need parallel DAG execution (this is sequential MVP — DAG support is P1)
- Require real-time streaming or interactive agent sessions
- Need built-in retry/recovery semantics (planned for P1)

## ROI Signals

- **Reduced prompt duplication**: Charter changes propagate automatically to all pipelines
- **Faster onboarding**: New team members read charters to understand agent capabilities
- **Auditability**: Every run produces immutable artifacts with checksums and manifests
- **Extensibility**: Add agents by writing a charter file; add skills by writing a SKILL.md

---

**Get started:** See [QUICKSTART.md](QUICKSTART.md) for a 5-minute walkthrough.
