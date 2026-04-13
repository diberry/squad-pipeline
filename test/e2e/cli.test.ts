import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { main } from '../../src/cli/main.js';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const TEST_DIR = resolve('test-cli-tmp');

function setupTestEnv() {
  mkdirSync(TEST_DIR, { recursive: true });

  // Create a minimal pipeline
  writeFileSync(join(TEST_DIR, 'pipeline.json'), JSON.stringify({
    id: 'cli-test',
    name: 'CLI Test Pipeline',
    stages: [
      { id: 'analyze', agent: 'agent1', task: 'Test task', outputs: [{ name: 'out', type: 'analysis-report@v1' }] },
    ],
  }, null, 2));

  // Create agent charter
  const agentDir = join(TEST_DIR, '.squad', 'agents', 'agent1');
  mkdirSync(agentDir, { recursive: true });
  writeFileSync(join(agentDir, 'charter.md'),
    '# Agent1\n\n## Identity\n- **Name:** Agent1\n- **Role:** analyzer\n\n## Model Preference\n- **Primary:** gpt-4\n'
  );
  mkdirSync(join(TEST_DIR, '.squad', 'skills'), { recursive: true });
}

describe('CLI', () => {
  beforeEach(() => {
    setupTestEnv();
  });

  afterEach(() => {
    rmSync(TEST_DIR, { recursive: true, force: true });
  });

  describe('squad-pipeline help', () => {
    it('should return 0 for help command', async () => {
      const code = await main(['help']);
      expect(code).toBe(0);
    });

    it('should return 0 with no arguments', async () => {
      const code = await main([]);
      expect(code).toBe(0);
    });
  });

  describe('squad-pipeline run', () => {
    it('should return 1 with no pipeline path', async () => {
      const code = await main(['run']);
      expect(code).toBe(1);
    });

    it('should return 1 for nonexistent pipeline', async () => {
      const code = await main(['run', join(TEST_DIR, 'nonexistent.json')]);
      expect(code).toBe(1);
    });

    it('should validate and run pipeline successfully', async () => {
      const code = await main(['run', join(TEST_DIR, 'pipeline.json')]);
      expect(code).toBe(0);
    });

    it('should support dry-run mode', async () => {
      const code = await main(['run', join(TEST_DIR, 'pipeline.json'), '--dry-run']);
      expect(code).toBe(0);
    });

    it('should return 1 for invalid pipeline JSON', async () => {
      writeFileSync(join(TEST_DIR, 'bad.json'), '{ invalid json }');
      const code = await main(['run', join(TEST_DIR, 'bad.json')]);
      expect(code).toBe(1);
    });

    it('should return 1 for pipeline with no stages', async () => {
      writeFileSync(join(TEST_DIR, 'empty.json'), JSON.stringify({ id: 'x', name: 'y', stages: [] }));
      const code = await main(['run', join(TEST_DIR, 'empty.json')]);
      expect(code).toBe(1);
    });
  });

  describe('squad-pipeline status', () => {
    it('should return 1 with no runId', async () => {
      const code = await main(['status']);
      expect(code).toBe(1);
    });

    it('should return 1 for nonexistent run', async () => {
      const code = await main(['status', 'nonexistent-run', '--squad-dir', join(TEST_DIR, '.squad')]);
      expect(code).toBe(1);
    });
  });

  describe('squad-pipeline init', () => {
    it('should create pipeline and squad structure', async () => {
      const initDir = join(TEST_DIR, 'new-project');
      mkdirSync(initDir, { recursive: true });
      const code = await main(['init', initDir]);
      expect(code).toBe(0);
    });

    it('should fail if pipeline.json already exists', async () => {
      // TEST_DIR already has pipeline.json from setup
      const code = await main(['init', TEST_DIR]);
      expect(code).toBe(1);
    });
  });

  describe('unknown command', () => {
    it('should return 1 for unknown command', async () => {
      const code = await main(['unknown-cmd']);
      expect(code).toBe(1);
    });
  });
});
