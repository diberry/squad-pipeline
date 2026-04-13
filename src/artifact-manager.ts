// Artifact Manager: Creates immutable run directories and validates artifacts
// Writes typed artifact manifests and prevents overwrites

import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { createHash } from 'crypto';

export interface ArtifactManifest {
  type: string;
  schemaVersion: string;
  producer: string; // stage ID
  checksum: string; // SHA256
  path: string;
  timestamp: string; // ISO timestamp
}

export class ArtifactManager {
  // Create immutable run directory structure
  createRunDirectory(squadDir: string, runId: string, stageId: string): string {
    const runPath = join(squadDir, 'pipelines', runId, stageId);
    mkdirSync(runPath, { recursive: true });
    return runPath;
  }

  // Write artifact to immutable run directory
  // Returns path to written artifact
  writeArtifact(
    artifactPath: string,
    content: string,
    manifest: Omit<ArtifactManifest, 'checksum' | 'timestamp' | 'path'>
  ): ArtifactManifest {
    // Check if artifact already exists (immutable)
    if (existsSync(artifactPath)) {
      throw new Error(
        `Artifact already exists (immutable): ${artifactPath}. Cannot overwrite.`
      );
    }

    // Compute checksum
    const checksum = createHash('sha256').update(content).digest('hex');

    // Create directory if needed
    const dir = artifactPath.substring(0, artifactPath.lastIndexOf('/'));
    mkdirSync(dir, { recursive: true });

    // Write artifact
    writeFileSync(artifactPath, content, 'utf-8');

    // Create and return manifest
    return {
      ...manifest,
      checksum,
      path: artifactPath,
      timestamp: new Date().toISOString(),
    };
  }

  // Write manifest.json for a stage
  writeManifest(
    stageRunDir: string,
    manifest: ArtifactManifest
  ): void {
    const manifestPath = join(stageRunDir, 'manifest.json');
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');
  }

  // Read manifest for a stage
  readManifest(stageRunDir: string): ArtifactManifest | null {
    const manifestPath = join(stageRunDir, 'manifest.json');
    if (!existsSync(manifestPath)) {
      return null;
    }
    const content = readFileSync(manifestPath, 'utf-8');
    return JSON.parse(content);
  }

  // Validate artifact against contract
  // TODO: Implement schema validation based on artifact type
  validateArtifact(
    artifact: Record<string, unknown>,
    expectedType: string
  ): boolean {
    // Placeholder: basic type check
    if (typeof artifact === 'object' && artifact !== null) {
      return true;
    }
    return false;
  }
}
