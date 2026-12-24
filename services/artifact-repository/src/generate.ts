import fs from 'node:fs';
import path from 'node:path';
import { parse, stringify } from 'yaml';
import { digest, identifier, readArtifact, safePath, type ArtifactManifest } from '@protopipe/frontend-tooling/artifacts';

export interface CdnResource {
  source: string; kind: 'css' | 'javascript' | 'image' | 'font' | 'media'; url: string; sha256: string; size: number;
}
export interface RepositoryEntry {
  version: string; kind: 'rfa'; level: ArtifactManifest['level']; main: string;
  url: string; digest: string; size: number; resources?: CdnResource[];
  branches?: string[];
}
export interface RepositoryIndex {
  apiVersion: 'protopipe.dev/v1'; kind: 'ArtifactRepository';
  entries: Record<string, RepositoryEntry[]>;
}
interface Package {manifest: ArtifactManifest; bytes: Buffer; files: ReadonlyMap<string, Buffer>; entry: RepositoryEntry}
interface Retention {
  snapshotBranch?: string;
  liveBranches?: ReadonlySet<string>;
  remove?: readonly string[];
  dryRun?: boolean;
}
const archiveURL = (id: string, version: string) => `packages/${identifier(id)}/${identifier(version)}.tgz`;
const cdnPath = (manifest: ArtifactManifest, source: string) => `cdn/${manifest.level}/${manifest.id}/${manifest.version}/${safePath(source)}`;
const componentCdnPath = (kind: CdnResource['kind'], id: string, source: string) => {
  const safeId = identifier(id);
  if (kind === 'css' || kind === 'javascript') return `cdn/${kind === 'javascript' ? 'js' : 'css'}/${safeId}.${kind === 'javascript' ? 'js' : 'css'}`;
  const root = kind === 'image' ? 'images' : kind === 'font' ? 'fonts' : 'media';
  return `cdn/${root}/${safeId}/${safePath(source)}`;
};
const encodePath = (relative: string) => relative.split('/').map(encodeURIComponent).join('/');
const resourcePath = (manifest: ArtifactManifest, source: string, kind: CdnResource['kind']) => manifest.cdnLayout === 'component-id'
  ? componentCdnPath(kind, manifest.id, source.replace(/^(?:images|fonts|media)\//, ''))
  : cdnPath(manifest, source);
const key = (manifest: ArtifactManifest) => `${manifest.id}/${manifest.version}`;
const isSnapshot = (manifest: ArtifactManifest) => /^s[a-f0-9]{12}$/.test(manifest.version)
  && manifest.id.endsWith('_' + manifest.version);
function archiveOnly(manifest: ArtifactManifest, source: string) {
  return source.endsWith('.rfa.js') || (
    manifest.id === 'p_cockpit_v1' &&
    ['runtime/protopipe-abi.js', 'runtime/cockpit/assets/protopipe-abi.js',
      'runtime/cockpit/assets/cockpit.browser.js', 'runtime/cockpit/assets/cockpit.js'].includes(source)
  );
}
function cdnResources(manifest: ArtifactManifest, files: ReadonlyMap<string, Buffer>): CdnResource[] {
  const modern = manifest.cdnLayout === 'component-id';
  return manifest.files.filter(file => ['css', 'javascript', 'image', 'font', 'media'].includes(file.kind)).map(file => ({
    source: file.path, kind: file.kind as CdnResource['kind'], url: encodePath(resourcePath(manifest, file.path, file.kind as CdnResource['kind'])), sha256: file.sha256, size: files.get(file.path)!.length,
  }));
}
function legacyCdnResources(manifest: ArtifactManifest, files: ReadonlyMap<string, Buffer>): CdnResource[] {
  return manifest.files.filter(file => ['css', 'javascript', 'image'].includes(file.kind)).map(file => ({
    source: file.path, kind: file.kind as CdnResource['kind'], url: encodePath(cdnPath(manifest, file.path)), sha256: file.sha256, size: files.get(file.path)!.length,
  }));
}
function readPackage(archive: string): Package {
  if (!fs.lstatSync(archive).isFile()) throw new Error(`Not a regular package archive: ${archive}`);
  if (fs.statSync(archive).size > 64 * 1024 * 1024) throw new Error('Artifact archive exceeds 64 MiB');
  const bytes = fs.readFileSync(archive);
  const {manifest, files} = readArtifact(bytes);
  const resources = cdnResources(manifest, files).filter(item => !archiveOnly(manifest, item.source));
  return {manifest, bytes, files, entry: {version: manifest.version, kind: manifest.kind, level: manifest.level, main: manifest.main, url: archiveURL(manifest.id, manifest.version), digest: digest(bytes), size: bytes.length, resources}};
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
      verifyPreviousResources(output, pkg, entry.resources);
      if (entry.branches !== undefined) {
        if (!isSnapshot(pkg.manifest) || !Array.isArray(entry.branches) || !entry.branches.length ||
          entry.branches.some(branch => typeof branch !== 'string' || !branch || /\s/.test(branch))) {
          throw new Error(`Invalid snapshot branches: ${id}/${entry.version}`);
        }
        pkg.entry.branches = [...new Set(entry.branches)].sort();
      }
      seen.add(key(pkg.manifest)); result.push(pkg);
    }
  }
  return result;
}
function verifyPreviousResources(output: string, pkg: Package, resources: CdnResource[] | undefined) {
  const current = pkg.entry.resources!;
  const legacy = legacyCdnResources(pkg.manifest, pkg.files);
  const matches = (expected: CdnResource[]) =>
    Array.isArray(resources) && resources.length === expected.length &&
    new Set(resources.map(resource => resource?.source)).size === expected.length &&
    resources.every(resource => expected.some(item => item.source === resource?.source &&
      item.kind === resource.kind && item.url === resource.url &&
      item.sha256 === resource.sha256 && item.size === resource.size));
  // Verify the old publication before rebuilding it without runtime and RFA scripts.
  const expected = resources !== undefined && matches(legacy) ? legacy : current;
  if (resources !== undefined && !matches(expected)) {
    throw new Error(`CDN index integrity error: ${key(pkg.manifest)}`);
  }
  for (const resource of expected) {
    const relative = decodeURIComponent(resource.url);
    let file: string;
    try {file = repositoryPath(output, relative);}
    catch (error) {
      // Archive-only indexes may lack resources, but unsafe existing parents still fail.
      if (resources === undefined && (error as NodeJS.ErrnoException).code === 'ENOENT') continue;
      throw error;
    }
    if (!fs.lstatSync(file).isFile() || digest(fs.readFileSync(file)) !== resource.sha256) throw new Error(`CDN checksum mismatch: ${relative}`);
  }
}
function configuredPackages(config: string): Package[] {
  const input = parse(fs.readFileSync(config, 'utf8')) as {apiVersion?: unknown; packages?: unknown};
  if (input?.apiVersion !== 'protopipe.dev/v1' || !Array.isArray(input.packages)) throw new Error('Invalid repository configuration: expected apiVersion and packages list');
  return input.packages.map((item: unknown) => {
    if (!item || typeof item !== 'object' || !('archive' in item) || typeof item.archive !== 'string' || !item.archive) throw new Error('Each package requires an archive path');
    return readPackage(path.resolve(path.dirname(config), item.archive));
  });
}
function collectPackages(config: string | undefined, output: string, retention: Retention) {
  const packages = new Map(previousPackages(output).map(pkg => [key(pkg.manifest), pkg]));
  const {snapshotBranch, liveBranches} = retention;
  if (snapshotBranch && (!liveBranches?.has(snapshotBranch) || /\s/.test(snapshotBranch))) {
    throw new Error(`Snapshot branch is absent from remote refs: ${snapshotBranch}`);
  }
  for (const pkg of config ? configuredPackages(config) : []) {
    const identity = key(pkg.manifest);
    const existing = packages.get(identity);
    if (existing && existing.entry.digest !== pkg.entry.digest) throw new Error(`Artifact version conflict: ${identity}`);
    if (snapshotBranch) {
      if (!isSnapshot(pkg.manifest)) throw new Error(`Only snapshots may be linked to a branch: ${identity}`);
      if (!existing || existing.entry.branches) {
        pkg.entry.branches = [...new Set([...(existing?.entry.branches ?? []), snapshotBranch])].sort();
      }
    } else if (existing?.entry.branches) {
      pkg.entry.branches = existing.entry.branches;
    }
    packages.set(identity, pkg);
  }
  const removed = new Set(retention.remove);
  for (const identity of removed) {
    if (!packages.has(identity)) throw new Error(`Unknown artifact version: ${identity}`);
  }
  if (liveBranches) {
    for (const [identity, pkg] of packages) {
      if (!pkg.entry.branches) continue;
      pkg.entry.branches = pkg.entry.branches.filter(branch => liveBranches.has(branch));
      if (!pkg.entry.branches.length) removed.add(identity);
    }
  }
  for (const identity of removed) packages.delete(identity);
  return {packages: [...packages.keys()].sort().map(identity => packages.get(identity)!), removed: [...removed].sort()};
}
function escape(value: string) { return value.replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]!); }
function writeRepository(stage: string, packages: Package[]): RepositoryIndex {
  const index: RepositoryIndex = {apiVersion: 'protopipe.dev/v1', kind: 'ArtifactRepository', entries: Object.create(null)};
  const rows: string[] = [];
  const resourceRows: string[] = [];
  const publishedResources = new Map<string, string>();
  for (const pkg of packages) {
    (index.entries[pkg.manifest.id] ??= []).push(pkg.entry);
    const file = path.join(stage, pkg.entry.url);
    fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, pkg.bytes);
    for (const resource of pkg.entry.resources!) {
      const owner = `${pkg.manifest.id}/${pkg.manifest.version}/${resource.source}`;
      const previousOwner = publishedResources.get(resource.url);
      if (previousOwner && previousOwner !== owner) throw new Error(`CDN resource collision: ${resource.url}`);
      publishedResources.set(resource.url, owner);
      const destination = path.join(stage, resourcePath(pkg.manifest, resource.source, resource.kind));
      fs.mkdirSync(path.dirname(destination), {recursive: true});
      if (!fs.existsSync(destination)) fs.writeFileSync(destination, pkg.files.get(resource.source)!);
      resourceRows.push(`<tr><td>${escape(pkg.manifest.id)}</td><td>${escape(pkg.manifest.version)}</td><td>${resource.kind}</td><td><a href="${escape(resource.url)}">${escape(resource.source)}</a></td><td><code>${resource.sha256}</code></td></tr>`);
    }
    rows.push(`<tr><td>${escape(pkg.manifest.id)}</td><td>${escape(pkg.manifest.version)}</td><td>${pkg.manifest.level}</td><td><a href="${pkg.entry.url}">Download .tgz</a></td><td><code>${pkg.entry.digest}</code></td></tr>`);
  }
  fs.writeFileSync(path.join(stage, 'index.yaml'), stringify(index));
  fs.writeFileSync(path.join(stage, '.nojekyll'), '');
  fs.writeFileSync(path.join(stage, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Protopipe artifact repository</title><style>body{font:16px system-ui;margin:2rem;color:#172b27}table{border-collapse:collapse}td,th{text-align:left;padding:.6rem;border-bottom:1px solid #ddd}code{overflow-wrap:anywhere}main{overflow-x:auto}</style></head><body><h1>Protopipe artifact repository</h1><p>Versioned frontend component packages. <a href="index.yaml">Repository index (YAML)</a></p><main><h2>Component packages</h2><table><thead><tr><th>Component</th><th>Version</th><th>Atomic level</th><th>Artifact</th><th>SHA-256</th></tr></thead><tbody>${rows.join('')}</tbody></table><h2>Static resources (CDN)</h2><p>Direct resource URLs; this list does not prescribe a loading order.</p><table><thead><tr><th>Component</th><th>Version</th><th>Type</th><th>Resource</th><th>SHA-256</th></tr></thead><tbody>${resourceRows.join('')}</tbody></table></main></body></html>\n`);
  return index;
}
function makePubliclyReadable(directory: string) {
  // mkdtemp keeps staging private. Normalize only the completed static tree,
  // before exposing it to a different host user or deployment process.
  for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) makePubliclyReadable(file);
    else fs.chmodSync(file, 0o644);
  }
  fs.chmodSync(directory, 0o755);
}
export function generateRepository({config, output, retention = {}}: {config?: string; output: string; retention?: Retention}) {
  if (config) config = path.resolve(config);
  output = path.resolve(output);
  if (config && (config === output || config.startsWith(output + path.sep))) throw new Error('Configuration must be outside repository output');
  fs.mkdirSync(path.dirname(output), {recursive: true});
  const lock = output + '.lock';
  // An exclusive sibling directory serializes writers without altering output.
  fs.mkdirSync(lock);
  let stage: string | undefined;
  let backup: string | undefined;
  try {
    const {packages, removed} = collectPackages(config, output, retention);
    stage = fs.mkdtempSync(output + '.stage-');
    const index = writeRepository(stage, packages);
    if (retention.dryRun) return {output, index, removed};
    makePubliclyReadable(stage);
    if (fs.existsSync(output)) {
      backup = fs.mkdtempSync(output + '.backup-'); fs.rmdirSync(backup);
      fs.renameSync(output, backup);
    }
    try { fs.renameSync(stage, output); stage = undefined; }
    catch (error) {if (backup) {fs.renameSync(backup, output); backup = undefined;} throw error;}
    if (backup) {fs.rmSync(backup, {recursive: true, force: true}); backup = undefined;}
    return {output, index, removed};
  } finally {
    if (stage) fs.rmSync(stage, {recursive: true, force: true});
    fs.rmdirSync(lock);
  }
}
