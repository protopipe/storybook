export interface State { id: string; name: string; preview: string; input: string; previewUrl?: string }
export interface Component { id: string; name: string; kind: 'rfa' | 'ifa'; level: string; artifact: string; version: string; routeScope?: string; states: State[]; contracts?: string[]; contractUrls?: string[]; internalTemplates?: string[] }
export interface Application { id: string; name: string; description?: string; root: string; components: Component[] }
export type PublicApplication = Omit<Application, 'root'>;
export type Collection = 'stories' | 'labs';
export interface ComponentReplacement { old: string; new: string; namespace?: string }
export interface Selection { title: string; applicationId: string; componentId: string; stateId?: string; stateIds?: string[]; replacement?: ComponentReplacement }
export interface Step { name: string; stateId: string; previewUrl: string }
export type ExperimentVariant = {id: string; weight: number; overrides?: {data?: {data: {type: 'static'; value: unknown}}; rfa?: {old: string; new: string}}};
export interface ExperimentConfiguration { experiment_id: string; scope: {path: string; namespace?: string}; variants: [ExperimentVariant, ...ExperimentVariant[]] }
export interface Revision { id: string; revision: number; type: Collection; title: string; applicationId: string; componentId: string; artifactVersion: string; createdAt: string; stateId: string; inputDigest: string; previewUrl: string; steps: Step[]; replacement?: ComponentReplacement; experiments: ExperimentConfiguration[] }
export interface StoredRevision extends Revision { snapshotFiles: Array<{path: string; digest: string}> }
