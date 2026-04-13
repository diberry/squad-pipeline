import { describe, it, expect, beforeEach } from 'vitest';
import { SkillInjector } from '../../src/skill-injector.js';
import { resolve } from 'node:path';

const SKILLS_DIR = resolve('test/fixtures/squad-test/skills');

describe('SkillInjector', () => {
  let injector: SkillInjector;

  beforeEach(() => {
    injector = new SkillInjector();
    injector.clearCache();
  });

  describe('loadSkills', () => {
    it('should load skills from directory', () => {
      const skills = injector.loadSkills(SKILLS_DIR);
      expect(skills.size).toBeGreaterThan(0);
      expect(skills.has('secret-scanning')).toBe(true);
    });

    it('should return skill content', () => {
      const skills = injector.loadSkills(SKILLS_DIR);
      const content = skills.get('secret-scanning');
      expect(content).toBeDefined();
      expect(content).toContain('Secret Scanning');
    });

    it('should handle missing directory gracefully', () => {
      const skills = injector.loadSkills('/nonexistent-dir-path');
      expect(skills.size).toBe(0);
    });

    it('should cache loaded skills', () => {
      const first = injector.loadSkills(SKILLS_DIR);
      const second = injector.loadSkills(SKILLS_DIR);
      expect(first.size).toBe(second.size);
    });
  });

  describe('matchSkills', () => {
    it('should match skills by security role', () => {
      const skills = injector.loadSkills(SKILLS_DIR);
      const matched = injector.matchSkills('security', skills);
      expect(matched.length).toBeGreaterThan(0);
      expect(matched[0].name).toBe('secret-scanning');
    });

    it('should return empty array for no matches', () => {
      const skills = injector.loadSkills(SKILLS_DIR);
      const matched = injector.matchSkills('completely-unrelated-xyz', skills);
      expect(matched.length).toBe(0);
    });

    it('should do substring matching', () => {
      const skills = new Map([['secret-scanning', 'scan for secrets']]);
      const matched = injector.matchSkills('secret', skills);
      expect(matched.length).toBe(1);
    });

    it('should match via role keyword mapping', () => {
      const skills = new Map([['secret-scanning', 'scan for secrets']]);
      const matched = injector.matchSkills('security', skills);
      expect(matched.length).toBe(1);
    });
  });

  describe('injectIntoPrompt', () => {
    it('should append skills to prompt', () => {
      const basePrompt = 'You are a tester.';
      const skills = [{ name: 'regression-test-patterns', content: 'Pattern 1...' }];
      const enhanced = injector.injectIntoPrompt(basePrompt, skills);
      expect(enhanced).toContain(basePrompt);
      expect(enhanced).toContain('regression-test-patterns');
      expect(enhanced).toContain('Pattern 1...');
      expect(enhanced).toContain('Available Skills');
    });

    it('should return original prompt if no skills', () => {
      const basePrompt = 'You are a tester.';
      const enhanced = injector.injectIntoPrompt(basePrompt, []);
      expect(enhanced).toBe(basePrompt);
    });

    it('should inject multiple skills', () => {
      const skills = [
        { name: 'skill-a', content: 'Content A' },
        { name: 'skill-b', content: 'Content B' },
      ];
      const enhanced = injector.injectIntoPrompt('base', skills);
      expect(enhanced).toContain('skill-a');
      expect(enhanced).toContain('skill-b');
      expect(enhanced).toContain('Content A');
      expect(enhanced).toContain('Content B');
    });
  });
});
