(function(exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createHost = createHost;
exports.createBrowserAbi = createBrowserAbi;
function matches(pattern, namespace) {
    return (!pattern ||
        pattern === namespace ||
        (pattern.endsWith('.*') && namespace.startsWith(pattern.slice(0, -1))));
}
function createHost(registry, replacements = []) {
    function lookup(id) {
        const render = registry.get(id);
        if (!render)
            throw new Error('RFA not found: ' + id);
        return render;
    }
    return (id, input) => {
        const root = { ...input, namespace: input.namespace || id };
        const partials = {
            include(child, context = root, index) {
                const prefix = (typeof context.namespace === 'string' && context.namespace) || id;
                const namespace = [prefix, ...(index == null ? [] : [index]), child].join('.');
                const replacement = replacements.find((rule) => rule.old === child && matches(rule.namespace, namespace));
                return lookup(replacement?.new ?? child)({ ...context, namespace }, partials);
            },
        };
        return lookup(id)(root, partials);
    };
}
function createBrowserAbi() {
    const registry = new Map();
    return {
        registerRfa(id, render) {
            registry.set(id, render);
        },
        registerTemplate(id, template) {
            registry.set(id, (context) => template(context.data));
        },
        renderTemplate(id, data, replacements = []) {
            return createHost(registry, replacements)(id, { data });
        },
    };
}

window.protopipeAbi ??= exports.createBrowserAbi();
})({});
