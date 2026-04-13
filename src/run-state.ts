// Run State Manager: Persists and reads .squad/pipelines/{runId}/state.json
// Uses node:fs/node:path only — no external dependencies

import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { RunState } from './types.js';

export class RunStateManager {
  async save(squadDir: string, state: RunState): Promise<void> {
    const dir = join(squadDir, 'pipelines', state.runId);
    mkdirSync(dir, { recursive: true });

    const path = join(dir, 'state.json');
    const content = JSON.stringify(state, null, 2);

    // Atomic write: write to temp, then rename
    const tempPath = `${path}.tmp`;
    writeFileSync(tempPath, content, 'utf-8');
    renameSync(tempPath, path);
  }

  async load(squadDir: string, runId: string): Promise<RunState | null> {
    const path = join(squadDir, 'pipelines', runId, 'state.json');
    if (!existsSync(path)) {
      return null;
    }
    const content = readFileSync(path, 'utf-8');
    return JSON.parse(content);
  }

  async listRuns(squadDir: string): Promise<string[]> {
    const pipelinesDir = join(squadDir, 'pipelines');
    if (!existsSync(pipelinesDir)) {
      return [];
    }

    const entries = readdirSync(pipelinesDir, { withFileTypes: true });
    const runs: string[] = [];
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const stateFile = join(pipelinesDir, entry.name, 'state.json');
        if (existsSync(stateFile)) {
          runs.push(entry.name);
        }
      }
    }
    return runs;
  }
}
