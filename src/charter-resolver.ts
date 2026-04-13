// Charter Resolver: Reads charter.md and extracts agent defaults
// Used by stage-runner to configure agent prompt, model, boundaries

import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

export interface CharterDefaults {
  identity: string;
  role: string;
  expertise?: string[];
  model?: string;
  boundaries?: Record<string, unknown>;
  prompt?: string;
}

export class CharterResolver {
  private charterCache: Map<string, CharterDefaults> = new Map();

  // Resolve charter for a named agent
  // Looks up .squad/agents/{name}/charter.md
  resolveAgent(agentName: string, squadDir: string): CharterDefaults {
    const cacheKey = `${squadDir}:${agentName}`;
    if (this.charterCache.has(cacheKey)) {
      return this.charterCache.get(cacheKey)!;
    }

    const charterPath = join(squadDir, 'agents', agentName, 'charter.md');
    if (!existsSync(charterPath)) {
      throw new Error(
        `Charter not found for agent "${agentName}" at ${charterPath}`
      );
    }

    const content = readFileSync(charterPath, 'utf-8');
    const defaults = this.parseCharter(content, agentName);
    this.charterCache.set(cacheKey, defaults);
    return defaults;
  }

  // Parse charter markdown to extract defaults
  // TODO: Use charter-compiler.ts from SDK for proper parsing
  private parseCharter(content: string, agentName: string): CharterDefaults {
    // Placeholder implementation
    // In real version, this uses agents/charter-compiler.ts from SDK

    const defaults: CharterDefaults = {
      identity: agentName,
      role: 'agent', // Extracted from charter
      model: 'gpt-4', // Default model, override from charter
      expertise: [],
      boundaries: {},
      prompt: content,
    };

    return defaults;
  }

  // Clear cache (useful for testing)
  clearCache(): void {
    this.charterCache.clear();
  }
}
