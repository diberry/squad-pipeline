// Unit test skeleton for types and validation

import { describe, it, expect } from 'vitest';
import { Stage, PipelineConfig, ArtifactContract } from '../src/types';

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
      expect(stage.outputs.length).toBeGreaterThan(0);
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

    it('should handle inputs with artifact references', () => {
      const stage: Stage = {
        id: 'document',
        agent: 'chronicler',
        task: 'Update docs',
        inputs: [{ from: 'analyze.findings', name: 'findings', type: 'analysis-report@v1' }],
        outputs: [{ name: 'docs', type: 'documentation@v1' }],
      };

      expect(stage.inputs).toBeDefined();
      expect(stage.inputs![0].from).toBe('analyze.findings');
    });
  });

  describe('PipelineConfig validation', () => {
    it('should create valid pipeline config', () => {
      const pipeline: PipelineConfig = {
        id: 'nightly-health',
        name: 'Nightly Repo Health Check',
        stages: [
          {
            id: 'analyze',
            agent: 'sentinel',
            task: 'Analyze',
            outputs: [{ name: 'findings', type: 'analysis-report@v1' }],
          },
        ],
      };

      expect(pipeline.stages.length).toBeGreaterThan(0);
      expect(pipeline.id).toBe('nightly-health');
    });
  });
});
