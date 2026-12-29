---
status: partial
phase: 13-konto-team-identit-t-und-datenhoheit
source: [13-VERIFICATION.md]
started: 2026-12-29T21:59:48Z
updated: 2026-12-29T21:59:48Z
---

## Current Test

[awaiting human testing]

## Tests

### 1. NVDA + Firefox und VoiceOver + Safari: Import-Vorschau-Status, Importergebnis, Passwortfehler beim Konto löschen, Kontakt-Konflikt
expected: Jede Meldung wird genau einmal angesagt, keine Doppelansage durch role=alert plus Fokus
result: [pending]

### 2. Echtes iOS- und Android-Gerät mit Bildschirmtastatur: Task- und Kontakt-Dialog mit Konflikt-Hinweis, Import- und Konto-löschen-Dialog
expected: Fokussiertes Feld bleibt sichtbar, Dialogfuß deckend (Safe-Area), kein Sprung beim Hinweis
result: [pending]

### 3. Sichtprüfung Hell und Dunkel, Forced Colors, 320 px, 200 % Zoom: Folgenliste beim Konto löschen, Import-Vorschau, alle Dialogfüße
expected: Lesbar, nichts abgeschnitten, Fokus sichtbar und nicht verdeckt
result: [pending]

### 4. Juristische Prüfung der Datenschutzerklärung „Team-Version mit Server“ (DE/EN), siehe MORNING-CHECKS „Juristisch prüfen (Phase 13)“
expected: Rechtsgrundlagen (lit. b oder lit. f für Kontaktdaten Dritter), § 25 Abs. 2 Nr. 2 TDDDG, Backup-Rotation, Log-Fristen, AV-Vertrag und Verweis aufs Impressum für fremde Betreiber bestätigt
result: [pending]

### 5. Zwei Nutzer im selben Team-Board: A importiert, B sieht die Daten; A löscht sein Konto, B sieht die Tasks ohne A-Zuweisung, und As Kontakt ist verschwunden
expected: Verhalten wie in Hilfe und Datenschutz beschrieben
result: [pending]

## Summary

total: 5
passed: 0
issues: 0
pending: 5
skipped: 0
blocked: 0

## Gaps
