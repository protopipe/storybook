// The preview host implements Composer's string-output subset for trusted RFAs.
export type Context = Record<string, unknown>;
export type Render = (
  context: Context,
  partials: {
    include(id: string, context?: Context, index?: number): string;
  },
) => string;
export interface Replacement {
  old: string;
  new: string;
  namespace?: string;
}

function matches(pattern: string | undefined, namespace: string) {
  return (
    !pattern ||
    pattern === namespace ||
    (pattern.endsWith('.*') && namespace.startsWith(pattern.slice(0, -1)))
  );
}

export function createHost(registry: Map<string, Render>, replacements: Replacement[] = []) {
  function lookup(id: string) {
    const render = registry.get(id);
    if (!render) throw new Error('RFA not found: ' + id);
    return render;
  }
  return (id: string, input: Context) => {
    const root = { ...input, namespace: input.namespace || id };
    const partials = {
      include(child: string, context: Context = root, index?: number): string {
        const prefix = (typeof context.namespace === 'string' && context.namespace) || id;
        const namespace = [prefix, ...(index == null ? [] : [index]), child].join('.');
        const replacement = replacements.find(
          (rule) => rule.old === child && matches(rule.namespace, namespace),
        );
        return lookup(replacement?.new ?? child)({ ...context, namespace }, partials);
      },
    };
    return lookup(id)(root, partials);
  };
}

export function createBrowserAbi() {
  const registry = new Map<string, Render>();
  return {
    registerRfa(id: string, render: Render) {
      registry.set(id, render);
    },
    registerTemplate(id: string, template: (data: unknown) => string) {
      registry.set(id, (context) => template(context.data));
    },
    renderTemplate(id: string, data: unknown, replacements: Replacement[] = []) {
      return createHost(registry, replacements)(id, { data });
    },
  };
}
