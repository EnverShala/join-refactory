---
status: resolved
trigger: "GitHub-Actions-Run 53205544515 (Commit 0f59bc2, Paket Glanz 270101-rt8) rot: theme-wave.spec.js (Wellen-Start außerhalb der Label-Box, x 725/828 statt <= 122/214), empty-states.spec.js:107 dark (Zielhöhe 43.99997 < 44), Perf perf-inp-touch 'menu' P30 216-240 ms."
created: 2027-01-01
updated: 2027-01-01
---

## Current Focus

hypothesis: (a) Menüs über popovertarget werden erst im toggle-Ereignis positioniert, das als eigene Task nach dem Öffnen kommt; bis dahin steht das offene Menü an --menu-left 0 (CI misst dort die Label-Box, die Welle misst später an der richtigen Stelle). Zusätzlich hält die overlay-Transition (allow-discrete) beim Öffnen overlay in Chromium Frames lang auf none, das Menü liegt so lange im Header (Containing Block per backdrop-filter). (b) boundingBox() mitten im Blur Fade (translate) liefert Float-Rauschen. (c) ripple.js misst und schreibt im rAF desselben Frames, in dem Menü/Dialog gezeichnet werden.
test: Synchrone Messung direkt nach click() und beim toggle; Frame-Protokoll von overlay, Breite und x; Chromium-Trace und INP-Stichprobe mit 4x CPU-Drosselung.
next_action: abgeschlossen

## Symptoms

expected: theme-wave- und empty-states-Specs grün auf CI (PW_CHANNEL=chromium, Ubuntu), Perf-Touch unter 200 ms.
actual: Welle-Start 725/828 px bei Label-Box-Ende 122/214 px (auch im Retry), Zielhöhe 43.99997 px, menu P30 216/240 ms.
reproduction: CI-Log `gh run view 53205544515 --log-failed`; lokal mit chromium grün (schnellere Maschine, toggle-Task kommt vor der Messung).

## Evidence

- Synchron direkt nach `click()` auf den Menü-Trigger: x = 0, beim toggle x = 647.8 (alter Code). CI-Box x ≈ 10 = Label im Menü an left 0.
- Mit Vorab-Positionierung in beforetoggle ohne Breitenfix: 912 statt 647, Breite 354 statt 595. Frame-Protokoll: overlay = none für sync, raf0, raf1 (Opacity 0), erst raf2 auto; Header-Box x = 264 (264 + 648 = 912). backdrop-filter am Header macht ihn zum Containing Block für fixed.
- Nach dem Fix: sync, toggle und alle Frames x = 648, Breite 595, overlay sofort auto; Ausblenden weiterhin 150 ms im Top Layer überblendet.
- Leere Übersicht bei 390 px: boundingBox-Höhe 43.99997 bzw. 44.00003 bei y = 404.6 mitten in der Animation, ruhend exakt 44.
- Trace (4x Drosselung, Mittel je Menü-Tap): mit Ripple UpdateLayoutTree 38 ms, Layout 26, FunctionCall 51; ohne Ripple 24, 20, 39.
- Volle E2E-Suite mit chromium nach den ersten Fixes: 804 grün, 1 flaky keyboard.spec.js:129 (Segmented Control, drei schnelle Pfeiltasten). Unter 6x Drosselung 2/12 bzw. 2/24 Läufe mit Endzustand dark statt light. Protokoll: alle drei View-Transition-Callbacks setzen dark, weil die drei getrennten import()-Promises aus switchTheme beim ersten Laden nicht in Aufrufreihenfolge erfüllt wurden (themeWave zuletzt mit dark). Mit einem gemeinsamen Promise 30/30 grün.
- INP-Stichprobe (4x, 15 Taps, je 2 Läufe): dialog P30 alt 232/200, neu 176/168 ms; Median alt 672/648, neu 376/208 ms; menu P30 alt 96, neu 80/88 ms.

## Eliminated

- Falsches Ursprungselement der Welle: prefs.js nimmt korrekt `el.closest('label')`; der Ursprung stimmt, nur die Box im Test stammte von der Zwischenposition.
- Skalierende Animation als Ursache der 43.99997: Blur Fade nutzt nur translate, die Layout-Höhe bleibt 44.

## Resolution

root_cause: (a) Positionierung erst im asynchronen toggle plus overlay-Einblend-Transition (Chromium: Frames lang overlay none, Layout im Header); positionMenu maß die Breite zudem an der aktuellen Position bzw. im Containing Block des Headers. (b) Test misst Zielgröße während einer translate-Animation (Float-Rauschen). (c) Ripple-DOM-Arbeit im Frame der Tap-Antwort. (d) Beim Lasttest sichtbar: getrennte import() der Theme-Welle lösen nicht in Klickreihenfolge auf, schnelle Wechsel endeten beim vorletzten Wert.
fix: menu.js positionBeforeOpen in beforetoggle (menu.js, controller.js, toolbar.js), positionMenu misst per .menu-measure mit inline-size max-content und display block; toggle misst nicht mehr. menu.css: beim Öffnen nur opacity transitionieren. ripple.js: wave() erst nach dem nächsten Paint. empty-states.spec.js: Animationen vor dem Messen der Zielgröße beenden. prefs.js: ein gemeinsames import() der Welle; theme-wave.js: Callback setzt immer den letzten Wert, nur die aktive Transition entfernt data-vt. Budget: drei Verweis-Kommentare im CSS entfernt.
verification: npm run test:fast grün (820 Unit, 178 Server); volle E2E-Suite chromium 804 grün (der eine Flaky führte zu Ursache d); theme-wave, empty-states, keyboard, glanz-board je 3x mit chromium und Edge 105/105; Perf-Specs je 2x mit chromium und Edge grün (Touch menu P30 72-96 ms).
files_changed: src/app/prefs.js, src/ui/theme-wave.js, src/ui/menu.js, src/board/controller.js, src/board/toolbar.js, src/ui/ripple.js, styles/components/menu.css, styles/components/task-dialog.css, styles/components/shell.css, test/e2e/empty-states.spec.js, test/unit/budget.test.mjs
