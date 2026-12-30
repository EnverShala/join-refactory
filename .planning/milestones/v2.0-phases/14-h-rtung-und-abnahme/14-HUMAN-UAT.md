---
status: partial
phase: 14-h-rtung-und-abnahme
source: [14-VERIFICATION.md]
started: 2026-12-30T06:11:25.045Z
updated: 2026-12-30T06:11:25.045Z
---

## Current Test

[awaiting human testing]

## Tests

### 1. Mit NVDA + Firefox und VoiceOver + Safari Passwortfehler, Importfehler, Import-Duplikat, CONTACT_LINKED, Ansagen im offenen Dialog, Sprachwechsel bei offener Import-Vorschau und Boot-Fehler auslösen
expected: Jede Meldung wird genau einmal angesagt; der Sprachwechsel löst nur die Sprachansage aus
result: [pending]

### 2. Zwei-Nutzer-Durchlauf in echtem Safari (macOS und iOS): Anmeldung, Blob-Anhänge, Konto löschen mit falschem Passwort bei Bildschirmtastatur, Server-Export im Gast-Board per Ersetzen einspielen
expected: Cookie und Anhänge funktionieren, die Fehlermeldung ist sichtbar, der Gast-Import gelingt
result: [pending]

### 3. Auf einem echten Touch-Gerät Drag per Finger und das Verschieben-Menü bedienen, Task-Fuß ansehen
expected: Beides funktioniert, Zielgrößen mindestens 24 px, nichts läuft über
result: [pending]

### 4. Forced Colors, 320 px und 200 % Zoom: Dialogfehler, Import-Vorschau, Task-Fuß, Boot-Fehlerblock; Kontrast auf Glasflächen
expected: Alles sichtbar, bedienbar und lesbar
result: [pending]

### 5. Juristisch bestätigen: Barrierefreiheitserklärung ohne Schlichtungsabschnitt (D-27), 7-Tage-Frist des Änderungsprotokolls (D-16), Aussage zu Sicherungen
expected: Texte sind rechtlich tragfähig
result: [pending]

### 6. Vor dem ersten VPS-Einsatz nginx -t bzw. caddy validate, die mit [vor Einsatz prüfen] markierten Annahmen und eine pg_restore-Probe ausführen; nach dem Deploy Header per curl -I prüfen
expected: Konfiguration wird angenommen, Header und Cache-Regeln stimmen, Wiederherstellung gelingt
result: [pending]

### 7. Entscheiden: Der Lastnachweis des Wackeltests (Plan 14-01) lief mit 2 statt 4 Workern
expected: Abweichung annehmen (Override) oder den Lauf mit --repeat-each 30 und 4 Workern nachholen
result: [pending]

## Summary

total: 7
passed: 0
issues: 0
pending: 7
skipped: 0
blocked: 0

## Gaps
