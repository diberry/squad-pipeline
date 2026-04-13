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
  dependsOn?: string[]; // stage IDs this stage depends on (sequential MVP: always previous)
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
  startedAt?: string; // ISO timestamp
  completedAt?: string;
  output?: Record<string, unknown>; // stage output artifacts
  error?: string;
  cost?: { tokens: number; estimatedCost: number };
}

export interface RunState {
  runId: string;
  startedAt: string; // ISO timestamp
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
