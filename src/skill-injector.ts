// Skill Injector: Loads skills from .squad/skills/ and matches by agent role
// Uses node:fs/node:path only — no external dependencies

import { join } from 'node:path';
import { readdirSync, existsSync, readFileSync } from 'node:fs';

export interface InjectedSkill {
  name: string;
  content: string;
}

export class SkillInjector {
  private skillCache: Map<string, InjectedSkill[]> = new Map();

  loadSkills(skillsDir: string): Map<string, string> {
    if (this.skillCache.has(skillsDir)) {
      const cached = this.skillCache.get(skillsDir)!;
      return new Map(cached.map((s) => [s.name, s.content]));
    }

    const skills = new Map<string, string>();
    if (!existsSync(skillsDir)) {
      return skills;
    }

    const entries = readdirSync(skillsDir, { withFileTypes: true });
    for (const dir of entries) {
      if (!dir.isDirectory()) continue;

      const skillFile = join(skillsDir, dir.name, 'SKILL.md');
      if (existsSync(skillFile)) {
        try {
          const content = readFileSync(skillFile, 'utf-8');
          skills.set(dir.name, content);
        } catch {
          // Silently skip malformed skills (per SDK behavior)
        }
      }
    }

    const cached = Array.from(skills.entries()).map(([name, content]) => ({
      name,
      content,
    }));
    this.skillCache.set(skillsDir, cached);

    return skills;
  }

  matchSkills(role: string, skills: Map<string, string>): InjectedSkill[] {
    const matched: InjectedSkill[] = [];
    const roleLower = role.toLowerCase();

    for (const [skillName, content] of skills.entries()) {
      const skillLower = skillName.toLowerCase();
      // Substring matching: "security" matches "secret-scanning" via content
      // Also check if skill name is related to role
      if (
        skillLower.includes(roleLower) ||
        roleLower.includes(skillLower) ||
        this.isRelated(roleLower, skillLower, content)
      ) {
        matched.push({ name: skillName, content });
      }
    }

    return matched;
  }

  private isRelated(role: string, skillName: string, content: string): boolean {
    // Map common role keywords to skill keywords
    const roleKeywords: Record<string, string[]> = {
      security: ['secret', 'scanning', 'vulnerability', 'audit', 'owasp'],
      testing: ['test', 'regression', 'edge-case', 'coverage'],
      docs: ['documentation', 'readme', 'api-docs'],
      documentation: ['docs', 'readme', 'api-docs'],
    };

    const keywords = roleKeywords[role] || [];
    for (const keyword of keywords) {
      if (skillName.includes(keyword)) return true;
    }
    return false;
  }

  injectIntoPrompt(prompt: string, injected: InjectedSkill[]): string {
    if (injected.length === 0) {
      return prompt;
    }

    const skillContext = injected
      .map((s) => `\n## Skill: ${s.name}\n${s.content}`)
      .join('\n');

    return `${prompt}\n\n### Available Skills\n${skillContext}`;
  }

  clearCache(): void {
    this.skillCache.clear();
  }
}
