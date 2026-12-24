import type { Application, Collection, ExperimentConfiguration, Revision, Selection, State, StoredRevision } from './models.ts';
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { resolveFile } from './catalog.ts';

const digest = (buffer: string | Buffer) => createHash('sha256').update(buffer).digest('hex');
const validId = (id: string) => /^[a-f0-9-]{36}$/.test(id);
const validRfaId = (id: unknown): id is string => typeof id === 'string' && /^[amotp]_[a-zA-Z0-9][a-zA-Z0-9._-]{0,100}_(?:v[1-9][0-9]*|s[a-f0-9]{12})$/.test(id);
export class Unavailable extends Error {}
export class InvalidSelection extends Error {}
function files(root: string, directory = root): StoredRevision["snapshotFiles"] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new InvalidSelection('Symlinked build output is not supported');
    return entry.isDirectory() ? files(root, full) : [{ path: path.relative(root, full).split(path.sep).join('/'), digest: digest(fs.readFileSync(full)) }];
  });
}
export class Store {
  root: string;
  constructor(root: string) { this.root = path.resolve(root); fs.mkdirSync(this.root, { recursive: true }); }
  directory(type: Collection, id: string, revision: string | number) {
    if (!['stories', 'labs'].includes(type) || !validId(id) || !Number.isInteger(Number(revision)) || Number(revision) < 1) throw new Unavailable('Unknown revision');
    return path.join(this.root, type, id, 'revisions', String(Number(revision)));
  }
  read(type: Collection, id: string, revision: string | number): StoredRevision {
    try {
      const directory = this.directory(type, id, revision);
      const record = JSON.parse(fs.readFileSync(path.join(directory, 'record.json'), 'utf8')) as StoredRevision;
      for (const file of record.snapshotFiles) {
        if (digest(fs.readFileSync(resolveFile(path.join(directory, 'artifacts'), file.path))) !== file.digest) throw new Error('Changed snapshot');
      }
      return record;
    } catch { throw new Unavailable(type === 'labs' ? 'This Lab no longer exists.' : 'This Story no longer exists.'); }
  }
  list(type: Collection): Revision[] {
    const directory = path.join(this.root, type);
    if (!fs.existsSync(directory)) return [];
    return fs.readdirSync(directory).filter(validId).flatMap(id => {
      const revDir = path.join(directory, id, 'revisions');
      if (!fs.existsSync(revDir)) return [];
      return fs.readdirSync(revDir).flatMap(revision => {
        try { return [this.public(this.read(type, id, revision))]; } catch { return []; }
      });
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  public({ snapshotFiles, ...record }: StoredRevision): Revision { return record; }
  create(type: Collection, input: Selection, applications: Application[], existingId?: string): Revision {
    const application = applications.find(item => item.id === input.applicationId);
    const component = application?.components.find(item => item.id === input.componentId);
    const stateIds = type === 'stories' ? input.stateIds : [input.stateId];
    if (typeof input.title !== 'string' || !input.title.trim() || input.title.length > 120 || !application || !component || !Array.isArray(stateIds) || !stateIds.length || stateIds.length > 20) throw new InvalidSelection('Choose a title, component and states.');
    const requested = stateIds.map(id => component.states.find(item => item.id === id));
    if (requested.some(state => !state)) throw new InvalidSelection('Unknown state.');
    const replacement = input.replacement;
    if (type === 'labs' && replacement !== undefined && (!replacement || !validRfaId(replacement.old) || !validRfaId(replacement.new) || replacement.old === replacement.new || (replacement.namespace !== undefined && (typeof replacement.namespace !== 'string' || !replacement.namespace.trim())))) {
      throw new InvalidSelection('Replacement requires distinct versioned RFA IDs and an optional namespace.');
    }
    const states = requested.filter((state): state is State => Boolean(state));
    let id: string = randomUUID(); let revision = 1;
    if (existingId) {
      if (!validId(existingId)) throw new Unavailable('Unknown revision');
      const known = this.list(type).filter(item => item.id === existingId);
      if (!known.length) throw new Unavailable('Unknown revision');
      const revisions = fs.readdirSync(path.join(this.root, type, existingId, 'revisions')).map(Number).filter(Number.isInteger);
      id = existingId; revision = Math.max(...revisions) + 1;
    }
    const directory = this.directory(type, id, revision);
    if (directory.startsWith(application.root + path.sep)) throw new InvalidSelection('Persistence must be outside the artifact source.');
    fs.mkdirSync(path.dirname(directory), { recursive: true });
    fs.mkdirSync(directory);
    try {
      fs.cpSync(application.root, path.join(directory, 'artifacts'), { recursive: true, dereference: false });
      const snapshotFiles = files(path.join(directory, 'artifacts'));
      const base = `/snapshots/${type}/${id}/${revision}/`;
      const first = states[0];
      const snapshotRoot = path.join(directory, 'artifacts');
      const artifact = JSON.parse(fs.readFileSync(resolveFile(snapshotRoot, component.artifact), 'utf8'));
      if (artifact.id !== component.id || artifact.version !== component.version) throw new InvalidSelection('Build changed during publication. Refresh the catalog.');
      const data = JSON.parse(fs.readFileSync(resolveFile(snapshotRoot, first.input), 'utf8'));
      const record: StoredRevision = { id, revision, type, title: input.title.trim(), applicationId: application.id,
        componentId: component.id, artifactVersion: component.version, createdAt: new Date().toISOString(),
        stateId: first.id, inputDigest: digest(JSON.stringify(data)), ...(replacement ? {replacement} : {}),
        previewUrl: base + first.preview,
        steps: states.map(state => ({ name: state.name, stateId: state.id, previewUrl: base + state.preview })),
        experiments: type === 'labs' ? [this.labExperiment(id, revision, component.routeScope || '*', data, replacement)] : [],
        snapshotFiles,
      };
      fs.writeFileSync(path.join(directory, 'record.json'), JSON.stringify(record, null, 2), { flag: 'wx' });
      return this.public(record);
    } catch (error) { fs.rmSync(directory, { recursive: true, force: true }); throw error; }
  }
  private labExperiment(id: string, revision: number, scope: string, data: unknown, replacement?: Selection['replacement']): ExperimentConfiguration {
    if (replacement) return {experiment_id: `lab-${id}-r${revision}`, scope: {path: scope, ...(replacement.namespace ? {namespace: replacement.namespace} : {})}, variants: [
      {id: 'control', weight: 100},
      {id: 'challenger', weight: 0, overrides: {rfa: {old: replacement.old, new: replacement.new}}},
    ]};
    return {experiment_id: `lab-${id}-r${revision}`, scope: {path: scope}, variants: [
      {id: 'selected', weight: 0, overrides: {data: {data: {type: 'static', value: data}}}},
    ]};
  }
}
