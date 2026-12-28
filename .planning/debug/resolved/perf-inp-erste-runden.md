---
status: resolved
trigger: "Perf-Test (npm run test:perf, perf-inp spec) hat kaum Reserve: In zwei vollen npm-test-Läufen (Playwright, 2 Worker, Edge) lagen die ersten zwei Messrunden für 'Karte verschieben' bei 376–408 ms INP (Grenze 200 ms), erst die dritte/letzte Runde bestand mit 56 ms."
created: 2026-12-28
updated: 2026-12-28
---

## Current Focus

hypothesis: Nach erfolgreichem repo.moveTask rendert applyMove sofort beide betroffenen Spalten komplett neu (je ca. 50 Karten, plus applyFilter über alle 200, Fokus, Toast). Schließt die IDB-Transaktion vor der nächsten Rendering-Gelegenheit ab, läuft dieses Neurendern im selben Animation Frame wie der Drop-Keydown und verzögert dessen Präsentation. Unter Last (nach 17 min E2E) wird das Neurendern teuer genug für 300-500 ms.
reasoning_checkpoint:
  hypothesis: "Der INP des Drop-Keydowns enthält das synchrone Spalten-Neurendern aus dem IDB-oncomplete, weil applyMove zwischen Commit und rerender nicht an den Browser abgibt."
  confirming_evidence:
    - "perf-diag mit 4x CPU-Drosselung: 14/14 Moves langsam; LoAF des Drop-Frames enthält DIV.onkeydown UND mehrere IDBTransaction.oncomplete (bis 639 ms Skript), Präsentationsanteil 500-630 ms bei Verarbeitung < 60 ms."
    - "Codepfad move.js: await repo.moveTask -> await finishVt (ohne VT sofort) -> await rerender([origin, target]) ohne Yield; Karte steht per placeCard bereits an der Zielposition."
  falsification_test: "Mit Yield (nach dem nächsten Frame) vor dem Neurendern dürfen Drop-Frames unter 4x Drosselung keine IDB-oncomplete-Skripte mehr enthalten und der Präsentationsanteil des Drops muss deutlich sinken."
  fix_rationale: "Die sichtbare Wirkung des Drops (Karte an Zielposition, Fokus) ist schon vor dem Schreiben im DOM. Das Abgleich-Neurendern gehört in eine eigene Aufgabe nach dem Paint; so zählt es nicht mehr zur Interaktion."
  blind_spots: "Reale Lastsituation nach test:e2e nicht 1:1 reproduziert (Ersatz: CPU-Drosselung). Seitenpfade, die direkt nach dem Drop settled() erwarten, könnten den einen Frame Versatz bemerken."
test: Yield vor rerender in applyMove, dann perf-diag mit DIAG_CPU=4 erneut.
next_action: abgeschlossen

## Symptoms

expected: Der INP für "Karte verschieben" liegt in jeder Messrunde stabil und mit Reserve unter 200 ms.
actual: In zwei vollen `npm test`-Läufen lagen die Runden 1 und 2 bei 376–408 ms, Runde 3 (die letzte) bei 56 ms. Der Test besteht nur über den letzten Versuch.
errors: keine Fehlermeldung, nur Messwerte über der Grenze in den ersten Runden.
timeline: aufgefallen am 2026-12-28 in Quick-Task 261228-lhb, nach der Senkung auf 2 Playwright-Worker. Früher ungeprüft.
reproduction: `npm test` komplett (test:perf läuft nach test:e2e) bzw. `npm run test:perf` einzeln zum Vergleich.

## Constraints

- 200-ms-Grenze nicht lockern, Rundenzahl nicht ohne Begründung erhöhen.
- Bevorzugt echte Verbesserung im App-Code (Vanilla JS, keine Abhängigkeiten, Budget-Tests beachten).
- Nach dem Fix `npm test` komplett grün, dann committen (Attribution: Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com> / Claude-Session: https://claude.ai/code/session_011EgotuxpT7mujZLkrWQ35t) und nach origin main pushen (vom Nutzer erlaubt).
- Ausgaben auf Deutsch.

## Eliminated

- hypothesis: backdrop-filter der Spalten bzw. aller Elemente verursacht die 400-550-ms-Präsentationsverzögerung
  evidence: A/B im langsamen Zustand (abwechselnde Iterationen mit `.column {backdrop-filter:none}` bzw. `* {backdrop-filter:none}`): kein Unterschied (AB0 9/16 vs. AB1 8/12 über 200 ms; 7/8 vs. 3/6).
  timestamp: 2026-12-28

- hypothesis: Der Zustand direkt nach einer vollen test:e2e-Suite (Speicher, Browser-Reste) allein verursacht die langsamen Runden.
  evidence: test:e2e (17,4 min) und direkt danach perf-diag: 0 von 42 Moves > 100 ms.
  timestamp: 2026-12-28

## Evidence

- timestamp: 2026-12-28
  checked: `npm run test:perf` isoliert
  found: Runde 1 bestanden, move P30 40 ms, dialog 32, filter 48, JS max 63 ms.
  implication: Isoliert kein Problem; Symptom hängt am Zustand nach test:e2e oder ist zufällig.

- timestamp: 2026-12-28
  checked: Vorgeschichte (.planning/quick/261223-n7y SUMMARY, 261228-lhb SUMMARY)
  found: Bekanntes zweigipfliges Muster nur beim Verschieben (ca. 50 vs. 400-550 ms), auch vor der Glas-Shell und mit backdrop-filter:none auf der Shell. In 261228-lhb waren in denselben Runden dialog/filter offenbar unauffällig.
  implication: Move-spezifischer Mechanismus wahrscheinlicher als reine Systemlast.

- timestamp: 2026-12-28
  checked: Codepfad Tastatur-Move (src/board/keyboard-move.js, src/board/move.js)
  found: Drop ruft applyMove mit bereits erreichter Position, daher differs=false und keine View Transition. Danach repo.moveTask (IDB), rerender zweier Spalten, focus, scrollIntoView, announce und toast (Toast mit backdrop-filter, ResizeObserver setzt --toast-stack-h auf :root). Der rerender läuft nach dem Handler und zählt nicht in den gemessenen JS-Anteil (processingEnd-processingStart).
  implication: "JS-Anteil < 66 ms" schließt teure Arbeit nach dem Handler (Rerender, Style-Recalc durch --toast-stack-h) nicht aus.

- timestamp: 2026-12-28
  checked: perf-diag isoliert (3x7x2 = 42 Moves)
  found: 0 Interaktionen > 100 ms.
  implication: Reproduktion braucht den Zustand nach test:e2e.

- timestamp: 2026-12-28
  checked: Voller test:e2e-Lauf (Vorgänger-Agent), Log im Scratchpad
  found: 568 passed, 1 failed: archive.spec.js:49 (auch im Retry). Erwartet 1 Zeile nach Löschen, erhalten 0, d. h. das Archiv zeigte vor dem Löschen nur 1 statt 2 Zeilen.
  implication: Nicht alle Erledigten wurden archiviert, bevor page.goto('/board?archive=1') die Seite verließ.

- timestamp: 2026-12-28
  checked: src/task/archive-logic.js archiveAllDone, test/e2e/archive.spec.js:49
  found: archiveAllDone archiviert in einer Schleife, await pro Task (eigene Schreibvorgänge). Der Test navigiert direkt nach dem Menüklick, ohne auf das Ergebnis (leere Erledigt-Spalte/Toast) zu warten. Die anderen Archivtests warten (toHaveCount(0) bzw. Klick auf Archiv-Button im selben Dokument).
  implication: Rennen im Test, unabhängig von settled() (Commit 4dfd58d betrifft nur filter.spec.js).

- timestamp: 2026-12-28
  checked: perf-diag (Port 4174) während parallel ein fremder Playwright-Lauf (anderer Agent, archive.spec --repeat-each=10) lief
  found: 14 von 42 Moves langsam. Jede langsame Interaktion: inputDelay 0-4 ms, processing 0-11 ms, presentation 300-560 ms. Selbst Space zum Greifen (nur dataset + announce) dauert 500 ms. Zugehörige LoAF-Einträge 340-530 ms mit render 4-11 ms, style 0, blockingDuration 0-42 ms, Skripte leer oder < 85 ms.
  implication: Der Hauptthread ist während des langen Frames fast untätig. Die Zeit fehlt im Compositor-/GPU-Pfad (BeginMainFrame kommt verspätet), nicht im App-JS. Auslöser ist Parallellast; offen ist, ob die App den GPU-Aufwand pro Frame (200 Karten plus Spalten mit backdrop-filter blur 12px, verschachtelt) so hoch treibt, dass Last ihn auf ca. 500 ms streckt.

- timestamp: 2026-12-28
  checked: Archiv-Rennen nachgestellt (temporäre Spec, 6x CPU-Drosselung, Klick auf "Alle archivieren", sofort page.goto)
  found: before=2, im Archiv danach 0 oder 1 Zeilen (4 Läufe), 2 weitere Läufe scheiterten ganz.
  implication: Rennen bestätigt. Fix im Test: archiveAll wartet auf geleerte Erledigt-Spalte. archive.spec.js danach 40/40 grün (--repeat-each=10).

- timestamp: 2026-12-28
  checked: perf-diag mit DIAG_CPU=4 (1 Runde, 14 Moves)
  found: 14/14 Moves mit Interaktionen > 100 ms. Drop-Keydown z. B. d=696, proc=61, pres=634. LoAF-Frames enthalten DIV.onkeydown zusammen mit IDBTransaction.oncomplete@100-640 (Neurendern nach moveTask).
  implication: Das Neurendern nach dem Commit fällt in den Frame der Interaktion.

- timestamp: 2026-12-28
  checked: Koordination (zweiter Agent auf derselben Session)
  found: Zwei Debug-Agenten arbeiteten parallel an denselben Dateien. Agent 2 hat versehentlich per `git checkout -- test/e2e/archive.spec.js` den Archiv-Fix von Agent 1 verworfen und ihn danach sinngemäß wiederhergestellt (archiveAll wartet auf toHaveCount(0) der Erledigt-Spalte). Agent 2 nimmt keine Änderungen an src/board/move.js vor und überlässt Agent 1 den Fix.
  implication: Paralleles Arbeiten verfälscht zudem Perf-Messungen (fremde Playwright-Läufe sind genau die Last, die das Symptom auslöst).

- timestamp: 2026-12-28
  checked: Bewertung der Befunde unter echter Parallellast (Agent 2) gegenüber CPU-Drosselung (Agent 1)
  found: Unter echter Last sind auch reine Greif-Keydowns (proc 1 ms, kein Neurendern) und Frames ohne Skripte 480-530 ms lang. Das Neurendern-im-Frame (Agent 1) erklärt also nur einen Teil; der Rest ist Frame-Verzögerung im Compositor/GPU-Pfad. Der afterPaint-Yield ist sinnvoll, beseitigt aber vermutlich nicht alle Ausreißer unter Fremdlast. Offener A/B-Test: dieselbe Last mit backdrop-filter:none (per Stylesheet-Datei, da CSP inline-Styles blockiert).
  implication: Für die Verifikation des Fixes unter echter Parallellast messen, nicht nur unter 4x Drosselung.

- timestamp: 2026-12-28
  checked: perf-diag mit DIAG_CPU=4 nach Fix (afterPaint vor rerender)
  found: Drop-Frames enthalten keine IDBTransaction.oncomplete-Skripte mehr; das Neurendern läuft in eigenen Frames. Größte Move-Interaktionen meist 104-264 ms (vorher 500-700 ms), einzelne Ausreißer ohne Skript im LoAF (Compositor). Unthrottled wäre das ca. ein Viertel.
  implication: Hypothese bestätigt, Fix wirkt. move-/dnd-/board-Specs 78/78 grün, Lint grün.

- timestamp: 2026-12-28
  checked: npm test komplett mit afterPaint-Fix
  found: 569 passed (inkl. archive.spec.js), perf bestanden, aber Runde 1 move P30 432, Runde 2 48 (Stichproben 40 vs. 360-608 gemischt). dialog/filter unauffällig.
  implication: App-Fix allein beseitigt das zweigipflige Muster im Zustand nach der Suite nicht; es gibt einen zweiten, umgebungsbedingten Anteil.

- timestamp: 2026-12-28
  checked: perf-diag direkt nach test:e2e und danach auch isoliert (Zustand hält an)
  found: Langsame Interaktionen haben proc 1-17 ms, pres 400-540 ms; LoAF-Frames zeigen block < 90 ms, render < 60 ms, d. h. der Main Thread wartet ca. 400 ms untätig auf die Rendering-Gelegenheit. Werte stark gequantelt um 400-550 ms.
  implication: Stau in GPU/Compositor-Präsentation, nicht App-Arbeit.

- timestamp: 2026-12-28
  checked: Triviale Seite (ein 100-px-div, Farbe per keydown wechseln) in derselben Edge-Headless-Umgebung
  found: rAF-Lücken von 531 ms; keydown-Dauern 168-600 ms in ca. jedem vierten Tastendruck (Muster 400 -> 150 -> 16 -> 16), also periodischer Präsentationsstau ca. jede Sekunde ohne jede App.
  implication: Ursache liegt in der Umgebung, nicht in Join.

- timestamp: 2026-12-28
  checked: Systemzustand: GetLastInputInfo, powercfg VIDEOIDLE, LogonUI-Prozess
  found: Nutzer 2156 s inaktiv, Bildschirm-Abschaltung nach 600 s (10 min), LogonUI läuft (Sitzung gesperrt). GPU: Intel UHD (integriert), Hardware-Compositing über D3D11.
  implication: test:e2e dauert 13-17 min > 10 min Bildschirm-Timeout. test:perf läuft im Gesamtlauf daher meist bei gesperrter Sitzung bzw. abgeschaltetem Bildschirm. Isoliert (Nutzer aktiv) war alles schnell.

- timestamp: 2026-12-28
  checked: Startflags gegen den Stau (triviale Seite): --disable-gpu-vsync, --disable-frame-rate-limit, --use-angle=swiftshader, CalculateNativeWinOcclusion aus, --disable-gpu
  found: Nur --disable-gpu beseitigt den Stau. Mit --disable-gpu im perf-Projekt aber filter P30 ca. 320 ms (Software-Raster), Test rot.
  implication: --disable-gpu ist kein gültiger Ausweg (misst anderes Rendering und fällt durch). Verworfen, Config zurückgesetzt.

- timestamp: 2026-12-28
  checked: npm run test:perf mit Umgebungsprobe (Sitzung weiterhin gesperrt)
  found: Probe 2/12 Tastendrücke >= 200 ms auf leerer Seite; move-Stichproben 48-56 vs. 328-568, auch dialog hat 480/528. Test besteht in Runde 2.
  implication: Probe macht den Umgebungszustand im Log sichtbar. move ist am stärksten betroffen, weil eine Stichprobe das Maximum über drei Tastendrücke (sechs Events) ist und damit öfter einen Stau trifft.

- timestamp: 2026-12-28
  checked: npm test (perf zuerst) mit afterPaint-Fix
  found: perf bestanden (Probe 5/12). E2E: columns.spec.js:126 "WIP-Limit" zweimal rot: nach dem Verschieben per Kartenmenü öffnet der Test sofort das Spaltenmenü, das verzögerte Abgleich-Neurendern ersetzt danach die Spalte samt geöffnetem Popover ("element is not visible").
  implication: afterPaint öffnet ein Fenster, in dem das DOM schon stimmt, der Abgleich aber noch aussteht; settled() deckte laufende Verschiebungen nicht ab. Fix: mover verfolgt laufende applyMove-Promises (moving/idle), settled() wartet darauf; der Test wartet nach dem Verschieben auf settled(). columns.spec 60/60 (--repeat-each=5), dnd/move/filter 43/43.

## Resolution

root_cause: "Zwei Anteile. (1) Umgebung, Hauptursache des zweigipfligen Musters: test:e2e läuft 13-17 min, der Bildschirm schaltet nach 10 min ab bzw. die Sitzung ist gesperrt. Dann staut die Hardware-GPU-Präsentation (Intel UHD, D3D11) in Edge etwa jede Sekunde für 300-600 ms, nachweisbar auf einer leeren Seite. test:perf lief als letzter Schritt genau in diesem Zustand. (2) App: applyMove renderte nach repo.moveTask beide Spalten ohne Yield neu; schloss die IDB-Transaktion vor dem nächsten Paint ab, verlängerte das Neurendern den Frame des Drop-Keydowns (unter 4x CPU-Drosselung 500-700 ms). Archiv-Test: Rennen, archiveAll wartete nicht auf das Ende der sequenziellen Schreibvorgänge vor page.goto."
fix: "src/board/move.js: afterPaint() vor dem Abgleich-Rerender in applyMove, laufende Verschiebungen werden verfolgt (moving/idle). src/board/controller.js: settled() wartet auch auf laufende Verschiebungen. test/e2e/columns.spec.js: WIP-Test wartet nach dem Verschieben auf settled(). package.json: npm test führt test:perf vor test:e2e aus (Messung, solange der Rechner frisch und der Bildschirm an ist). test/e2e/perf-inp.spec.js: Kommentar mit belegter Ursache, Umgebungsprobe (leere Seite) als Annotation und Log, kein Prüfkriterium; Grenze 200 ms und Rundenzahl unverändert. test/e2e/archive.spec.js: archiveAll wartet auf die geleerte Erledigt-Spalte."
verification: "perf-diag unter 4x CPU-Drosselung: Drop-Frames ohne IDB-Rerender, Move-Interaktionen 100-260 statt 500-700 ms. Umgebungsursache auf leerer Seite nachgewiesen (Probe 2-6/12 Stauereignisse bei gesperrter Sitzung). archive.spec 40/40, columns.spec 60/60 wiederholt. npm test komplett grün (EXIT 0): test:fast, test:perf (Runde 1, move P30 56 ms, JS max 51 ms), test:e2e 569 passed. Ein vorheriger Gesamtlauf bei gesperrter Sitzung scheiterte im Perf-Test mit Umgebungsprobe 6/12 (JS-Anteil max 52 ms), Retry grün, wegen failOnFlakyTests rot."
files_changed: [src/board/move.js, src/board/controller.js, test/e2e/columns.spec.js, package.json, test/e2e/perf-inp.spec.js, test/e2e/archive.spec.js]

## Hinweis für künftige Läufe

- Perf-Gate bei gesperrter Sitzung bzw. abgeschaltetem Bildschirm (z. B. Nachtläufe) bleibt umgebungsbedingt wackelig. Die Zeile "INP Umgebungsprobe" im Log zeigt das: Werte > 0/12 bedeuten Präsentationsstau der GPU, nicht App-Last.

