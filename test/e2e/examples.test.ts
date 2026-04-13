import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { validatePipelineConfig, PipelineConfig } from '../../src/types.js';
import { CharterResolver } from '../../src/charter-resolver.js';
import { SkillInjector } from '../../src/skill-injector.js';

const EXAMPLES_DIR = resolve('examples');
const EXAMPLES_SQUAD = join(EXAMPLES_DIR, '.squad');

describe('Examples', () => {
  describe('load example pipeline', () => {
    it('should load nightly-health pipeline without errors', () => {
      const raw = readFileSync(join(EXAMPLES_DIR, 'pipeline.json'), 'utf-8');
      const pipeline: PipelineConfig = JSON.parse(raw);
      expect(pipeline.id).toBe('nightly-health');
      expect(pipeline.stages.length).toBe(3);
    });

    it('should pass validation', () => {
      const raw = readFileSync(join(EXAMPLES_DIR, 'pipeline.json'), 'utf-8');
      const pipeline = JSON.parse(raw);
      const errors = validatePipelineConfig(pipeline);
      expect(errors).toEqual([]);
    });

    it('should have correct stage dependency chain', () => {
      const raw = readFileSync(join(EXAMPLES_DIR, 'pipeline.json'), 'utf-8');
      const pipeline: PipelineConfig = JSON.parse(raw);
      expect(pipeline.stages[0].id).toBe('analyze');
      expect(pipeline.stages[1].dependsOn).toContain('analyze');
      expect(pipeline.stages[2].dependsOn).toContain('test');
    });
  });

  describe('example agent charters', () => {
    it('should have sentinel charter', () => {
      expect(existsSync(join(EXAMPLES_SQUAD, 'agents', 'sentinel', 'charter.md'))).toBe(true);
    });

    it('should have guardian charter', () => {
      expect(existsSync(join(EXAMPLES_SQUAD, 'agents', 'guardian', 'charter.md'))).toBe(true);
    });

    it('should have chronicler charter', () => {
      expect(existsSync(join(EXAMPLES_SQUAD, 'agents', 'chronicler', 'charter.md'))).toBe(true);
    });

    it('should resolve all example agent charters', () => {
      const resolver = new CharterResolver();
      const agents = ['sentinel', 'guardian', 'chronicler'];

      for (const agent of agents) {
        const defaults = resolver.resolveAgent(agent, EXAMPLES_SQUAD);
        expect(defaults.identity).toBeDefined();
        expect(defaults.role).toBeDefined();
        expect(defaults.model).toBeDefined();
      }
    });

    it('should extract meaningful roles from charters', () => {
      const resolver = new CharterResolver();
      const sentinel = resolver.resolveAgent('sentinel', EXAMPLES_SQUAD);
      expect(sentinel.role).toContain('security');

      const guardian = resolver.resolveAgent('guardian', EXAMPLES_SQUAD);
      expect(guardian.role).toContain('tester');
    });
  });

  describe('example skills', () => {
    it('should have secret-scanning skill', () => {
      expect(existsSync(join(EXAMPLES_SQUAD, 'skills', 'secret-scanning', 'SKILL.md'))).toBe(true);
    });

    it('should load example skills', () => {
      const injector = new SkillInjector();
      const skills = injector.loadSkills(join(EXAMPLES_SQUAD, 'skills'));
      expect(skills.size).toBeGreaterThan(0);
      expect(skills.has('secret-scanning')).toBe(true);
    });

    it('should match secret-scanning to security role', () => {
      const injector = new SkillInjector();
      const skills = injector.loadSkills(join(EXAMPLES_SQUAD, 'skills'));
      const matched = injector.matchSkills('security', skills);
      expect(matched.length).toBeGreaterThan(0);
      expect(matched[0].name).toBe('secret-scanning');
    });
  });
});
