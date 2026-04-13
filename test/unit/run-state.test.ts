// Unit test skeleton for run state manager

import { describe, it, expect, beforeEach } from 'vitest';
import { RunStateManager } from '../src/run-state';
import { RunState } from '../src/types';

describe('RunStateManager', () => {
  const manager = new RunStateManager();

  describe('save and load', () => {
    it('should save run state to json', async () => {
      // TODO: Create temp .squad directory
      // const state: RunState = {
      //   runId: 'test-run-123',
      //   startedAt: new Date().toISOString(),
      //   updatedAt: new Date().toISOString(),
      //   status: 'running',
      //   stages: [],
      // };
      // await manager.save('./.squad-test', state);
      // expect(fs.existsSync('./.squad-test/pipelines/test-run-123/state.json')).toBe(true);
    });

    it('should load run state from json', async () => {
      // TODO: Load saved state and verify
      // const loaded = await manager.load('./.squad-test', 'test-run-123');
      // expect(loaded?.runId).toBe('test-run-123');
    });

    it('should return null for nonexistent run', async () => {
      const loaded = await manager.load('./.squad-test', 'nonexistent');
      expect(loaded).toBeNull();
    });
  });
});
