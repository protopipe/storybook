import fs from 'node:fs';
import path from 'node:path';
import { designName, readArtifact } from './artifacts.ts';
import type { DesignContract } from './design-contracts.ts';

/** The caller selects the composition. No archive members are executed or extracted. */
export function readDesignContracts(archives: Iterable<string | Buffer>) {
  const designs = new Map<string, Required<DesignContract>>();
  const seen = new Set<string>();
  for (const archive of archives) {
    const { manifest: { id, design }, files } = readArtifact(archive);
    if (seen.has(id)) throw new Error(`Duplicate selected artifact: ${id}`);
    seen.add(id);
    if (design) designs.set(id, { id: design.name, source: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(files.get(design.path)!) });
  }
  return designs;
}

/** Inspect only the selected source directories reported by the template compiler. */
export function discoverDesignContracts(sourceRoot: string, sources: ReadonlyMap<string, string>) {
  const designs = new Map<string, Required<DesignContract>>();
  const root = fs.realpathSync(sourceRoot);
  for (const [artifact, sourceId] of sources) {
    const directory = fs.realpathSync(path.resolve(root, sourceId));
    if (!directory.startsWith(root + path.sep)) throw new Error(`Invalid component directory: ${sourceId}`);
    const file = path.join(directory, 'index.design');
    const stat = fs.lstatSync(file, { throwIfNoEntry: false });
    if (!stat) continue;
    if (!stat.isFile()) throw new Error(`Not a regular design contract: ${file}`);
    const source = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(fs.readFileSync(file));
    designs.set(artifact, { id: designName(source), source });
  }
  return designs;
}
