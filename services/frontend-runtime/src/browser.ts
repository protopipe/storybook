import fs from 'node:fs';
import ts from 'typescript';
import {fileURLToPath} from 'node:url';

export function browserAdapter() {
  const file = fileURLToPath(new URL('../src/index.ts', import.meta.url));
  const {outputText} = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
  });
  return `(function(exports){
${outputText}
window.protopipeAbi ??= exports.createBrowserAbi();
})({});
`;
}

