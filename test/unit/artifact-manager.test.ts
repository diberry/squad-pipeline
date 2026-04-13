import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ArtifactManager } from '../../src/artifact-manager.js';
import { mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const TEST_DIR = resolve('test-artifacts-tmp');

describe('ArtifactManager', () => {
  let manager: ArtifactManager;

  beforeEach(() => {
    manager = new ArtifactManager();
    mkdirSync(TEST_DIR, { recursive: true });
  });

  afterEach(() => {
    rmSync(TEST_DIR, { recursive: true, force: true });
  });

  describe('createRunDirectory', () => {
    it('should create immutable run directory structure', () => {
      const runPath = manager.createRunDirectory(TEST_DIR, 'run-123', 'stage1');
      expect(existsSync(runPath)).toBe(true);
      expect(runPath).toContain('run-123');
      expect(runPath).toContain('stage1');
    });

    it('should create nested pipeline/run/stage dirs', () => {
      const runPath = manager.createRunDirectory(TEST_DIR, 'run-abc', 'analyze');
      expect(existsSync(join(TEST_DIR, 'pipelines', 'run-abc', 'analyze'))).toBe(true);
    });
  });

  describe('writeArtifact', () => {
    it('should write artifact with SHA256 checksum', () => {
      const stageDir = manager.createRunDirectory(TEST_DIR, 'run-1', 'stage1');
      const artifactPath = join(stageDir, 'output.json');
      const content = '{"findings": []}';

      const manifest = manager.writeArtifact(artifactPath, content, {
        type: 'analysis-report@v1',
        schemaVersion: '1',
        producer: 'sentinel',
      });

      expect(manifest.checksum).toHaveLength(64); // SHA256 hex
      expect(manifest.path).toBe(artifactPath);
      expect(manifest.type).toBe('analysis-report@v1');
      expect(manifest.timestamp).toBeDefined();
      expect(existsSync(artifactPath)).toBe(true);
    });

    it('should prevent overwrites (immutable)', () => {
      const stageDir = manager.createRunDirectory(TEST_DIR, 'run-2', 'stage1');
      const artifactPath = join(stageDir, 'output.json');

      manager.writeArtifact(artifactPath, '{"a":1}', {
        type: 'test@v1',
        schemaVersion: '1',
        producer: 'test',
      });

      expect(() =>
        manager.writeArtifact(artifactPath, '{"a":2}', {
          type: 'test@v1',
          schemaVersion: '1',
          producer: 'test',
        })
      ).toThrow(/immutable/i);
    });
  });

  describe('manifest operations', () => {
    it('should write and read manifest', () => {
      const stageDir = manager.createRunDirectory(TEST_DIR, 'run-3', 'stage1');
      const manifest = {
        type: 'analysis-report@v1',
        schemaVersion: '1',
        producer: 'sentinel',
        checksum: 'abc123',
        path: '/some/path',
        timestamp: new Date().toISOString(),
      };

      manager.writeManifest(stageDir, manifest);
      const read = manager.readManifest(stageDir);

      expect(read).toEqual(manifest);
    });

    it('should return null for missing manifest', () => {
      const result = manager.readManifest(join(TEST_DIR, 'nonexistent'));
      expect(result).toBeNull();
    });
  });

  describe('validateArtifact', () => {
    it('should validate analysis-report with findings', () => {
      const result = manager.validateArtifact({ findings: [], summary: 'ok' }, 'analysis-report@v1');
      expect(result.valid).toBe(true);
    });

    it('should reject analysis-report without required fields', () => {
      const result = manager.validateArtifact({ other: true }, 'analysis-report@v1');
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should validate test-results with results', () => {
      const result = manager.validateArtifact({ results: [] }, 'test-results@v1');
      expect(result.valid).toBe(true);
    });

    it('should reject null artifact', () => {
      const result = manager.validateArtifact(null as any, 'any');
      expect(result.valid).toBe(false);
    });
  });

  describe('computeChecksum', () => {
    it('should compute SHA256 checksum', () => {
      const checksum = manager.computeChecksum('hello world');
      expect(checksum).toHaveLength(64);
      // Known SHA256 of "hello world"
      expect(checksum).toBe('b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9');
    });
  });
});
