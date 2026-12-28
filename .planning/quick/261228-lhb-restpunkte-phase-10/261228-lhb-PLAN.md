---
phase: quick-261228-lhb
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - playwright.config.js
  - src/board/controller.js
  - test/e2e/board-settled.spec.js
  - test/e2e/filter.spec.js
  - test/e2e/palette.spec.js
  - test/e2e/dashboard.spec.js
  - test/e2e/perf-inp.spec.js
  - .planning/phases/10-authentifizierung-und-querschnitt-schutz/deferred-items.md
autonomous: true
requirements: [W-06]

must_haves:
  truths:
    - "`npm test` läuft als ein einziges Kommando auf diesem Rechner zweimal hintereinander grün, ohne flaky und ohne Speicherabbruch"
    - "Die Worker-Zahl der statischen E2E-Suite ist begrenzt und per PW_WORKERS überschreibbar; retries, failOnFlakyTests und Timeouts sind unverändert"
    - "`controller.settled()` löst erst auf, wenn ein laufendes Laden UND ein laufendes Neurendern nach Task-Änderungen (load2) abgeschlossen sind"
    - "Nach `await repo.tasks.create(...)` plus `await settled()` steht die neue Karte synchron im DOM"
    - "`npm run test:e2e:server` ist grün"
  artifacts:
    - path: "playwright.config.js"
      provides: "begrenzte Worker-Zahl mit Kommentar und PW_WORKERS-Override"
      contains: "PW_WORKERS"
    - path: "src/board/controller.js"
      provides: "settled() deckt load2-Neurendern ab"
      contains: "renderP"
    - path: "test/e2e/board-settled.spec.js"
      provides: "E2E-Nachweis der settled()-Semantik"
  key_links:
    - from: "src/board/controller.js load2()"
      to: "settled()"
      via: "synchron gesetztes Promise (renderP), auf das settled() wartet"
      pattern: "renderP"
---

<objective>
Restpunkte aus Phase 10 schließen: `npm test` muss als ein Kommando stabil grün laufen (Worker-Begrenzung), und die Lücke in `controller.settled()` (wartet nicht auf das Neurendern nach Task-Änderungen) wird an der Quelle behoben.

Purpose: Verlässliche Gesamtsuite auf dem Entwicklungsrechner (Windows, wenig RAM) und eine Test-Synchronisation, die keine Umgehungen in Specs mehr braucht.
Output: geänderte `playwright.config.js`, `src/board/controller.js`, neue Spec `test/e2e/board-settled.spec.js`, bereinigte Specs, nachgeführte `deferred-items.md`, SUMMARY mit Laufzahlen.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@./CLAUDE.md
@.planning/phases/10-authentifizierung-und-querschnitt-schutz/deferred-items.md
@.planning/quick/261228-ivr-offene-punkte-phase-10/261228-ivr-SUMMARY.md
@playwright.config.js
@src/board/controller.js

<interfaces>
Ist-Stand (extrahiert, keine weitere Erkundung nötig):

playwright.config.js: `fullyParallel: true, retries: 1, failOnFlakyTests: true, workers: '50%'` (Rechner hat 12 logische Kerne, also 6 Worker). Projekte `edge` (ohne perf-*) und `perf` (seriell). Scripts: `test:e2e` = `playwright test --project=edge`, `test:perf` = `--project=perf --workers=1`, `test` = `test:fast && test:e2e && test:perf`.

playwright.server.config.js: bereits `workers: 1, fullyParallel: false, retries: 0` – nicht von Lastproblemen durch Worker betroffen, nicht ändern (nur im SUMMARY begründen).

src/board/controller.js (Zeilen ca. 173-269, 341):
- `load()` setzt `loadP` synchron und gibt es zurück; `reading`, `reloadAgain`, `rerenderAgain` steuern Nachläufe; `.finally` setzt `loadP = null`.
- `repo.addEventListener('change', ...)`: bei `entity === 'tasks'` wird `load2()` aufgerufen, bei columns/labels/contacts `load()`. Das Event feuert synchron beim Commit (repository.js:159), also bevor das Promise von `repo.tasks.create` beim Aufrufer auflöst.
- `load2()`: `if (loadP) { if (reading) rerenderAgain = true; return; }`, `if (pending) return; pending = true; await Promise.resolve(); pending = false; if (loadP) return; try { await rerender(); } catch ...` – das Rerender-Promise wird nirgends festgehalten.
- Rückgabeobjekt: `settled: async () => { await Promise.resolve(); if (loadP) await loadP; }`
- Konsumenten von `settled()`: `src/board/columns.js` (6 Stellen, nach Spalten-Aktionen), Specs `filter.spec.js:26`, `palette.spec.js:78`, `dashboard.spec.js:24`, `perf-inp.spec.js:51/82/97`.

test/e2e/filter.spec.js `mk()` (Zeilen ca. 16-32): nach `await b.settled()` folgt die Umgehung
`// settled() wartet nicht auf das Neurendern nach Task-Änderungen: erst die Karte im DOM zählt.` plus `await page.locator(`li[data-task-id="${id}"]`).waitFor({ state: 'attached' });`

test/unit/budget.test.mjs: `board.html` js-Budget 106 KB gzip – die Änderung ist wenige Bytes, trotzdem `npm run test:unit` beachten.
</interfaces>
</context>

<tasks>

<task type="auto">
  <name>Task 1: Worker-Zahl der statischen E2E-Suite begrenzen</name>
  <files>playwright.config.js</files>
  <action>
In `playwright.config.js` `workers: '50%'` ersetzen durch einen Wert aus der Umgebungsvariable `PW_WORKERS` mit Default 3. Parsing: endet der Wert auf `%`, als String durchreichen (Playwright akzeptiert Prozent-Strings), sonst `Number(...)`; ungültige Werte (NaN, kleiner 1) fallen auf 3 zurück. Eine kleine Konstante oberhalb von `defineConfig` (z. B. `WORKERS`) genügt. Darüber ein deutscher Kommentar mit der Begründung: Standard 50 % ergab hier 6 Worker, die den Arbeitsspeicher sprengten (Abbruch "system is running low on memory") und Lastflakies erzeugten (Quick-Tasks 261228-1to, 261228-ivr); 3 Worker liefen stabil; Override per `PW_WORKERS=6` oder `PW_WORKERS=50%`, CLI `--workers` hat weiterhin Vorrang.
NICHT ändern: `retries: 1`, `failOnFlakyTests: true`, `fullyParallel`, Timeouts, webServer, Projekte. `playwright.server.config.js` bleibt unverändert (läuft schon mit `workers: 1`, seriell) – nur im SUMMARY festhalten.
  </action>
  <verify>
    <automated>node -e "import('./playwright.config.js').then(m=>{const c=m.default;if(c.workers!==3||c.retries!==1||c.failOnFlakyTests!==true)process.exit(1);console.log('ok',c.workers)})" &amp;&amp; npm run lint</automated>
  </verify>
  <done>Config liefert ohne Env `workers: 3`, mit `PW_WORKERS=50%` den String `'50%'`, mit `PW_WORKERS=4` die Zahl 4; retries/failOnFlakyTests unverändert; Lint grün. Commit `test(261228-lhb): Worker-Zahl der E2E-Suite begrenzen`.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: settled() wartet auch auf das Neurendern nach Task-Änderungen</name>
  <files>src/board/controller.js, test/e2e/board-settled.spec.js, test/e2e/filter.spec.js, test/e2e/palette.spec.js, test/e2e/dashboard.spec.js, test/e2e/perf-inp.spec.js, .planning/phases/10-authentifizierung-und-querschnitt-schutz/deferred-items.md</files>
  <behavior>
    - Test 1 (neue Spec `test/e2e/board-settled.spec.js`): Gast-Login wie in `board.spec.js` (`gotoReady`, Klick "Als Gast fortfahren", `/board`, warten bis `.board` nicht `aria-busy="true"`). Dann in EINEM `page.evaluate`: Task per `window.joinBoard.repo.tasks.create({ title, columnId: cols[0].id })` anlegen, `await window.joinBoard.settled()`, danach synchron `!!document.querySelector('li[data-task-id="<id>"]')` zurückgeben. Erwartung `true`. Vor dem Fix muss dieser Test fehlschlagen (RED belegen und im SUMMARY nennen).
    - Test 2: dasselbe mit `repo.tasks.update` (Titel ändern) – nach `settled()` zeigt die Karte synchron den neuen Titel.
    - Test 3: mehrere Task-Änderungen hintereinander ohne Zwischen-await auf settled (z. B. drei `create` sequentiell), danach ein `settled()` – alle drei Karten stehen synchron im DOM.
    - Kein `waitForTimeout`, keine Polling-Schleifen im Test; die Prüfung muss synchron direkt nach `settled()` erfolgen, sonst beweist sie nichts.
  </behavior>
  <action>
Ein DOM-freier Unit-Test ist nicht möglich (`initBoard` braucht DOM, kein jsdom im Projekt) – deshalb E2E (Begründung ins SUMMARY).

Fix an der Quelle in `src/board/controller.js`, ohne Laufzeit-Overhead für Nutzer (nur eine Promise-Referenz, keine zusätzlichen Renders, keine Timer):
- Neue Variable `renderP` (Promise oder null). `load2()` so umbauen, dass beim ersten Aufruf, der tatsächlich ein Neurendern einplant (also nach den synchronen Prüfungen `loadP`/`pending`), SYNCHRON `renderP` auf das Promise des asynchronen Teils (Mikrotask-Abwarten, erneute `loadP`-Prüfung, `rerender()` mit try/catch) gesetzt wird, mit `.finally`, das `renderP` nur zurücksetzt, wenn es noch dasselbe Promise ist. Das bestehende Coalescing (`pending`, "Laden aus demselben Tick rendert alles ohnehin", `rerenderAgain` während `reading`) muss exakt erhalten bleiben – genau ein Neurendern pro Tick.
- `settled` ersetzen: nach `await Promise.resolve()` in einer Schleife warten, solange `loadP` oder `renderP` gesetzt ist (`await (loadP ?? renderP)`), damit auch ein während des Wartens neu ausgelöstes Laden/Rendern (z. B. `rerenderAgain`-Nachlauf oder load2 nach load) abgedeckt ist. Fehler werden in den Promises bereits gefangen; trotzdem darf settled() nicht rejecten (ggf. `.catch(() => {})` am Await).
- Kommentar über `settled` auf Deutsch: Semantik "Laden und Neurendern nach Repository-Änderungen sind abgeschlossen".
- Prüfen, dass `columns.js` (6 Aufrufe nach Spalten-Aktionen) mit der stärkeren Semantik nicht hängt: settled() darf nur auf endliche Promises warten; keine Selbstauslösung (rerender löst kein repo-`change` aus).

Specs gegen neue Semantik prüfen:
- `filter.spec.js` `mk()`: Umgehungskommentar und `waitFor({ state: 'attached' })` entfernen (nur diese Umgehung; ältere `waitForTimeout` dort unberührt lassen).
- `palette.spec.js:78`, `dashboard.spec.js:24`, `perf-inp.spec.js:51/82/97`: lesen und prüfen, ob dort Umgehungen existieren, die nur wegen der Lücke nötig waren (zusätzliche `waitFor`/`toHaveCount` direkt nach `settled()` mit entsprechendem Kommentar). Nur entfernen, wenn eindeutig Umgehung der Lücke; echte fachliche Assertions bleiben. Wenn nichts zu entfernen ist, Datei unverändert lassen und im SUMMARY so vermerken. In `dashboard.spec.js` prüfen, ob `window.joinBoard` dort überhaupt der Board-Controller ist.
- Per `grep -rn "settled" test/e2e` sicherstellen, dass keine weiteren Aufrufer übersehen wurden.

`deferred-items.md`, Abschnitt "Aus Quick-Task 261228-ivr": den Punkt "Offen: controller.settled() ..." als `[erledigt, Quick-Task 261228-lhb]` markieren, mit einem Satz zur Lösung (settled() wartet auf Laden und load2-Neurendern; Umgehung in filter.spec.js entfernt).

Commits (getrennt): `test(261228-lhb): settled() muss auf das Neurendern warten` (RED), `fix(261228-lhb): settled() deckt das Neurendern nach Task-Änderungen ab` (GREEN), `test(261228-lhb): Umgehung der settled()-Lücke entfernen`, `docs(261228-lhb): deferred-items nachführen`.
  </action>
  <verify>
    <automated>npx playwright test --project=edge test/e2e/board-settled.spec.js test/e2e/filter.spec.js test/e2e/palette.spec.js test/e2e/dashboard.spec.js test/e2e/board.spec.js --repeat-each=3 &amp;&amp; npx playwright test --project=perf --workers=1 &amp;&amp; npm run test:unit &amp;&amp; npm run lint</automated>
  </verify>
  <done>Neue Spec war vor dem Fix rot und ist danach grün (3 Wiederholungen ohne flaky); filter/palette/dashboard/board grün; perf grün; Unit inkl. Budget grün; Lint grün; deferred-items-Eintrag erledigt.</done>
</task>

<task type="auto">
  <name>Task 3: Abnahme – npm test zweimal, Server-E2E, Zahlen ins SUMMARY</name>
  <files>.planning/quick/261228-lhb-restpunkte-phase-10/261228-lhb-SUMMARY.md</files>
  <action>
`npm test` als EIN Kommando ausführen (ohne `--workers`- oder `--shard`-Zusätze, ohne PW_WORKERS), zweimal hintereinander. Der Lauf dauert länger als das Bash-Vordergrundlimit: mit `run_in_background` starten, Ausgabe in eine Datei im Scratchpad umleiten (`> <scratchpad>/npm-test-1.log 2>&1`), auf Abschluss warten, dann Exit-Code und die Playwright-Zusammenfassungen (passed/flaky/failed/skipped) für test:e2e und test:perf sowie die Zahlen für unit und server auslesen. Danach Lauf 2 identisch.
Danach `npm run db:test:up` und `npm run test:e2e:server`; Zahlen festhalten. Docker-Test-DB danach nicht abbauen müssen (Teardown macht `tools/e2e-teardown.mjs`); falls Docker nicht läuft, im SUMMARY als Blocker dokumentieren statt umgehen.
Wenn ein Lauf flaky oder rot ist: Ursache untersuchen und im Test oder Code beheben (nicht retries/failOnFlakyTests/Timeouts lockern, keine `waitForTimeout`, kein `skip`/`fixme`), dann beide `npm test`-Läufe wiederholen. Wenn trotz 3 Workern ein Speicherabbruch auftritt: einmal mit `PW_WORKERS=2` gegenprüfen und bei Erfolg den Default in Task-1-Weise auf 2 senken, Begründung im Kommentar anpassen.
SUMMARY mit Tabelle (Suite | Bestanden | Flaky | Fehlgeschlagen | Übersprungen) für lint, contrast, deps, unit, server, statisches E2E (Lauf 1 und Lauf 2), perf, Server-E2E; außerdem: Worker-Entscheidung, warum `playwright.server.config.js` unverändert ist, warum E2E statt Unit für settled(), RED-Nachweis, Ergebnis der Spec-Prüfung je Datei. Nicht pushen.
  </action>
  <verify>
    <automated>grep -c "Server-E2E" .planning/quick/261228-lhb-restpunkte-phase-10/261228-lhb-SUMMARY.md &amp;&amp; git log --oneline -8 &amp;&amp; git status --short</automated>
  </verify>
  <done>Zwei aufeinanderfolgende `npm test`-Läufe mit Exit 0, 0 flaky, 0 failed; `npm run test:e2e:server` grün; Zahlen im SUMMARY; nichts gepusht.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| keine neue | Änderungen betreffen Test-Konfiguration und interne Promise-Synchronisation im Board-Controller; keine neuen Eingaben, Endpunkte oder Abhängigkeiten |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-lhb-01 | Denial of Service | controller.settled() | mitigate | Schleife wartet nur auf endliche, intern erzeugte Promises; rerender löst kein repo-change aus, daher keine Endlosschleife; columns.js-Aufrufer per E2E (board/filter) abgedeckt |
| T-lhb-02 | Tampering | PW_WORKERS-Env | accept | nur lokale Test-Konfiguration; ungültige Werte fallen auf Default 3 zurück |
</threat_model>

<verification>
- `node -e` Config-Check: workers 3, retries 1, failOnFlakyTests true
- Neue Spec rot vor Fix, grün danach
- `npm test` zweimal hintereinander Exit 0, 0 flaky
- `npm run test:e2e:server` grün
- `git diff main -- playwright.server.config.js` leer
- `git diff` zeigt keine Änderung an retries/failOnFlakyTests/Timeouts
</verification>

<success_criteria>
- Worker begrenzt (Default 3, PW_WORKERS-Override), Begründung als Kommentar
- settled() deckt Laden und load2-Neurendern ab, Coalescing unverändert
- Umgehung in filter.spec.js entfernt, übrige Specs geprüft
- deferred-items.md-Eintrag erledigt
- Abnahmezahlen im SUMMARY, nicht gepusht
</success_criteria>

<output>
Create `.planning/quick/261228-lhb-restpunkte-phase-10/261228-lhb-SUMMARY.md` when done
</output>
