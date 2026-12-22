// Single Source der Content-Security-Policy (Header im Server, Meta in jeder HTML-Datei).
// Phase 4 erweitert img-src bewusst um blob: (Anhaenge), nicht jetzt.
export const DIRECTIVES = [
  ['default-src', "'self'"],
  ['script-src', "'self'"],
  ['style-src', "'self'"],
  ['img-src', "'self'"],
  ['font-src', "'self'"],
  ['object-src', "'none'"],
  ['base-uri', "'none'"],
  ['form-action', "'self'"],
  ['frame-ancestors', "'none'"],
];

const join = (list) => list.map(([k, v]) => `${k} ${v}`).join('; ');

export const CSP = join(DIRECTIVES);
// frame-ancestors ist im meta-Tag wirkungslos, daher dort weggelassen.
export const CSP_META = join(DIRECTIVES.filter(([k]) => k !== 'frame-ancestors'));
