// Charter Resolver: Reads charter.md and extracts agent defaults
// Uses node:fs/node:path only — no external dependencies

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export interface CharterDefaults {
  identity: string;
  role: string;
  expertise: string[];
  model: string;
  boundaries: string[];
  prompt: string;
}

export class CharterResolver {
  private charterCache: Map<string, CharterDefaults> = new Map();

  resolveAgent(agentName: string, squadDir: string): CharterDefaults {
    const cacheKey = `${squadDir}:${agentName}`;
    if (this.charterCache.has(cacheKey)) {
      return this.charterCache.get(cacheKey)!;
    }

    const charterPath = join(squadDir, 'agents', agentName, 'charter.md');
    if (!existsSync(charterPath)) {
      throw new Error(
        `Charter not found for agent "${agentName}" at ${charterPath}. ` +
        `Ensure .squad/agents/${agentName}/charter.md exists.`
      );
    }

    const content = readFileSync(charterPath, 'utf-8');
    const defaults = this.parseCharter(content, agentName);
    this.charterCache.set(cacheKey, defaults);
    return defaults;
  }

  parseCharter(content: string, agentName: string): CharterDefaults {
    const identity = this.extractField(content, 'Name') || agentName;
    const role = this.extractField(content, 'Role') || 'agent';
    const model = this.extractField(content, 'Primary') || 'gpt-4';

    const expertise = this.extractListItems(content, 'Expertise');
    const boundaries = this.extractBoundaries(content);

    return {
      identity,
      role: role.toLowerCase(),
      expertise,
      model,
      boundaries,
      prompt: content,
    };
  }

  private extractField(content: string, label: string): string | null {
    // Match patterns like "- **Name:** Sentinel" or "- **Primary:** gpt-4"
    const regex = new RegExp(`\\*\\*${label}:\\*\\*\\s*(.+)`, 'i');
    const match = content.match(regex);
    if (match) {
      return match[1].trim().replace(/\(.*\)$/, '').trim();
    }
    return null;
  }

  private extractListItems(content: string, label: string): string[] {
    const regex = new RegExp(`\\*\\*${label}:\\*\\*\\s*(.+)`, 'i');
    const match = content.match(regex);
    if (match) {
      return match[1].split(',').map(s => s.trim()).filter(Boolean);
    }
    return [];
  }

  private extractBoundaries(content: string): string[] {
    const boundaries: string[] = [];
    const lines = content.split('\n');
    let inBoundaries = false;
    for (const line of lines) {
      if (line.includes('Boundaries') && line.startsWith('#')) {
        inBoundaries = true;
        continue;
      }
      if (inBoundaries && line.startsWith('#')) {
        break;
      }
      if (inBoundaries && line.trim().startsWith('- MUST')) {
        boundaries.push(line.trim().replace(/^-\s*/, ''));
      }
    }
    return boundaries;
  }

  clearCache(): void {
    this.charterCache.clear();
  }
}
