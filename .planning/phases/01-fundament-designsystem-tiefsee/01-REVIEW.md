---
phase: 01-fundament-designsystem-tiefsee
reviewed: 2026-12-22T18:00:00Z
depth: standard
files_reviewed: 44
files_reviewed_list:
  - .gitignore
  - eslint.config.js
  - package.json
  - playwright.config.js
  - index.html
  - styleguide.html
  - manifest.webmanifest
  - assets/logo-mark.svg
  - public/icons/favicon.svg
  - public/icons/icons.svg
  - public/icons/logo.svg
  - scripts/build-icons.mjs
  - scripts/serve.mjs
  - src/app/i18n.js
  - src/app/prefs.js
  - src/boot/theme-init.js
  - src/i18n/de.js
  - src/i18n/en.js
  - src/main.js
  - src/ui/announcer.js
  - src/ui/dialog.js
  - src/ui/dom.js
  - src/ui/menu.js
  - src/ui/toast.js
  - styles/index.css
  - styles/00-reset.css
  - styles/10-tokens.css
  - styles/20-base.css
  - styles/30-layout.css
  - styles/90-utilities.css
  - styles/components/avatar.css
  - styles/components/button.css
  - styles/components/card.css
  - styles/components/chip.css
  - styles/components/dialog.css
  - styles/components/field.css
  - styles/components/menu.css
  - styles/components/segmented.css
  - styles/components/toast.css
  - tools/check-deps.mjs
  - tools/color.mjs
  - tools/contrast-pairs.mjs
  - tools/contrast.mjs
  - tools/csp.mjs
findings:
  critical: 3
  warning: 12
  info: 10
  total: 25
status: issues_found
---

# Phase 01: Code-Review-Bericht

**Geprüft:** 2026-12-22T18:00:00Z
**Tiefe:** standard
**Geprüfte Dateien:** 44
**Status:** issues_found

## Zusammenfassung

Geprüft wurden der Dev-Server, CSP, die UI-Module (Dialog, Menü, Toast, Announcer, DOM-Helfer), i18n/Prefs, das CSS-Designsystem und die Qualitäts-Gates (Kontrast, Dependencies). Die Kernhärtung des Servers hält: Pfad-Traversal (`..`, `%2f`, `%5c`), Groß-/Kleinschreibung und Methoden-Filter wurden live geprüft und blocken korrekt. Mehrere Befunde wurden empirisch verifiziert (Server-Probes, Headless-Edge, Nachrechnung des Kontrast-Gates).

Die schwersten Probleme:

1. Die dokumentierte Namenskonvention für Rechtstexte (`privacy.de.html`) ist über die Clean-URL-Logik nicht erreichbar. Der Server leitet per 301 auf eine 404 um.
2. Das Kontrast-Gate verrechnet Alpha-Schichten im linearen Farbraum. Browser blenden aber im gamma-kodierten sRGB. Dadurch gehen im hellen Theme 8 tatsächliche AA-Verstöße als "alle AA" durch.
3. Chips mit Tönung auf dem Seitenhintergrund (so im Styleguide verwendet) deckt das Paar-Manifest gar nicht ab. Sie verfehlen AA schon nach dem eigenen Rechenmodell des Tools.

Hinzu kommen echte Fehler in Toast (Pause-Logik, Verdrängung), Menü (Drift beim Scrollen), i18n (Race beim Sprachwechsel) und eine Layer-Kaskade, die das 36-px-Logo auf 20 px schrumpft (im Browser gemessen).

## Narrative Findings (AI reviewer)

## Kritische Probleme

### CR-01: Rechtstext-Seiten nach Konvention `<name>.<lang>.html` sind unerreichbar (301 auf 404)

**Datei:** `scripts/serve.mjs:46-53`
**Problem:** `/legal/privacy.de.html` wird per 301 auf `/legal/privacy.de` umgeleitet (Zeile 47 schneidet nur `.html` ab). Bei der Folgeanfrage liefert `extname('/legal/privacy.de')` den Wert `.de`. Damit greift Zeile 53 (`!extname(p)`) nicht, `.html` wird nicht angehängt und der Server antwortet mit 404. Live verifiziert mit `createAppServer({ root })` und einer Datei `legal/privacy.de.html`: `301 → /legal/privacy.de`, danach `404`. CLAUDE.md schreibt genau diese Benennung vor (`privacy.de.html`, `privacy.en.html`), und `/legal/` steht ausdrücklich in der Allowlist. Rechtstexte (Impressum, Datenschutz) wären damit nicht abrufbar, ein Rechts- und Funktionsfehler.
**Fix:** Die `.html`-Auflösung nicht an `extname` koppeln, sondern an bekannte MIME-Endungen:
```js
const ext = extname(p);
if (p === '/') p = '/index.html';
else if (!p.endsWith('/') && !(ext in MIME)) p += '.html';
```
Zusätzlich einen Unit-Test für `/legal/privacy.de.html` → 301 → 200 anlegen.

### CR-02: Kontrast-Gate verrechnet Alpha-Schichten linear statt in gamma-kodiertem sRGB (falsche Freigaben)

**Datei:** `tools/color.mjs:18`, verwendet in `tools/contrast.mjs:45-57,82`
**Problem:** `composite()` mischt lineare RGB-Werte (`v * alpha + bg * (1 - alpha)`). Browser führen Alpha-Compositing aber im gamma-kodierten sRGB aus. Im hellen Theme unterschätzt das lineare Modell die Abdunklung durch Tönungen und `--backdrop`, sodass dunkle Schrift auf getönten Flächen zu gut bewertet wird. Mit demselben Tool und gamma-korrektem `composite` ergeben sich 8 Verstöße, die das Gate aktuell als "282 Prüfungen, alle AA" meldet:
```
urgent auf dialog+tint-urgent [light]: 4.33:1   (Gate: 5.28)
medium auf dialog+tint-medium [light]: 4.30:1
low    auf dialog+tint-low    [light]: 4.05:1   (Gate: 4.78)
accent auf dialog+tint-accent [light]: 4.38:1
(+ jeweils die -glow-Varianten)
```
Das Gate ist laut Kommentar das *alleinige* Kontrast-Gate für Glas (axe erkennt Alpha-Stapel nicht). Ein systematisch zu optimistisches Gate verletzt die verpflichtende WCAG-2.2-AA-Anforderung (1.4.3).
**Fix:**
```js
const enc = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const dec = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const composite = (fg, alpha, bg) => fg.map((v, i) => dec(enc(v) * alpha + enc(bg[i]) * (1 - alpha)));
```
Danach die betroffenen Tönungen bzw. Vordergrund-L-Werte im hellen Theme nachjustieren.

### CR-03: Getönte Chips auf Seitenhintergrund werden nicht geprüft und verfehlen AA

**Datei:** `tools/contrast-pairs.mjs:44`, `styles/components/chip.css:12-35`, `styleguide.html:84-88,148`
**Problem:** Die Tönungs-Paare (`tones.map(...)`) prüfen nur `on: GLASS`. Im Styleguide stehen die Chips (Zeilen 84-88) aber direkt in `.sg-section` auf dem Seitenhintergrund (`bg`/`bg-glow`), ohne Glasfläche. Diese Stapel fehlen im Manifest. Nachgerechnet mit dem **eigenen** (linearen) Modell des Gates:
```
low    auf bg-glow+tint-low    [light]: 4.34:1 < 4.5
accent auf bg-glow+tint-accent [dark]:  4.45:1 < 4.5
```
Mit gamma-korrektem Compositing (siehe CR-02) zusätzlich `urgent`, `medium`, `accent` auf `bg-glow` sowie `low` auf `bg` im hellen Theme (4.06 bis 4.39:1). Auch `.chip[data-tone="neutral"]` (`--muted` auf `--hover`) ist nirgends als Paar erfasst.
**Fix:** In `contrast-pairs.mjs` die Tönungs- und Hover-Paare auf alle Flächen ausdehnen, auf denen sie tatsächlich vorkommen:
```js
...tones.map((t) => ({ fg: t, on: SURFACES, min: 4.5, overlay: `tint-${t}` })),
{ fg: 'muted', on: SURFACES, min: 4.5, overlay: 'hover' },
```
Danach die Tokens so anpassen, dass alle Paare bestehen.

## Warnungen

### WR-01: `Location` wird aus dem dekodierten Pfad gebaut (falsche Statuszeile, Bedeutungswechsel)

**Datei:** `scripts/serve.mjs:44-48`
**Problem:** `p` ist per `decodeURIComponent` dekodiert und landet unkodiert im `Location`-Header.
- Nicht-Latin-1-Zeichen (z. B. `/src/%E2%82%AC.html`) lassen `writeHead` mit `ERR_INVALID_CHAR` werfen. Der catch-Zweig antwortet dann mit `HTTP/1.1 404 Moved Permanently`, weil `statusMessage` vom gescheiterten 301 hängen bleibt (live beobachtet). Solche Dateien sind nie erreichbar.
- `/legal/x%253F.html` wird zu `Location: /legal/x%3F`, die Folgeanfrage dekodiert zu `/legal/x?` und zielt damit auf eine andere Ressource als die ursprüngliche Datei `x%3F.html` (Doppeldekodierung).
**Fix:** Für den Redirect den rohen `url.pathname` verwenden und nur zur Dateiauflösung dekodieren:
```js
const raw = url.pathname;
if (raw.endsWith('.html') && ALLOW.some((re) => re.test(p))) {
  const clean = raw === '/index.html' ? '/' : raw.slice(0, -5);
  ...
}
```
Im catch-Zweig zusätzlich `if (res.headersSent) return res.destroy();` setzen und den Status explizit zurücksetzen.

### WR-02: Menü-Popover driftet beim Scrollen vom Trigger weg und wird nicht vertikal begrenzt

**Datei:** `src/ui/menu.js:9-19,54-60`, `styles/components/menu.css:2-9`
**Problem:** Das Menü ist `position: fixed` mit einmalig berechneten Koordinaten. Neu positioniert wird nur bei `resize`, nicht bei `scroll`. Live gemessen (Edge, 800×600): Nach 200 px Mausrad-Scroll bleibt das offene Menü bei `top 316`, der Trigger liegt bei `bottom 112`. Das Menü schwebt also losgelöst im Viewport. Passt das Menü außerdem weder unter noch über den Trigger, bleibt `top` unterhalb und das Menü ragt aus dem Viewport. `menu.css` setzt weder `max-block-size` noch `overflow`, sodass Einträge nicht erreichbar sind (Reflow bei 320 px oder 200 % Zoom).
**Fix:** `scroll` (capture, passive) ebenso wie `resize` behandeln oder das Menü bei Scroll schließen. In `computeMenuPosition` den Wert clampen: `top = Math.max(margin, Math.min(top, viewport.height - menu.height - margin))`. In CSS `max-block-size: calc(100dvh - 2 * var(--space-sm)); overflow-y: auto;` ergänzen.

### WR-03: Toast-Pause: Pointer- und Fokus-Zustand überschreiben sich, der Toast verschwindet trotz Fokus

**Datei:** `src/ui/toast.js:72-80`
**Problem:** `pointerleave` ruft `resume()` auf, auch wenn der Tastaturfokus noch im Toast liegt. Umgekehrt setzt `focusout` den Timer fort, während der Mauszeiger noch über dem Toast steht. Typischer Ablauf: Nutzer fährt mit der Maus über den Toast und klickt "Meldung schließen" nicht, sondern tabbt hinein; verlässt die Maus den Toast, läuft der Timer weiter und der Toast wird entfernt, während er fokussiert ist. Das verletzt die eigene Zusage ("pausiert bei Hover oder Fokus", `sg.toast.note`) und WCAG 2.2.1. Zusätzlich löst `focusout` beim Wechsel zwischen zwei Buttons im Toast `resume` aus, direkt gefolgt von `pause`. Das funktioniert nur zufällig.
**Fix:** Zwei Flags führen und nur fortsetzen, wenn beide frei sind:
```js
let hovered = false, focused = false;
const sync = () => (hovered || focused ? pause() : resume());
el.addEventListener('pointerenter', () => { hovered = true; sync(); });
el.addEventListener('pointerleave', () => { hovered = false; sync(); });
el.addEventListener('focusin', () => { focused = true; sync(); });
el.addEventListener('focusout', (e) => { if (!el.contains(/** @type {Node} */ (e.relatedTarget))) { focused = false; sync(); } });
```

### WR-04: Verdrängte Toasts verlieren Fokus und Undo-Möglichkeit stillschweigend

**Datei:** `src/ui/toast.js:87-89`
**Problem:** Überschreitet die Anzahl `MAX_TOASTS`, entfernt `old.remove()` die ältesten Toasts direkt und umgeht `close()`. Liegt der Fokus in einem verdrängten Toast, fällt er auf `<body>` (keine Wiederherstellung von `previousFocus`, Verstoß gegen 2.4.3). Ein Toast mit Aktion ("Rückgängig") hat keinen Timer und bleibt sonst dauerhaft stehen. Er wird hier ohne Ansage entfernt, die Undo-Möglichkeit geht verloren, ohne dass `onAction` je aufrufbar war.
**Fix:** Jeden Toast seine `close`-Funktion am Element hinterlegen lassen (z. B. in einer `WeakMap`) und beim Verdrängen diese aufrufen. Bevorzugt nicht-fokussierte Toasts ohne Aktion verdrängen.

### WR-05: Race und unbehandelte Ablehnung beim Sprachwechsel

**Datei:** `src/app/i18n.js:121-137`, `src/app/prefs.js:57-59`
**Problem:** `setLocale` setzt `locale`/`dict` erst nach `await loadDict(l)`. Ein schneller Wechsel EN→DE (EN noch nicht geladen, DE gecacht) lässt DE zuerst fertig werden, danach überschreibt EN alles: `html[lang]=en`, Texte englisch, `localStorage` = `en`, während das Radio "Deutsch" anzeigt. Schlägt der dynamische Import fehl (Netz, Deploy-Hash), entsteht eine unbehandelte Promise-Ablehnung im `change`-Handler. Das Radio zeigt dann die neue Sprache, die Oberfläche bleibt in der alten.
**Fix:** Eine Anfrage-Sequenznummer führen und veraltete Ergebnisse verwerfen. Im Handler `.catch()` setzen und das Radio auf `getLocale()` zurücksetzen:
```js
let seq = 0;
export async function setLocale(l, opts) { const my = ++seq; const d = await loadDict(l); if (my !== seq) return; ... }
```

### WR-06: Logo-Größe 36 px wird von der Utility-Ebene überschrieben (rendert 20 px)

**Datei:** `styles/30-layout.css:57-60`, `styles/90-utilities.css:34-37`
**Problem:** `.brand .icon { inline-size: 36px }` liegt in `@layer layout`, `.icon { inline-size: 20px }` in `@layer utilities`. Die spätere Ebene gewinnt unabhängig von der Spezifität. Im Browser gemessen: beide `.brand .icon` (index und Styleguide) sind 20 px breit. `data-size="36"` hat in `90-utilities.css` keine Regel.
**Fix:** Die Größe in derselben Ebene wie `.icon` regeln:
```css
/* 90-utilities.css */
.icon[data-size="36"] { inline-size: 36px; block-size: 36px; }
```
Die wirkungslose Regel in `30-layout.css` entfernen.

### WR-07: Ausgeblendete Fehlermeldung bleibt per `aria-describedby` hörbar

**Datei:** `styles/components/field.css:47-58`, `styleguide.html:76-77`
**Problem:** `.field-error` ist `display: none`, solange kein `aria-invalid="true"` gesetzt ist. Die ID steht aber fest in `aria-describedby`. Nach der Accessible-Name-Spec werden direkt referenzierte, versteckte Knoten trotzdem in die Beschreibung aufgenommen. Sobald ein Feld gültig wird (`aria-invalid` entfernt), lesen Screenreader die Fehlermeldung weiter vor. Das Muster ist als Designsystem-Vorlage gedacht und wird so in alle Formulare kopiert.
**Fix:** Die Fehler-ID nur bei Ungültigkeit in `aria-describedby` aufnehmen (per JS synchron mit `aria-invalid`) oder den Fehlertext beim Gültigwerden leeren (`textContent = ''`), statt ihn nur per CSS auszublenden.

### WR-08: Sticky Dialog-Footer ohne Hintergrund überdeckt Inhalt und Fokus

**Datei:** `styles/components/dialog.css:51-58`
**Problem:** `.dialog-footer` ist `position: sticky; inset-block-end: 0`, hat aber keinen Hintergrund. Bei scrollendem Dialoginhalt (kleine Viewports, 200 % Zoom) laufen Text und Felder sichtbar durch die Buttons. Fokussierte Felder können unter dem Footer liegen, ohne dass `scroll-padding` des Dialogs das ausgleicht (WCAG 2.4.11, Fokus nicht verdeckt).
**Fix:**
```css
.dialog { scroll-padding-block-end: calc(var(--target) + 2 * var(--space-md)); }
.dialog-footer { background: var(--surface-solid); padding-block: var(--space-sm); }
```

### WR-09: `h()` wird als "XSS-sicher" beworben, erlaubt aber `javascript:`-URLs und beliebige Tags

**Datei:** `src/ui/dom.js:2,4,13-21`
**Problem:** `FORBIDDEN` blockt nur `style`, `on*`, `innerhtml`, `outerhtml`, `srcdoc`. `h('a', { href: userValue })` mit `javascript:alert(1)` sowie `formaction`, `action`, `xlink:href` und Tags wie `iframe`, `object` oder `script` werden ungeprüft durchgereicht. Aktuell entschärft nur die CSP (`script-src 'self'` ohne `unsafe-inline`) den Fall. Sobald Phase 4 nutzergenerierte Links oder Anhänge rendert oder jemand die CSP lockert, ist der Helfer die Lücke, und der Kommentar wiegt Aufrufer in falscher Sicherheit.
**Fix:** URL-Attribute (`href`, `src`, `action`, `formaction`, `xlink:href`) auf `http:`, `https:`, `mailto:`, `blob:` oder relative URLs prüfen (`new URL(value, location.href).protocol`) und eine Tag-Blockliste (`script`, `iframe`, `object`, `embed`, `base`, `meta`) einführen.

### WR-10: Dependency- und DSGVO-Gate hat große blinde Flecken

**Datei:** `tools/check-deps.mjs:7-8,26-34,44,55`
**Problem:**
- CSS-Dateien werden gar nicht gescannt. Ein `@import url("https://fonts.googleapis.com/...")` oder `src: url(https://...)` in `styles/` geht durch, obwohl genau das das DSGVO-Risiko aus CLAUDE.md ist.
- In `src/**/*.js` werden nur `import`-Spezifizierer geprüft, nicht `fetch('https://...')`, `new URL('https://...')`, `navigator.sendBeacon` oder `new Image().src`.
- HTML wird nur auf oberster Ebene geprüft (`!name.includes('/')`), `legal/*.html` also nie. `ATTR_RE` ignoriert `srcset`, `action`, `formaction`, `poster`, `data=` und `<meta http-equiv="refresh" content="0;url=https://...">`.
- Die Pin-Prüfung lehnt nur `^`/`~` ab. `*`, `>=1.0.0`, `1.x`, `latest` und Git-URLs gelten als "exakt gepinnt".
**Fix:** `styles/**/*.css` auf `url\(\s*['"]?(https?:)?//` und `@import` prüfen. In JS nach absoluten `https?://`-Literalen suchen. HTML rekursiv laden. Die Pin-Prüfung als Positivliste umsetzen: `/^\d+\.\d+\.\d+(-[\w.]+)?$/`.

### WR-11: E2E läuft standardmäßig nur in Edge, entgegen der Multi-Engine-Vorgabe

**Datei:** `playwright.config.js:3-9`
**Problem:** Das Default-Projekt ist ausschließlich `channel: 'msedge'`. Firefox und WebKit laufen nur mit `ALL_BROWSERS=1`. CLAUDE.md nennt Chromium, Firefox und WebKit wegen Safari-Eigenheiten (IndexedDB, Fokus) als Pflicht. Ein Linux-CI-Runner ohne Edge-Installation scheitert sofort, bevor ein Test läuft. Popover-, Dialog- und `light-dark()`-Verhalten wird so nie engine-übergreifend abgesichert.
**Fix:** Als Default `devices['Desktop Chrome']` (gebündeltes Chromium) plus Firefox und WebKit nutzen. Edge höchstens optional per Env-Flag zuschalten.

### WR-12: Dialog stellt Fokus auf einen veralteten Trigger zurück

**Datei:** `src/ui/dialog.js:10-14,20-23`
**Problem:** `openDialog(dialog)` ohne Trigger überschreibt den alten Eintrag in `triggers` nicht. Wurde der Dialog früher über Button A geöffnet und jetzt programmatisch (z. B. per Deep-Link `?task=42` oder Tastenkürzel), springt der Fokus beim Schließen auf Button A statt auf das zuvor fokussierte Element. Die native Fokuswiederherstellung des Browsers wird damit überschrieben.
**Fix:**
```js
export function openDialog(dialog, trigger) {
  if (trigger) triggers.set(dialog, trigger); else triggers.delete(dialog);
  ...
}
```

## Info

### IN-01: Server liefert NTFS-Alternate-Data-Streams und doppelte URLs aus

**Datei:** `scripts/serve.mjs:52-60`
**Problem:** `/src/main.js::$DATA` liefert `200 application/octet-stream` (live geprüft). `/index` liefert dasselbe wie `/`, und jeder extensionslose Pfad in `/src/`, `/public/` und `/styles/` wird auf `.html` aufgelöst. Kein Ausbruch aus der Allowlist, aber eine unnötige Angriffsfläche und doppelter Content.
**Fix:** Pfade mit `:` ablehnen. Die `.html`-Auflösung auf Root und `/legal/` beschränken. `/index` auf `/` umleiten.

### IN-02: Fehlende Härtungs-Header

**Datei:** `scripts/serve.mjs:28-33`
**Problem:** `Permissions-Policy` (z. B. `camera=(), geolocation=(), interest-cohort=()`) und `Cross-Origin-Opener-Policy: same-origin` fehlen. Als Vorlage für das spätere Produktions-Hosting relevant.
**Fix:** Beide Header in `HEADERS` ergänzen.

### IN-03: `translate` greift auf Prototyp-Eigenschaften zu

**Datei:** `src/app/i18n.js:28`
**Problem:** `dict[key]` mit `key = 'constructor'` oder `'toString'` liefert eine Funktion, und `interpolate` wirft dann `str.replace is not a function`.
**Fix:** `const value = Object.hasOwn(dict, key) ? dict[key] : undefined;`

### IN-04: Storage-Schlüssel an drei Stellen dupliziert

**Datei:** `src/app/prefs.js:6`, `src/app/i18n.js:131`, `src/boot/theme-init.js:6,8`
**Problem:** `'join.theme'` und `'join.lang'` sind hart kodiert, die Whitelists (`dark|light`, `de|en`) doppelt gepflegt. Eine Umbenennung an nur einer Stelle bricht die Persistenz stillschweigend.
**Fix:** Die Schlüssel in einem Modul exportieren. `theme-init.js` bleibt Script, daher dort mit einem Kommentar plus Unit-Test auf Gleichheit absichern.

### IN-05: Announcer kann Meldungen verketten

**Datei:** `src/ui/announcer.js:11-15`
**Problem:** Zwei Aufrufe innerhalb von 50 ms: Der zweite `replaceChildren()` läuft vor dem Timeout des ersten, danach hängen beide Spans in der Region und werden gemeinsam angesagt.
**Fix:** Die Timer-ID modulweit halten und vor jedem neuen Aufruf `clearTimeout` ausführen.

### IN-06: Toast-Region sagt auch Button-Beschriftungen an, Fehler nur höflich

**Datei:** `styleguide.html:207`, `src/ui/toast.js:56`
**Problem:** Der gesamte Toast inklusive "Rückgängig" und "Meldung schließen" landet in der `role="status"`-Region und wird mit angesagt. Fehler-Toasts (`error.generic`) laufen nur `polite`.
**Fix:** Nur den Meldungstext über `announce()` ansagen und die Region nicht live schalten, oder die Aktionen außerhalb des Live-Baums platzieren. Für Fehler eine Variante mit `role="alert"` vorsehen.

### IN-07: Menü-Trigger-Suche scheitert still, Menü blitzt kurz bei 0/0 auf

**Datei:** `src/ui/menu.js:35-38,44-48`, `styles/components/menu.css:5-6`
**Problem:** IDs mit Zeichen außerhalb von `[\w-]` führen dazu, dass das Menü nie positioniert wird (ohne Warnung). Da `toggle` asynchron nach dem Rendern feuert, steht das Menü einen Frame lang bei `top: 0; left: 0`. Mit `prefers-reduced-motion` (`--dur: 0s`) ist das sichtbar.
**Fix:** `CSS.escape(menu.id)` verwenden. Im Handler für `beforetoggle` die Position vorab berechnen oder das Menü bis zur Positionierung mit `visibility: hidden` verbergen.

### IN-08: Kontrast-Parser überspringt Tokens mit `var()` stillschweigend

**Datei:** `tools/contrast.mjs:15-28`
**Problem:** Farb-Tokens, die als `var(--x)` oder `light-dark(var(--a), var(--b))` definiert sind, werden weder geprüft noch als "ungeprüft" gemeldet (`light-dark` mit `var()` wirft zwar, reines `var()` nicht).
**Fix:** Unbekannte Werte von Tokens, die nach Farbe klingen, als Fehler melden oder `var()`-Aliase auflösen.

### IN-09: `build-icons.mjs` arbeitet mit cwd-relativen Pfaden

**Datei:** `scripts/build-icons.mjs:14,39-40`
**Problem:** Aus einem anderen Verzeichnis aufgerufen, liest bzw. schreibt das Skript falsche Pfade (bis hin zu einer `favicon.ico` im fremden cwd).
**Fix:** Pfade über `new URL('../assets/logo-mark.svg', import.meta.url)` bilden.

### IN-10: Manifest ohne `start_url`, `id` und `scope`; Forced-Colors-Disabled-Button nicht als deaktiviert erkennbar

**Datei:** `manifest.webmanifest:1-12`, `styles/components/button.css:74-91`
**Problem:** Ohne `start_url` gilt die verlinkende Seite (z. B. `/styleguide`) als Start. Im Forced-Colors-Modus setzt die `.btn`-Regel `ButtonText` auch für `:disabled`, sodass der deaktivierte Zustand nur über `opacity` erkennbar ist.
**Fix:** `"start_url": "/", "id": "/", "scope": "/"` ergänzen. In Forced Colors `&:disabled { color: GrayText; border-color: GrayText; }` setzen.

---

_Geprüft: 2026-12-22T18:00:00Z_
_Prüfer: Claude (gsd-code-reviewer)_
_Tiefe: standard_
