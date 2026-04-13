// Stage Runner: Executes a single stage with charter defaults + skills
// Handles agent spawn, output validation, artifact writing, and cost tracking

import { Stage } from './types';
import { CharterResolver, CharterDefaults } from './charter-resolver';
import { SkillInjector, InjectedSkill } from './skill-injector';
import { ArtifactManager } from './artifact-manager';

export interface StageExecutionContext {
  stageId: string;
  squadDir: string;
  charterResolver: CharterResolver;
  skillInjector: SkillInjector;
  artifactManager: ArtifactManager;
  inputs?: Record<string, unknown>;
}

export interface StageExecutionResult {
  stageId: string;
  output: Record<string, unknown>;
  cost: { tokens: number; estimatedCost: number };
  artifacts: string[];
}

export class StageRunner {
  // Execute a single stage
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
    const skillsDir = `${context.squadDir}/skills`;
    const skills = context.skillInjector.loadSkills(skillsDir);
    const injectedSkills = context.skillInjector.matchSkills(
      charterDefaults.role,
      skills
    );
    const enhancedPrompt = context.skillInjector.injectIntoPrompt(
      charterDefaults.prompt || stage.task,
      injectedSkills
    );

    // Step 3: Resolve input artifacts from previous stages
    // TODO: Validate inputs against contract

    // Step 4: Spawn agent via coordinator
    // TODO: Call coordinator.spawn(agent, prompt, model, inputs)
    // For now, return placeholder
    const output: Record<string, unknown> = {
      stageId: stage.id,
      agentName: stage.agent,
      task: stage.task,
      skillsInjected: injectedSkills.map((s) => s.name),
    };

    // Step 5: Validate output artifact against contract
    // TODO: schema validation per artifact type

    // Step 6: Write to immutable run directory
    // TODO: context.artifactManager.writeArtifact(...)

    // Step 7: Return output + cost
    return {
      stageId: stage.id,
      output,
      cost: { tokens: 0, estimatedCost: 0 }, // TODO: from EventBus
      artifacts: [],
    };
  }
}
