import { describe, it, expect, beforeEach } from 'vitest';
import { CharterResolver } from '../../src/charter-resolver.js';
import { resolve } from 'node:path';

const FIXTURES_DIR = resolve('test/fixtures/squad-test');

describe('CharterResolver', () => {
  let resolver: CharterResolver;

  beforeEach(() => {
    resolver = new CharterResolver();
    resolver.clearCache();
  });

  describe('resolveAgent', () => {
    it('should resolve agent charter and extract defaults', () => {
      const defaults = resolver.resolveAgent('sentinel', FIXTURES_DIR);
      expect(defaults.identity).toBe('Sentinel');
      expect(defaults.role).toBeDefined();
      expect(defaults.model).toBeDefined();
      expect(defaults.prompt).toContain('security');
    });

    it('should extract role from charter', () => {
      const defaults = resolver.resolveAgent('sentinel', FIXTURES_DIR);
      expect(defaults.role).toBe('security');
    });

    it('should extract expertise list', () => {
      const defaults = resolver.resolveAgent('sentinel', FIXTURES_DIR);
      expect(defaults.expertise.length).toBeGreaterThan(0);
    });

    it('should default model to gpt-4 if not specified differently', () => {
      const defaults = resolver.resolveAgent('sentinel', FIXTURES_DIR);
      expect(defaults.model).toBe('gpt-4');
    });

    it('should throw on missing charter with helpful path hint', () => {
      expect(() => resolver.resolveAgent('nonexistent', FIXTURES_DIR)).toThrow(/Charter not found/);
      expect(() => resolver.resolveAgent('nonexistent', FIXTURES_DIR)).toThrow(/nonexistent/);
    });

    it('should cache charter after first load', () => {
      const first = resolver.resolveAgent('sentinel', FIXTURES_DIR);
      const second = resolver.resolveAgent('sentinel', FIXTURES_DIR);
      expect(first).toBe(second); // Same object reference = cached
    });

    it('should clear cache', () => {
      const first = resolver.resolveAgent('sentinel', FIXTURES_DIR);
      resolver.clearCache();
      const second = resolver.resolveAgent('sentinel', FIXTURES_DIR);
      expect(first).not.toBe(second); // Different object = reloaded
      expect(first.identity).toEqual(second.identity);
    });
  });

  describe('parseCharter', () => {
    it('should extract identity from charter markdown', () => {
      const charter = `# Test Agent\n\n## Identity\n- **Name:** TestBot\n- **Role:** testing\n\n## Charter\nYou test things.`;
      const parsed = resolver.parseCharter(charter, 'testbot');
      expect(parsed.identity).toBe('TestBot');
    });

    it('should fall back to agentName if no Name field', () => {
      const charter = `# Agent\n\nJust a basic charter.`;
      const parsed = resolver.parseCharter(charter, 'myagent');
      expect(parsed.identity).toBe('myagent');
    });

    it('should default model to gpt-4', () => {
      const charter = `# Agent\n\nNo model specified here.`;
      const parsed = resolver.parseCharter(charter, 'agent');
      expect(parsed.model).toBe('gpt-4');
    });

    it('should handle empty charter gracefully', () => {
      const parsed = resolver.parseCharter('', 'empty');
      expect(parsed.identity).toBe('empty');
      expect(parsed.role).toBe('agent');
      expect(parsed.model).toBe('gpt-4');
    });
  });
});
