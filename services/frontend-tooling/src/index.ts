import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import Handlebars from 'handlebars';
const require = createRequire(import.meta.url);

// Trusted build input only. This packages templates, not arbitrary remote code.
export function compileRfa({ sourceRoot, pageTemplate, dataBinding = 'data' }: { sourceRoot: string; pageTemplate: string; dataBinding?: string }) {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(dataBinding)) throw new Error('Invalid context data binding');
  const runtime = fs.readFileSync(path.join(path.dirname(require.resolve('handlebars/package.json')), 'dist/handlebars.runtime.js'), 'utf8');
  const partials: string[] = [];
  function walk(directory: string) {
    if (!fs.existsSync(directory)) return;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.name === 'index.hbs') {
        const name = path.relative(sourceRoot, path.dirname(file)).split(path.sep).join('/');
        partials.push(`h.registerPartial(${JSON.stringify(name)},h.template(${Handlebars.precompile(fs.readFileSync(file, 'utf8'))}));`);
      }
    }
  }
  for (const category of ['atoms', 'molecules', 'organisms', 'templates']) walk(path.join(sourceRoot, category));
  const template = Handlebars.precompile(fs.readFileSync(pageTemplate, 'utf8'));
  return `(function(){\nvar module={exports:{}};var exports=module.exports;\n${runtime}\nconst h=module.exports.create();\n${partials.join('\n')}\nconst template=h.template(${template});\nreturn function(context,partials){return template(context[${JSON.stringify(dataBinding)}]);};\n})()`;
}
