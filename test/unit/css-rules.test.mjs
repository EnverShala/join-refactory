import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../styles", import.meta.url));

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (p.endsWith(".css")) out.push(p);
  }
  return out;
}

const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "");
const files = walk(ROOT).map((p) => ({
  rel: relative(ROOT, p).split(sep).join("/"),
  css: strip(readFileSync(p, "utf8")),
}));

function expectedLayer(rel) {
  if (rel.startsWith("components/") || rel === "legal.css") return "components";
  const prefix = rel.slice(0, 2);
  return { "00": "reset", 10: "tokens", 20: "base", 30: "layout", 90: "utilities" }[prefix];
}

test("index.css: Layer-Reihenfolge zuerst, danach nur @import", () => {
  const idx = files.find((f) => f.rel === "index.css");
  assert.ok(idx, "index.css fehlt");
  const css = idx.css.trim();
  assert.ok(css.startsWith("@layer reset, tokens, base, layout, components, utilities;"));
  const rest = css.slice("@layer reset, tokens, base, layout, components, utilities;".length);
  const stmts = rest.split(";").map((s) => s.trim()).filter(Boolean);
  for (const s of stmts) assert.match(s, /^@import url\("\/styles\/[^"]+\.css"\)$/, s);
});

test("jede Datei hat genau einen passenden @layer-Block", () => {
  for (const f of files.filter((x) => x.rel !== "index.css")) {
    const blocks = [...f.css.matchAll(/@layer\s+([\w-]+)\s*\{/g)];
    assert.equal(blocks.length, 1, `${f.rel}: erwartet genau einen @layer-Block`);
    assert.equal(blocks[0][1], expectedLayer(f.rel), `${f.rel}: falscher Layer`);
  }
});

test("keine Farb-Literale außerhalb von 10-tokens.css", () => {
  const re = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(|\bcolor-mix\(/i;
  for (const f of files.filter((x) => x.rel !== "10-tokens.css")) {
    assert.doesNotMatch(f.css, re, `${f.rel}: Farb-Literal`);
  }
});

test("kein !important", () => {
  for (const f of files) assert.doesNotMatch(f.css, /!important/, f.rel);
});

test("Transitions und Animationen nutzen --dur-Tokens", () => {
  const re = /(?:^|[;{\s])(transition(?:-duration)?|animation(?:-duration)?)\s*:\s*([^;}]+)/g;
  for (const f of files) {
    for (const m of f.css.matchAll(re)) {
      const v = m[2].trim();
      assert.ok(v === "none" || v.includes("var(--dur"), `${f.rel}: ${m[1]}: ${v}`);
    }
  }
});

test("url() nur auf /public/, kein http", () => {
  for (const f of files) {
    for (const m of f.css.matchAll(/url\(\s*["']?([^"')]+)/g)) {
      const u = m[1];
      if (f.rel === "index.css" && u.startsWith("/styles/")) continue;
      assert.ok(u.startsWith("/public/"), `${f.rel}: url(${u})`);
    }
    assert.doesNotMatch(f.css, /https?:/, `${f.rel}: http`);
  }
});

// Zweite zulässige Stelle: nicht interaktive Sprungziele (exakter Selektor, keine pauschale tabindex-Erlaubnis).
const NO_RING_TARGETS = ':where(h1, h2, h3, h4, main, section, .empty-state)[tabindex="-1"]:focus';

test("outline: none nur in :focus:not(:focus-visible) und bei nicht interaktiven Sprungzielen", () => {
  for (const f of files) {
    for (const m of f.css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
      if (/outline\s*:\s*none/.test(m[2])) {
        // Kommentare vor dem Selektor gehören nicht zum Selektor.
        const selector = m[1].replace(/\/\*[\s\S]*?\*\//g, "").split(";").pop().trim();
        assert.ok([":focus:not(:focus-visible)", NO_RING_TARGETS].includes(selector), `${f.rel}: ${selector}`);
      }
    }
  }
});
