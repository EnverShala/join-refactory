// Flaechen-Stapel, Paar-Manifest und Deko-Liste fuer das Kontrast-Gate.
// Stapel: Schichtliste von Token-Namen, unterste Schicht immer opak.
// Optionales Paar-Feld margin: Sicherheitsabstand über min (Gate: ratio >= min + margin).
// Paar-Feld overlay: Token-Name oder Liste, von unten nach oben komponiert.
// Ein Objekt { mix: [a, b, t] } ist eine virtuelle OKLab-Mischung (Verlauf-Mittelpunkt).
import { LABEL_COLORS } from '../src/data/schema.js';

export const STACKS = {
  bg: ['bg'],
  'bg-glow': ['bg-glow'],
  glass: ['bg', 'surface'],
  'glass-glow': ['bg-glow', 'surface'],
  col: ['bg', 'surface-col'],
  'col-glow': ['bg-glow', 'surface-col'],
  'glass-in-col': ['bg', 'surface-col', 'surface'],
  'glass-in-col-glow': ['bg-glow', 'surface-col', 'surface'],
  'glass-on-glass': ['bg', 'surface', 'surface'],
  'glass-on-glass-glow': ['bg-glow', 'surface', 'surface'],
  dialog: ['bg', 'backdrop', 'surface'],
  'dialog-glow': ['bg-glow', 'backdrop', 'surface'],
  solid: ['bg', 'surface-solid'],
  placeholder: ['bg', 'surface-col', 'tint-neutral'],
  'placeholder-glow': ['bg-glow', 'surface-col', 'tint-neutral'],
  note: ['bg', 'surface', 'tint-neutral'],
  'note-glow': ['bg-glow', 'surface', 'tint-neutral'],
  field: ['field-bg'],
  // Fremd geänderte Karte: --tint-remote ersetzt die Kartenfläche auf der Spalte.
  'card-remote': ['bg', 'surface-col', 'tint-remote'],
  'card-remote-glow': ['bg-glow', 'surface-col', 'tint-remote'],
  'bg-blob-a': ['bg', 'blob-a'],
  'bg-blob-b': ['bg', 'blob-b'],
  'glass-blob-a': ['bg', 'blob-a', 'surface'],
  'glass-blob-b': ['bg', 'blob-b', 'surface'],
  side: ['bg', 'side'],
  'side-glow': ['bg-glow', 'side'],
  'side-blob-a': ['bg', 'blob-a', 'side'],
  'side-blob-b': ['bg', 'blob-b', 'side'],
  // Übersicht (Quick 270101-rt8 Plan 00): Aurora ersetzt die html-Blobs (html:has(.aurora)); Flecken können sich
  // überlappen (aurora-ab). bg-glow ist in beiden Themes der ungünstigste Grund und deckt die Fläche ohne Glow ab.
  // Die aurora-blob-*-Stapel entfallen, weil unter der Aurora keine html-Blobs mehr liegen.
  aurora: ['bg-glow', 'aurora-a'],
  'aurora-b': ['bg-glow', 'aurora-b'],
  'aurora-ab': ['bg-glow', 'aurora-a', 'aurora-b'],
  'glass-aurora': ['bg-glow', 'aurora-a', 'surface'],
  'glass-aurora-b': ['bg-glow', 'aurora-b', 'surface'],
  'glass-aurora-ab': ['bg-glow', 'aurora-a', 'aurora-b', 'surface'],
  'grad-a': ['grad-a'],
  'grad-b': ['grad-b'],
  'grad-mid': [{ mix: ['grad-a', 'grad-b', 0.5] }],
  danger: ['danger-fill'],
  'avatar-1': ['avatar-1'], 'avatar-2': ['avatar-2'], 'avatar-3': ['avatar-3'],
  'avatar-4': ['avatar-4'], 'avatar-5': ['avatar-5'], 'avatar-6': ['avatar-6'],
  ...Object.fromEntries(LABEL_COLORS.map((c) => [`label-${c}`, [`label-${c}-bg`]])),
};

// Worst Case für Header und Bottom-Nav (Quick 270101-kiq): Unter dem Shell-Glas scrollen Inhalte durch.
// Untergrund = jede deckende Flächenfarbe. Reine Textfarben (text, muted, on-*, label-*-fg) zählen nicht:
// blur(16–24px) mittelt dünne Glyphen mit ihrer Umgebung. Ohne backdrop-filter greift der deckende Fallback (solid).
const UNDER = ['bg', 'bg-glow', 'surface-solid', 'blob-a', 'blob-b', 'grad-a', 'grad-b', 'danger-fill',
  ...[1, 2, 3, 4, 5, 6].map((n) => `avatar-${n}`), ...LABEL_COLORS.map((c) => `label-${c}-bg`),
  'dot-todo', 'dot-progress', 'dot-feedback', 'dot-done', 'aurora-a', 'aurora-b'];
for (const t of UNDER) STACKS[`side-over-${t}`] = ['bg', t, 'side'];
STACKS['side-over-aurora-ab'] = ['bg', 'aurora-a', 'aurora-b', 'side'];

// Übersicht (Quick 270101-qwk): blanker Seitengrund unter der Aurora. Dort stehen nur Begrüßung, Untertitel,
// Sync-Zeile, Fußzeile und Export-Erinnerung (eigene Paare unten); Chips und Hover nur auf Glas, daher nur
// glass-* in SURFACES. Quick 270101-rt8 Plan 00: aurora-ab (Überlappung) ist Teil von AURORA; Paare, die über
// ...AURORA laufen (auch die Spotlight-Paare aus Plan 01), erben den Überlappungsfall ohne eigene Einträge.
const AURORA = ['aurora', 'aurora-b', 'aurora-ab'];
export const SURFACES = ['bg', 'bg-glow', 'glass', 'glass-glow', 'glass-in-col', 'glass-in-col-glow',
  'glass-on-glass', 'glass-on-glass-glow', 'dialog', 'dialog-glow', 'solid',
  'bg-blob-a', 'bg-blob-b', 'glass-blob-a', 'glass-blob-b',
  ...AURORA.map((a) => `glass-${a}`)];
// Shell-Glas (Sidebar, Top-Bar, Bottom-Nav) inklusive deckendem Fallback.
const SIDE = ['side', 'side-glow', 'side-blob-a', 'side-blob-b', 'solid', ...UNDER.map((t) => `side-over-${t}`),
  'side-over-aurora-ab'];
const GLASS = SURFACES.filter((s) => s !== 'bg' && s !== 'bg-glow');
const GRAD = ['grad-a', 'grad-b', 'grad-mid'];
const AVATARS = [1, 2, 3, 4, 5, 6].map((n) => `avatar-${n}`);
const SPOT = ['glass', 'glass-glow', 'glass-blob-a', 'glass-blob-b', ...AURORA.map((a) => `glass-${a}`)];

const tones = ['urgent', 'medium', 'low', 'accent'];
export const PAIRS = [
  { fg: 'text', on: SURFACES, min: 4.5, margin: 0.05 },
  { fg: 'muted', on: SURFACES, min: 4.5, margin: 0.05 },
  { fg: 'accent', on: SURFACES, min: 4.5, margin: 0.05 },
  { fg: 'focus', on: SURFACES, min: 3 },
  { fg: 'border-control', on: [...SURFACES, 'field'], min: 3 },
  { fg: 'text', on: ['field'], min: 4.5, margin: 0.05 },
  { fg: 'placeholder', on: ['field'], min: 4.5, margin: 0.05 },
  // Chips stehen im Styleguide direkt auf dem Seitenverlauf (bg/bg-glow), daher alle SURFACES.
  ...tones.map((t) => ({ fg: t, on: SURFACES, min: 4.5, overlay: `tint-${t}` })),
  { fg: 'muted', on: SURFACES, min: 4.5, overlay: 'hover' },
  { fg: 'urgent', on: SURFACES, min: 4.5, margin: 0.05 },
  { fg: 'text', on: SURFACES, min: 4.5, overlay: 'tint-urgent' },
  { fg: 'text', on: GLASS, min: 4.5, overlay: 'hover' },
  { fg: 'text', on: GLASS, min: 4.5, overlay: 'tint-accent' },
  // Menüeintrag danger mit Hover/Fokus (menu.css): urgent auf Glas plus --hover.
  { fg: 'urgent', on: GLASS, min: 4.5, overlay: 'hover', margin: 0.05 },
  // Spaltenüberschrift und Empty State stehen direkt auf der Spaltenfläche (card.css).
  { fg: 'text', on: ['col', 'col-glow'], min: 4.5, margin: 0.05 },
  { fg: 'muted', on: ['col', 'col-glow'], min: 4.5, margin: 0.05 },
  // Segmented ausgewählt plus Hover erzeugt kein Doppel-Overlay (background-Kurzschreibweise setzt
  // background-image zurück, im Browser geprüft), daher kein Stapel-Paar. Das Häkchen (accent auf
  // tint-accent) deckt das Chip-Paar der Tönungen bereits mit 4,5 ab (IN-01).
  { fg: 'on-grad', on: GRAD, min: 4.5 },
  { fg: 'on-danger', on: ['danger'], min: 4.5 },
  // Knöpfe (button.css): Hover legt eine, :active zwei --hover-Ebenen auf die Fläche.
  { fg: 'on-grad', on: GRAD, min: 4.5, overlay: 'hover' },
  { fg: 'on-grad', on: GRAD, min: 4.5, overlay: ['hover', 'hover'] },
  { fg: 'on-danger', on: ['danger'], min: 4.5, overlay: 'hover' },
  { fg: 'on-danger', on: ['danger'], min: 4.5, overlay: ['hover', 'hover'] },
  { fg: 'text', on: GLASS, min: 4.5, overlay: ['hover', 'hover'] },
  { fg: 'urgent', on: GLASS, min: 4.5, overlay: ['hover', 'hover'] },
  { fg: 'on-avatar', on: AVATARS, min: 4.5 },
  ...['dot-todo', 'dot-progress', 'dot-feedback', 'dot-done'].map((d) => ({ fg: d, on: ['col', 'col-glow'], min: 3 })),
  // Board (Phase 4): Badges auf Tint, Karte und Spalte (surface-solid), Progress gegen Track.
  { fg: 'urgent', on: ['solid'], min: 4.5, overlay: 'tint-urgent' },
  { fg: 'medium', on: ['solid'], min: 4.5, overlay: 'tint-medium' },
  { fg: 'low', on: ['solid'], min: 4.5, overlay: 'tint-low' },
  { fg: 'muted', on: ['solid'], min: 4.5, overlay: 'hover' },
  { fg: 'urgent', on: ['solid'], min: 4.5, margin: 0.05 },
  { fg: 'muted', on: ['solid'], min: 4.5, margin: 0.05 },
  { fg: 'text', on: ['solid'], min: 4.5, margin: 0.05 },
  { fg: 'border-control', on: ['placeholder', 'placeholder-glow'], min: 3 },
  { fg: 'muted', on: ['placeholder', 'placeholder-glow'], min: 4.5, margin: 0.05 },
  // Phase 7: Platzhalter (mark), Hinweisbox/Export-Erinnerung, Import-Fehlerbox, Footer und Links im Fliesstext.
  { fg: 'text', on: ['placeholder', 'placeholder-glow'], min: 4.5, margin: 0.05 },
  { fg: 'text', on: ['note', 'note-glow'], min: 4.5, margin: 0.05 },
  { fg: 'border-control', on: ['note', 'note-glow'], min: 3 },
  { fg: 'urgent', on: ['dialog', 'dialog-glow'], min: 4.5, margin: 0.05 },
  { fg: 'muted', on: ['note', 'note-glow'], min: 4.5 },
  { fg: 'side-text', on: SIDE, min: 4.5, margin: 0.05 },
  { fg: 'side-text', on: SIDE, min: 4.5, overlay: 'hover' },
  { fg: 'text', on: SIDE, min: 4.5, margin: 0.05, overlay: 'side-active' },
  { fg: 'text', on: SIDE, min: 4.5, margin: 0.05 },
  { fg: 'muted', on: SIDE, min: 4.5, margin: 0.05 },
  { fg: 'accent', on: SIDE, min: 4.5, overlay: 'tint-accent' },
  { fg: 'focus', on: SIDE, min: 3 },
  // Board-Toolbar (Quick p1c) steht auf dem Shell-Glas: aktiver Filter-Chip und Chip-Rand.
  { fg: 'text', on: SIDE, min: 4.5, margin: 0.05, overlay: 'tint-neutral' },
  { fg: 'border-control', on: SIDE, min: 3 },
  { fg: 'accent', on: SIDE, min: 3, overlay: 'side-active' },
  // Hervorhebung fremder Änderungen (Phase 12): Kartentext, Accent-Ring, Kontaktzeile.
  { fg: 'text', on: ['card-remote', 'card-remote-glow'], min: 4.5, margin: 0.05 },
  { fg: 'muted', on: ['card-remote', 'card-remote-glow'], min: 4.5, margin: 0.05 },
  { fg: 'accent', on: ['card-remote', 'card-remote-glow', 'solid', 'col', 'col-glow'], min: 3 },
  { fg: 'muted', on: GLASS, min: 4.5, overlay: 'tint-accent' },
  // Übersicht (Quick 270101-qwk): Text, Links und Fokus direkt auf dem Seitengrund unter der Aurora.
  // Quick 270101-rt8 Plan 00: accent entfällt. Beleg: Die Fußzeilen-Links sind --muted (shell.css .legal-foot a,
  // Hover/aktuell --text), der Link der Export-Erinnerung --text (stats.css), Sync-Zeile und Sync-Banner nutzen
  // --muted/--text und currentColor-Icons (sync.css, sync-status.js); Kachel-Links stehen auf Glas (glass-aurora*).
  // Der Fokusring (--focus, gleicher Farbwert wie --accent) bleibt unten mit 3:1 geprüft.
  ...['text', 'muted'].map((fg) => ({ fg, on: AURORA, min: 4.5, margin: 0.05 })),
  { fg: 'focus', on: AURORA, min: 3 },
  // Übersicht (Quick 270101-qwk): Export-Erinnerung über der Aurora: Text, Link, Icon und Ghost-Knopf (Hover eine
  // --hover-Ebene) in --text, Fokusring der Links und Knöpfe auf tint-neutral.
  // Quick 270101-rt8 Plan 00: muted, accent und border-control auf tint-neutral entfallen. Beleg: stats.css
  // .export-reminder setzt color: var(--text) für sich und & a, der Ghost-Knopf (button.css) hat color: var(--text)
  // und border transparent, der Rand ist var(--border) (kein Token, also currentColor = --text, vom text-Paar
  // gedeckt); dashboard.html/dashboard.js setzen darin keine weitere Farbe.
  { fg: 'text', on: AURORA, min: 4.5, margin: 0.05, overlay: 'tint-neutral' },
  { fg: 'text', on: AURORA, min: 4.5, margin: 0.05, overlay: ['tint-neutral', 'hover'] },
  { fg: 'focus', on: AURORA, min: 3, overlay: 'tint-neutral' },
  // Sync-Zeile: Secondary-Knopf (text auf surface) über glass-aurora* in SURFACES, sein Rand gegen den Grund.
  { fg: 'border-control', on: AURORA, min: 3 },
  // Übersicht: Füllung des Fortschrittsbalkens gegen die Spur (1.4.11). Das überfällige Datum in
  // „Als Nächstes fällig“ (urgent auf Glas plus tint-urgent) decken die tones-Paare oben ab.
  { fg: 'accent', on: GLASS, min: 3, overlay: 'hover' },
  // Label-Pillen (Phase 6): Text auf Pillenfläche, Rand (= Text) gegen Kartenfläche.
  ...LABEL_COLORS.map((c) => ({ fg: `label-${c}-fg`, on: [`label-${c}`], min: 4.5, margin: 0.05 })),
  ...LABEL_COLORS.map((c) => ({ fg: `label-${c}-fg`, on: ['glass-in-col', 'glass-in-col-glow'], min: 3 })),
  // Karten (Quick 270101-kiq): Prioritätskante und Fortschrittsring (Füllung gegen Spur) auf jeder Kartenfläche.
  ...['urgent', 'medium', 'low'].map((p) => ({ fg: p, on: ['solid', 'card-remote', 'card-remote-glow'], min: 3 })),
  { fg: 'accent', on: ['solid', 'card-remote', 'card-remote-glow'], min: 3, overlay: 'hover' },
  // Zielspalte beim Ziehen: deckende Spaltenfläche plus Overlay tint-accent (auch der klebende Kopf).
  { fg: 'text', on: ['solid'], min: 4.5, margin: 0.05, overlay: 'tint-accent' },
  { fg: 'muted', on: ['solid'], min: 4.5, margin: 0.05, overlay: 'tint-accent' },
  { fg: 'muted', on: ['solid'], min: 4.5, overlay: ['tint-accent', 'hover'] },
  { fg: 'urgent', on: ['solid'], min: 4.5, overlay: 'tint-accent' },
  { fg: 'border-control', on: ['solid'], min: 3, overlay: 'tint-accent' },
  ...['dot-todo', 'dot-progress', 'dot-feedback', 'dot-done'].map((d) => ({ fg: d, on: ['solid'], min: 3, overlay: 'tint-accent' })),
  // Paket Glanz (Quick 270101-rt8): Shimmer auf dem Primärknopf in Ruhe, Hover und :active, jeweils mit Glanzspitze.
  // Glanz unter dem Text: ::after liegt per isolation/z-index -1 zwischen Verlauf und Text, Overlay gilt nur für die Fläche.
  // Der Fokusring (outline-color: var(--text)) liegt außerhalb des Knopfes, der Glanz (inset 0) nie darunter: kein Paar.
  { fg: 'on-grad', on: GRAD, min: 4.5, overlay: 'shine' },
  { fg: 'on-grad', on: GRAD, min: 4.5, overlay: ['hover', 'shine'] },
  { fg: 'on-grad', on: GRAD, min: 4.5, overlay: ['hover', 'hover', 'shine'] },
  // Spotlight der Kacheln (Plan 02): Kachel-Hover (--tint-neutral über dem Kachelglas) plus Lichtkegel --spot.
  // Das Hover behält --surface (stats.css), ohne Glas läge muted auf der Aurora dunkel bei 4,05. danger-fill (Warn-Icon
  // der Überfällig-Kachel) fehlt bewusst: Es ergänzt nur das sichtbare Label, schon auf glass-aurora dunkel 2,51.
  ...['text', 'muted'].map((fg) => ({ fg, on: SPOT, min: 4.5, margin: 0.05, overlay: ['tint-neutral', 'spot'] })),
  { fg: 'border-control', on: SPOT, min: 3, overlay: ['tint-neutral', 'spot'] },
];

// Nur Deko, WCAG 1.4.11 nicht gefordert.
export const DECORATIVE = ['line', 'shadow-grad', 'side-edge', 'head-fade'];
