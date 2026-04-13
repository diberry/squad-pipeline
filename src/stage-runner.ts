// Stage Runner: Executes a single stage with charter defaults + skills
// Orchestrates charter resolution, skill injection, artifact management

import { Stage } from './types.js';
import { CharterResolver, CharterDefaults } from './charter-resolver.js';
import { SkillInjector, InjectedSkill } from './skill-injector.js';
import { ArtifactManager } from './artifact-manager.js';
import { join } from 'node:path';

export interface StageExecutionContext {
  squadDir: string;
  runId: string;
  charterResolver: CharterResolver;
  skillInjector: SkillInjector;
  artifactManager: ArtifactManager;
  previousOutputs: Map<string, Record<string, unknown>>;
  agentExecutor?: (prompt: string, model: string) => Promise<Record<string, unknown>>;
}

export interface StageExecutionResult {
  stageId: string;
  output: Record<string, unknown>;
  cost: { tokens: number; estimatedCost: number };
  artifacts: string[];
}

export class StageRunner {
  async run(
    stage: Stage,
    context: StageExecutionContext
  ): Promise<StageExecutionResult> {
    // Step 1: Load charter to get prompt, model, boundaries
    const charterDefaults = context.charterResolver.resolveAgent(
      stage.agent,
      context.squadDir
    );

    // Step 2: Load and inject skills
    const skillsDir = join(context.squadDir, 'skills');
    const skills = context.skillInjector.loadSkills(skillsDir);
    const injectedSkills = context.skillInjector.matchSkills(
      charterDefaults.role,
      skills
    );
    const enhancedPrompt = context.skillInjector.injectIntoPrompt(
      stage.task,
      injectedSkills
    );

    // Step 3: Resolve input artifacts from previous stages
    if (stage.inputs) {
      for (const input of stage.inputs) {
        const [stageRef, outputName] = input.from.split('.');
        const prevOutput = context.previousOutputs.get(stageRef);
        if (!prevOutput) {
          throw new Error(
            `Input artifact "${input.from}" not found. Stage "${stageRef}" has not produced output yet.`
          );
        }
      }
    }

    // Step 4: Execute agent (or use default mock executor)
    let output: Record<string, unknown>;
    if (context.agentExecutor) {
      output = await context.agentExecutor(enhancedPrompt, charterDefaults.model);
    } else {
      // Default: simulate execution with structured output
      output = {
        stageId: stage.id,
        agentName: stage.agent,
        model: charterDefaults.model,
        skillsInjected: injectedSkills.map((s) => s.name),
        summary: `${stage.agent} completed: ${stage.task}`,
      };

      // Add type-appropriate properties
      for (const out of stage.outputs) {
        if (out.type.startsWith('analysis-report')) {
          output.findings = [];
          output.summary = `Security analysis by ${stage.agent}`;
        } else if (out.type.startsWith('test-results')) {
          output.results = [];
          output.summary = `Test results by ${stage.agent}`;
        } else if (out.type.startsWith('documentation')) {
          output.docs = [];
          output.summary = `Documentation by ${stage.agent}`;
        }
      }
    }

    // Step 5: Write artifact to run directory
    const stageRunDir = context.artifactManager.createRunDirectory(
      context.squadDir,
      context.runId,
      stage.id
    );

    const artifactContent = JSON.stringify(output, null, 2);
    const artifactPath = join(stageRunDir, 'output.json');

    const manifest = context.artifactManager.writeArtifact(
      artifactPath,
      artifactContent,
      {
        type: stage.outputs[0]?.type || 'unknown',
        schemaVersion: '1',
        producer: stage.id,
      }
    );
    context.artifactManager.writeManifest(stageRunDir, manifest);

    return {
      stageId: stage.id,
      output,
      cost: { tokens: 0, estimatedCost: 0 },
      artifacts: [artifactPath],
    };
  }
}
