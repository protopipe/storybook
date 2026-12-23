import fs from 'node:fs';
import path from 'node:path';
import { parse, stringify } from 'yaml';
import { digest, identifier, inspectArtifact, safePath, type ArtifactManifest } from '@protopipe/frontend-tooling/artifacts';

export interface RepositoryEntry {
  version: string; kind: 'rfa'; level: ArtifactManifest['level']; main: string;
  url: string; digest: string; size: number;
}
export interface RepositoryIndex {
  apiVersion: 'protopipe.dev/v1'; kind: 'ArtifactRepository';
  entries: Record<string, RepositoryEntry[]>;
}
interface Package {manifest: ArtifactManifest; bytes: Buffer; entry: RepositoryEntry}
const archiveURL = (id: string, version: string) => `packages/${identifier(id)}/${identifier(version)}.tgz`;
const key = (manifest: ArtifactManifest) => `${manifest.id}/${manifest.version}`;
function readPackage(archive: string): Package {
  if (!fs.lstatSync(archive).isFile()) throw new Error(`Not a regular package archive: ${archive}`);
  if (fs.statSync(archive).size > 64 * 1024 * 1024) throw new Error('Artifact archive exceeds 64 MiB');
  const bytes = fs.readFileSync(archive);
  const manifest = inspectArtifact(bytes);
  return {manifest, bytes, entry: {version: manifest.version, kind: manifest.kind, level: manifest.level, main: manifest.main, url: archiveURL(manifest.id, manifest.version), digest: digest(bytes), size: bytes.length}};
}
function repositoryPath(output: string, relative: string): string {
  let current = output;
  for (const part of safePath(relative).split('/')) {
    current = path.join(current, part);
    if (fs.lstatSync(current).isSymbolicLink()) throw new Error(`Symlink in repository: ${relative}`);
  }
  return current;
}
function previousPackages(output: string): Package[] {
  if (!fs.existsSync(output)) return [];
  const stat = fs.lstatSync(output);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Repository output must be a real directory');
  const indexFile = path.join(output, 'index.yaml');
  if (!fs.existsSync(indexFile)) {
    if (fs.readdirSync(output).length) throw new Error('Refusing to replace a non-repository directory');
    return [];
  }
  const index = parse(fs.readFileSync(repositoryPath(output, 'index.yaml'), 'utf8')) as RepositoryIndex;
  if (index?.apiVersion !== 'protopipe.dev/v1' || index.kind !== 'ArtifactRepository' || !index.entries || typeof index.entries !== 'object' || Array.isArray(index.entries)) throw new Error('Invalid existing repository index');
  const result: Package[] = [];
  const seen = new Set<string>();
  for (const [id, versions] of Object.entries(index.entries)) {
    identifier(id);
    if (!Array.isArray(versions)) throw new Error(`Invalid version list: ${id}`);
    for (const entry of versions) {
      const expectedURL = archiveURL(id, entry.version);
      if (entry.url !== expectedURL) throw new Error(`Invalid repository URL: ${entry.url}`);
      const pkg = readPackage(repositoryPath(output, entry.url));
      if (pkg.manifest.id !== id || pkg.manifest.version !== entry.version || pkg.entry.digest !== entry.digest || pkg.entry.size !== entry.size || seen.has(key(pkg.manifest))) throw new Error(`Existing repository integrity error: ${id}/${entry.version}`);
      seen.add(key(pkg.manifest)); result.push(pkg);
    }
  }
  return result;
}
function configuredPackages(config: string): Package[] {
  const input = parse(fs.readFileSync(config, 'utf8')) as {apiVersion?: unknown; packages?: unknown};
  if (input?.apiVersion !== 'protopipe.dev/v1' || !Array.isArray(input.packages)) throw new Error('Invalid repository configuration: expected apiVersion and packages list');
  return input.packages.map((item: unknown) => {
    if (!item || typeof item !== 'object' || !('archive' in item) || typeof item.archive !== 'string' || !item.archive) throw new Error('Each package requires an archive path');
    return readPackage(path.resolve(path.dirname(config), item.archive));
  });
}
function collectPackages(config: string, output: string): Package[] {
  const packages = new Map<string, Package>();
  for (const pkg of [...previousPackages(output), ...configuredPackages(config)]) {
    const existing = packages.get(key(pkg.manifest));
    if (existing && existing.entry.digest !== pkg.entry.digest) throw new Error(`Artifact version conflict: ${key(pkg.manifest)}`);
    packages.set(key(pkg.manifest), pkg);
  }
  return [...packages.values()].sort((a, b) => key(a.manifest) < key(b.manifest) ? -1 : key(a.manifest) > key(b.manifest) ? 1 : 0);
}
function escape(value: string) { return value.replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]!); }
function writeRepository(stage: string, packages: Package[]): RepositoryIndex {
  const index: RepositoryIndex = {apiVersion: 'protopipe.dev/v1', kind: 'ArtifactRepository', entries: Object.create(null)};
  const rows: string[] = [];
  for (const pkg of packages) {
    (index.entries[pkg.manifest.id] ??= []).push(pkg.entry);
    const file = path.join(stage, pkg.entry.url);
    fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, pkg.bytes);
    rows.push(`<tr><td>${escape(pkg.manifest.id)}</td><td>${escape(pkg.manifest.version)}</td><td>${pkg.manifest.level}</td><td><a href="${pkg.entry.url}">Download .tgz</a></td><td><code>${pkg.entry.digest}</code></td></tr>`);
  }
  fs.writeFileSync(path.join(stage, 'index.yaml'), stringify(index));
  fs.writeFileSync(path.join(stage, '.nojekyll'), '');
  fs.writeFileSync(path.join(stage, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Protopipe artifact repository</title><style>body{font:16px system-ui;margin:2rem;color:#172b27}table{border-collapse:collapse}td,th{text-align:left;padding:.6rem;border-bottom:1px solid #ddd}code{overflow-wrap:anywhere}main{overflow-x:auto}</style></head><body><h1>Protopipe artifact repository</h1><p>Versioned frontend component packages. <a href="index.yaml">Repository index (YAML)</a></p><main><table><thead><tr><th>Component</th><th>Version</th><th>Atomic level</th><th>Artifact</th><th>SHA-256</th></tr></thead><tbody>${rows.join('')}</tbody></table></main></body></html>\n`);
  return index;
}
export function generateRepository({config, output}: {config: string; output: string}) {
  config = path.resolve(config); output = path.resolve(output);
  if (config === output || config.startsWith(output + path.sep)) throw new Error('Configuration must be outside repository output');
  fs.mkdirSync(path.dirname(output), {recursive: true});
  const lock = output + '.lock';
  // An exclusive sibling directory serializes writers without altering output.
  fs.mkdirSync(lock);
  let stage: string | undefined;
  let backup: string | undefined;
  try {
    const packages = collectPackages(config, output);
    stage = fs.mkdtempSync(output + '.stage-');
    const index = writeRepository(stage, packages);
    if (fs.existsSync(output)) {
      backup = fs.mkdtempSync(output + '.backup-'); fs.rmdirSync(backup);
      fs.renameSync(output, backup);
    }
    try { fs.renameSync(stage, output); stage = undefined; }
    catch (error) {if (backup) {fs.renameSync(backup, output); backup = undefined;} throw error;}
    if (backup) {fs.rmSync(backup, {recursive: true, force: true}); backup = undefined;}
    return {output, index};
  } finally {
    if (stage) fs.rmSync(stage, {recursive: true, force: true});
    fs.rmdirSync(lock);
  }
}
