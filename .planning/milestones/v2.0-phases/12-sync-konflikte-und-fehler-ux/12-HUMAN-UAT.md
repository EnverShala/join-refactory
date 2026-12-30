---
status: partial
phase: 12-sync-konflikte-und-fehler-ux
source: [12-VERIFICATION.md]
started: 2026-12-29T13:48:27Z
updated: 2026-12-29T13:48:27Z
---

## Current Test

[awaiting human testing]

## Tests

### 1. NVDA + Firefox und VoiceOver + Safari: zwei Sitzungen, in A ändern, in B die Ansagen zählen (Sammelansage, Konflikt-Hinweis, Banner, 'Verbindung wiederhergestellt'), mit und ohne offenen Dialog
expected: Jede Meldung wird genau einmal angesagt. Liest der Konflikt-Hinweis doppelt (role=alert plus Fokuswechsel), gilt der Rückfall der UI-SPEC: role=alert entfernen und den Titel per aria-describedby mit dem Text verbinden (src/ui/notify.js)
result: [pending]

### 2. Konflikt in Aufgaben-, Kontakt-, Labels- und Spalten-Dialog (umbenennen, löschen, WIP) nur per Tastatur lösen; Sync-Popover bedienen und mit Esc schließen; 'Rückgängig' im Archiv-Dialog auslösen
expected: Alles erreichbar, Fokus sichtbar und nicht verdeckt, Eingaben bleiben bis zur bewussten Wahl
result: [pending]

### 3. Sichtprüfung von Hervorhebung (auch auf ausgewählter Kontaktzeile), Banner, Statuszeile, sticky Konflikt-Hinweis und Toast im Dialog in Hell, Dunkel, Forced Colors, reduced motion, 320 px und 200 % Zoom
expected: Dezent, erkennbar, nichts verdeckt oder abgeschnitten
result: [pending]

### 4. Zwei echte Browser parallel: in B ziehen (Maus und Touch), tippen und Dialoge offen halten, während A ändert; Tab in den Hintergrund legen und zurückkehren
expected: Nichts springt, kein Fokusverlust; Änderungen erscheinen danach bzw. sofort bei Rückkehr
result: [pending]

### 5. Nicht automatisierte Pfade: Dialog-Hinweis bei Feed-Reset, Konflikte bei Archiv-Zeilenaktionen, spätes Speicherergebnis im Task-Dialog (verwerfen, wieder öffnen, Unteraufgaben umschalten)
expected: Verständliche Meldung, kein stiller Verlust, Fokus bleibt sinnvoll
result: [pending]

## Summary

total: 5
passed: 0
issues: 0
pending: 5
skipped: 0
blocked: 0

## Gaps
