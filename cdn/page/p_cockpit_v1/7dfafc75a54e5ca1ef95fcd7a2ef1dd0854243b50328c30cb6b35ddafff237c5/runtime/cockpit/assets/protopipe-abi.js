(function (host) {
    host.protopipeAbi = host.protopipeAbi || {
        partials: {}, templates: {},
        registerPartial(name, fn, opts = {}) {
            if (!this.partials[name] || opts.overwrite) {
                this.partials[name] = fn;
                if (host.Handlebars?.partials)
                    host.Handlebars.partials[name] = fn;
            }
        },
        registerTemplate(name, fn) { this.templates[name] = fn; },
        renderTemplate(name, data) {
            if (!this.templates[name])
                throw new Error(`Template not found: ${name}`);
            return this.templates[name](data);
        },
    };
})(window);
