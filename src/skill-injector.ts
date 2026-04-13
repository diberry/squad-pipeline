// Skill Injector: Loads skills from .squad/skills/ and matches by agent role
// Injects matched skills into agent context

import { join } from 'path';
import { readdirSync, existsSync, readFileSync } from 'fs';

export interface InjectedSkill {
  name: string;
  content: string;
}

export class SkillInjector {
  private skillCache: Map<string, InjectedSkill[]> = new Map();

  // Load all skills from .squad/skills/ directory
  loadSkills(skillsDir: string): Map<string, string> {
    if (this.skillCache.has(skillsDir)) {
      const cached = this.skillCache.get(skillsDir)!;
      return new Map(cached.map((s) => [s.name, s.content]));
    }

    const skills = new Map<string, string>();

    if (!existsSync(skillsDir)) {
      return skills;
    }

    const skillDirs = readdirSync(skillsDir, { withFileTypes: true });
    for (const dir of skillDirs) {
      if (!dir.isDirectory()) continue;

      const skillFile = join(skillsDir, dir.name, 'SKILL.md');
      if (existsSync(skillFile)) {
        try {
          const content = readFileSync(skillFile, 'utf-8');
          skills.set(dir.name, content);
        } catch (e) {
          // Silently skip malformed skills (per SDK behavior)
        }
      }
    }

    // Cache for next call
    const cached = Array.from(skills.entries()).map(([name, content]) => ({
      name,
      content,
    }));
    this.skillCache.set(skillsDir, cached);

    return skills;
  }

  // Match skills for agent role
  // TODO: Use SkillRegistry from SDK for real matching logic
  matchSkills(role: string, skills: Map<string, string>): InjectedSkill[] {
    const matched: InjectedSkill[] = [];

    for (const [skillName, content] of skills.entries()) {
      // Placeholder: substring matching + exact role
      // Real version uses SkillRegistry matching (0-1 score)
      if (skillName.includes(role) || role.includes(skillName)) {
        matched.push({ name: skillName, content });
      }
    }

    return matched;
  }

  // Inject skills into agent context (concatenate SKILL.md content)
  injectIntoPrompt(prompt: string, injected: InjectedSkill[]): string {
    if (injected.length === 0) {
      return prompt;
    }

    const skillContext = injected
      .map((s) => `\n## Skill: ${s.name}\n${s.content}`)
      .join('\n');

    return `${prompt}\n\n### Available Skills\n${skillContext}`;
  }

  // Clear cache
  clearCache(): void {
    this.skillCache.clear();
  }
}
