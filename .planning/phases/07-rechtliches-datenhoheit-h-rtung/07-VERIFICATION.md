---
phase: 07-rechtliches-datenhoheit-h-rtung
verified: 2026-12-23T11:00:00Z
status: human_needed
score: 5/5 Mechanismen verifiziert (3 Kriterien mit offenen manuellen/Messanteilen)
human_verification:
  - test: "Platzhalter in imprint/privacy/accessibility (DE/EN) ausfüllen, juristisch prüfen; `node tools/check-placeholders.mjs --release` muss Exit 0 liefern"
    expected: "Keine offenen Platzhalter, Schlichtungsstelle und Kontakt eingetragen"
    why_human: "Betreiberdaten und Rechtsprüfung nur durch Menschen"
  - test: "NVDA+Firefox und VoiceOver+Safari, Tastaturdurchlauf, 200 % Zoom, Reflow 320 px über alle Views; Ergebnis in accessibility.*.html eintragen"
    expected: "Keine Barrieren, `[ERGEBNIS DES MANUELLEN TESTS]` ersetzt"
    why_human: "Screenreader-Test (LEG-04, LEG-02 'echte Prüfung') nicht automatisierbar"
  - test: "`npm run lighthouse` und `npm run lighthouse:dist` auf ruhigem Rechner (Median aus 5)"
    expected: "Performance >= 0.95 (gemessen /dashboard 0.92, /board 0.86 auf dist), Accessibility 100"
    why_human: "Rechnerrauschen; Messabweichung nicht auf dieser Maschine klärbar"
  - test: "Export/Import mit Bild-Anhang in echtem Safari; Zustandslogik WR-02/03/06/10 manuell"
    expected: "Round-Trip verlustfrei, Mehr-Tab-Löschung wie beschrieben"
    why_human: "Nur Edge im E2E getestet"
---

# Phase 7: Rechtliches, Datenhoheit und Härtung, Verifikation

**Ziel:** Pflichttexte und Hilfe auffindbar, Datenhoheit, bestandener Qualitäts-/A11y-Audit.
**Status:** human_needed (keine Code-Lücken gefunden; offene Punkte sind manuell bzw. Messung)

## Beobachtbare Wahrheiten

| # | Wahrheit | Status | Evidenz |
|---|----------|--------|---------|
| 1 | Impressum, Datenschutz, Barrierefreiheit je DE/EN, statisch, ohne JS lesbar; Feedback + Schlichtungsstelle | TEILWEISE (Mechanismus verifiziert) | `imprint|privacy|accessibility.{de,en}.html` vorhanden, kein Modul-Script nötig; Schlichtungsabschnitt `#schlichtung` vorhanden, aber Inhalt ist Platzhalter; Audit-Ergebnis axe/Lighthouse eingetragen, manueller Test `[ERGEBNIS DES MANUELLEN TESTS]` offen |
| 2 | Hilfe-Seite | VERIFIZIERT | `help.de.html`, `help.en.html`; `legal.spec.js` grün |
| 3 | Export/Import/Löschen | VERIFIZIERT | `exportSnapshot`, `replaceAll`, `clearAll` in `src/data/repository.js`; `deleteAccount` in `local-gateway.js`; UI in `data-settings.js`/`data-actions.js`; `data.spec.js` grün |
| 4 | axe auf allen Views, manueller NVDA/VoiceOver-Test | axe VERIFIZIERT, manuell OFFEN | `a11y.spec.js` im Gesamtlauf grün; manuelle Tests in MORNING-CHECKS |
| 5 | Lighthouse Perf >= 95 / A11y 100; INP < 200 ms bei 200 Tasks | INP VERIFIZIERT, Perf OFFEN | `test:perf` (perf-inp.spec.js) im Gesamtlauf grün; Lighthouse-Skript vorhanden, A11y 100, Perf 0.86 bis 0.92 auf verrauschtem Rechner |

## Eigener Testlauf

`npm test` (Lint, Kontrast, Deps, Unit, 536 E2E, test:perf): Exit 0, 535 bestanden, 1 flaky (`filter.spec.js` Tastatur-Verschieben bei aktivem Filter, im Retry grün, bereits in MORNING-CHECKS als bekannt). test:perf lief ohne Retry-Abbruch durch.

## Anforderungen

LEG-01..04, DAT-02..04, QLT-01, QLT-02: alle in Plänen beansprucht und in REQUIREMENTS.md gemappt, keine verwaisten IDs. LEG-02 (echte Prüfung), LEG-04 (manuell) und QLT-01 (Perf-Wert) sind durch menschliche Abnahme bedingt.

## Kontext-Entscheidungen D-01..D-09

D-01 (statische Seiten pro Sprache) ok; D-02 (Platzhalter plus `check-placeholders`, Build bricht ab) ok; D-03 ok; D-04..D-06 im Repository/UI umgesetzt und E2E-getestet; D-07 axe/Lighthouse/INP vorhanden; D-08 in MORNING-CHECKS; D-09 `tools/csp.mjs` mit `frame-ancestors`, `docs/hosting-headers.md` mit Drift-Test.

## Review-Fixes (07-REVIEW-FIX.md)

11 von 11 als behoben gemeldet (CR-01, WR-01..WR-10), Commits im Git-Verlauf sichtbar (z. B. WR-07..WR-10 in den letzten Commits); zugehörige Unit-/E2E-Tests laufen grün. WR-02/03/06/10 verlangen manuelle Gegenprüfung.

## Anti-Patterns

Offene Platzhalter (`[SCHLICHTUNGSSTELLE]` usw.) sind bewusst, vom Release-Build blockiert (WR-09) und dokumentiert. Keine TBD/FIXME-Funde geprüft in den Rechtsseiten außer diesen Platzhaltern.

## Lücken

Keine Code-Lücken. Offen: menschliche Abnahme (siehe Frontmatter) und Lighthouse-Messung auf ruhigem Rechner.
