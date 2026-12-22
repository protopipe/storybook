type TemplateRender = (data: unknown) => string;
interface TemplateAbi {
  partials: Record<string, TemplateRender>;
  templates: Record<string, TemplateRender>;
  registerPartial(name: string, fn: TemplateRender, opts?: { overwrite?: boolean }): void;
  registerTemplate(name: string, fn: TemplateRender): void;
  renderTemplate(name: string, data: unknown): string;
}
interface TemplateHost { protopipeAbi?: TemplateAbi; Handlebars?: { partials: Record<string, TemplateRender> } }
(function (host: TemplateHost) {
  host.protopipeAbi = host.protopipeAbi || {
    partials: {}, templates: {},
    registerPartial(name, fn, opts = {}) {
      if (!this.partials[name] || opts.overwrite) {
        this.partials[name] = fn;
        if (host.Handlebars?.partials) host.Handlebars.partials[name] = fn;
      }
    },
    registerTemplate(name, fn) { this.templates[name] = fn; },
    renderTemplate(name, data) {
      if (!this.templates[name]) throw new Error(`Template not found: ${name}`);
      return this.templates[name](data);
    },
  };
})(window as unknown as TemplateHost);
