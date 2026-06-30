(function (window) {
  window.protopipeAbi = window.protopipeAbi || {
    partials: {},
    templates: {},
    registerPartial: function (name, fn, opts) {
      opts = opts || {};
      if (!this.partials[name] || opts.overwrite) {
        this.partials[name] = fn;
        if (window.Handlebars && window.Handlebars.partials) {
          window.Handlebars.partials[name] = fn;
        }
      }
    },
    registerTemplate: function (name, fn) {
      this.templates[name] = fn;
    },
    renderTemplate: function (name, context) {
      if (!this.templates[name]) {
        throw new Error('Template not found: ' + name);
      }
      return this.templates[name](context);
    }
  };
})(window);
