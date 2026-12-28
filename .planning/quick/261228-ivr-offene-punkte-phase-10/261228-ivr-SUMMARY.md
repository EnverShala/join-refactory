---
phase: quick-261228-ivr
plan: 01
subsystem: auth, tests
status: complete
requirements-completed: [W-06]
key-files:
  modified:
    - src/pages/password-toggle.js
    - src/pages/login.js
    - src/pages/signup.js
    - src/pages/settings-password.js
    - server/test/auth/cookie.test.mjs
    - test/e2e/auth.spec.js
    - test/e2e/data.spec.js
    - test/e2e-server/auth-server.spec.js
    - test/unit/budget.test.mjs
completed: 2026-12-28
---

# Quick-Task 261228-ivr: Offene Punkte Phase 10

Die 429-Sperre per `aria-disabled` und das Leeren des Passwortfelds bei falschen Zugangsdaten sind umgesetzt. Produktions-Cookie, Stärke-Hinweis und Probe-Alerts sind automatisiert abgesichert.

## Umgesetzt

- `lockSubmit`/`isLocked` in `password-toggle.js`: Login, Signup und Passwortwechsel sperren nach 429 und geben still wieder frei.
- Default ohne `Retry-After`: 30 s (kurz genug, um niemanden auszusperren, lang genug gegen sofortiges Wiederholen). Obergrenze 24 h.
- Login leert bei `INVALID_CREDENTIALS` das Passwortfeld, die E-Mail bleibt, der Fokus liegt auf der Zusammenfassung.
- Tests: Cookie über `loadConfig` (mit und ohne Remember), Stärke-Hinweis (Registrierung und Passwortwechsel), `role=alert` mit Text beim Einfügen.
- `10-HUMAN-UAT.md` hat drei Punkte mit Automatisierungsvermerken, `deferred-items.md` ist nachgeführt.
- Budget `signup.html` von 55 auf 56 KB (Messwert 56709 B gegen 56320 B).

Die neuen Absicherungstests aus Task 2 waren sofort grün, da sie vorhandenes Verhalten prüfen. Eine Gegenprobe mit vorübergehend gebrochenem App-Code (immer neu schreiben, Alert-Text erst später setzen) ließ sie fehlschlagen; der Code ist zurückgesetzt.

## Export-Test (data.spec.js)

Nicht reproduziert, Ursache nicht belegt.

- 40 Wiederholungen mit 6 Workern: 40 bestanden.
- data und a11y, 4 Wiederholungen, 6 Worker: vom System wegen Speichermangel nach 231 von 928 Tests beendet, bis dahin ohne Fehlschlag.
- data und a11y, 3 Worker: 232 bestanden.

Vorbeugend gehärtet: Toast- und "Letzter Export"-Prüfung direkt nach dem Download, Gast-Klick erst nach dem Boot. Ob das den früheren Flaky erklärt, ist offen.

## Testergebnisse (Endstand d310e2c)

| Suite | Bestanden | Flaky | Fehlgeschlagen | Übersprungen |
|---|---|---|---|---|
| lint | ok | - | 0 | - |
| contrast | 690 | - | 0 | - |
| deps | ok | - | 0 | - |
| unit | 544 | 0 | 0 | 0 |
| server | 275 | 0 | 0 | 0 |
| statisches E2E (3 Worker, 12 Shards) | 566 | 0 | 0 | 0 |
| Server-E2E | 19 | 0 | 0 | 0 |
| perf | 1 | 0 | 0 | 0 |

**`npm test` lief nicht als ein Kommando grün durch.** Verlauf mit Standard-Workern (6):

1. `test:e2e`: 563 bestanden, 3 flaky (`board.spec.js:51`, `keyboard-flow.spec.js:46` zweimal). Exit 1 wegen `failOnFlakyTests`. Behoben in e73da0c.
2. `npm test`: 565 bestanden, 1 flaky (`filter.spec.js:135`). Behoben in 1fe8c5b.
3. `npm test`: von Claude Code abgebrochen ("system is running low on memory"), nach 150 von 566 E2E-Tests ohne Fehlschlag. unit 544 und server 275 waren darin grün.

Deshalb der Rückfall laut Plan auf `--workers=3`, zusätzlich in 12 Shards (`--shard=i/12`), damit jeder Lauf im Vordergrund bleibt. Die Shards decken alle 566 Tests ab. Die Zahlen für lint, contrast, deps, unit und server stammen aus Lauf 3 auf demselben Stand. Mit 6 Workern ist die Flaky-Freiheit nach den Korrekturen nicht nachgewiesen.

Prüfungen: `playwright.config.js` und `playwright.server.config.js` unverändert (auch gegen `main`), keine neuen `waitForTimeout`, `test.skip` oder `fixme`. In `filter.spec.js` gibt es ältere `waitForTimeout`, sie sind unberührt.

## Abweichungen vom Plan

1. **[Regel 1]** Der Plan verlangte `toBeEnabled` am gesperrten Button. Playwright wertet `aria-disabled="true"` als deaktiviert; geprüft wird deshalb `disabled === false`, geklickt mit `force`.
2. **[Regel 1]** 429- und Stärke-Tests steuern die Zeit über `page.clock`, vor `goto` installiert. So hängt das 2-s-Fenster nicht an der Systemlast.
3. **[Regel 3]** Boot-Race auch in `board`, `keyboard-flow`, `contacts`, `layout`, `forced-colors`, `reduced-motion`, `archive`, `palette`, `task-dialog` behoben (nur Tests).
4. **[Regel 3]** `filter.spec.js`: `mk()` wartet auf die neu gerenderte Karte.
5. `auth-server.spec.js` bekam eine `/* global */`-Zeile für ESLint.
6. Commit-Co-Autor ist "Claude Sonnet 5.6" (ausführendes Modell) statt der im Auftrag genannten Angabe "Opus 5.5".
7. Der Worktree stand vor Beginn auf 02ac254 und wurde laut Branch-Check auf cbea266 gesetzt (reiner Vorlauf, nichts verloren).

## Offen

- `controller.settled()` wartet nicht auf das Neurendern nach Task-Änderungen (`load2`). Helfer in `palette`, `dashboard` und `perf-inp` verlassen sich darauf, sind aber nicht auffällig. In `deferred-items.md` vermerkt.
- Manuell: die drei Punkte in `10-HUMAN-UAT.md` (DevTools nach Deploy, NVDA mit Firefox).

## Commits

- b7507da feat: Login-Fehlerzustände laut UI-SPEC
- 827dd18 test: Cookie, Stärke-Hinweis, Probe-Alerts
- fa1f2b9 docs: HUMAN-UAT
- 717a4f7 test: Export-Test härten
- 81be7bb docs: Befund Export-Test
- e73da0c test: Bedienung erst nach dem Boot
- 1fe8c5b test: Filter-Test wartet auf Karte
- d310e2c docs: Flakies und `settled()`-Lücke

Nicht gepusht.

## Self-Check: PASSED

Die acht Commits liegen in `cbea266..HEAD`, die geänderten Dateien sind committet. Uncommittet ist nur diese SUMMARY (Sache des Orchestrators).
