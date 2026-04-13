import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PipelineRunner } from '../../src/pipeline-runner.js';
import { PipelineConfig } from '../../src/types.js';
import { mkdirSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const FIXTURES_DIR = resolve('test/fixtures/squad-test');
const TEST_DIR = resolve('test-pipelinerunner-tmp');

// Create a squad dir with agents for testing
function setupTestSquadDir(dir: string) {
  const agentsDir = join(dir, 'agents');
  for (const agent of ['sentinel', 'guardian', 'chronicler']) {
    const agentDir = join(agentsDir, agent);
    mkdirSync(agentDir, { recursive: true });
    const { writeFileSync } = require('node:fs');
    writeFileSync(
      join(agentDir, 'charter.md'),
      `# ${agent}\n\n## Identity\n- **Name:** ${agent}\n- **Role:** ${agent}\n\n## Charter\nYou are ${agent}.\n\n## Model Preference\n- **Primary:** gpt-4\n`,
      'utf-8'
    );
  }
  mkdirSync(join(dir, 'skills'), { recursive: true });
}

describe('PipelineRunner', () => {
  let runner: PipelineRunner;

  beforeEach(() => {
    runner = new PipelineRunner();
    mkdirSync(TEST_DIR, { recursive: true });
    setupTestSquadDir(TEST_DIR);
  });

  afterEach(() => {
    rmSync(TEST_DIR, { recursive: true, force: true });
  });

  describe('execute pipeline', () => {
    it('should execute stages sequentially and return passed', async () => {
      const pipeline: PipelineConfig = {
        id: 'test-pipeline',
        name: 'Test Pipeline',
        stages: [
          { id: 'stage1', agent: 'sentinel', task: 'Analyze', outputs: [{ name: 'findings', type: 'analysis-report@v1' }] },
          { id: 'stage2', agent: 'guardian', task: 'Test', dependsOn: ['stage1'], outputs: [{ name: 'results', type: 'test-results@v1' }] },
        ],
      };

      const result = await runner.run(pipeline, TEST_DIR);
      expect(result.status).toBe('passed');
      expect(result.stages.length).toBe(2);
      expect(result.stages[0].status).toBe('passed');
      expect(result.stages[1].status).toBe('passed');
      expect(result.runId).toBeDefined();
    });

    it('should persist state.json after each stage', async () => {
      const pipeline: PipelineConfig = {
        id: 'state-test',
        name: 'State Test',
        stages: [
          { id: 's1', agent: 'sentinel', task: 'Do something', outputs: [{ name: 'out', type: 'analysis-report@v1' }] },
        ],
      };

      const result = await runner.run(pipeline, TEST_DIR);
      const statePath = join(TEST_DIR, 'pipelines', result.runId, 'state.json');
      expect(existsSync(statePath)).toBe(true);

      const state = JSON.parse(readFileSync(statePath, 'utf-8'));
      expect(state.status).toBe('passed');
      expect(state.stages[0].status).toBe('passed');
    });

    it('should fail-fast on stage error', async () => {
      const pipeline: PipelineConfig = {
        id: 'fail-test',
        name: 'Fail Test',
        stages: [
          { id: 'bad', agent: 'nonexistent-agent', task: 'Will fail', outputs: [{ name: 'out', type: 'x@v1' }] },
          { id: 'skipped', agent: 'guardian', task: 'Should not run', outputs: [{ name: 'out', type: 'x@v1' }] },
        ],
      };

      const result = await runner.run(pipeline, TEST_DIR);
      expect(result.status).toBe('failed');
      expect(result.stages[0].status).toBe('failed');
      expect(result.stages[1].status).toBe('pending'); // Skipped
    });

    it('should generate unique runId', async () => {
      const pipeline: PipelineConfig = {
        id: 'unique-test',
        name: 'Unique Test',
        stages: [
          { id: 's1', agent: 'sentinel', task: 'Do', outputs: [{ name: 'o', type: 'analysis-report@v1' }] },
        ],
      };

      const result1 = await runner.run(pipeline, TEST_DIR);
      const result2 = await runner.run(pipeline, TEST_DIR);
      expect(result1.runId).not.toBe(result2.runId);
    });

    it('should support dry-run mode', async () => {
      const pipeline: PipelineConfig = {
        id: 'dry-run-test',
        name: 'Dry Run Test',
        stages: [
          { id: 's1', agent: 'sentinel', task: 'Do', outputs: [{ name: 'o', type: 'analysis-report@v1' }] },
        ],
      };

      const result = await runner.run(pipeline, TEST_DIR, { dryRun: true });
      expect(result.status).toBe('passed');
      // Dry run should not execute stages, so no output
      expect(result.stages[0].status).toBe('pending');
    });

    it('should include summary in result', async () => {
      const pipeline: PipelineConfig = {
        id: 'summary-test',
        name: 'Summary Test',
        stages: [
          { id: 's1', agent: 'sentinel', task: 'Do', outputs: [{ name: 'o', type: 'analysis-report@v1' }] },
        ],
      };

      const result = await runner.run(pipeline, TEST_DIR);
      expect(result.summary).toContain('passed');
      expect(result.summary).toContain('1/1');
    });
  });
});
