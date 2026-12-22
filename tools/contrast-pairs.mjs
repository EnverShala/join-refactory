// Flaechen-Stapel, Paar-Manifest und Deko-Liste fuer das Kontrast-Gate.
// Stapel: Schichtliste von Token-Namen, unterste Schicht immer opak.
// Paar-Feld overlay: Token-Name oder Liste, von unten nach oben komponiert.
// Ein Objekt { mix: [a, b, t] } ist eine virtuelle OKLab-Mischung (Verlauf-Mittelpunkt).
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
  field: ['field-bg'],
  side: ['side'],
  'side-active': ['side', 'side-active'],
  'grad-a': ['grad-a'],
  'grad-b': ['grad-b'],
  'grad-mid': [{ mix: ['grad-a', 'grad-b', 0.5] }],
  danger: ['danger-fill'],
  'avatar-1': ['avatar-1'], 'avatar-2': ['avatar-2'], 'avatar-3': ['avatar-3'],
  'avatar-4': ['avatar-4'], 'avatar-5': ['avatar-5'], 'avatar-6': ['avatar-6'],
};

export const SURFACES = ['bg', 'bg-glow', 'glass', 'glass-glow', 'glass-in-col', 'glass-in-col-glow',
  'glass-on-glass', 'glass-on-glass-glow', 'dialog', 'dialog-glow', 'solid'];
const GLASS = SURFACES.filter((s) => s !== 'bg' && s !== 'bg-glow');
const GRAD = ['grad-a', 'grad-b', 'grad-mid'];
const AVATARS = [1, 2, 3, 4, 5, 6].map((n) => `avatar-${n}`);

const tones = ['urgent', 'medium', 'low', 'accent'];
export const PAIRS = [
  { fg: 'text', on: SURFACES, min: 4.5 },
  { fg: 'muted', on: SURFACES, min: 4.5 },
  { fg: 'accent', on: SURFACES, min: 4.5 },
  { fg: 'focus', on: SURFACES, min: 3 },
  { fg: 'border-control', on: [...SURFACES, 'field'], min: 3 },
  { fg: 'text', on: ['field'], min: 4.5 },
  { fg: 'placeholder', on: ['field'], min: 4.5 },
  // Chips stehen im Styleguide direkt auf dem Seitenverlauf (bg/bg-glow), daher alle SURFACES.
  ...tones.map((t) => ({ fg: t, on: SURFACES, min: 4.5, overlay: `tint-${t}` })),
  { fg: 'muted', on: SURFACES, min: 4.5, overlay: 'hover' },
  { fg: 'urgent', on: SURFACES, min: 4.5 },
  { fg: 'text', on: GLASS, min: 4.5, overlay: 'hover' },
  { fg: 'text', on: GLASS, min: 4.5, overlay: 'tint-accent' },
  { fg: 'accent', on: GLASS, min: 3, overlay: 'tint-accent' },
  { fg: 'on-grad', on: GRAD, min: 4.5 },
  { fg: 'on-danger', on: ['danger'], min: 4.5 },
  { fg: 'on-avatar', on: AVATARS, min: 4.5 },
  ...['dot-todo', 'dot-progress', 'dot-feedback', 'dot-done'].map((d) => ({ fg: d, on: ['col', 'col-glow'], min: 3 })),
  { fg: 'side-text', on: ['side', 'side-active'], min: 4.5, themes: ['dark'] },
  { fg: 'text', on: ['side-active'], min: 4.5, themes: ['dark'] },
  { fg: 'focus-side', on: ['side'], min: 3, themes: ['dark'] },
];

// Nur Deko, WCAG 1.4.11 nicht gefordert.
export const DECORATIVE = ['line', 'shadow-grad'];
