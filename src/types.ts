// Types and contracts for the Squad Automated Pipeline
// Defines the shape of pipelines, stages, artifacts, and run state

export interface ArtifactContract {
  name: string;
  type: string; // e.g., "analysis-report@v1"
  description?: string;
}

export interface PipelineInput extends ArtifactContract {
  from: string; // e.g., "analyze.findings" — references previous stage output
}

export interface Stage {
  id: string;
  agent: string; // agent name — looked up in .squad/agents/{name}
  task: string; // prompt/instructions for the agent
  inputs?: PipelineInput[];
  outputs: ArtifactContract[];
  dependsOn?: string[]; // stage IDs this stage depends on
}

export interface PipelineConfig {
  id: string;
  name: string;
  description?: string;
  stages: Stage[];
}

export type StageStatus = 'pending' | 'running' | 'passed' | 'failed';

export interface StageState {
  id: string;
  status: StageStatus;
  startedAt?: string;
  completedAt?: string;
  output?: Record<string, unknown>;
  error?: string;
  cost?: { tokens: number; estimatedCost: number };
}

export interface RunState {
  runId: string;
  startedAt: string;
  updatedAt: string;
  status: 'pending' | 'running' | 'passed' | 'failed';
  stages: StageState[];
}

export interface PipelineResult {
  runId: string;
  status: 'passed' | 'failed';
  startedAt: string;
  completedAt: string;
  stages: StageState[];
  summary: string;
}

// --- Validation functions ---

export interface ValidationError {
  field: string;
  message: string;
}

export function validateStage(stage: unknown): ValidationError[] {
  const errors: ValidationError[] = [];
  if (!stage || typeof stage !== 'object') {
    errors.push({ field: 'stage', message: 'Stage must be an object' });
    return errors;
  }
  const s = stage as Record<string, unknown>;
  if (!s.id || typeof s.id !== 'string') {
    errors.push({ field: 'id', message: 'Stage id is required and must be a string' });
  }
  if (!s.agent || typeof s.agent !== 'string') {
    errors.push({ field: 'agent', message: 'Stage agent is required and must be a string' });
  }
  if (!s.task || typeof s.task !== 'string') {
    errors.push({ field: 'task', message: 'Stage task is required and must be a string' });
  }
  if (!Array.isArray(s.outputs) || s.outputs.length === 0) {
    errors.push({ field: 'outputs', message: 'Stage must have at least one output' });
  } else {
    for (const out of s.outputs as unknown[]) {
      if (!out || typeof out !== 'object') {
        errors.push({ field: 'outputs', message: 'Each output must be an object' });
        continue;
      }
      const o = out as Record<string, unknown>;
      if (!o.name || typeof o.name !== 'string') {
        errors.push({ field: 'outputs.name', message: 'Output name is required' });
      }
      if (!o.type || typeof o.type !== 'string') {
        errors.push({ field: 'outputs.type', message: 'Output type is required' });
      }
    }
  }
  if (s.inputs !== undefined) {
    if (!Array.isArray(s.inputs)) {
      errors.push({ field: 'inputs', message: 'Inputs must be an array' });
    } else {
      for (const inp of s.inputs as unknown[]) {
        if (!inp || typeof inp !== 'object') {
          errors.push({ field: 'inputs', message: 'Each input must be an object' });
          continue;
        }
        const i = inp as Record<string, unknown>;
        if (!i.from || typeof i.from !== 'string') {
          errors.push({ field: 'inputs.from', message: 'Input "from" reference is required' });
        }
        if (!i.type || typeof i.type !== 'string') {
          errors.push({ field: 'inputs.type', message: 'Input type is required' });
        }
      }
    }
  }
  return errors;
}

export function validatePipelineConfig(config: unknown): ValidationError[] {
  const errors: ValidationError[] = [];
  if (!config || typeof config !== 'object') {
    errors.push({ field: 'config', message: 'Pipeline config must be an object' });
    return errors;
  }
  const c = config as Record<string, unknown>;
  if (!c.id || typeof c.id !== 'string') {
    errors.push({ field: 'id', message: 'Pipeline id is required' });
  }
  if (!c.name || typeof c.name !== 'string') {
    errors.push({ field: 'name', message: 'Pipeline name is required' });
  }
  if (!Array.isArray(c.stages) || c.stages.length === 0) {
    errors.push({ field: 'stages', message: 'Pipeline must have at least one stage' });
    return errors;
  }

  // Check for duplicate stage IDs
  const stageIds = new Set<string>();
  for (const stage of c.stages as unknown[]) {
    const s = stage as Record<string, unknown>;
    if (s.id && typeof s.id === 'string') {
      if (stageIds.has(s.id)) {
        errors.push({ field: 'stages', message: `Duplicate stage ID: ${s.id}` });
      }
      stageIds.add(s.id);
    }
    errors.push(...validateStage(stage));
  }

  // Validate dependsOn references
  for (const stage of c.stages as unknown[]) {
    const s = stage as Record<string, unknown>;
    if (Array.isArray(s.dependsOn)) {
      for (const dep of s.dependsOn as string[]) {
        if (!stageIds.has(dep)) {
          errors.push({
            field: 'dependsOn',
            message: `Stage "${s.id}" depends on unknown stage "${dep}"`,
          });
        }
      }
    }
  }

  return errors;
}

export function validateArtifactType(actual: string, expected: string): boolean {
  return actual === expected;
}
