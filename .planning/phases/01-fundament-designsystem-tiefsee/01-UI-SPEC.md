---
phase: 1
slug: fundament-designsystem-tiefsee
status: approved
reviewed_at: 2026-12-22
shadcn_initialized: false
preset: none
created: 2026-12-22
---

# Phase 1 — UI Design Contract

> Visueller und Interaktions-Vertrag für Phase 1 (Fundament & Designsystem Tiefsee). Erzeugt von gsd-ui-researcher, geprüft von gsd-ui-checker. Auto-Modus: keine Nutzerfragen, Annahmen sind als solche markiert.

**Quellen:** Skizze `c-tiefsee.html` (gewählte Richtung C, gesperrt: Layout, Palettencharakter, Logo-Konzept, Glas, Dark-first), `01-RESEARCH.md` (geprüfter AA-Tokensatz, Manrope, Browsermatrix, Komponentenmuster), `REQUIREMENTS.md` (FND-01 bis FND-08, QLT-03, QLT-04). Eine `CONTEXT.md` existiert nicht. Nur Kontrastkorrekturen aus der Research überschreiben Skizzenwerte.

**Geltungsbereich Phase 1:** Es entstehen `styleguide.html` (alle Basiskomponenten, Theme- und Sprachschalter, `noindex`) und ein `index.html`-Stub. Die App-Shell (Sidebar, Header, Board) wird erst in Phase 3 bis 4 gebaut. Dieser Vertrag legt die visuellen Regeln dafür aber bereits fest, damit spätere Phasen nichts neu entscheiden.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (Vanilla HTML, natives CSS, kein shadcn, kein Tailwind; Stack ist per Projektvorgabe festgelegt, daher entfällt das shadcn-Gate) |
| Preset | nicht anwendbar |
| Component library | none (native Elemente: `<dialog>`, `popover`, `<fieldset>`/Radio, `<button>`) |
| Icon library | Lucide (ISC), nur benötigte Icons einzeln in ein SVG-Sprite `public/icons/icons.svg`, `stroke="currentColor"`, Strichstärke 1.8, Lizenzhinweis in `public/icons/LICENSE.txt`. Dekorativ: `aria-hidden="true" focusable="false"` |
| Font | Manrope Variable (WOFF2, Subset latin, selbst gehostet, OFL 1.1), Fallback `"Manrope Fallback"` (Arial, metrisch angepasst), dann `system-ui` |
| CSS-Architektur | `@layer reset, tokens, base, layout, components, utilities;` einmalig und zuerst in `styles/index.css`. Keine Hex-Literale außerhalb `styles/10-tokens.css` |
| Zielbrowser | Chrome/Edge >= 123, Firefox >= 125, Safari/iOS >= 18.3 (Annahme A3 der Research) |

---

## Spacing Scale

Alle Werte sind Vielfache von 4. Tokens als `--space-*`.

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | Icon-Abstand zum Text, Chip-Innenabstand vertikal, Abstand Menüeinträge |
| sm | 8px | Kompakte Elementabstände, Chip-Innenabstand horizontal, Avatar-Überlappung (-4px Versatz) |
| md | 16px | Standardabstand, Karten- und Feldpadding, Spaltenlücke |
| lg | 24px | Abschnittspadding, Dialog-Innenabstand |
| xl | 32px | Layout-Lücken, Seitenrand Desktop (`main` Padding) |
| 2xl | 48px | Große Abschnittswechsel im Styleguide |
| 3xl | 64px | Seitenebene (Styleguide-Kopf, Leerzustände) |

Zielgrößen-Token (Ausnahmen, alle Vielfache von 4):

| Token | Value | Usage |
|-------|-------|-------|
| `--target-min` | 24px | Absolute Untergrenze (WCAG 2.5.8), z. B. Schließen-Button in Chips, Inline-Steuerelemente |
| `--target` | 40px | Standardhöhe Button, Feld, Segmented-Control-Option |
| `--target-touch` | 44px | Mobile (<= 640px) für Button, Feld, Menüeintrag, Navigationseinträge |

Weitere Festlegungen:
- Radien: 8px (Chip, Tag), 12px (Button, Feld, Menüeintrag), 16px (Stat-Karte, Toast, Menü), 20px (Spalte, Dialog). Avatar und Statuspunkt 50 %.
- Layout: Seitenrand 32px ab 861px, 16px darunter. Reflow bis 320px ohne horizontales Scrollen.
- Breakpoints: 640px (Touch-Zielgrößen 44px), 860px (Sidebar wird später zur Bottom-/Burger-Navigation; Wert aus der Skizze).
- Fokus-Abstand: `outline-offset: 3px`. Zusätzlich setzt `html` ein `scroll-padding-block-end` in Höhe des Toast-Stapels, damit fokussierte Elemente nie vom Toast verdeckt werden (WCAG 2.4.11).

Exceptions (begründet, keine Skalenwerte):
- 1px-Rahmen und 2px-Fokusring sind Linienstärken, keine Abstände.
- 3px `outline-offset` (Fokusring) und 3px Aktivleiste der Navigation: optische Feinabstimmung des Rings, bewusst nicht auf 4px gerundet, weil der Ring sonst den Nachbarn berührt.
- 2px Hover-Anheben (`transform`) und 2px Avatar-Ring: Bewegungs- bzw. Linienwerte, keine Layoutabstände.
- -4px Avatar-Überlappung: negativer Versatz, Vielfaches von 4, aber kein positives Spacing-Token.
- Komponentenmaße außerhalb der Skala: 36px Logo, 20px Icon im Button, 560px max. Dialogbreite. Alle sind Vielfache von 4 und gelten als feste Komponentenmaße, nicht als Abstände.
- 40px und 44px sind die Zielgrößen-Token oben (`--target`, `--target-touch`) und stehen bewusst außerhalb der 8-Punkt-Skala.

---

## Typography

Schrift Manrope, Variable-Achse `wght`. Genau 4 Größen und 2 Gewichte (400 und 700). Die Skizze nutzt 12, 13, 14, 15, 20, 26 px und Gewichte 500 bis 750; das wird auf diesen Satz vereinheitlicht (Mindestgröße 14px verbessert die Lesbarkeit für BITV).

| Role | Size | Weight | Line Height |
|------|------|--------|-------------|
| Body | 16px | 400 | 1.5 |
| Label | 14px | 700 | 1.4 |
| Heading | 20px | 700 | 1.2 |
| Display | 28px | 700 | 1.2 |

Zuordnung:
- **Body (16/400):** Fließtext, Eingaben, Kartenbeschreibung, Menü- und Dialogtext.
- **Label (14/700):** Feldlabels, Buttons, Chips, Tags, Prioritäts- und Fälligkeitsangaben, Navigationseinträge, Spaltenköpfe, Hilfetext und Meta-Angaben (Hilfetext in 14/400 ist ebenfalls zulässig, gleiche Größe, Gewicht 400).
- **Heading (20/700):** Abschnitts- und Dialogüberschriften (`h2`), Kartentitel (`h3`), Logo-Wortmarke.
- **Display (28/700):** Seitentitel (`h1`), Kennzahlen (mit `font-feature-settings: "tnum"`).

Weitere Regeln:
- Letter-spacing: `-0.02em` nur für Display und Heading, sonst 0.
- `text-wrap: balance` auf Überschriften (Progressive Enhancement).
- Fließtextzeilen max. `70ch`. Text muss bei 200 % Zoom und WCAG-Textabstand (1.4.12) ohne Verlust bleiben, daher keine festen Höhen auf Textcontainern.
- Zahlen mit `tnum` nur für Kennzahlen, Datum und Zähler.

---

## Color

Dark-first. Der Token-Satz stammt aus `01-RESEARCH.md` (Abschnitt "Geprüfter Token-Satz") und besteht `tools/contrast.mjs` in beiden Themes. Er wird 1:1 in `styles/10-tokens.css` übernommen (einzeilige Deklarationen mit `light-dark(oklch(..), oklch(..))`). Abweichungen von der Skizze sind reine Kontrastkorrekturen.

| Role | Value (Dunkel / Hell) | Usage |
|------|-----------------------|-------|
| Dominant (60%) | `--bg` `oklch(0.182 0.031 261)` / `oklch(0.962 0.009 248)` (ca. #0a1220 / #eef3f8), dazu Radialverlauf `--bg-glow` (`oklch(0.279 0.058 250)` / `oklch(0.932 0.029 237)`) oben rechts | Seitenhintergrund, Flächen hinter Glas |
| Secondary (30%) | Glas `--surface` `oklch(0.260 0.046 259 / 0.7)` / `oklch(1 0 0 / 0.85)`; `--surface-col` (Spaltenfläche) `... / 0.35` / `oklch(1 0 0 / 0.5)`; Sidebar `--side` `oklch(0.220 0.042 256)` (in beiden Themes dunkel) | Karten, Spalten, Dialoge, Menüs, Toasts, Felder, Sidebar |
| Accent (10%) | `--accent` `oklch(0.769 0.124 228)` / `oklch(0.466 0.125 238)` (Cyan); Verlauf `--grad-a` `oklch(0.698 0.133 232)` nach `--grad-b` `oklch(0.640 0.190 273)` mit Text `--on-grad` `oklch(0.150 0.030 261)` | siehe Liste unten |
| Destructive | `--danger-fill` `oklch(0.540 0.190 28)` / `oklch(0.500 0.182 30)` mit `--on-danger` `oklch(1 0 0)` | Nur destruktive Aktionen (Button `data-variant="danger"`) |

Text- und Statustokens (alle aus der Research übernommen):
- Text: `--text` `oklch(0.954 0.017 251)` / `oklch(0.220 0.042 256)`; `--muted` `oklch(0.750 0.039 253)` / `oklch(0.465 0.040 254)`; `--side-text` `oklch(0.788 0.039 253)`.
- Priorität: `--urgent` (rot, hell `oklch(0.484 0.182 30)`), `--medium` (bernstein, hell `oklch(0.476 0.109 67)`), `--low` (grün, hell `oklch(0.455 0.105 158)`), jeweils mit `--tint-*` (10 % Dunkel, 14 % Hell) als Chipfläche. Bedeutung nie nur über Farbe: Chip enthält Icon und Text (Dringend, Mittel, Niedrig).
- Steuerelement-Rahmen: `--border-control` `oklch(0.640 0.035 254)` / `oklch(0.560 0.030 254)` (3:1 für Felder, Radios, Buttons mit Rahmen). `--line` ist nur Dekoration (Kartenränder), nie alleiniges Erkennungsmerkmal eines Steuerelements.
- Fokus: `--focus` = `--accent`; auf der Sidebar `--focus-side` `oklch(0.769 0.124 228)`. Ring 2px, `outline-offset: 3px`; auf Primärbutton Ring in `--text` (3:1 gegen Nachbarfarbe).
- Avatar: 6 Hintergründe (Skizzenwerte `#b45309 #4338ca #0f766e #7e22ce #be185d #1d4ed8` nach OKLCH übernommen, `data-hue="1..6"`), `--on-avatar` Weiß, alle 5,0 bis 6,0:1. Wert wird per `data-*` und Klasse gesetzt, nie per Inline-Style.
- Spalten-Statuspunkte (Skizze `dot`): To do neutral, In Arbeit Cyan, Feedback bernstein, Erledigt grün. Reiner Zusatz neben dem Spaltentitel, nie alleiniger Bedeutungsträger. Müssen als Tokens ins Kontrast-Manifest (3:1 gegen Spaltenfläche).
- Alle zusätzlichen Zustände (Hover, Aktiv, Ausgewählt/`:checked`, Menü-Hover, Toast-Fläche, Platzhaltertext) sind eigene Tokens und stehen im Paar-Manifest `tools/contrast-pairs.mjs`. Deaktiviert ist von 1.4.3 ausgenommen, Platzhaltertext nicht.

Accent reserved for (abschließend, nie "alle interaktiven Elemente"):
1. Primärbutton-Verlauf (`--grad-a` nach `--grad-b`) mit dunklem `--on-grad`-Text, höchstens ein Primärbutton pro Ansicht oder Dialog
2. Fokusring (`--focus`, `--focus-side`)
3. Aktiver Navigationseintrag (3px Cyan-Leiste links plus 14 % Cyan-Tint, `aria-current="page"`)
4. Ausgewählte Option im Segmented Control (Theme, Sprache) und Checkbox/Radio im Zustand "aktiv"
5. Subtask-Fortschrittsbalken (Verlaufsfüllung) und Chip `data-tone="accent"`
6. Links im Fließtext (`--accent`, unterstrichen)
7. Logo-Verlaufskachel

Diese Liste ist abschließend und restriktiv: Jede Accent-Verwendung außerhalb der sieben Punkte ist ein Verstoß und braucht eine Änderung dieses Vertrags.

Nicht erlaubt für Accent: Kartenränder im Ruhezustand, Überschriften, Icons ohne Zustandsbedeutung, Hover auf Karten (dort nur `--border-control`-Abdunklung plus 2px Anheben, entfällt bei reduced motion).

Glas-Garantien:
- Glas = `background: var(--surface)` + `border: 1px solid var(--line)` + `backdrop-filter: blur(12px) saturate(1.2)`.
- Kontrast wird nie über Blur zugesichert, sondern über Alpha-Komposition gegen beide Extremhintergründe (`--bg` und `--bg-glow`) und gestapelt (`--surface` auf `--surface-col`) im Skript `tools/contrast.mjs`. Alpha wird wie im Browser im gamma-kodierten sRGB verrechnet; Tönungs-Chips werden auf allen Flächen inklusive Seitenverlauf geprüft (Gap-Closure 01-11). Ein Paar kann einen Overlay-Stapel tragen (`overlay` als Token oder Liste, von unten nach oben komponiert); Text und muted auf der Spaltenfläche (`col`, `col-glow`) sowie urgent plus Hover (Menüeintrag danger) sind abgesichert, und Text-Paare tragen einen Sicherheitsabstand von 0,05 über dem Minimum (`margin`). Segmented ausgewählt plus Hover erzeugt kein Doppel-Overlay. axe prüft Glas nicht; das Skript ist das alleinige Gate.
- Fallback `@supports not (backdrop-filter: blur(1px))`: opake Fläche. `@media (forced-colors: active)`: `Canvas`-Fläche, `CanvasText`-Rand 1px, kein Filter, kein Verlauf, Fokus `Highlight`, Primärbutton `ButtonFace`/`ButtonText` mit Rahmen.

Theme-Verhalten:
- Standard dunkel laut Projektvorgabe, aber ohne Nutzerwahl folgt die Seite dem System (`color-scheme: light dark`). Annahme: Ohne System-Präferenz rendert der Browser dunkel nur, wenn er dunkel meldet; das statische Fallback ist `color-scheme: dark` im `<meta name="color-scheme" content="dark light">` und `theme_color`/`background_color` `#0a1220`.
- `:root[data-theme="dark|light"]` setzt nur `color-scheme`. Die Sidebar setzt `color-scheme: dark` am Teilbaum und bleibt in beiden Themes dunkel.
- Persistenz nur nach aktiver Nutzerwahl (`join.theme`: `dark|light|system`); beim Laden wird nie geschrieben.

---

## Fokuspunkt und visuelle Hierarchie

- **styleguide.html:** Fokuspunkt ist der Seitentitel (Display 28/700, `h1`) mit dem Theme-/Sprachschalter direkt darunter, weil dort die globale Wirkung der Tokens sofort sichtbar wird. Danach Reihenfolge: Abschnittsüberschriften (Heading 20/700) in der Komponentenreihenfolge des Inventars, innerhalb eines Abschnitts zuerst die Ruhe-Variante, dann die Zustände. Der einzige Primärbutton (Verlauf) im Blickfeld ist der Demo-Button "Aufgabe anlegen" im Abschnitt Button und zieht als Cyan-Fläche den Blick an.
- **App-Shell (Phase 3 bis 4):** Fokuspunkt ist das Board (Spalten auf Glas) auf dem hellsten Bereich des Hintergrundverlaufs oben rechts. Die dunkle Sidebar ist ruhig und rein navigierend; nur der aktive Eintrag trägt Accent. Pro Ansicht gibt es höchstens einen Primärbutton ("Aufgabe anlegen") im Header als einzigen Verlaufs-Akzent. Kartentitel (Heading) dominieren Karten, Meta-Angaben (Label, `--muted`) treten zurück.
- **index.html-Stub:** Logo und Wortmarke zentriert als Fokuspunkt, darunter ein Link zum Styleguide.

---

## Komponentenvertrag (Styleguide-Inventar)

Jede Komponente erscheint im Styleguide in allen Zuständen: Ruhe, Hover, Fokus, Aktiv, Deaktiviert, Fehler (wo zutreffend), in Dunkel und Hell sowie DE und EN.

| Komponente | Markup und Varianten | Verhalten und A11y-Kern |
|------------|----------------------|--------------------------|
| Button | `<button class="btn" data-variant="primary\|secondary\|ghost\|danger">`; Höhe `--target`, Radius 12px, Label 14/700, optional führendes Icon 20px | Primär: Verlauf + `--on-grad`, Schatten `0 8px 24px -10px` in Cyan (entfällt in forced-colors). Icon-only-Buttons haben `aria-label` und mind. 40x40px (44px mobil) |
| Feld | `.field` mit sichtbarem `<label for>`, `<input>`, Hilfetext (`aria-describedby`), Fehlertext | Rahmen `--border-control`, Radius 12px. Fehler: `aria-invalid="true"`, Rahmenstärke 2px in `--urgent`, Fehler-Icon plus Text (1.4.1), Fehlertext beschreibt Problem und Lösung. Kein Placeholder als Label |
| Chip / Tag | `<span class="chip" data-tone="urgent\|medium\|low\|accent\|neutral">` | Text immer sichtbar, Prioritäts-Chips mit Icon (Pfeil doppelt hoch, Gleich, Pfeil doppelt runter). Kein Hover, nicht interaktiv |
| Avatar | `<span class="avatar" data-hue="1..6" aria-hidden="true">AM</span>` plus Name als Text oder `visually-hidden`; 32px (Karte), 40px (Kontaktliste) | Initialen 14/700 Weiß. Überlappender Stapel mit 2px Ring in `--bg`, Stapel nicht interaktiv |
| Dialog | `<dialog aria-labelledby>` mit `showModal()`, Radius 20px, Glasfläche, max. Breite 560px, Padding `lg`, Schließen-Button oben rechts (Icon, `aria-label`) | Fokusfalle, Esc, inerter Hintergrund nativ. Fokus kehrt zum Auslöser zurück. Backdrop `oklch(0.182 0.031 261 / 0.6)`. Mobil (<= 640px): volle Breite, unten verankert. Kein `closedby` |
| Toast | Dauerhafter Container `<div id="toasts" role="status" aria-live="polite">` unten mittig (mobil volle Breite abzüglich 16px) | Glasfläche, Radius 16px, Text 16/400, Aktion (z. B. Rückgängig) als Button, Schließen-Button. Mindestdauer 8 s, Timer pausiert bei Hover und Fokus, mit Aktion kein Auto-Schließen. Max. 3 gleichzeitig, Ein-/Ausblenden mit `--dur` |
| Menü | Disclosure-Muster: `<button popovertarget>` + `<div popover>` mit `<button>`-Einträgen (kein `role=menu`) | Eintragshöhe `--target` (44px mobil), Hover-Fläche als geprüftes Token, Esc und Light-Dismiss nativ, Position per JS (`style.setProperty`), nie über den Viewportrand hinaus |
| Theme-/Sprachschalter | `<fieldset><legend>` + Radios als Segmented Control (Dunkel, Hell, System / Deutsch, English) | Natives Pfeiltasten-Verhalten. Gewählte Option: Cyan-Tint-Fläche plus Haken-Icon (nicht nur Farbe), `:focus-visible` am Label. Optionen mind. `--target` hoch |
| Skip-Link | `<a class="skip" href="#main">` | Erstes fokussierbares Element, bei Fokus sichtbar links oben (8px Abstand), Kontrast gegen `--text`/`--bg` |
| Logo | UI-Variante `<symbol id="logo">` (Verlaufskachel + J mit `currentColor`); Standalone `logo.svg`/`favicon.svg` mit Navy-Platte `#0a1220` und off-white J | Wortmarke "join" in Heading-Stil klein geschrieben neben dem Logo (36px Logo). Das J ist nie fest off-white im UI-Sprite (auf Hell sonst unsichtbar) |
| Stat-/Karten-Flächen | Glas, Radius 16px für Stat-Karte und Karte, Padding `md` | Nur als Styleguide-Beispiele (Karte, Spalte mit Leerzustand), die echte Verwendung folgt in Phase 4 und 6 |

Icons im Phase-1-Sprite (einzige maßgebliche Liste, 13 Lucide-Icons plus 1 eigenes Symbol):
1. plus, 2. x (Schließen), 3. ellipsis (Mehr/Menü), 4. check (Haken), 5. chevrons-up (Dringend), 6. equal (Mittel), 7. chevrons-down (Niedrig), 8. sun, 9. moon, 10. monitor, 11. info, 12. triangle-alert (Warnung, auch Fehler-Icon am Feld), 13. trash-2 (Papierkorb).
Zusätzlich das eigene Symbol `logo` (kein Lucide). Größen 16, 20, 24px.

Favicon und App-Icons: `favicon.svg`, `favicon.ico` (32px), `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png` (maskable, Marke max. 64 % der Kante), `manifest.webmanifest` mit `theme_color`/`background_color` `#0a1220`.

---

## Interaktion und Bewegung

- **Bewegungstokens:** `--dur: 150ms`, `--dur-slow: 250ms`, Easing `cubic-bezier(0.2, 0, 0, 1)`. Bei `prefers-reduced-motion: reduce` werden beide Tokens `0s`, `scroll-behavior: auto`. Kein `!important`, keine Animation ohne Token.
- **Erlaubte Bewegung:** Hover-Anheben 2px (nur `transform`), Farb-/Rahmenwechsel, Dialog/Popover/Toast Ein- und Ausblenden per `@starting-style` (Enhancement, ohne bleibt alles funktional). Keine automatisch laufenden Animationen, kein Parallax.
- **Fokus:** `:focus-visible` überall sichtbar, 2px, mind. 3:1 gegen Nachbarn, nie `outline: none` ohne Ersatz. Fokusreihenfolge folgt der visuellen Reihenfolge.
- **Tastatur:** Dialog (Tab-Schleife, Esc, Rückgabe), Menü (Enter/Leertaste öffnet, Esc schließt, Fokus zurück), Segmented Control (Pfeiltasten), Toast-Aktion per Tab erreichbar.
- **Ankündigungen:** Sprachwechsel meldet kurz "Sprache: English" bzw. "Language: Deutsch" über die Live-Region; Themewechsel meldet "Farbschema: Hell" usw.
- **Zielgrößen:** Alle interaktiven Elemente mind. 24x24px, Standard 40px, mobil 44px. Inline-Links im Fließtext ausgenommen.
- **Reflow:** 320px ohne horizontales Scrollen, auch mit geöffnetem Dialog und Menü. Layout per Flex/Grid mit `minmax(0, 1fr)`, Container Queries für Komponenten.
- **Sprache:** `<html lang>` folgt der Wahl. Datum und Zahlen über `Intl` (Beispiel: `22.12.2026` DE, `12/22/2026` EN). Standard ist Deutsch ohne `navigator.language`-Ableitung (Annahme A4).

---

## Copywriting Contract

Alle Texte kommen aus `src/i18n/de.js` bzw. `en.js` (Key-Parität per Test). Du-Form, sachlich, kein Ausrufezeichen-Jargon, keine Fachbegriffe wie "Fehler 500". Inhalte stehen im Styleguide als Beispiele; die Phase-1-eigenen Elemente (Schalter, Dialog-Demo, Toast-Demo) sind fest vorgegeben.

| Element | Copy DE | Copy EN |
|---------|---------|---------|
| Primary CTA (Styleguide-Demo-Button) | Aufgabe anlegen | Create task |
| Sekundäre Aktion (Dialog-Demo, neben dem Primärbutton) | Änderungen verwerfen | Discard changes |
| Dialog-Demo Primärbutton | Aufgabe anlegen | Create task |
| Theme-Legende | Farbschema | Color scheme |
| Theme-Optionen | Dunkel, Hell, System | Dark, Light, System |
| Sprach-Legende | Sprache | Language |
| Sprach-Optionen | Deutsch, English | Deutsch, English (Eigenbezeichnung, `lang`-Attribut am Label) |
| Skip-Link | Zum Inhalt springen | Skip to content |
| Empty state heading | Noch keine Aufgaben | No tasks yet |
| Empty state body | Lege die erste Aufgabe an, um loszulegen. | Create your first task to get started. |
| Error state (Feld) | Gib eine gültige E-Mail-Adresse ein, zum Beispiel name@beispiel.de. | Enter a valid email address, for example name@example.com. |
| Error state (allgemein, Toast) | Das hat nicht geklappt. Versuche es noch einmal. | That didn't work. Please try again. |
| Pflichtfeld-Fehler | Dieses Feld ist erforderlich. Trage einen Wert ein. | This field is required. Enter a value. |
| Toast-Beispiel mit Aktion | Aufgabe gelöscht. [Rückgängig] | Task deleted. [Undo] |
| Toast Schließen (aria-label) | Meldung schließen | Dismiss message |
| Dialog Schließen (aria-label) | Dialog schließen | Close dialog |
| Menü-Auslöser (aria-label) | Weitere Aktionen | More actions |
| Prioritäten | Dringend, Mittel, Niedrig | Urgent, Medium, Low |
| Destructive confirmation | Phase 1 enthält keine echten destruktiven Aktionen. Muster für spätere Phasen: Löschen nutzt Undo-Toast statt Bestätigungsdialog (TSK-05). Styleguide-Demo: `Aufgabe löschen` mit `data-variant="danger"` löst den Toast "Aufgabe gelöscht. Rückgängig" aus | Delete task, Toast "Task deleted. Undo" |

Regeln: Buttons nennen Verb plus Objekt ("Aufgabe anlegen", nie "OK" oder "Absenden"). Fehlertexte nennen Problem und nächsten Schritt und stehen als Text am Feld, nicht nur als Farbe. Platzhalter ersetzen nie Labels. Übersetzungen enthalten kein HTML (`textContent` only).

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | keine (shadcn nicht eingesetzt) | not applicable |
| Third-party Registries | keine | not applicable |
| Lucide Icons (Einzel-SVG, kopiert, ISC-Lizenz) | 13 Icons laut Liste im Komponentenvertrag (plus `logo` als eigenes Symbol) | Ausführungs-Task, da vor Existenz der Dateien nicht prüfbar. Akzeptanz: `public/icons/icons.svg` enthält kein `<script>`, kein `<style>`, keine `on*`-Attribute, keine externen `href`/`xlink:href` (nur `#`-Fragmente) und nur `<path>`/`<circle>`/`<rect>`/`<line>`/`<polyline>`-Elemente; per `grep` im Task belegt, Ergebnis wird hier mit Datum nachgetragen. Geprüft am 2026-12-22: 13 Icons + logo, test/unit/svg-safety.test.mjs grün (kein script/style/on*/externes href) |
| Manrope (OFL, aus `@fontsource-variable/manrope` per `npm pack`, nicht als Dependency) | `manrope-latin-wght.woff2`, `OFL.txt` | slopcheck-Audit in Research bestanden, keine Runtime-Dependency (QLT-03) |

---

## Annahmen (Auto-Modus)

1. Schriftgrößen 12/13/15/26 px der Skizze werden auf 14/16/20/28 px und Gewichte 400/700 vereinheitlicht (Lesbarkeit, Vertragsvorgabe 3 bis 4 Größen, 2 Gewichte).
2. Radius 14px der Skizzenkarte wird auf 16px normiert (Vielfaches von 4).
3. Primärbutton-Text ist dunkel (`--on-grad`) statt weiß, wegen 2,62:1 in der Skizze. Das ist die einzige sichtbare Abweichung vom Skizzen-Look.
4. Sidebar bleibt in beiden Themes dunkel; ihre Tokens lösen über `color-scheme: dark` am Teilbaum auf.
5. Menü ohne `role=menu` (Disclosure) in Phase 1, Ausbau zum APG-Menü in Phase 5.
6. Zielbrowser-Matrix (Safari >= 18.3) wird wie in der Research empfohlen übernommen.
7. Rechtliche Einordnung von `localStorage` (Theme/Sprache nach aktiver Wahl) bleibt für Phase 7 offen.

---

## Checker Sign-Off

- [ ] Dimension 1 Copywriting: PASS
- [ ] Dimension 2 Visuals: PASS
- [ ] Dimension 3 Color: PASS
- [ ] Dimension 4 Typography: PASS
- [ ] Dimension 5 Spacing: PASS
- [ ] Dimension 6 Registry Safety: PASS

**Approval:** pending
