// The card is a browser module. These stand-ins for the few browser globals it touches while
// loading let Node import it, so the tests can call its helpers directly. Nothing is rendered.
globalThis.HTMLElement ??= class {};
globalThis.document ??= { createElement: () => ({ innerHTML: "", content: {} }) };
// Already "defined", so loading the card doesn't register its elements.
globalThis.customElements ??= { get: () => true, define() {}, whenDefined: async () => {} };
globalThis.window ??= globalThis;
