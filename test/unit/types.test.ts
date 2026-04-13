import { describe, it, expect } from 'vitest';
import {
  Stage,
  PipelineConfig,
  ArtifactContract,
  PipelineInput,
  validateStage,
  validatePipelineConfig,
  validateArtifactType,
} from '../../src/types.js';

describe('types.ts', () => {
  describe('Stage contract validation', () => {
    it('should create valid stage with inputs and outputs', () => {
      const stage: Stage = {
        id: 'analyze',
        agent: 'sentinel',
        task: 'Analyze code quality',
        outputs: [{ name: 'findings', type: 'analysis-report@v1' }],
      };
      expect(stage.id).toBe('analyze');
      expect(stage.outputs.length).toBe(1);
      expect(validateStage(stage)).toEqual([]);
    });

    it('should reject stage with missing required fields', () => {
      const errors = validateStage({ id: 'test' });
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some(e => e.field === 'agent')).toBe(true);
      expect(errors.some(e => e.field === 'task')).toBe(true);
      expect(errors.some(e => e.field === 'outputs')).toBe(true);
    });

    it('should reject non-object stage', () => {
      const errors = validateStage(null);
      expect(errors.length).toBe(1);
      expect(errors[0].field).toBe('stage');
    });

    it('should validate inputs with from reference', () => {
      const stage: Stage = {
        id: 'document',
        agent: 'chronicler',
        task: 'Update docs',
        inputs: [{ from: 'analyze.findings', name: 'findings', type: 'analysis-report@v1' }],
        outputs: [{ name: 'docs', type: 'documentation@v1' }],
      };
      expect(validateStage(stage)).toEqual([]);
      expect(stage.inputs![0].from).toBe('analyze.findings');
    });

    it('should reject inputs without from reference', () => {
      const broken = {
        id: 'test',
        agent: 'x',
        task: 'y',
        inputs: [{ name: 'a', type: 'b' }], // missing 'from'
        outputs: [{ name: 'o', type: 't' }],
      };
      const errors = validateStage(broken);
      expect(errors.some(e => e.field === 'inputs.from')).toBe(true);
    });

    it('should allow dependsOn for stage dependencies', () => {
      const stage: Stage = {
        id: 'test',
        agent: 'guardian',
        task: 'Write tests',
        dependsOn: ['analyze'],
        outputs: [{ name: 'results', type: 'test-results@v1' }],
      };
      expect(stage.dependsOn).toContain('analyze');
    });
  });

  describe('PipelineConfig validation', () => {
    it('should accept valid pipeline config', () => {
      const pipeline: PipelineConfig = {
        id: 'nightly-health',
        name: 'Nightly Repo Health Check',
        stages: [
          { id: 'analyze', agent: 'sentinel', task: 'Analyze', outputs: [{ name: 'findings', type: 'analysis-report@v1' }] },
        ],
      };
      expect(validatePipelineConfig(pipeline)).toEqual([]);
    });

    it('should reject pipeline with no stages', () => {
      const errors = validatePipelineConfig({ id: 'x', name: 'y', stages: [] });
      expect(errors.some(e => e.message.includes('at least one stage'))).toBe(true);
    });

    it('should reject pipeline with duplicate stage IDs', () => {
      const config = {
        id: 'dup',
        name: 'Dup Test',
        stages: [
          { id: 'same', agent: 'a', task: 't', outputs: [{ name: 'o', type: 'x' }] },
          { id: 'same', agent: 'b', task: 't', outputs: [{ name: 'o', type: 'x' }] },
        ],
      };
      const errors = validatePipelineConfig(config);
      expect(errors.some(e => e.message.includes('Duplicate stage ID'))).toBe(true);
    });

    it('should reject dependsOn referencing unknown stage', () => {
      const config = {
        id: 'bad-dep',
        name: 'Bad Dep',
        stages: [
          { id: 'a', agent: 'x', task: 't', dependsOn: ['nonexistent'], outputs: [{ name: 'o', type: 'x' }] },
        ],
      };
      const errors = validatePipelineConfig(config);
      expect(errors.some(e => e.message.includes('unknown stage'))).toBe(true);
    });

    it('should reject non-object config', () => {
      const errors = validatePipelineConfig(null);
      expect(errors.length).toBeGreaterThan(0);
    });
  });

  describe('Artifact type validation', () => {
    it('should match exact artifact types', () => {
      expect(validateArtifactType('analysis-report@v1', 'analysis-report@v1')).toBe(true);
    });

    it('should reject mismatched artifact types', () => {
      expect(validateArtifactType('raw-string', 'analysis-report@v1')).toBe(false);
    });
  });
});
