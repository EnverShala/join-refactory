---
phase: 01-fundament-designsystem-tiefsee
plan: 10
subsystem: testing
tags: [playwright, axe, a11y, i18n, theme, keyboard, cls]
requires:
  - phase: 01-09
    provides: E2E-Abnahme Teil A, Helpers, Styleguide
provides:
  - E2E-Belege für Theme (FND-03) und Sprache (FND-06) inkl. Persistenzregeln
  - Tastaturpfade für Dialog, Menü, Toast, Segmented Control
  - axe WCAG 2.2 AA in vier Kombinationen plus offener Dialog und Menü
  - CLS-Messung beim Font-Swap (Annahme A2)
  - 01-VALIDATION.md auf green / nyquist_compliant
affects: [phase-verification, uat]
tech-stack:
  added: []
  patterns: ["page.clock für Toast-Timer", "Tab-Navigation zum Toast-Bereich am DOM-Ende"]
key-files:
  created:
    - test/e2e/theme.spec.js
    - test/e2e/i18n.spec.js
    - test/e2e/keyboard.spec.js
    - test/e2e/a11y.spec.js
    - test/e2e/cls.spec.js
  modified:
    - .planning/phases/01-fundament-designsystem-tiefsee/01-VALIDATION.md
key-decisions:
  - "Dialog-Fokusfalle wird als 'Fokus bleibt im Dialog oder wandert in die Browser-Oberfläche (activeElement = body)' geprüft, weil natives showModal() in Chromium so arbeitet"
  - "Kein Produktcode geändert: alle Tests liefen gegen den vorhandenen Stand grün"
requirements-completed: [FND-03, FND-06, FND-04, FND-08, FND-01]
duration: 20min
completed: 2026-12-22
---

# Phase 1 Plan 10: E2E-Abnahme Teil B Summary

**Fünf Playwright-Specs belegen Theme-/Sprachpersistenz (nichts gespeichert ohne Wahl), Tastaturbedienung, axe-Sauberkeit in vier Theme-x-Sprache-Kombinationen und CLS = 0 beim Font-Swap; die Suite ist mit 71 E2E-Tests plus Unit grün.**

## Durchgeführt

- **Task 1** (`93366a1`): `theme.spec.js` (7 Tests: Systemfolge ohne Reload, `localStorage.length === 0`, Hell wählen und Reload, System entfernt `data-theme`, manipulierter Wert `<img src=x>`, Ansage "Farbschema: Hell", kein FOUC) und `i18n.spec.js` (6 Tests: Standard DE trotz `en-US`, EN-Formate `12/22/2026` / `1,234.5` / `3 tasks`, Ansage mit `lang="de"`, Rückwechsel, `en.js` nur einmal nach Wechsel, manipulierter Wert `../../evil`).
- **Task 2** (`30c561c`): `keyboard.spec.js` (6 Tests), `a11y.spec.js` (axe für dark/light x de/en: Styleguide, offener Dialog, offenes Menü, Startseite = 16 Scans, keine Verstöße), `cls.spec.js` (`/` und `/styleguide`). `01-VALIDATION.md` auf `status: green`, `nyquist_compliant: true`, `wave_0_complete: true`, drei Zeilen ergänzt (cls, contrast-probe, smoke).
- **Task 3**: Checkpoint im Auto-Modus automatisch freigegeben (siehe unten); die automatisierte Verifikation `npm test` ist grün (Lint, Kontrast, Deps, Unit, 71 E2E).

## CLS-Messung (Annahme A2)

Gemessen: `/` = 0, `/styleguide` = 0 (Grenze 0.1). Die Fallback-Metriken in `styles/20-base.css` (`size-adjust: 99.7%`, `ascent-override: 106.9%`, `descent-override: 30.1%`) mussten nicht angepasst werden. A2 ist bestätigt (für Edge/Chromium).

## Deviations from Plan

### Auto-fixed Issues

**1. [Testannahme] Fokusfalle im nativen Dialog**
- **Found during:** Task 2
- **Issue:** Nach 10x Tab liegt `document.activeElement` in Chromium zeitweise auf `body` (Browser-Oberfläche), nicht im Dialog. Das ist natives `showModal()`-Verhalten, keine Falle und kein Mangel.
- **Fix:** Test prüft "im Dialog oder body" und separat, dass Inhalt hinter dem Dialog nicht fokussierbar ist (inert).
- **Commit:** 30c561c

**2. [Testannahme] Toast per Tab erreichbar**
- **Found during:** Task 2
- **Issue:** `#toasts` steht am Ende des DOM, der erste Tab nach dem Auslösen landet nicht im Toast.
- **Fix:** Test tabbt, bis der Fokus im `#toasts` liegt (`tabInto`). Produktcode unverändert. Siehe Hinweis unten.
- **Commit:** 30c561c

Sonst keine Abweichungen; kein Produktcode geändert.

## Hinweise für spätere Phasen

- Toast-Bereich liegt am DOM-Ende: Tastaturnutzer müssen bis dorthin tabben, um "Rückgängig" zu erreichen. WCAG-konform (erreichbar), aber für das Board in Phase 2+ ein UX-Kandidat (z. B. Tastenkürzel oder Fokusverschiebung auf den Toast-Button).
- Die Tests laufen nur im Edge-Projekt; Firefox/WebKit via `ALL_BROWSERS=1` nicht in dieser Plan-Abnahme geprüft.
- axe prüft Kontrast auf Glas nicht zuverlässig; das Gate dafür bleibt `tools/contrast.mjs`.

## Manuelle Prüfung (auto-approved, noch offen)

Der Checkpoint wurde im Auto-Modus ohne menschliche Prüfung freigegeben. Folgendes hat ein Mensch noch nicht geprüft und muss in Verifikation/UAT abgenommen werden (Styleguide: `npm run serve`, http://127.0.0.1:4173/styleguide):

1. **Echter Windows-Kontrastmodus** (Kontrastdesign "Nachtnebel" oder "Wüste"): Glas-Flächen opak, Buttons/Felder/Chips/Karten mit sichtbaren Rahmen, Primärbutton ohne Verlauf, Fokusring bei Tab sichtbar.
2. **200 % Zoom**: nichts abgeschnitten, kein horizontaler Scroll, Dialog und Menü vollständig bedienbar.
3. **Screenreader (NVDA oder Windows-Sprachausgabe)**: Ansagen "Farbschema: Hell", "Sprache: English", Toast "Aufgabe gelöscht.", Dialogtitel "Neue Aufgabe", Esc schließt.
4. **Favicon** (J auf Navy-Kachel) auf hellem und dunklem Tab-Hintergrund erkennbar.
5. Optional: visuelle Gesamtabnahme des Tiefsee-Looks.

Es wurden keine manuellen Ergebnisse erfunden.

## Known Stubs

Keine.

## Self-Check: PASSED

- test/e2e/theme.spec.js, i18n.spec.js, keyboard.spec.js, a11y.spec.js, cls.spec.js vorhanden
- Commits 93366a1 und 30c561c vorhanden
- `npm test` grün (71 E2E)
