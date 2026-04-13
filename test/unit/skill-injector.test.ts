// Unit test skeleton for skill injection

import { describe, it, expect, beforeEach } from 'vitest';
import { SkillInjector } from '../src/skill-injector';

describe('SkillInjector', () => {
  let injector: SkillInjector;

  beforeEach(() => {
    injector = new SkillInjector();
    injector.clearCache();
  });

  describe('loadSkills', () => {
    it('should load skills from directory', () => {
      // TODO: Create sample skills directory
      // const skills = injector.loadSkills('./test/fixtures/skills');
      // expect(skills.size).toBeGreaterThan(0);
    });

    it('should handle missing directory gracefully', () => {
      const skills = injector.loadSkills('/nonexistent');
      expect(skills.size).toBe(0);
    });

    it('should cache loaded skills', () => {
      // TODO: Verify cache hits on second load
    });
  });

  describe('matchSkills', () => {
    it('should match skills by role', () => {
      // TODO: Create sample skills map
      // const skills = new Map([['secret-scanning', '...']]);
      // const matched = injector.matchSkills('security', skills);
      // expect(matched.length).toBeGreaterThan(0);
    });

    it('should return empty array for no matches', () => {
      const skills = new Map([['secret-scanning', '...']]);
      const matched = injector.matchSkills('nonexistent-role', skills);
      expect(matched.length).toBe(0);
    });
  });

  describe('injectIntoPrompt', () => {
    it('should append skills to prompt', () => {
      const basePrompt = 'You are a tester.';
      const skills = [{ name: 'regression-test-patterns', content: 'Pattern 1...' }];
      const enhanced = injector.injectIntoPrompt(basePrompt, skills);

      expect(enhanced).toContain(basePrompt);
      expect(enhanced).toContain('regression-test-patterns');
    });

    it('should return original prompt if no skills', () => {
      const basePrompt = 'You are a tester.';
      const enhanced = injector.injectIntoPrompt(basePrompt, []);

      expect(enhanced).toBe(basePrompt);
    });
  });
});
