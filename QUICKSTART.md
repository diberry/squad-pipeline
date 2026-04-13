# Quickstart: Squad Automated Pipeline

Run an automated multi-agent pipeline in under 5 minutes — CLI commands only, no code writing required.

## Step 1: Setup

```bash
git clone https://github.com/diberry/squad-pipeline.git
cd squad-pipeline
npm install
npm run build
```

## Step 2: Explore the Example Team

The example includes three agents with charters and one skill:

```
examples/
  pipeline.json                          # Pipeline config
  .squad/
    agents/
      sentinel/charter.md               # Security specialist
      guardian/charter.md                # Test quality specialist
      chronicler/charter.md             # Documentation specialist
    skills/
      secret-scanning/SKILL.md          # Secret detection skill
```

Read a charter to understand how agents are configured:

```bash
cat examples/.squad/agents/sentinel/charter.md
```

Each charter defines the agent's **identity**, **role**, **expertise**, **model preference**, and **boundaries**. The pipeline uses these as defaults — charters are configuration, not just docs.

## Step 3: Run the Pipeline

Validate first (dry run):

```bash
npx squad-pipeline run examples/pipeline.json --dry-run
```

Then execute:

```bash
npx squad-pipeline run examples/pipeline.json
```

Expected output:

```
▶ Running pipeline: Nightly Repo Health Check
  Stages: analyze → test → document

✅ Pipeline passed: 3/3 stages passed
  Run ID: <uuid>
  ✓ analyze: passed
  ✓ test: passed
  ✓ document: passed
```

## Step 4: Check Results

Each run creates an immutable directory with artifacts and state:

```bash
# View run state (replace <runId> with the UUID from Step 3)
npx squad-pipeline status <runId> --squad-dir examples/.squad
```

You can also inspect the run directory directly:

```
examples/.squad/pipelines/<runId>/
  state.json            # Pipeline state (status per stage)
  analyze/
    output.json         # Stage output artifact
    manifest.json       # Artifact metadata (type, checksum, producer)
  test/
    output.json
    manifest.json
  document/
    output.json
    manifest.json
```

## Step 5: Modify and Re-run

### Option A: Edit the example pipeline

Open `examples/pipeline.json` and change a stage's `task` field — that's the prompt sent to the agent.

Then re-run:

```bash
npx squad-pipeline run examples/pipeline.json
```

Each run gets a unique ID and immutable directory — previous runs are preserved.

### Option B: Create your own pipeline from scratch

```bash
npx squad-pipeline init ./my-project
```

This creates a `pipeline.json` and `.squad/` structure with sample agents. Edit them, then:

```bash
npx squad-pipeline run ./my-project/pipeline.json
```

## What's Next

- Add more agents by creating `.squad/agents/{name}/charter.md`
- Add skills in `.squad/skills/{name}/SKILL.md` — they're auto-matched by agent role
- Use the programmatic API for custom agent executors (see [README.md](README.md#extending-this-example))
