import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import * as tar from 'tar';
import { gunzipSync } from 'node:zlib';

export interface DesignDeclaration {
  name: string;
  path: string;
}

export function designName(source: string): string {
  const header = source.split(/\r?\n/).find(line => line.trim());
  const name = header && /^Design +of +"([^"]+)"$/i.exec(header.trimEnd())?.[1];
  if (!name || /\s/.test(name)) throw new Error('Expected Design of "CLASS" in component design contract');
  return name;
}

export const fileKinds = ['css', 'javascript', 'typescript', 'image', 'font', 'media', 'template', 'contract', 'stubdata', 'preview', 'metadata'] as const;
export type FileKind = typeof fileKinds[number];
export interface ArtifactFile { path: string; kind: FileKind; sha256: string }
export interface ArtifactManifest {
  schemaVersion: 1; id: string; version: string; kind: 'rfa';
  level: 'atom' | 'molecule' | 'organism' | 'template' | 'page'; cdnLayout?: 'component-id';
  design?: DesignDeclaration;
  main: string; files: ArtifactFile[]; embeddedStyles?: boolean;
}
export const digest = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
export function safePath(value: string): string {
  if (typeof value !== 'string' || !value || value.includes('\\') || value.includes('\0') || value.split('/').some(part => !part || part === '.' || part === '..') || path.posix.isAbsolute(value)) {
    throw new Error(`Unsafe artifact path: ${value}`);
  }
  return value;
}
export function identifier(value: string): string {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(value)) throw new Error(`Invalid artifact identity/version: ${value}`);
  return value;
}
function regularFile(directory: string, relative: string): Buffer {
  const parts = safePath(relative).split('/');
  let current = directory;
  for (const [index, part] of parts.entries()) {
    current = path.join(current, part);
    const stat = fs.lstatSync(current);
    if (stat.isSymbolicLink() || (index === parts.length - 1 ? !stat.isFile() : !stat.isDirectory())) throw new Error(`Not a regular artifact path: ${relative}`);
  }
  return fs.readFileSync(current);
}
export function parseManifest(data: Buffer | string): ArtifactManifest {
  const m = JSON.parse(data.toString()) as ArtifactManifest;
  if (m.schemaVersion !== 1 || m.kind !== 'rfa' || !['atom', 'molecule', 'organism', 'template', 'page'].includes(m.level) || !Array.isArray(m.files) || !m.files.length) throw new Error('Invalid artifact manifest');
  identifier(m.id); identifier(m.version); safePath(m.main);
  if (m.cdnLayout !== undefined && m.cdnLayout !== 'component-id') throw new Error('Invalid CDN layout');
  const paths = new Set<string>();
  for (const file of m.files) {
    safePath(file.path);
    if (file.path === 'artifact.manifest.json' || paths.has(file.path) || !fileKinds.includes(file.kind) || !/^[a-f0-9]{64}$/.test(file.sha256)) throw new Error(`Invalid artifact file: ${file.path}`);
    paths.add(file.path);
  }
  if (m.design !== undefined) {
    const declaration = m.design;
    if (!declaration || typeof declaration.name !== 'string' || !declaration.name ||
      !m.files.some(file => file.kind === 'contract' && file.path === declaration.path))
      throw new Error('Invalid artifact design declaration');
  } else if (paths.has('index.design')) throw new Error('Missing artifact design declaration');
  if (!paths.has(m.main)) throw new Error(`Missing main entry: ${m.main}`);
  return m;
}
function verifyFiles(manifest: ArtifactManifest, read: (file: string) => Buffer) {
  for (const file of manifest.files) {
    const content = read(file.path);
    if (manifest.design?.path === file.path &&
      designName(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(content)) !== manifest.design.name)
      throw new Error(`Design name does not match declaration for ${manifest.id}`);
    if (digest(content) !== file.sha256) throw new Error(`Artifact checksum mismatch: ${file.path}`);
  }
}
export function validateArtifactDirectory(directory: string): ArtifactManifest {
  const manifest = parseManifest(regularFile(directory, 'artifact.manifest.json'));
  verifyFiles(manifest, file => regularFile(directory, file));
  return manifest;
}
export function packageArtifact(options: {design?: DesignDeclaration; directory: string; output: string; id: string; version?: string; level: ArtifactManifest['level']; main: string; embeddedStyles?: boolean; cdnLayout?: 'component-id'; files: Array<{path: string; kind: FileKind}>}) {
  identifier(options.id);
  const files = [...options.files].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0).map(file => ({ ...file, sha256: digest(regularFile(options.directory, file.path)) }));
  const definition = {schemaVersion: 1 as const, id: options.id, kind: 'rfa' as const, level: options.level, main: options.main, ...(options.design ? { design: options.design } : {}), ...(options.embeddedStyles ? {embeddedStyles: true} : {}), ...(options.cdnLayout ? {cdnLayout: options.cdnLayout} : {}), files};
  const manifest: ArtifactManifest = {...definition, version: options.version ?? digest(JSON.stringify(definition))};
  parseManifest(JSON.stringify(manifest));
  if (manifest.design) verifyFiles(manifest, file => regularFile(options.directory, file));
  fs.writeFileSync(path.join(options.directory, 'artifact.manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  fs.mkdirSync(options.output, {recursive: true});
  const archive = path.join(options.output, `${manifest.id}-${manifest.version}.tgz`);
  tar.create({cwd: options.directory, file: archive, sync: true, gzip: true, portable: true, mtime: new Date(0), noDirRecurse: true,
    onWriteEntry(entry) { if (entry.stat) entry.stat.mode = 0o100644; },
  }, ['artifact.manifest.json', ...files.map(file => file.path)]);
  return {archive, manifest, directory: options.directory};
}

// Inspect only: do not extract or execute any archive member.
export function readArtifact(archive: string | Buffer): {manifest: ArtifactManifest; files: ReadonlyMap<string, Buffer>} {
  if ((typeof archive === 'string' ? fs.statSync(archive).size : archive.length) > 64 * 1024 * 1024) throw new Error('Artifact archive exceeds 64 MiB');
  const content = new Map<string, Buffer>();
  let total = 0;
  const compressed = typeof archive === 'string' ? fs.readFileSync(archive) : archive;
  if (compressed.length > 64 * 1024 * 1024) throw new Error('Artifact archive exceeds 64 MiB');
  const unpacked = gunzipSync(compressed, {maxOutputLength: 128 * 1024 * 1024});
  const parser = new tar.Parser({strict: true, onReadEntry(entry) {
    safePath(entry.path);
      if (entry.type !== 'File' || content.has(entry.path) || entry.size > 32 * 1024 * 1024 || total + entry.size > 128 * 1024 * 1024 || content.size >= 10000) throw new Error(`Invalid artifact member: ${entry.path}`);
      total += entry.size;
      const chunks: Buffer[] = [];
      content.set(entry.path, Buffer.alloc(0));
      entry.on('data', chunk => chunks.push(Buffer.from(chunk)));
      entry.on('end', () => content.set(entry.path, Buffer.concat(chunks)));
  }});
  parser.end(unpacked);
  const read = (file: string) => {
    const bytes = content.get(file);
    if (!bytes) throw new Error(`Missing artifact file: ${file}`);
    return bytes;
  };
  const manifest = parseManifest(read('artifact.manifest.json'));
  if (content.size !== manifest.files.length + 1) throw new Error('Unlisted artifact members');
  verifyFiles(manifest, read);
  return {manifest, files: content};
}

export function inspectArtifact(archive: string | Buffer): ArtifactManifest {
  return readArtifact(archive).manifest;
}
