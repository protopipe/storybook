import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Handlebars from 'handlebars';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dist = path.join(__dirname, 'dist');
const srcRoot = path.join(__dirname, 'src');
const rootIndexHtml = path.join(__dirname, 'index.html');
const partialsRoot = path.join(srcRoot, 'organisms');
const abiShimSource = path.join(srcRoot, 'abi', 'protopipe-abi.js');

// Parse CLI arguments
const args = process.argv.slice(2);
let pageName = null;
let stateName = null;
let watchMode = false;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--page' && i + 1 < args.length) {
    pageName = args[i + 1];
    i++;
  } else if (args[i] === '--state' && i + 1 < args.length) {
    stateName = args[i + 1];
    i++;
  } else if (args[i] === '--watch') {
    watchMode = true;
  }
}

function load(file) {
  return fs.readFileSync(file, { encoding: 'utf8' });
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function copyDir(source, destination) {
  if (fs.existsSync(source)) {
    ensureDir(path.dirname(destination));
    fs.cpSync(source, destination, { recursive: true });
  }
}

function copyPageAssets(pageDir, outputDir) {
  const assetRoot = path.join(pageDir, 'assets');
  if (fs.existsSync(assetRoot)) {
    copyDir(assetRoot, path.join(outputDir, 'assets'));
  }
}

function copyAbiShim(outputDir) {
  if (fs.existsSync(abiShimSource)) {
    copyDir(abiShimSource, path.join(outputDir, 'assets', path.basename(abiShimSource)));
  }
}

function compilePartialAsset(sourceHbs, partialName, outputAssetPath) {
  const source = load(sourceHbs);
  const precompiled = Handlebars.precompile(source, { noEscape: true });
  const wrapper = `window.protopipeAbi = window.protopipeAbi || {partials:{},templates:{},registerPartial:function(name,fn,opts){opts=opts||{};if(!this.partials[name]||opts.overwrite){this.partials[name]=fn;}},registerTemplate:function(name,fn){this.templates[name]=fn;},renderTemplate:function(name,context){if(!this.templates[name]){throw new Error('Template not found: '+name);}return this.templates[name](context);}}; (function(){if(!window.Handlebars||!window.Handlebars.template){throw new Error('Handlebars runtime is required');} var templateSpec = ${precompiled}; var templateFn = window.Handlebars.template(templateSpec); window.protopipeAbi.registerPartial('${partialName}', templateFn, {overwrite:true});})();`;
  ensureDir(path.dirname(outputAssetPath));
  fs.writeFileSync(outputAssetPath, wrapper, 'utf8');
}

function compilePageAsset(pageTemplate, pageName, outputAssetPath) {
  const source = load(pageTemplate);
  const precompiled = Handlebars.precompile(source, { noEscape: true });
  const wrapper = `window.protopipeAbi = window.protopipeAbi || {partials:{},templates:{},registerPartial:function(name,fn,opts){opts=opts||{};if(!this.partials[name]||opts.overwrite){this.partials[name]=fn; if(window.Handlebars&&window.Handlebars.partials){window.Handlebars.partials[name]=fn;}}},registerTemplate:function(name,fn){this.templates[name]=fn;},renderTemplate:function(name,context){if(!this.templates[name]){throw new Error('Template not found: '+name);}return this.templates[name](context);}}; (function(){if(!window.Handlebars||!window.Handlebars.template){throw new Error('Handlebars runtime is required');} var templateSpec = ${precompiled}; var templateFn = window.Handlebars.template(templateSpec); window.protopipeAbi.registerTemplate('${pageName}', templateFn);})();`;
  ensureDir(path.dirname(outputAssetPath));
  fs.writeFileSync(outputAssetPath, wrapper, 'utf8');
}

function copyCompiledAssets(outputDir, pageName) {
  const scripts = [];
  const abiPath = path.join(outputDir, 'assets', path.basename(abiShimSource));
  copyAbiShim(outputDir);
  scripts.push(`./assets/${path.basename(abiShimSource)}`);

  if (fs.existsSync(partialsRoot)) {
    function walk(dir) {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const ent of entries) {
        const p = path.join(dir, ent.name);
        if (ent.isDirectory()) {
          walk(p);
        } else if (ent.isFile() && p.endsWith('index.hbs')) {
          const rel = path.relative(partialsRoot, path.dirname(p));
          const assetRelPath = path.posix.join('organisms', rel, 'partial.js');
          const assetOutputPath = path.join(outputDir, 'assets', assetRelPath);
          const pageOverride = path.join(srcRoot, 'pages', pageName, 'assets', assetRelPath);

          if (fs.existsSync(pageOverride)) {
            copyDir(pageOverride, assetOutputPath);
          } else {
            compilePartialAsset(p, path.posix.join('organisms', rel), assetOutputPath);
          }

          scripts.push(`./assets/${assetRelPath}`);
        }
      }
    }

    walk(partialsRoot);
  }

  const pageTemplate = path.join(srcRoot, 'pages', pageName, 'index.hbs');
  if (fs.existsSync(pageTemplate)) {
    const pageAssetRel = `${pageName}.js`;
    const pageAssetPath = path.join(outputDir, 'assets', pageAssetRel);
    compilePageAsset(pageTemplate, pageName, pageAssetPath);
    scripts.push(`./assets/${pageAssetRel}`);
  }

  return scripts;
}

function getPages() {
  const pagesDir = path.join(srcRoot, 'pages');
  if (!fs.existsSync(pagesDir)) return [];
  return fs.readdirSync(pagesDir, { withFileTypes: true })
    .filter(ent => ent.isDirectory())
    .map(ent => ent.name);
}

function getPageStates(pageDir) {
  const dataDir = path.join(pageDir, 'data');
  if (!fs.existsSync(dataDir)) return ['default'];
  const states = fs.readdirSync(dataDir)
    .filter(name => name.endsWith('.json'))
    .map(name => path.basename(name, '.json'));
  if (!states.includes('default')) states.unshift('default');
  return [...new Set(states)].sort((a, b) => {
    if (a === 'default') return -1;
    if (b === 'default') return 1;
    return a.localeCompare(b);
  });
}

function isPlainObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}

function deepMerge(target, source) {
  const result = { ...target };
  for (const key of Object.keys(source)) {
    if (isPlainObject(source[key]) && isPlainObject(result[key])) {
      result[key] = deepMerge(result[key], source[key]);
    } else {
      result[key] = source[key];
    }
  }
  return result;
}

function resolveMockData(raw) {
  if (raw && Array.isArray(raw.variants)) {
    return raw.variants.find(v => v.default) || raw.variants[0] || {};
  }
  return raw || {};
}

Handlebars.registerHelper('json', function (context) {
  return JSON.stringify(context || {}, null, 2);
});

Handlebars.registerHelper('coalesce', function (...args) {
  args.pop();
  for (const a of args) if (a !== undefined && a !== null) return a;
  return '';
});

Handlebars.registerHelper('merge', function (base, override) {
  if (!isPlainObject(base) && !Array.isArray(base)) return override || base;
  if (!isPlainObject(override) && !Array.isArray(override)) return base;
  if (Array.isArray(base) || Array.isArray(override)) {
    return override ?? base;
  }
  return deepMerge(base, override || {});
});

function registerPartialsAndMocks(partialMockData) {
  const partialMocks = {};

  if (!fs.existsSync(partialsRoot)) return partialMocks;

  function walk(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(p);
      } else if (ent.isFile() && p.endsWith('.hbs')) {
        // Compute partial name based on path structure: <type>/<name>/<version>/index.hbs
        const rel = path.relative(partialsRoot, p);
        const parts = rel.split(path.sep).slice(0, -1); // Remove filename
        const partialName = path.posix.join('organisms', ...parts);

        const source = fs.readFileSync(p, 'utf8');
        Handlebars.registerPartial(partialName, source);

        // Check if we have mockdata for this partial in the page data
        if (partialMockData && partialMockData[partialName] !== undefined) {
          partialMocks[partialName] = partialMockData[partialName];
        }
      }
    }
  }

  walk(partialsRoot);
  return partialMocks;
}

function renderPage(pageName, stateName) {
  const pageDir = path.join(srcRoot, 'pages', pageName);
  const pageTemplate = path.join(pageDir, 'index.hbs');

  if (pageName === 'cockpit' && fs.existsSync(rootIndexHtml)) {
    ensureDir(dist);
    const outputDir = path.join(dist, pageName);
    ensureDir(outputDir);
    copyPageAssets(pageDir, outputDir);
    const partialScripts = copyCompiledAssets(outputDir, pageName);
    const outputFilename = stateName ? `${stateName}.html` : 'default.html';
    const outputPath = path.join(outputDir, outputFilename);
    const original = load(rootIndexHtml);
    const injected = original.replace('</body>', `${partialScripts.map(src => `<script src="${src}"></script>`).join('')}
</body>`);
    fs.writeFileSync(outputPath, injected, 'utf8');
    console.log(`Copied root index.html to ${path.join(pageName, outputFilename)} with assets`);
    return;
  }

  if (!fs.existsSync(pageTemplate)) {
    throw new Error(`Page template not found: ${pageTemplate}`);
  }

  const templateSource = load(pageTemplate);

  // Load page data: base + state override
  const dataDir = path.join(pageDir, 'data');
  let pageData = {};

  const defaultDataFile = path.join(dataDir, 'default.json');
  if (fs.existsSync(defaultDataFile)) {
    try {
      pageData = JSON.parse(load(defaultDataFile));
    } catch (e) {
      console.warn('Failed to parse', defaultDataFile, e.message);
    }
  }

  if (stateName) {
    const stateDataFile = path.join(dataDir, `${stateName}.json`);
    if (fs.existsSync(stateDataFile)) {
      try {
        const stateData = JSON.parse(load(stateDataFile));
        pageData = deepMerge(pageData, stateData);
      } catch (e) {
        console.warn('Failed to parse', stateDataFile, e.message);
      }
    }
  }

  if (!pageData.state) {
    pageData.state = {};
  }
  pageData.state.pageName = pageName;
  pageData.state.stateName = stateName || 'default';

  const partialMockData = pageData.partials || {};
  const partialMocks = registerPartialsAndMocks(partialMockData);
  pageData.partials = partialMocks;

  const template = Handlebars.compile(templateSource);
  const html = template(pageData);

  ensureDir(dist);
  const outputDir = path.join(dist, pageName);
  ensureDir(outputDir);
  copyPageAssets(pageDir, outputDir);
  const partialScripts = copyCompiledAssets(outputDir, pageName);
  pageData.partialScripts = partialScripts;

  const outputFilename = stateName ? `${stateName}.html` : 'default.html';
  const outputPath = path.join(outputDir, outputFilename);
  fs.writeFileSync(outputPath, html, 'utf8');
  console.log(`Rendered ${path.join(pageName, outputFilename)} from ${pageTemplate}`);
}

function render() {
  const pages = pageName ? [pageName] : getPages();
  if (pageName && !pages.includes(pageName)) {
    throw new Error(`Page not found: ${pageName}`);
  }

  for (const page of pages) {
    const pageDir = path.join(srcRoot, 'pages', page);
    const states = stateName ? [stateName] : getPageStates(pageDir);
    for (const state of states) {
      renderPage(page, state);
    }
  }
}

if (watchMode) {
  render();
  const watcher = fs.watch(__dirname, { recursive: true }, (eventType, filename) => {
    if (!filename) return;
    if (filename.endsWith('.hbs') || filename.endsWith('.json')) {
      console.log('Change detected:', filename);
      try {
        render();
      } catch (e) {
        console.error('Render error:', e.message);
      }
    }
  });
  console.log(`Watching for changes (page=${pageName}, state=${stateName || 'default'})...`);
  process.on('SIGINT', () => watcher.close());
} else {
  render();
}
