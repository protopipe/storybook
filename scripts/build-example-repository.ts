import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stringify } from 'yaml';
import { packageCockpit } from '../services/examplefrontendapplication/src/build/package.ts';
import { generateRepository } from '../services/artifact-repository/src/generate.ts';
import { identifier } from '../services/frontend-tooling/src/artifacts.ts';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const buildDir = path.join(root, 'services/artifact-repository/.build');
const maintenance = process.env.PROTOPIPE_REPOSITORY_MAINTENANCE === 'true';
const dryRun = process.env.PROTOPIPE_REPOSITORY_DRY_RUN === 'true';
const branch = process.env.PROTOPIPE_SNAPSHOT_BRANCH || undefined;

function remoteBranches(file: string): Set<string> {
  const lines = fs.readFileSync(file, 'utf8').trim().split('\n');
  const branches = lines.map(line => {
    const match = /^[a-f0-9]{40}\trefs\/heads\/([^\s]+)$/.exec(line);
    if (!match) throw new Error('Invalid or empty remote branch list');
    return match[1];
  });
  return new Set(branches);
}

function requestedRemovals() {
  return (process.env.PROTOPIPE_REMOVE_VERSIONS ?? '').trim().split(/[\s,]+/).filter(Boolean).map(identity => {
    const parts = identity.split('/');
    if (parts.length !== 2) throw new Error(`Expected artifact-id/version: ${identity}`);
    return parts.map(identifier).join('/');
  });
}

async function buildPackages() {
  const releaseVersion = process.env.PROTOPIPE_RELEASE_VERSION || undefined;
  const sourceSha = process.env.PROTOPIPE_GIT_SHA || process.env.GITHUB_SHA;
  const artifact = await packageCockpit({releaseVersion, ...(sourceSha ? {snapshotSha: sourceSha} : {})});
  const config = path.join(buildDir, 'cockpit-repository.yaml');
  fs.mkdirSync(buildDir, {recursive: true});
  fs.writeFileSync(config, stringify({apiVersion: 'protopipe.dev/v1', packages: artifact.packages.map(item => ({archive: path.relative(buildDir, item.archive)}))}));
  return config;
}

const refsFile = process.env.PROTOPIPE_BRANCH_REFS;
const liveBranches = refsFile ? remoteBranches(path.resolve(root, refsFile)) : undefined;
if (branch && !liveBranches) throw new Error('Branch publication requires remote refs');
const remove = requestedRemovals();
if (remove.length && !maintenance) throw new Error('Explicit removals require maintenance mode');
// A branch may be deleted while a push run is waiting for its turn.
const publish = !maintenance && (!branch || liveBranches!.has(branch));
const result = generateRepository({
  config: publish ? await buildPackages() : undefined,
  output: path.join(buildDir, 'public'),
  retention: {snapshotBranch: publish ? branch : undefined, liveBranches, remove, dryRun},
});
for (const identity of result.removed) console.log(`${dryRun ? 'Would remove' : 'Removed'} ${identity}`);
console.log(`${dryRun ? 'Would retain' : 'Repository contains'} ${Object.values(result.index.entries).flat().length} artifact versions`);
