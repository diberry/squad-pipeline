// Pipeline Runner: Main orchestration loop for sequential stage execution
// Uses node:crypto for UUID generation — no external dependencies

import { randomUUID } from 'node:crypto';
import { PipelineConfig, RunState, StageState, PipelineResult } from './types.js';
import { StageRunner, StageExecutionContext } from './stage-runner.js';
import { RunStateManager } from './run-state.js';
import { CharterResolver } from './charter-resolver.js';
import { SkillInjector } from './skill-injector.js';
import { ArtifactManager } from './artifact-manager.js';

export interface PipelineRunOptions {
  dryRun?: boolean;
  agentExecutor?: (prompt: string, model: string) => Promise<Record<string, unknown>>;
}

export class PipelineRunner {
  private stageRunner: StageRunner;
  private stateManager: RunStateManager;

  constructor(stageRunner?: StageRunner, stateManager?: RunStateManager) {
    this.stageRunner = stageRunner || new StageRunner();
    this.stateManager = stateManager || new RunStateManager();
  }

  async run(
    pipeline: PipelineConfig,
    squadDir: string,
    options: PipelineRunOptions = {}
  ): Promise<PipelineResult> {
    const runId = randomUUID();
    const startedAt = new Date().toISOString();

    const runState: RunState = {
      runId,
      startedAt,
      updatedAt: startedAt,
      status: 'running',
      stages: pipeline.stages.map((s) => ({
        id: s.id,
        status: 'pending' as const,
      })),
    };

    await this.stateManager.save(squadDir, runState);

    if (options.dryRun) {
      runState.status = 'passed';
      runState.updatedAt = new Date().toISOString();
      await this.stateManager.save(squadDir, runState);
      return this.buildResult(runState, 'passed');
    }

    const charterResolver = new CharterResolver();
    const skillInjector = new SkillInjector();
    const artifactManager = new ArtifactManager();
    const previousOutputs = new Map<string, Record<string, unknown>>();

    for (const stage of pipeline.stages) {
      const stageIdx = runState.stages.findIndex((s) => s.id === stage.id);
      const stageState = runState.stages[stageIdx];

      if (stageState.status !== 'pending') continue;

      stageState.status = 'running';
      stageState.startedAt = new Date().toISOString();
      runState.updatedAt = new Date().toISOString();
      await this.stateManager.save(squadDir, runState);

      try {
        const context: StageExecutionContext = {
          squadDir,
          runId,
          charterResolver,
          skillInjector,
          artifactManager,
          previousOutputs,
          agentExecutor: options.agentExecutor,
        };

        const result = await this.stageRunner.run(stage, context);

        stageState.status = 'passed';
        stageState.completedAt = new Date().toISOString();
        stageState.output = result.output;
        stageState.cost = result.cost;

        previousOutputs.set(stage.id, result.output);
      } catch (error) {
        stageState.status = 'failed';
        stageState.completedAt = new Date().toISOString();
        stageState.error = error instanceof Error ? error.message : String(error);

        runState.status = 'failed';
        runState.updatedAt = new Date().toISOString();
        await this.stateManager.save(squadDir, runState);

        return this.buildResult(runState, 'failed');
      }

      runState.updatedAt = new Date().toISOString();
      await this.stateManager.save(squadDir, runState);
    }

    runState.status = 'passed';
    runState.updatedAt = new Date().toISOString();
    await this.stateManager.save(squadDir, runState);

    return this.buildResult(runState, 'passed');
  }

  private buildResult(state: RunState, status: 'passed' | 'failed'): PipelineResult {
    const lastStage = state.stages[state.stages.length - 1];
    const completedAt = lastStage?.completedAt || new Date().toISOString();

    const passedCount = state.stages.filter(s => s.status === 'passed').length;
    const failedCount = state.stages.filter(s => s.status === 'failed').length;

    return {
      runId: state.runId,
      status,
      startedAt: state.startedAt,
      completedAt,
      stages: state.stages,
      summary: `Pipeline ${status}: ${passedCount}/${state.stages.length} stages passed` +
        (failedCount > 0 ? `, ${failedCount} failed` : ''),
    };
  }
}
