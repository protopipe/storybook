import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { build, compileCockpitTree, componentIds, root } from './cockpit.ts';
import { packageArtifact, type FileKind } from '@protopipe/frontend-tooling/artifacts';

export function packageCockpit({output = path.join(root, '.build/packages'), releaseVersion, snapshotSha = process.env.PROTOPIPE_GIT_SHA || process.env.GITHUB_SHA || readGitSha()} : {output?: string; releaseVersion?: string; snapshotSha?: string} = {}) {
  if (releaseVersion === '') releaseVersion = undefined;
  if (releaseVersion !== undefined && !/^[1-9][0-9]*$/.test(releaseVersion)) throw new Error('Release version must be a positive integer');
  if (!releaseVersion && !/^[a-f0-9]{40}$/i.test(snapshotSha)) throw new Error('Snapshot version requires a full Git SHA');
  fs.mkdirSync(output, {recursive: true});
  const snapshotId = snapshotSha.slice(0, 12).toLowerCase();
  const idVersion = releaseVersion ? `v${releaseVersion}` : `s${snapshotId}`;
  const tree = compileCockpitTree(idVersion);
  const packages = [];
  for (const [id, source] of tree) {
      const directory = fs.mkdtempSync(path.join(output, `${id}-`));
      const levels = { p: 'page', o: 'organism', m: 'molecule', a: 'atom' } as const;
      const level = levels[id[0] as keyof typeof levels];
      if (!level) throw new Error(`Unknown component level for ${id}`);
      const baseId = id.replace(/_(?:v[0-9]+|s[a-f0-9]{12})$/, '_v1');
      const sourceId = Object.entries(componentIds).find(([, componentId]) => componentId === baseId)?.[0];
      if (!sourceId) throw new Error(`No component source is declared for ${id}`);
      const main = 'component.rfa.json';
      const versionedId = id;
      fs.writeFileSync(path.join(directory, main), JSON.stringify({id: versionedId, version: idVersion, source}, null, 2) + '\n');
      const files: Array<{path: string; kind: FileKind}> = [{path: main, kind: 'metadata'}];
      const sourceDirectory = path.join(root, 'src', sourceId);
      if (level === 'page') {
        fs.cpSync(path.join(root, 'contracts'), path.join(directory, 'contracts'), {recursive: true});
        files.push({path: 'contracts/cockpit-page.schema.json', kind: 'contract'});
        const template = fs.readFileSync(path.join(root, 'src/pages/cockpit/index.hbs'), 'utf8');
        const css = template.match(/<style>([\s\S]*?)<\/style>/)?.[1];
        if (!css) throw new Error('Cockpit stylesheet is missing');
        fs.mkdirSync(path.join(directory, 'css'), {recursive: true});
        fs.writeFileSync(path.join(directory, 'css', `${id}.css`), css);
        files.push({path: `css/${id}.css`, kind: 'css'});
        const imageDirectory = path.join(root, 'src/pages/cockpit/assets');
        fs.cpSync(imageDirectory, path.join(directory, 'images'), {recursive: true});
        for (const asset of fs.readdirSync(imageDirectory)) files.push({path: `images/${asset}`, kind: 'image'});
      } else {
        for (const childFile of fs.readdirSync(sourceDirectory)) {
          const sourceFile = path.join(sourceDirectory, childFile);
          if (fs.statSync(sourceFile).isFile() && /\.(hbs|tsx)$/.test(childFile)) {
            fs.copyFileSync(sourceFile, path.join(directory, childFile));
            files.push({path: childFile, kind: childFile.endsWith('.tsx') ? 'typescript' : 'template'});
          }
        }
      }
      const provenancePath = 'provenance.json';
      fs.writeFileSync(path.join(directory, provenancePath), JSON.stringify({repository: 'protopipe/storybook', commit: snapshotSha.toLowerCase()}, null, 2) + '\n');
      files.push({path: provenancePath, kind: 'metadata'});
      packages.push(packageArtifact({directory, output, id: versionedId, version: idVersion, level, main, embeddedStyles: level === 'page', cdnLayout: 'component-id', files}));
  }
  return {...packages.find(item => item.manifest.level === 'page')!, packages};
}
function readGitSha() {
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim();
  if (execFileSync('git', ['status', '--porcelain'], {cwd: root, encoding: 'utf8'}).trim()) throw new Error('Snapshot builds require a clean Git worktree');
  return sha;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = packageCockpit({output: process.argv[2] ? path.resolve(process.argv[2]) : undefined, releaseVersion: process.env.PROTOPIPE_RELEASE_VERSION || undefined});
  for (const artifact of result.packages) console.log(artifact.archive);
}
