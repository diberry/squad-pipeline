# Squad Automated Pipeline

A minimal but complete pipeline orchestrator that reads Squad team charters, injects skills, validates typed artifact contracts, and runs stages sequentially. Bridges charter metadata (who agents are) and pipeline contracts (what stages do) to reduce prompt duplication and enable unattended automation.

## Using This Example

### Prerequisites

- Node.js 18+
- npm

### Install & Build

```bash
npm install
npm run build
```

### Run the Example Pipeline

The included example pipeline (`examples/pipeline.json`) runs three stages with charter-driven agents:

1. **sentinel** (security) → analyzes code for vulnerabilities
2. **guardian** (testing) → writes focused tests for risky surfaces
3. **chronicler** (docs) → updates documentation based on test results

```bash
npx squad-pipeline run examples/pipeline.json
```

Output:

```
▶ Running pipeline: Nightly Repo Health Check
  Stages: analyze → test → document

✅ Pipeline passed: 3/3 stages passed
  Run ID: eafd1dcc-bfe3-4a7b-abdc-532b96bcc4bb
  ✓ analyze: passed
  ✓ test: passed
  ✓ document: passed
```

### Validate Without Running

```bash
npx squad-pipeline run examples/pipeline.json --dry-run
```

### Check Run Status

```bash
npx squad-pipeline status <runId> --squad-dir examples/.squad
```

### Create Your Own Pipeline

```bash
npx squad-pipeline init ./my-project
```

This creates:

- `pipeline.json` — pipeline config with sample stages
- `.squad/agents/*/charter.md` — agent charters defining identity, role, model
- `.squad/skills/` — directory for skill definitions

Then edit the files and run:

```bash
npx squad-pipeline run ./my-project/pipeline.json
```

### Pipeline Config Format

```json
{
  "id": "my-pipeline",
  "name": "My Pipeline",
  "stages": [
    {
      "id": "analyze",
      "agent": "sentinel",
      "task": "Analyze the codebase for security issues",
      "outputs": [{ "name": "findings", "type": "analysis-report@v1" }]
    },
    {
      "id": "test",
      "agent": "guardian",
      "task": "Write tests for findings: {analyze.findings}",
      "dependsOn": ["analyze"],
      "inputs": [{ "from": "analyze.findings", "name": "findings", "type": "analysis-report@v1" }],
      "outputs": [{ "name": "results", "type": "test-results@v1" }]
    }
  ]
}
```

### Charter Format

Each agent needs a charter at `.squad/agents/{name}/charter.md`:

```markdown
# Agent Name

## Identity
- **Name:** Sentinel
- **Role:** security
- **Expertise:** OWASP, secret detection, vulnerability assessment

## Charter
You are a security expert. Scan for exposed secrets and vulnerabilities.

## Model Preference
- **Primary:** gpt-4
```

The pipeline reads the charter to set the agent's role, model, and prompt defaults — so charters aren't just documentation, they're configuration.

---

## Extending This Example

### Programmatic API

```typescript
import { PipelineRunner, PipelineConfig, validatePipelineConfig } from 'squad-pipeline';

const config: PipelineConfig = JSON.parse(fs.readFileSync('pipeline.json', 'utf-8'));

const errors = validatePipelineConfig(config);
if (errors.length > 0) throw new Error(errors.map(e => e.message).join(', '));

const runner = new PipelineRunner();
const result = await runner.run(config, '.squad', {
  agentExecutor: async (prompt, model) => {
    // Your custom agent execution logic
    return { findings: ['issue1'], summary: 'Analysis complete' };
  },
});

console.log(result.status); // 'passed' or 'failed'
```

### Custom Agent Executors

By default, stages simulate execution. Pass an `agentExecutor` to integrate with real LLM APIs:

```typescript
const result = await runner.run(config, '.squad', {
  agentExecutor: async (prompt, model) => {
    const response = await openai.chat.completions.create({
      model,
      messages: [{ role: 'user', content: prompt }],
    });
    return JSON.parse(response.choices[0].message.content);
  },
});
```

### Architecture

```
src/
  types.ts              # Stage, Artifact, PipelineConfig types + validation
  charter-resolver.ts   # Reads .squad/agents/{name}/charter.md → defaults
  skill-injector.ts     # Matches skills from .squad/skills/ by agent role
  artifact-manager.ts   # Immutable run directories + SHA256 checksums
  stage-runner.ts       # Executes single stage (charter + skills + agent)
  pipeline-runner.ts    # Sequential orchestration loop + state machine
  run-state.ts          # Persists .squad/pipelines/{runId}/state.json
  cli/main.ts           # CLI entry point
```

### Key Concepts

- **Charters as defaults**: Agent identity, role, model preference, and boundaries come from `charter.md` — not hardcoded in the pipeline config
- **Skill injection**: Skills are matched by agent role and injected into the prompt automatically
- **Typed artifact contracts**: Each stage declares typed inputs/outputs (e.g., `analysis-report@v1`)
- **Immutable run directories**: Each run creates `.squad/pipelines/{runId}/{stageId}/` with artifacts and manifests
- **Fail-fast**: If any stage fails, subsequent stages are skipped

### Running Tests

```bash
npm test              # Run all tests
npx vitest run        # Same thing
npx vitest --watch    # Watch mode
```

## License

MIT
