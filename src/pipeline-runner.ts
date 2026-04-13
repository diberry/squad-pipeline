// Pipeline Runner: Main orchestration loop for sequential stage execution
// Manages state machine, error handling, and completion status

import { v4 as uuidv4 } from 'crypto';
import { PipelineConfig, RunState, StageState, PipelineResult } from './types';
import { StageRunner } from './stage-runner';
import { RunStateManager } from './run-state';

export class PipelineRunner {
  private stageRunner: StageRunner;
  private stateManager: RunStateManager;

  constructor(stageRunner: StageRunner, stateManager: RunStateManager) {
    this.stageRunner = stageRunner;
    this.stateManager = stateManager;
  }

  // Execute pipeline sequentially
  async run(
    pipeline: PipelineConfig,
    squadDir: string
  ): Promise<PipelineResult> {
    // Step 1: Initialize run state
    const runId = uuidv4();
    const startedAt = new Date().toISOString();
    const runState: RunState = {
      runId,
      startedAt,
      updatedAt: startedAt,
      status: 'running',
      stages: pipeline.stages.map((s) => ({
        id: s.id,
        status: 'pending',
      })),
    };

    // Step 2: Persist initial state
    await this.stateManager.save(squadDir, runState);

    // Step 3: Execute each stage sequentially
    for (const stage of pipeline.stages) {
      const stageIdx = pipeline.stages.findIndex((s) => s.id === stage.id);
      const stageState = runState.stages[stageIdx];

      // Skip if already done (resume logic)
      if (stageState.status !== 'pending') {
        continue;
      }

      // Mark as running
      stageState.status = 'running';
      stageState.startedAt = new Date().toISOString();
      await this.stateManager.save(squadDir, runState);

      try {
        // TODO: Execute via stage-runner
        // const result = await this.stageRunner.run(stage, {...});

        // Update state on success
        stageState.status = 'passed';
        stageState.completedAt = new Date().toISOString();
        stageState.output = {}; // TODO: from stage result
      } catch (error) {
        // On error, mark as failed and halt
        stageState.status = 'failed';
        stageState.completedAt = new Date().toISOString();
        stageState.error = error instanceof Error ? error.message : String(error);

        runState.status = 'failed';
        runState.updatedAt = new Date().toISOString();
        await this.stateManager.save(squadDir, runState);

        // Fail-fast: return immediately
        return this.buildResult(runState, 'failed');
      }

      // Persist after each stage
      runState.updatedAt = new Date().toISOString();
      await this.stateManager.save(squadDir, runState);
    }

    // Step 4: Mark as complete
    runState.status = 'passed';
    runState.updatedAt = new Date().toISOString();
    await this.stateManager.save(squadDir, runState);

    return this.buildResult(runState, 'passed');
  }

  private buildResult(state: RunState, status: 'passed' | 'failed'): PipelineResult {
    const completedAt = state.stages[state.stages.length - 1]?.completedAt || new Date().toISOString();

    return {
      runId: state.runId,
      status,
      startedAt: state.startedAt,
      completedAt,
      stages: state.stages,
      summary: `Pipeline ${status}: ${state.stages.length} stages executed`,
    };
  }
}
