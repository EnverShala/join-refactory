// @ts-check
// Demo-Inhalte für den Gast (DE). Strukturgleich zu demo-en.js. Alle Personen und Adressen sind erfunden.
export default {
  labels: [
    { name: 'Design', color: 'violet' },
    { name: 'Entwicklung', color: 'blue' },
    { name: 'Marketing', color: 'orange' },
    { name: 'Organisation', color: 'teal' },
    { name: 'Dringend', color: 'red' },
  ],
  contacts: [
    { name: 'Anna Beispiel', email: 'anna.beispiel@example.com', phone: '+49 30 1234501' },
    { name: 'Ben Muster', email: 'ben.muster@example.com', phone: '+49 30 1234502' },
    { name: 'Clara Vogel', email: 'clara.vogel@example.com', phone: '+49 30 1234503' },
    { name: 'David Lang', email: 'david.lang@example.com', phone: '+49 30 1234504' },
    { name: 'Emma Roth', email: 'emma.roth@example.com', phone: '+49 30 1234505' },
    { name: 'Felix Sommer', email: 'felix.sommer@example.com', phone: '+49 30 1234506' },
  ],
  tasks: [
    { title: 'Teamziele für das Quartal festlegen', description: 'Sammle Vorschläge im Team und fasse sie auf einer Seite zusammen.', columnIndex: 0, priority: 'medium', dueInDays: 7, contactIdx: [0, 1], labelIdx: [3] },
    { title: 'Startseite neu gestalten', description: 'Entwirf eine klarere Startseite mit größeren Schaltflächen.', columnIndex: 0, priority: 'urgent', dueInDays: 3, contactIdx: [2], labelIdx: [0, 4], subtasks: [{ title: 'Entwurf zeichnen', done: true }, { title: 'Feedback einholen', done: false }] },
    { title: 'Newsletter vorbereiten', description: 'Themen sammeln und einen Versandtermin abstimmen.', columnIndex: 0, priority: 'low', dueInDays: 14, contactIdx: [4], labelIdx: [2] },
    { title: 'Feedback der Kundschaft auswerten', description: 'Fasse die Rückmeldungen der letzten Woche in drei Kernaussagen zusammen.', columnIndex: 0, priority: 'medium', dueInDays: 10, contactIdx: [5, 0], labelIdx: [3] },
    { title: 'Anmeldeformular umsetzen', description: 'Das Formular prüft Eingaben und zeigt verständliche Fehlermeldungen.', columnIndex: 1, priority: 'urgent', dueInDays: 2, contactIdx: [1], labelIdx: [1, 4], subtasks: [{ title: 'Validierung', done: true }, { title: 'Fehlertexte', done: false }, { title: 'Tests', done: false }] },
    { title: 'Icons vereinheitlichen', description: 'Alle Symbole auf gleiche Strichstärke und Größe bringen.', columnIndex: 1, priority: 'low', dueInDays: 6, contactIdx: [2], labelIdx: [0] },
    { title: 'Social-Media-Plan erstellen', description: 'Beiträge für vier Wochen planen.', columnIndex: 1, priority: 'medium', dueInDays: 9, contactIdx: [4, 3], labelIdx: [2] },
    { title: 'Barrierefreiheit prüfen', description: 'Teste die wichtigsten Seiten mit Tastatur und Screenreader.', columnIndex: 2, priority: 'urgent', dueInDays: 4, contactIdx: [3], labelIdx: [1] },
    { title: 'Release-Notizen schreiben', description: 'Die wichtigsten Neuerungen in einfachen Worten beschreiben.', columnIndex: 2, priority: 'medium', dueInDays: 5, contactIdx: [0], labelIdx: [3] },
    { title: 'Datensicherung testen', description: 'Export und Import einmal komplett durchspielen.', columnIndex: 2, priority: 'low', dueInDays: 12, contactIdx: [1, 5], labelIdx: [1] },
    { title: 'Projekt-Kickoff durchführen', description: 'Ziele, Rollen und Termine mit dem ganzen Team besprechen.', columnIndex: 3, priority: 'medium', dueInDays: -3, contactIdx: [0, 2], labelIdx: [3] },
    { title: 'Logo-Varianten abstimmen', description: 'Die Variante mit dem klarsten Kontrast wurde gewählt.', columnIndex: 3, priority: 'low', dueInDays: -6, contactIdx: [2], labelIdx: [0], subtasks: [{ title: 'Varianten sammeln', done: true }, { title: 'Abstimmung', done: true }] },
  ],
};
