// Gemeinsame Beispieldaten für alle drei Designrichtungen
export const columns = [
  { id: 'todo', title: 'To do' },
  { id: 'progress', title: 'In Arbeit' },
  { id: 'feedback', title: 'Warte auf Feedback' },
  { id: 'done', title: 'Erledigt' },
];

export const people = {
  AM: 'Anja Meyer', BZ: 'Ben Zimmer', EM: 'Elif Mert', MB: 'Max Bauer', SK: 'Sara Kühn', TW: 'Tom Weber',
};

export const tasks = [
  { col: 'todo', label: 'Design', title: 'Onboarding-Flow skizzieren', desc: 'Erste Schritte für neue Teammitglieder entwerfen.', prio: 'low', due: '14. Jan', sub: [0, 3], who: ['SK'] },
  { col: 'todo', label: 'Bug', title: 'Login-Fehler bei Safari', desc: 'Session wird nach Reload nicht wiederhergestellt.', prio: 'urgent', due: 'Heute', sub: null, who: ['BZ', 'TW'] },
  { col: 'progress', label: 'Feature', title: 'Drag & Drop per Tastatur', desc: 'Karten mit Leertaste greifen, Pfeiltasten bewegen.', prio: 'urgent', due: '9. Jan', sub: [2, 5], who: ['AM', 'EM', 'MB'] },
  { col: 'progress', label: 'Design', title: 'Dark-Mode-Tokens', desc: 'Farbpalette in OKLCH für beide Themes.', prio: 'medium', due: '12. Jan', sub: [3, 4], who: ['SK'] },
  { col: 'feedback', label: 'Feature', title: 'Command Palette', desc: 'Strg+K öffnet Schnellaktionen.', prio: 'medium', due: '20. Jan', sub: [4, 4], who: ['EM', 'BZ'] },
  { col: 'done', label: 'Doku', title: 'Barrierefreiheitserklärung', desc: 'BITV-konforme Erklärung inkl. Feedback-Kontakt.', prio: 'low', due: '3. Jan', sub: [2, 2], who: ['TW'] },
  { col: 'done', label: 'Feature', title: 'Kontakte importieren', desc: 'vCard-Import mit Vorschau.', prio: 'medium', due: '2. Jan', sub: null, who: ['MB', 'AM'] },
];

export const prioText = { urgent: 'Dringend', medium: 'Mittel', low: 'Niedrig' };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Rendert das Board in #board mit der übergebenen Karten-Template-Funktion. */
export function renderBoard(cardTpl, colTpl) {
  const el = document.getElementById('board');
  el.innerHTML = columns.map((c) => {
    const items = tasks.filter((t) => t.col === c.id);
    return colTpl(c, items.length, items.map((t) => cardTpl(t, esc)).join(''));
  }).join('');
}

/** Theme-Toggle: hell/dunkel, Standard folgt dem System */
export function initTheme() {
  const btn = document.getElementById('theme');
  if (!btn) return;
  const root = document.documentElement;
  const sys = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const set = (m) => { root.dataset.theme = m; btn.setAttribute('aria-pressed', m === 'dark'); btn.textContent = m === 'dark' ? '☀ Hell' : '☾ Dunkel'; };
  set(sys);
  btn.addEventListener('click', () => set(root.dataset.theme === 'dark' ? 'light' : 'dark'));
}
