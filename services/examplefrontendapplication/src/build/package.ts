import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, root } from './cockpit.ts';
import { packageArtifact, type FileKind } from '@protopipe/frontend-tooling/artifacts';

export function packageCockpit({output = path.join(root, '.build/packages')} = {}) {
  fs.mkdirSync(output, {recursive: true});
  const directory = fs.mkdtempSync(path.join(output, 'cockpit-'));
  try {
    build({output: path.join(directory, 'runtime')});
    fs.cpSync(path.join(root, 'src'), path.join(directory, 'sources'), {recursive: true});
    fs.cpSync(path.join(root, 'contracts'), path.join(directory, 'contracts'), {recursive: true});
    const template = fs.readFileSync(path.join(root, 'src/pages/cockpit/index.hbs'), 'utf8');
    const css = template.match(/<style>([\s\S]*?)<\/style>/)?.[1];
    if (!css) throw new Error('Cockpit stylesheet is missing');
    fs.mkdirSync(path.join(directory, 'css/pages/cockpit'), {recursive: true});
    fs.writeFileSync(path.join(directory, 'css/pages/cockpit/style.css'), css);
    const files: Array<{path: string; kind: FileKind}> = [];
    function collect(relative = '') {
      for (const entry of fs.readdirSync(path.join(directory, relative), {withFileTypes: true})) {
        const file = relative ? `${relative}/${entry.name}` : entry.name;
        if (entry.isDirectory()) collect(file);
        else {
          const kind: FileKind = file.endsWith('.css') ? 'css' : file.endsWith('.js') ? 'javascript' : file.endsWith('.ts') ? 'typescript' : file.endsWith('.hbs') ? 'template' : /\.(svg|png|jpg|webp)$/.test(file) ? 'image' : file.includes('contracts/') ? 'contract' : file.includes('/mocks/') || file.includes('/data/') ? 'stubdata' : file.endsWith('.html') ? 'preview' : 'metadata';
          files.push({path: file, kind});
        }
      }
    }
    collect();
    return packageArtifact({directory, output, id: 'p_cockpit_v1', level: 'page', main: 'runtime/cockpit/cockpit.rfa.json', embeddedStyles: true, files});
  } catch (error) {
    fs.rmSync(directory, {recursive: true, force: true});
    throw error;
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(packageCockpit({output: process.argv[2] ? path.resolve(process.argv[2]) : undefined}).archive);
}
