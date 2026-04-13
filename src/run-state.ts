// Run State Manager: Persists and reads .squad/pipelines/{runId}/state.json
// Simple state store for pipeline execution tracking

import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { RunState } from './types';

export class RunStateManager {
  // Save run state to .squad/pipelines/{runId}/state.json
  async save(squadDir: string, state: RunState): Promise<void> {
    const dir = join(squadDir, 'pipelines', state.runId);
    mkdirSync(dir, { recursive: true });

    const path = join(dir, 'state.json');
    const content = JSON.stringify(state, null, 2);

    // Atomic write: write to temp, then rename
    const tempPath = `${path}.tmp`;
    writeFileSync(tempPath, content, 'utf-8');

    // In production, use fs.renameSync for atomic swap
    // For now, simple write (TBD: atomic swap on Windows)
    writeFileSync(path, content, 'utf-8');
  }

  // Load run state from .squad/pipelines/{runId}/state.json
  async load(squadDir: string, runId: string): Promise<RunState | null> {
    const path = join(squadDir, 'pipelines', runId, 'state.json');

    if (!existsSync(path)) {
      return null;
    }

    const content = readFileSync(path, 'utf-8');
    return JSON.parse(content);
  }

  // List all run IDs
  async listRuns(squadDir: string): Promise<string[]> {
    const pipelinesDir = join(squadDir, 'pipelines');
    if (!existsSync(pipelinesDir)) {
      return [];
    }

    // TODO: readdirSync and filter to directories with state.json
    return [];
  }
}
