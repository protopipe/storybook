import fs from 'node:fs';
import path from 'node:path';
import { compileTsx } from './tsx.ts';
import Handlebars from 'handlebars';

export interface CompileOptions {
  sourceRoot: string;
  pageTemplate: string;
  pageSource?: string;
  dataBinding?: string;
}
type Node = {
  type: string;
  original?: string;
  parts?: string[];
  data?: boolean;
  depth?: number;
  value?: unknown;
  path?: Node;
  name?: Node;
  params?: Node[];
  hash?: { pairs: unknown[] };
  program?: { body: Node[]; blockParams?: string[] };
  inverse?: { body: Node[] };
  body?: Node[];
  blockParams?: string[];
  escaped?: boolean;
  indent?: string;
  loc?: { start: { line: number; column: number } };
};
const quote = JSON.stringify;

/** Compile only the deliberately supported template language; no template engine ships. */
function compile(file: string, binding: string, include: (name: string) => string, text = fs.readFileSync(file, 'utf8')): string {
  const fail = (node: Node, reason: string): never => {
    throw new Error(
      `${file}:${node.loc?.start.line ?? 1}:${node.loc?.start.column ?? 0}: Unsupported template syntax: ${reason}`,
    );
  };
  function value(node: Node, data: string, index: string): string {
    if (node.type === 'StringLiteral' || node.type === 'NumberLiteral' || node.type === 'BooleanLiteral')
      return quote(node.value);
    if (node.type !== 'PathExpression' || node.depth || (node.data && node.original !== '@index'))
      return fail(node, 'expression');
    if (node.original === '@index') return index;
    const parts = node.parts ?? [];
    if (parts.some((part) => ['__proto__', 'prototype', 'constructor'].includes(part)))
      return fail(node, 'unsafe path');
    return `get(${data},${quote(parts)})`;
  }
  function body(nodes: Node[], data: string, loopDepth = 0): string {
    const index = loopDepth ? 'key' : 'context.rfaIndex';
    return nodes
      .map((node) => {
        if (node.type === 'ContentStatement') return `out+=${quote(node.value)};`;
        if (node.type === 'CommentStatement') return '';
        if (node.type === 'MustacheStatement') {
          if (node.params?.length || node.hash?.pairs.length) return fail(node, 'helper');
          if (node.escaped === false) return fail(node, 'unescaped interpolation');
          return `out+=esc(${value(node.path!, data, index)});`;
        }
        if (node.type === 'PartialStatement') {
          if (loopDepth > 1) return fail(node, 'include in nested loop has no unique instance index');
          if (
            node.name?.type !== 'StringLiteral' ||
            (node.params?.length ?? 0) > 1 ||
            node.hash?.pairs.length
          )
            return fail(node, 'include must have a static quoted name and optional context');
          const name = String(node.name.value);
          const targetId = include(name);
          const selected = node.params?.[0] ? value(node.params[0], data, index) : data;
          // An inherited @index is available for display, but only a local loop
          // creates an indexed inclusion in this component's namespace.
          const instance = loopDepth ? index : 'undefined';
          return `{const rendered=partials.include(${quote(targetId)},{...context,${quote(binding)}:${selected},rfaIndex:${index}},${instance});out+=indent(str(rendered),${quote(node.indent ?? '')});}`;
        }
        if (node.type === 'BlockStatement') {
          if (node.params?.length !== 1 || node.hash?.pairs.length || node.program?.blockParams?.length)
            return fail(node, 'block arguments');
          const selected = value(node.params[0], data, index);
          if (node.path?.original === 'if')
            return `if(truth(${selected})){${body(node.program?.body ?? [], data, loopDepth)}}else{${body(node.inverse?.body ?? [], data, loopDepth)}}`;
          if (node.path?.original === 'each')
            return `{const entries=list(${selected});if(!entries.length){${body(node.inverse?.body ?? [], data, loopDepth)}}for(const [key,item] of entries){${body(node.program?.body ?? [], 'item', loopDepth + 1)}}}`;
          return fail(node, 'block helper');
        }
        return fail(node, node.type);
      })
      .join('\n');
  }
  const code = file.endsWith('.tsx')
    ? compileTsx(file, text, binding, include)
    : body((Handlebars.parse(text) as unknown as Node).body ?? [], `context[${quote(binding)}]`);
  return `(function(context,partials){
const get=(obj,parts)=>{for(const part of parts){if(obj==null||!Object.prototype.hasOwnProperty.call(Object(obj),part))return undefined;obj=obj[part];}return obj;};
const str=v=>v==null?'':String(v);
const esc=v=>str(v).replace(/[&<>"'\x60=]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#x27;','\x60':'&#x60;','=':'&#x3D;'}[c]));
const truth=v=>!!v&&(!Array.isArray(v)||v.length>0);
const list=v=>Array.isArray(v)?Array.from(v,(item,key)=>[key,item]):v&&typeof v==='object'?Object.values(v).map((item,key)=>[key,item]):[];
const indent=(text,prefix)=>prefix?text.split('\\n').map((line,i,lines)=>i===lines.length-1&&!line?'':prefix+line).join('\\n'):text;
let out='';${code}\nreturn out;})`;
}
function bindingFor(options: CompileOptions): string {
  const binding = options.dataBinding ?? 'data';
  if (['namespace', 'rfaIndex', '__proto__'].includes(binding) || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(binding))
    throw new Error('Invalid context data binding');
  return binding;
}
export function compileRfaTree(options: CompileOptions & { id: string; artifactId?: (sourceId: string) => string }): Map<string, string> {
  if (!options.id) throw new Error('Root artifact id is required');
  const binding = bindingFor(options);
  const result = new Map<string, string>();
  const active = new Set<string>();
  const sourcesByArtifactId = new Map<string, string>();
  const root = path.resolve(options.sourceRoot);
  const artifactId = options.artifactId ?? ((sourceId: string) => sourceId);
  function visit(id: string, file: string) {
    const previousSource = sourcesByArtifactId.get(id);
    if (previousSource && previousSource !== file) throw new Error(`Artifact ID collision: ${id}`);
    sourcesByArtifactId.set(id, file);
    if (active.has(id)) throw new Error(`Cyclic template dependency: ${id}`);
    if (result.has(id)) return;
    active.add(id);
    const source = compile(file, binding, (name) => {
      if (
        !name ||
        name.includes('\\') ||
        name.includes('\0') ||
        path.posix.isAbsolute(name) ||
        name.split('/').some((p) => !p || p === '.' || p === '..')
      )
        throw new Error(`Unsafe partial name: ${name}`);
      const candidates = ['index.hbs', 'index.tsx'].map(file => path.join(root, name, file)).filter(file => fs.existsSync(file));
      if (candidates.length > 1) throw new Error(`Ambiguous partial: ${name}`);
      const [child] = candidates;
      if (!child) throw new Error(`Missing partial: ${name}`);
      if (!fs.realpathSync(child).startsWith(fs.realpathSync(root) + path.sep))
        throw new Error(`Unsafe partial path: ${name}`);
      const targetId = artifactId(name);
      visit(targetId, child);
      return targetId;
    }, file === options.pageTemplate ? options.pageSource : undefined);
    active.delete(id);
    result.set(id, source);
  }
  visit(artifactId(options.id), options.pageTemplate);
  return result;
}
export function compileRfa(options: CompileOptions): string {
  return compile(options.pageTemplate, bindingFor(options), name => name, options.pageSource);
}
