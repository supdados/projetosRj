// SPA pura (CSR): sem SSR, sem prerender. O Flask serve o index.html do build
// (routes/spa.py::_render_spa troca os placeholders: CSP nonce, CSRF, flashes).
// CSRF e responsabilidade do backend Flask (cookie de sessao + X-CSRFToken); o
// checkOrigin do Kit fica desligado em svelte.config.js.
export const ssr = false;
export const prerender = false;
