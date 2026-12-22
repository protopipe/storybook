export interface State { id: string; name: string; preview: string; input: string; previewUrl?: string }
export interface Component { id: string; name: string; kind: 'rfa' | 'ifa'; level: string; artifact: string; version: string; routeScope?: string; states: State[]; contracts?: string[]; contractUrls?: string[]; internalTemplates?: string[] }
export interface Application { id: string; name: string; description?: string; root: string; components: Component[] }
export type PublicApplication = Omit<Application, 'root'>;
export type Collection = 'stories' | 'labs';
export interface Selection { title: string; applicationId: string; componentId: string; stateId?: string; stateIds?: string[] }
export interface Step { name: string; stateId: string; previewUrl: string }
export interface Revision { id: string; revision: number; type: Collection; title: string; applicationId: string; componentId: string; artifactVersion: string; createdAt: string; stateId: string; inputDigest: string; previewUrl: string; steps: Step[]; experiments: Array<{experiment_id: string; scope: {path: string}; variants: Array<{id: string; weight: number; overrides: {data: {data: {type: 'static'; value: unknown}}}}>}> }
export interface StoredRevision extends Revision { snapshotFiles: Array<{path: string; digest: string}> }
