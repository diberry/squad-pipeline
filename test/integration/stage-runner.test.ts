import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { StageRunner } from '../../src/stage-runner.js';
import { CharterResolver } from '../../src/charter-resolver.js';
import { SkillInjector } from '../../src/skill-injector.js';
import { ArtifactManager } from '../../src/artifact-manager.js';
import { Stage } from '../../src/types.js';
import { mkdirSync, rmSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const FIXTURES_DIR = resolve('test/fixtures/squad-test');
const TEST_DIR = resolve('test-stagerunner-tmp');

describe('StageRunner', () => {
  let runner: StageRunner;
  let charterResolver: CharterResolver;
  let skillInjector: SkillInjector;
  let artifactManager: ArtifactManager;

  beforeEach(() => {
    runner = new StageRunner();
    charterResolver = new CharterResolver();
    skillInjector = new SkillInjector();
    artifactManager = new ArtifactManager();
    mkdirSync(TEST_DIR, { recursive: true });
  });

  afterEach(() => {
    rmSync(TEST_DIR, { recursive: true, force: true });
  });

  describe('execute stage', () => {
    it('should execute stage with charter defaults and skills', async () => {
      const stage: Stage = {
        id: 'analyze',
        agent: 'sentinel',
        task: 'Analyze code quality',
        outputs: [{ name: 'findings', type: 'analysis-report@v1' }],
      };

      const result = await runner.run(stage, {
        squadDir: FIXTURES_DIR,
        runId: 'test-run-1',
        charterResolver,
        skillInjector,
        artifactManager,
        previousOutputs: new Map(),
      });

      expect(result.stageId).toBe('analyze');
      expect(result.output).toBeDefined();
      expect(result.output.agentName).toBe('sentinel');
    });

    it('should inject skills for security agent', async () => {
      const stage: Stage = {
        id: 'analyze',
        agent: 'sentinel',
        task: 'Scan for vulnerabilities',
        outputs: [{ name: 'findings', type: 'analysis-report@v1' }],
      };

      const result = await runner.run(stage, {
        squadDir: FIXTURES_DIR,
        runId: 'test-run-2',
        charterResolver,
        skillInjector,
        artifactManager,
        previousOutputs: new Map(),
      });

      expect(result.output.skillsInjected).toBeDefined();
      expect((result.output.skillsInjected as string[]).length).toBeGreaterThan(0);
    });

    it('should write artifacts to run directory', async () => {
      const stage: Stage = {
        id: 'analyze',
        agent: 'sentinel',
        task: 'Analyze',
        outputs: [{ name: 'findings', type: 'analysis-report@v1' }],
      };

      const result = await runner.run(stage, {
        squadDir: TEST_DIR,
        runId: 'artifact-test',
        charterResolver: (() => {
          // Use inline charter defaults for this test
          const r = new CharterResolver();
          r.parseCharter = () => ({
            identity: 'sentinel',
            role: 'security',
            expertise: [],
            model: 'gpt-4',
            boundaries: [],
            prompt: 'test',
          });
          r.resolveAgent = function (name: string, dir: string) {
            return this.parseCharter('', name);
          };
          return r;
        })(),
        skillInjector,
        artifactManager,
        previousOutputs: new Map(),
      });

      expect(result.artifacts.length).toBeGreaterThan(0);
      expect(existsSync(result.artifacts[0])).toBe(true);
    });

    it('should track cost per stage', async () => {
      const stage: Stage = {
        id: 'analyze',
        agent: 'sentinel',
        task: 'Analyze',
        outputs: [{ name: 'findings', type: 'analysis-report@v1' }],
      };

      const result = await runner.run(stage, {
        squadDir: FIXTURES_DIR,
        runId: 'cost-test',
        charterResolver,
        skillInjector,
        artifactManager,
        previousOutputs: new Map(),
      });

      expect(result.cost).toBeDefined();
      expect(result.cost.tokens).toBeGreaterThanOrEqual(0);
      expect(result.cost.estimatedCost).toBeGreaterThanOrEqual(0);
    });

    it('should fail on missing input artifact', async () => {
      const stage: Stage = {
        id: 'test',
        agent: 'guardian',
        task: 'Test things',
        inputs: [{ from: 'analyze.findings', name: 'findings', type: 'analysis-report@v1' }],
        dependsOn: ['analyze'],
        outputs: [{ name: 'results', type: 'test-results@v1' }],
      };

      await expect(
        runner.run(stage, {
          squadDir: FIXTURES_DIR,
          runId: 'input-fail',
          charterResolver,
          skillInjector,
          artifactManager,
          previousOutputs: new Map(), // No previous outputs!
        })
      ).rejects.toThrow(/not found/i);
    });

    it('should use custom agent executor when provided', async () => {
      const stage: Stage = {
        id: 'custom',
        agent: 'sentinel',
        task: 'Custom task',
        outputs: [{ name: 'out', type: 'analysis-report@v1' }],
      };

      const result = await runner.run(stage, {
        squadDir: FIXTURES_DIR,
        runId: 'custom-exec',
        charterResolver,
        skillInjector,
        artifactManager,
        previousOutputs: new Map(),
        agentExecutor: async (prompt, model) => ({
          custom: true,
          findings: ['issue1'],
          summary: `Executed with ${model}`,
        }),
      });

      expect(result.output.custom).toBe(true);
      expect((result.output as any).summary).toContain('gpt-4');
    });
  });
});
