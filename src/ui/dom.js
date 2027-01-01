// @ts-check
// XSS-sicherer DOM-Helfer: nur createElement/createTextNode/setAttribute.

const FORBIDDEN = /^(style|on.*|innerhtml|outerhtml|srcdoc)$/i;
const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * @param {string} tag
 * @param {Record<string, any>} [attrs]
 * @param {...any} children
 * @returns {HTMLElement}
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs ?? {})) {
    if (FORBIDDEN.test(name)) throw new Error(`h(): Attribut ${name} verboten`);
    if (value === false || value === null || value === undefined) continue;
    if (name === 'class') el.className = String(value);
    else if (name === 'dataset') Object.assign(el.dataset, value);
    else if (value === true) el.setAttribute(name, '');
    else el.setAttribute(name, String(value));
  }
  appendChildren(el, children);
  return el;
}

/** @param {Node} el @param {any[]} children */
function appendChildren(el, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) appendChildren(el, child);
    else if (typeof child === 'string' || typeof child === 'number') el.append(document.createTextNode(String(child)));
    else el.append(child);
  }
}

/**
 * @param {string} name
 * @param {{ size?: number }} [options]
 */
export function icon(name, { size = 20 } = {}) {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error('icon(): ungültiger Name');
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('data-size', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `/public/icons/icons.svg#${name}`);
  svg.append(use);
  return svg;
}

/** Effekte erlaubt (gleiche Bedingung wie die Media Query der Effekte im CSS). */
export function fxOk() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: no-preference) and (forced-colors: none) and (prefers-contrast: no-preference)').matches;
}

/** @param {string} sel @param {ParentNode} [root] */
export const $ =(sel, root = document) => root.querySelector(sel);

/** @param {string} sel @param {ParentNode} [root] */
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
