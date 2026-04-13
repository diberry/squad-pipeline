import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { RunStateManager } from '../../src/run-state.js';
import { RunState } from '../../src/types.js';
import { mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const TEST_DIR = resolve('test-runstate-tmp');

describe('RunStateManager', () => {
  let manager: RunStateManager;

  beforeEach(() => {
    manager = new RunStateManager();
    mkdirSync(TEST_DIR, { recursive: true });
  });

  afterEach(() => {
    rmSync(TEST_DIR, { recursive: true, force: true });
  });

  describe('save and load', () => {
    it('should save run state to json', async () => {
      const state: RunState = {
        runId: 'test-run-123',
        startedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: 'running',
        stages: [{ id: 'stage1', status: 'pending' }],
      };

      await manager.save(TEST_DIR, state);
      expect(existsSync(join(TEST_DIR, 'pipelines', 'test-run-123', 'state.json'))).toBe(true);
    });

    it('should load run state from json', async () => {
      const state: RunState = {
        runId: 'test-run-456',
        startedAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
        status: 'running',
        stages: [
          { id: 'a', status: 'passed', startedAt: '2024-01-01T00:00:00Z', completedAt: '2024-01-01T00:01:00Z' },
          { id: 'b', status: 'pending' },
        ],
      };

      await manager.save(TEST_DIR, state);
      const loaded = await manager.load(TEST_DIR, 'test-run-456');

      expect(loaded).not.toBeNull();
      expect(loaded!.runId).toBe('test-run-456');
      expect(loaded!.stages.length).toBe(2);
      expect(loaded!.stages[0].status).toBe('passed');
      expect(loaded!.stages[1].status).toBe('pending');
    });

    it('should return null for nonexistent run', async () => {
      const loaded = await manager.load(TEST_DIR, 'nonexistent-run');
      expect(loaded).toBeNull();
    });

    it('should persist state updates (stage status changes)', async () => {
      const state: RunState = {
        runId: 'update-test',
        startedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: 'running',
        stages: [{ id: 's1', status: 'pending' }],
      };

      await manager.save(TEST_DIR, state);

      // Update stage
      state.stages[0].status = 'passed';
      state.updatedAt = new Date().toISOString();
      await manager.save(TEST_DIR, state);

      const loaded = await manager.load(TEST_DIR, 'update-test');
      expect(loaded!.stages[0].status).toBe('passed');
    });
  });

  describe('listRuns', () => {
    it('should list all runs with state.json', async () => {
      const state1: RunState = {
        runId: 'run-a',
        startedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: 'passed',
        stages: [],
      };
      const state2: RunState = {
        runId: 'run-b',
        startedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: 'failed',
        stages: [],
      };

      await manager.save(TEST_DIR, state1);
      await manager.save(TEST_DIR, state2);

      const runs = await manager.listRuns(TEST_DIR);
      expect(runs).toContain('run-a');
      expect(runs).toContain('run-b');
      expect(runs.length).toBe(2);
    });

    it('should return empty array if no pipelines dir', async () => {
      const runs = await manager.listRuns(join(TEST_DIR, 'empty'));
      expect(runs).toEqual([]);
    });
  });
});
