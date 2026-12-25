import ts from 'typescript';

/** Lower the pure TSX subset to the same output statements as the template compiler.
 * No source module is evaluated, including its imports. */
export function compileTsx(file: string, text: string, binding: string, include: (id: string) => string) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const fail = (node: ts.Node, reason: string): never => {
    const { line, character } = source.getLineAndCharacterOfPosition(node.getStart(source));
    throw new Error(`${file}:${line + 1}:${character + 1}: Unsupported TSX: ${reason}`);
  };
  const { diagnostics } = ts.transpileModule(text, {
    fileName: file, reportDiagnostics: true, compilerOptions: { jsx: ts.JsxEmit.Preserve },
  });
  if (diagnostics?.length) fail(source, ts.flattenDiagnosticMessageText(diagnostics[0].messageText, ' '));

  const statements = [...source.statements];
  const first = statements[0];
  const hasImport = first && ts.isImportDeclaration(first);
  if (hasImport) {
    const clause = first.importClause;
    const imports = clause?.namedBindings;
    const runtimeModules = ['@protopipeio/frontend-runtime/react', '@protopipe/frontend-runtime/react'];
    if (!ts.isStringLiteral(first.moduleSpecifier) || !runtimeModules.includes(first.moduleSpecifier.text)
      || clause?.name || clause?.isTypeOnly || !imports || !ts.isNamedImports(imports)
      || imports.elements.length !== 1 || imports.elements[0].getText() !== 'Rfa')
      return fail(first, 'expected the named Rfa import');
    statements.shift();
  }
  const fn = statements[0];
  if (statements.length !== 1 || !ts.isFunctionDeclaration(fn) || fn.asteriskToken ||
      fn.modifiers?.map(m => m.getText()).join(' ') !== 'export default' ||
      fn.parameters.length !== 1 || fn.parameters[0].initializer ||
      !ts.isObjectBindingPattern(fn.parameters[0].name) ||
      fn.parameters[0].name.elements.length !== 1 || fn.parameters[0].name.elements[0].getText() !== 'data' ||
      fn.body?.statements.length !== 1 || !ts.isReturnStatement(fn.body.statements[0]))
    return fail(fn ?? source, 'expected a default function with { data } and a single return');

  const root = 'context[' + JSON.stringify(binding) + ']';
  function path(expr: ts.Expression): string {
    const parts: string[] = [];
    while (ts.isPropertyAccessExpression(expr) && !expr.questionDotToken) {
      const part = expr.name.text;
      if (['prototype', 'constructor', '__proto__'].includes(part)) return fail(expr, 'unsafe data path');
      parts.unshift(part);
      expr = expr.expression;
    }
    if (!ts.isIdentifier(expr) || expr.text !== 'data') return fail(expr, 'expected a data path');
    return 'get(' + root + ',' + JSON.stringify(parts) + ')';
  }
  function emit(node: ts.Node): string {
    if (ts.isParenthesizedExpression(node)) return emit(node.expression);
    if (ts.isJsxText(node) && !node.text.trim() && /[\r\n]/.test(node.text)) return '';
    if (ts.isJsxExpression(node) && node.expression && !node.dotDotDotToken)
      return 'out+=esc(' + path(node.expression) + ');';
    if (ts.isJsxSelfClosingElement(node) && hasImport && node.tagName.getText() === 'Rfa') {
      const props = node.attributes.properties;
      const attr = (key: string) => props.find(p => ts.isJsxAttribute(p) && p.name.getText() === key);
      const id = attr('id'), data = attr('data');
      if (props.length !== 2 || !id || !ts.isJsxAttribute(id) || !id.initializer ||
          !ts.isStringLiteral(id.initializer) || !data || !ts.isJsxAttribute(data) ||
          !data.initializer || !ts.isJsxExpression(data.initializer) || !data.initializer.expression)
        return fail(node, 'Rfa requires a literal id and data path');
      const name = include(id.initializer.text);
      return `out+=partials.include(${JSON.stringify(name)},{...context,${JSON.stringify(binding)}:${path(data.initializer.expression)}});`;
    }
    if (!ts.isJsxElement(node)) return fail(node, 'expected an element, data expression or imported Rfa');
    const tag = node.openingElement.tagName.getText();
    if (!['div', 'span', 'strong', 'section', 'p'].includes(tag)) return fail(node, 'element ' + tag);
    const props = node.openingElement.attributes.properties;
    let attributes = '';
    if (props.length) {
      const prop = props[0];
      if (props.length !== 1 || !ts.isJsxAttribute(prop) || prop.name.getText() !== 'className' ||
          !prop.initializer || !ts.isStringLiteral(prop.initializer) || !/^[\w -]+$/.test(prop.initializer.text))
        return fail(prop, 'only a literal className is supported');
      attributes = ' class="' + prop.initializer.text + '"';
    }
    return 'out+=' + JSON.stringify('<' + tag + attributes + '>') + ';' +
      node.children.map(emit).join('') + 'out+=' + JSON.stringify('</' + tag + '>') + ';';
  }
  const expression = fn.body.statements[0].expression;
  if (!expression) return fail(fn, 'missing return value');
  return emit(expression);
}
