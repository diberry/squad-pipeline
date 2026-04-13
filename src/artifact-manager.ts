// Artifact Manager: Creates immutable run directories and validates artifacts
// Uses node:fs/node:path/node:crypto only — no external dependencies

import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';

export interface ArtifactManifest {
  type: string;
  schemaVersion: string;
  producer: string;
  checksum: string;
  path: string;
  timestamp: string;
}

export class ArtifactManager {
  createRunDirectory(baseDir: string, runId: string, stageId: string): string {
    const runPath = join(baseDir, 'pipelines', runId, stageId);
    mkdirSync(runPath, { recursive: true });
    return runPath;
  }

  writeArtifact(
    artifactPath: string,
    content: string,
    manifest: Omit<ArtifactManifest, 'checksum' | 'timestamp' | 'path'>
  ): ArtifactManifest {
    if (existsSync(artifactPath)) {
      throw new Error(
        `Artifact already exists (immutable): ${artifactPath}. Cannot overwrite.`
      );
    }

    const checksum = createHash('sha256').update(content).digest('hex');

    mkdirSync(dirname(artifactPath), { recursive: true });
    writeFileSync(artifactPath, content, 'utf-8');

    return {
      ...manifest,
      checksum,
      path: artifactPath,
      timestamp: new Date().toISOString(),
    };
  }

  writeManifest(stageRunDir: string, manifest: ArtifactManifest): void {
    const manifestPath = join(stageRunDir, 'manifest.json');
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');
  }

  readManifest(stageRunDir: string): ArtifactManifest | null {
    const manifestPath = join(stageRunDir, 'manifest.json');
    if (!existsSync(manifestPath)) {
      return null;
    }
    const content = readFileSync(manifestPath, 'utf-8');
    return JSON.parse(content);
  }

  validateArtifact(
    artifact: Record<string, unknown>,
    expectedType: string
  ): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (typeof artifact !== 'object' || artifact === null) {
      errors.push('Artifact must be a non-null object');
      return { valid: false, errors };
    }

    // Check required output properties based on type
    if (expectedType.startsWith('analysis-report')) {
      if (!('findings' in artifact) && !('summary' in artifact)) {
        errors.push(`analysis-report requires "findings" or "summary" property`);
      }
    } else if (expectedType.startsWith('test-results')) {
      if (!('results' in artifact) && !('summary' in artifact)) {
        errors.push(`test-results requires "results" or "summary" property`);
      }
    }

    return { valid: errors.length === 0, errors };
  }

  computeChecksum(content: string): string {
    return createHash('sha256').update(content).digest('hex');
  }
}
