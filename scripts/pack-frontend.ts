import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.argv[2] || join(root, '.build/npm'));
mkdirSync(output, { recursive: true });

for (const name of ['frontend-tooling', 'frontend-runtime']) {
  const workspace = join(root, 'services', name);
  const stage = join(output, name);
  rmSync(stage, { recursive: true, force: true });
  mkdirSync(stage, { recursive: true });

  const manifest = JSON.parse(readFileSync(join(workspace, 'package.json'), 'utf8'));
  const entries = Object.entries<string>(manifest.exports);
  execFileSync(process.execPath, [
    join(root, 'node_modules/typescript/bin/tsc'),
    '--target', 'ES2022', '--module', 'NodeNext', '--strict', '--skipLibCheck',
    '--declaration', '--rewriteRelativeImportExtensions',
    '--rootDir', join(workspace, 'src'), '--outDir', join(stage, 'dist'),
    ...entries.map(([, file]) => join(workspace, file)),
  ], { cwd: root, stdio: 'inherit' });

  delete manifest.private;
  manifest.name = `@protopipeio/${name}`;
  manifest.engines = { node: '>=24' };
  manifest.license = 'GPL-3.0-only';
  manifest.repository = {
    type: 'git', url: 'git+https://github.com/protopipe/storybook.git',
    directory: `services/${name}`,
  };
  manifest.exports = Object.fromEntries(entries.map(([key, file]) => {
    const stem = file.replace('./src/', './dist/').replace(/\.ts$/, '');
    return [key, { types: `${stem}.d.ts`, import: `${stem}.js` }];
  }));
  copyFileSync(join(root, 'LICENSE'), join(stage, 'LICENSE'));
  if (name === 'frontend-runtime') {
    // The browser endpoint transpiles the same maintained runtime source.
    mkdirSync(join(stage, 'src'));
    copyFileSync(join(workspace, 'src/index.ts'), join(stage, 'src/index.ts'));
  }
  writeFileSync(join(stage, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
  execFileSync('npm', ['pack', stage, '--pack-destination', output], { stdio: 'inherit' });
}
