#!/usr/bin/env node
// CLI Entry Point: Command-line interface for pipeline operations
// Commands: run, status, init, help

import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { PipelineRunner } from '../pipeline-runner.js';
import { RunStateManager } from '../run-state.js';
import { validatePipelineConfig, PipelineConfig } from '../types.js';

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  const args = argv;

  if (args.length === 0 || args[0] === 'help' || args[0] === '--help') {
    showHelp();
    return 0;
  }

  const command = args[0];

  switch (command) {
    case 'run':
      return await handleRun(args.slice(1));
    case 'status':
      return await handleStatus(args.slice(1));
    case 'init':
      return handleInit(args.slice(1));
    default:
      console.error(`Unknown command: ${command}`);
      showHelp();
      return 1;
  }
}

async function handleRun(args: string[]): Promise<number> {
  if (args.length === 0) {
    console.error('Usage: squad-pipeline run <pipeline.json> [--dry-run] [--squad-dir <path>]');
    return 1;
  }

  const pipelinePath = resolve(args[0]);
  const dryRun = args.includes('--dry-run');
  const squadDirIdx = args.indexOf('--squad-dir');
  let squadDir: string;

  if (squadDirIdx >= 0 && args[squadDirIdx + 1]) {
    squadDir = resolve(args[squadDirIdx + 1]);
  } else {
    // Default: look for .squad in same directory as pipeline.json
    squadDir = join(dirname(pipelinePath), '.squad');
  }

  if (!existsSync(pipelinePath)) {
    console.error(`Pipeline file not found: ${pipelinePath}`);
    console.error(`Hint: Create one with 'squad-pipeline init' or check the path.`);
    return 1;
  }

  let config: PipelineConfig;
  try {
    const raw = readFileSync(pipelinePath, 'utf-8');
    config = JSON.parse(raw);
  } catch (err) {
    console.error(`Failed to parse pipeline file: ${err instanceof Error ? err.message : err}`);
    return 1;
  }

  const errors = validatePipelineConfig(config);
  if (errors.length > 0) {
    console.error('Pipeline validation failed:');
    for (const e of errors) {
      console.error(`  - ${e.field}: ${e.message}`);
    }
    return 1;
  }

  if (dryRun) {
    console.log('✅ Pipeline validation passed (dry run)');
    console.log(`  Pipeline: ${config.name} (${config.id})`);
    console.log(`  Stages: ${config.stages.map(s => s.id).join(' → ')}`);
    console.log(`  Agents: ${config.stages.map(s => s.agent).join(', ')}`);
    return 0;
  }

  console.log(`▶ Running pipeline: ${config.name}`);
  console.log(`  Squad dir: ${squadDir}`);
  console.log(`  Stages: ${config.stages.map(s => s.id).join(' → ')}`);

  try {
    const runner = new PipelineRunner();
    const result = await runner.run(config, squadDir);

    console.log('');
    if (result.status === 'passed') {
      console.log(`✅ ${result.summary}`);
    } else {
      console.log(`❌ ${result.summary}`);
    }
    console.log(`  Run ID: ${result.runId}`);

    for (const stage of result.stages) {
      const icon = stage.status === 'passed' ? '✓' : stage.status === 'failed' ? '✗' : '○';
      console.log(`  ${icon} ${stage.id}: ${stage.status}${stage.error ? ` — ${stage.error}` : ''}`);
    }

    return result.status === 'passed' ? 0 : 1;
  } catch (error) {
    console.error(`Pipeline execution failed: ${error instanceof Error ? error.message : error}`);
    return 1;
  }
}

async function handleStatus(args: string[]): Promise<number> {
  if (args.length === 0) {
    console.error('Usage: squad-pipeline status <runId> [--squad-dir <path>]');
    return 1;
  }

  const runId = args[0];
  const squadDirIdx = args.indexOf('--squad-dir');
  const squadDir = squadDirIdx >= 0 && args[squadDirIdx + 1]
    ? resolve(args[squadDirIdx + 1])
    : resolve('.squad');

  const stateManager = new RunStateManager();
  const state = await stateManager.load(squadDir, runId);

  if (!state) {
    console.error(`Run not found: ${runId}`);
    console.error(`Checked: ${join(squadDir, 'pipelines', runId, 'state.json')}`);
    return 1;
  }

  console.log(JSON.stringify(state, null, 2));
  return 0;
}

function handleInit(args: string[]): number {
  const targetDir = args[0] ? resolve(args[0]) : process.cwd();

  const pipelinePath = join(targetDir, 'pipeline.json');
  const squadDir = join(targetDir, '.squad');

  if (existsSync(pipelinePath)) {
    console.error(`pipeline.json already exists at ${pipelinePath}`);
    return 1;
  }

  // Create pipeline.json
  const samplePipeline = {
    id: 'my-pipeline',
    name: 'My Pipeline',
    description: 'A sample pipeline with three stages',
    stages: [
      {
        id: 'analyze',
        agent: 'analyzer',
        task: 'Analyze the codebase for issues',
        outputs: [{ name: 'findings', type: 'analysis-report@v1' }],
      },
      {
        id: 'test',
        agent: 'tester',
        task: 'Write tests for findings: {analyze.findings}',
        dependsOn: ['analyze'],
        inputs: [{ from: 'analyze.findings', name: 'findings', type: 'analysis-report@v1' }],
        outputs: [{ name: 'results', type: 'test-results@v1' }],
      },
    ],
  };

  writeFileSync(pipelinePath, JSON.stringify(samplePipeline, null, 2) + '\n', 'utf-8');

  // Create .squad/agents structure
  const agents = ['analyzer', 'tester'];
  for (const agent of agents) {
    const agentDir = join(squadDir, 'agents', agent);
    mkdirSync(agentDir, { recursive: true });
    writeFileSync(
      join(agentDir, 'charter.md'),
      `# ${agent.charAt(0).toUpperCase() + agent.slice(1)}\n\n## Identity\n- **Name:** ${agent}\n- **Role:** ${agent}\n\n## Charter\nDescribe this agent's purpose here.\n\n## Model Preference\n- **Primary:** gpt-4\n`,
      'utf-8'
    );
  }

  // Create .squad/skills placeholder
  mkdirSync(join(squadDir, 'skills'), { recursive: true });

  console.log('✅ Initialized pipeline project:');
  console.log(`  ${pipelinePath}`);
  console.log(`  ${squadDir}/agents/analyzer/charter.md`);
  console.log(`  ${squadDir}/agents/tester/charter.md`);
  console.log('');
  console.log('Next steps:');
  console.log('  1. Edit pipeline.json to define your stages');
  console.log('  2. Edit .squad/agents/*/charter.md to define agent roles');
  console.log('  3. Run: npx squad-pipeline run pipeline.json');

  return 0;
}

function showHelp(): void {
  console.log(`
Squad Automated Pipeline CLI

Usage:
  squad-pipeline run <pipeline.json> [--dry-run] [--squad-dir <path>]
  squad-pipeline status <runId> [--squad-dir <path>]
  squad-pipeline init [<directory>]
  squad-pipeline help

Commands:
  run       Execute a pipeline from a JSON config file
  status    Show the state of a pipeline run by its run ID
  init      Create a sample pipeline.json and .squad/ team structure
  help      Show this help message

Options:
  --dry-run       Validate the pipeline without executing stages
  --squad-dir     Path to .squad directory (default: sibling of pipeline.json)

Examples:
  squad-pipeline run ./examples/pipeline.json
  squad-pipeline run ./pipeline.json --dry-run
  squad-pipeline status abc123-def456
  squad-pipeline init ./my-project
`);
}

// Run CLI when executed directly
main().then((code) => {
  process.exitCode = code;
}).catch((error) => {
  console.error('Fatal error:', error);
  process.exitCode = 1;
});
