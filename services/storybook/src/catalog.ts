import type { Application, Component } from './models.ts';
import fs from 'node:fs';
import path from 'node:path';

export function resolveFile(root: string, relative: string) {
  const base = fs.realpathSync(root);
  const file = fs.realpathSync(path.resolve(base, relative));
  if (!file.startsWith(base + path.sep) || !fs.statSync(file).isFile()) throw new Error('File is outside artifact root');
  return file;
}
export function discover(sources: string[]): Application[] {
  const applications = sources.map(root => {
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'catalog.manifest.json'), 'utf8')) as { schemaVersion: number; application: Omit<Application, 'root' | 'components'>; components: Component[] };
    if (manifest.schemaVersion !== 1 || !/^[a-z0-9-]+$/.test(manifest.application?.id) || !manifest.application.name || !Array.isArray(manifest.components)) throw new Error('Invalid artifact manifest');
    const componentIds = new Set();
    for (const component of manifest.components) {
      if (componentIds.has(component.id) || !component.id || !['rfa', 'ifa'].includes(component.kind) || !Array.isArray(component.states) || !component.states.length) throw new Error('Invalid or duplicate component');
      componentIds.add(component.id);
      resolveFile(root, component.artifact);
      const stateIds = new Set();
      for (const state of component.states) {
        if (!state.id || stateIds.has(state.id)) throw new Error('Invalid or duplicate state');
        stateIds.add(state.id);
        resolveFile(root, state.preview); resolveFile(root, state.input);
      }
      for (const contract of component.contracts || []) resolveFile(root, contract);
    }
    return { ...manifest.application, components: manifest.components, root: path.resolve(root) };
  });
  if (new Set(applications.map(item => item.id)).size !== applications.length) throw new Error('Duplicate application identity');
  return applications;
}
export function publicCatalog(applications: Application[]) {
  return { applications: applications.map(({ root, ...application }) => ({ ...application,
    components: application.components.map(component => ({ ...component,
      states: component.states.map(state => ({ ...state, previewUrl: `/artifacts/${application.id}/${state.preview}` })),
      contractUrls: (component.contracts || []).map(file => `/artifacts/${application.id}/${file}`),
    })),
  })) };
}
