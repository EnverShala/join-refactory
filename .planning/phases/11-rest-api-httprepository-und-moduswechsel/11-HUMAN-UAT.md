---
status: partial
phase: 11-rest-api-httprepository-und-moduswechsel
source: [11-VERIFICATION.md]
started: 2026-12-29T03:00:06Z
updated: 2026-12-29T03:00:06Z
---

## Current Test

[awaiting human testing]

## Tests

### 1. Entscheidung zu AUTH-14 / Success Criterion 6
Bei offenem Spalten-Dialog (Name, WIP-Limit) oder Labels-Dialog (neuer Name, Farbe) die Sitzung ablaufen lassen und speichern.
expected: Entweder wird der Verlust dieser Eingaben akzeptiert (Override zu SC6, Entwurfserhalt nur für Task- und Kontakt-Dialog laut 11-CONTEXT.md; Empfehlung: annehmen, Vorlage in 11-VERIFICATION.md), oder es wird nachgebessert.
result: passed (Override, 2026-12-29: Einschränkung im autonomen Lauf nach Nutzerregel angenommen, Bestätigung in MORNING-CHECKS.md)

### 2. Zwei echte Browser mit zwei Konten
Anlegen, bearbeiten, verschieben (Maus, Touch, Tastatur), löschen, Bild hochladen, jeweils neu laden.
expected: Das Server-Board fühlt sich wie das lokale an. Keine spürbaren Hänger, kein Fokusverlust, keine Speicher-Meldungen.
result: [pending]

### 3. Screenreader-Ansagen (NVDA, VoiceOver)
Verschiebe-Konflikt, „bereits gelöscht“, Undo, Login-Hinweis nach Sitzungsablauf, „Entwurf wiederhergestellt“, jeweils mit und ohne offenen Dialog.
expected: Jede Meldung wird genau einmal angesagt.
result: [pending]

### 4. Echter Netzabbruch
WLAN aus oder Server stoppen beim Speichern, Verschieben, Bild-Upload und Seitenstart, danach erneut speichern.
expected: Verständliche Meldung, Eingaben bleiben, kein Rückfall auf lokale Daten, kein Duplikat. Ein Timeout mit erneutem Speichern nach fremder Änderung ergibt eine Konfliktmeldung (createOnce mit Basisversion).
result: [pending]

### 5. Löschen mit keepalive in anderen Browsern
Task löschen und vor Ablauf des Toasts die Seite wechseln, auch in Firefox und Safari.
expected: Der Task ist danach beim zweiten Nutzer weg.
result: [pending]

## Summary

total: 5
passed: 1
issues: 0
pending: 4
skipped: 0
blocked: 0

## Gaps
