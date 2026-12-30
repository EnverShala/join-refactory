---
phase: 14-h-rtung-und-abnahme
verified: 2026-12-30T06:10:10Z
status: human_needed
score: 5/5 must-haves verified
overrides_applied: 0
human_verification:
  - test: "Mit NVDA + Firefox und VoiceOver + Safari Passwortfehler, Importfehler, Import-Duplikat, CONTACT_LINKED, Ansagen im offenen Dialog, Sprachwechsel bei offener Import-Vorschau und Boot-Fehler auslösen"
    expected: "Jede Meldung wird genau einmal angesagt; der Sprachwechsel löst nur die Sprachansage aus"
    why_human: "axe und Playwright prüfen keine Sprachausgabe"
  - test: "Zwei-Nutzer-Durchlauf in echtem Safari (macOS und iOS): Anmeldung, Blob-Anhänge, Konto löschen mit falschem Passwort bei Bildschirmtastatur, Server-Export im Gast-Board per Ersetzen einspielen"
    expected: "Cookie und Anhänge funktionieren, die Fehlermeldung ist sichtbar, der Gast-Import gelingt"
    why_human: "Playwright-WebKit unter Windows ist kein echtes Safari; der Gast-Import mit Anhang ist dort übersprungen"
  - test: "Auf einem echten Touch-Gerät Drag per Finger und das Verschieben-Menü bedienen, Task-Fuß ansehen"
    expected: "Beides funktioniert, Zielgrößen mindestens 24 px, nichts läuft über"
    why_human: "Touch-Verhalten ist nicht automatisiert belegt"
  - test: "Forced Colors, 320 px und 200 % Zoom: Dialogfehler, Import-Vorschau, Task-Fuß, Boot-Fehlerblock; Kontrast auf Glasflächen"
    expected: "Alles sichtbar, bedienbar und lesbar"
    why_human: "Sichtprüfung; axe misst Kontrast auf Glasflächen nicht zuverlässig"
  - test: "Juristisch bestätigen: Barrierefreiheitserklärung ohne Schlichtungsabschnitt (D-27), 7-Tage-Frist des Änderungsprotokolls (D-16), Aussage zu Sicherungen"
    expected: "Texte sind rechtlich tragfähig"
    why_human: "Rechtsfrage"
  - test: "Vor dem ersten VPS-Einsatz nginx -t bzw. caddy validate, die mit [vor Einsatz prüfen] markierten Annahmen und eine pg_restore-Probe ausführen; nach dem Deploy Header per curl -I prüfen"
    expected: "Konfiguration wird angenommen, Header und Cache-Regeln stimmen, Wiederherstellung gelingt"
    why_human: "Weder nginx noch Caddy noch ein Zielsystem sind lokal vorhanden"
  - test: "Entscheiden: Der Lastnachweis des Wackeltests (Plan 14-01) lief mit 2 statt 4 Workern"
    expected: "Abweichung annehmen (Override) oder den Lauf mit --repeat-each 30 und 4 Workern nachholen"
    why_human: "Ein Plan-Must-have ist nicht wörtlich erfüllt; ob der Nachweis reicht, ist eine Abnahmeentscheidung"
---

# Phase 14: Härtung und Abnahme, Verifikationsbericht

**Phasenziel:** Das vollständige System erfüllt die Qualitätsvorgaben des Projekts nachweisbar: neue Oberflächen sind zweisprachig, kontrastgeprüft, axe-frei und über mehrere Browser und beide Themes belastbar.
**Geprüft:** 2026-12-30T06:10:10Z, HEAD 6d7fdff
**Status:** human_needed
**Re-Verifikation:** nein, Erstprüfung

Alle fünf Erfolgskriterien sind im Code belegt. Es gibt keine Blocker. Offen sind Handprüfungen, eine Abnahmeentscheidung und einige Warnungen.

## Zielerreichung

### Beobachtbare Wahrheiten (ROADMAP)

| # | Kriterium | Status | Beleg |
|---|-----------|--------|-------|
| 1 | Neue Oberflächen in DE und EN vollständig übersetzt, identische Schlüsselmengen | VERIFIED | `test/unit/i18n.test.mjs` selbst ausgeführt (zusammen mit budget, csp, legal-pages: 88/88). Der Test prüft Schlüsselmengen, Platzhalter und „EN ungleich DE“ mit Ausnahmeliste |
| 2 | axe ohne Verstöße in beiden Themes und Sprachen, Kontraste AA | VERIFIED | `acc07-a11y-pages.spec.js`, `acc07-a11y-dialogs.spec.js`, `data-a11y.spec.js` mit allen vier Kombinationen (im Lauf 369/369 laut Log `fg-e2eserver.log`). Eigene Nachmessung der dort fehlenden Konto-Zustände: 40 Scans, 0 Verstöße. `npm run contrast` selbst ausgeführt: 734 Prüfungen, alle AA |
| 3 | Zwei-Nutzer-E2E in Chromium, Firefox und WebKit inkl. Cookie auf localhost | VERIFIED | `two-users.spec.js` selbst auf HEAD ausgeführt: Edge 6/6, Firefox 6/6, WebKit 6/6. Die Spec nutzt `127.0.0.1`; den Hostnamen `localhost` habe ich separat in allen drei Engines geprüft (siehe Spot-Checks) |
| 4 | Log-Audit ohne IPs, E-Mails, Bodies; Aufräumjobs | VERIFIED | `log-audit`, `purge`, `migrate-0010`, `changes` selbst gegen die Test-DB ausgeführt: 31/31 ohne Skips. `runPurge` ist in `server/main.mjs` beim Start und stündlich verdrahtet und löscht Sitzungen, Undo (samt `undo_blobs`), Import-Merker und `change_log` |
| 5 | `docs/hosting-headers.md` beschreibt Proxy, Cache-Regeln, pg_dump | VERIFIED | Dokument gelesen: nginx und Caddy, Cache-Tabelle (per Test mit `htaccess.template` abgeglichen), `pg_dump -Fc` mit Rotation und Wiederherstellungstest. Anhänge liegen in der Datenbank, das Backup erfasst sie also |

**Score:** 5/5

### Plan-Must-haves (22 Pläne)

| Befund | Status | Details |
|--------|--------|---------|
| Artefakte laut `verify.artifacts` | VERIFIED | Drei gemeldete Fehler sind Fehlalarme: `contacts.error.linkedSave` liegt seit 14-22 in `save-conflict.js`; `wcag22aa` kommt über `A11Y_TAGS` aus `helpers.js` |
| Schlüsselverbindungen laut `verify.key-links` | VERIFIED | Alle „nicht gefunden“-Meldungen per grep widerlegt (`routePath(c, -1)`, `sync.refresh()`, `task.savedLate`, `onDeleteAnyway(currentVersion)`, `server.conflict.label`, `data-announcer`) |
| 14-01: `--repeat-each 30` mit 4 Workern | UNCERTAIN (WARNING) | Mit 2 Workern 30/30, zusätzlich drei volle Server-E2E-Läufe grün. Entscheidung unter „Menschliche Prüfung“ |
| 14-02: Budget-Reserve ohne Anhebung | VERIFIED (abgelöst) | Anhebung nach D-12 in 14-11 und 14-22 mit Messwert; Budget-Test grün |
| 14-17: Namensspiegelung nur bei `name` | VERIFIED (abweichend) | E-Mail-Sperre verknüpfter Kontakte bleibt bewusst für jeden Patch aktiv |

Falls die Abweichung in 14-01 angenommen wird, ins Frontmatter eintragen:

```yaml
overrides:
  - must_have: "Der Test läuft mit --repeat-each 30 unter paralleler Last (4 Worker, fully parallel) 30/30 grün"
    reason: "Speichervorgabe: 2 Worker; 30/30 grün und drei volle Server-E2E-Läufe ohne den Fehlschlag"
    accepted_by: "{Name}"
    accepted_at: "{ISO-Zeitstempel}"
```

### Verdrahtung und Datenfluss (Stichproben)

| Von | Nach | Status |
|-----|------|--------|
| `server/main.mjs` | `runPurge` | WIRED |
| `server/routes/import.mjs` | `insertMany` in `pg-engine.mjs` | WIRED |
| `account-delete-server.js`, `data-settings-server.js` | `revealInDialog` | WIRED |
| `server/routes/changes.mjs` | `change_log_floor` | WIRED (Test grün) |
| `server/` | Logausgaben | Nur feste Texte bzw. Methode, Routenmuster, `name`, `code` |

### Verhaltens-Spot-Checks (selbst ausgeführt)

| Verhalten | Ergebnis | Status |
|-----------|----------|--------|
| `npm run lint`, `npm run deps` | ohne Befund | PASS |
| `npm run contrast` | 734, alle AA | PASS |
| Unit-Dateien i18n, budget, csp, legal-pages | 88/88 | PASS |
| Server-Dateien log-audit, purge, migrate-0010, changes | 31/31, 0 Skips | PASS |
| `two-users.spec.js` je Engine | je 6/6 | PASS |
| `http://localhost:4174` in Edge, Firefox, WebKit: Signup, Seitenwechsel, Logout | Cookie `join_session`, Domain `localhost`, HttpOnly, SameSite=Lax, ohne Secure; bleibt angemeldet; nach Logout entfernt | PASS |
| axe: Registrierung geschlossen, Login falsch, Signup-Feldfehler und Stärke-Hinweis, Einstellungen, Passwort ändern (leer, ungleich, falsch, 429, Erfolg), je DE/EN × Hell/Dunkel | 40 Scans, 0 Verstöße | PASS |

Ports 4173 bis 4175 sind wieder frei, die Wegwerf-Datenbanken gelöscht, `git status` war nach den Läufen unverändert.

### Vom Orchestrator belegte Läufe (Logs gegengelesen, nicht wiederholt)

`fg-fast.log` (Unit 790/790, Server 487/487, Kontrast 734), `fg-perf.log` (1/1), `fg-e2e.log` (596), `fg-e2eserver.log` (369), `fg-release.log` (173 Dateien, 1028,7 kB), `fg-releasetest.log` (9/9).

### Probes

Keine Probe-Skripte deklariert: SKIPPED.

## Anforderungsabdeckung

| Anforderung | Pläne | Status | Beleg |
|-------------|-------|--------|-------|
| ACC-07 | 14-01 bis 14-22 | SATISFIED (automatisiert) | Kriterien 1 und 2 oben. In `REQUIREMENTS.md` steht noch „Pending“; der Orchestrator sollte den Status beim Phasenabschluss nachziehen |

`REQUIREMENTS.md` ordnet Phase 14 nur ACC-07 zu. Es gibt keine verwaisten IDs.

## Befunde und Anti-Patterns

Keine `TBD`, `FIXME`, `XXX`, `TODO` oder `HACK` in den seit `be3c715` geänderten Dateien.

| Stelle | Befund | Schwere |
|--------|--------|---------|
| `test/e2e-server/` | Für „Registrierung geschlossen“ gibt es keinen axe-Lauf; Passwort ändern, Signup-Stärke-Hinweis und Einstellungen werden in `auth-server.spec.js:131` nur im Standard-Theme gescannt, die Fehlerzustände des Passwortwechsels und „Login falsch“ gar nicht. Aktuell verstoßfrei (eigene Messung), aber nicht gegen Rückschritte abgesichert | WARNING |
| `src/app/contacts/controller.js:662`, `src/pages/dashboard.js:120` | `lookupOnly` wird nicht ausgewertet; nach Feed-Reset oder „Jetzt aktualisieren“ laden Kontakte und Übersicht doppelt. D-24 (12-IN-01) ist nur auf dem Board umgesetzt. Keine sichtbare Fehlfunktion bekannt | WARNING |
| `src/data/export.js`, `src/app/contacts/save-conflict.js`, `server/routes/entities.mjs`, `playwright.server.config.js` | Offene Review-Hinweise IN-01, IN-02, IN-04, IN-05 | INFO |
| `.planning/MORNING-CHECKS.md`, `14-VALIDATION.md` | Zahlen (Server 485/485, Release 1032,3 kB) stammen von vor den Review-Fixes; aktuell 487/487 und 1028,7 kB | INFO |
| `test/e2e-server/` | Die axe-Matrix lief nur in Edge; Firefox und WebKit decken die Konto-, Konflikt- und Import-Specs ab (Stand 14-20, vor den Review-Fixes) | INFO |

Zurückgestellte Punkte für spätere Phasen: keine. Phase 14 ist die letzte Phase des Milestones.

## Menschliche Prüfung erforderlich

1. **Screenreader:** NVDA + Firefox und VoiceOver + Safari; jede Meldung genau einmal.
2. **Echtes Safari (macOS, iOS):** Cookie, Anhänge, Konto löschen bei Bildschirmtastatur, Gast-Import mit Anhang.
3. **Touch:** Drag per Finger, Verschieben-Menü, Task-Fuß.
4. **Sichtprüfung:** Forced Colors, 320 px, 200 % Zoom, Kontrast auf Glasflächen.
5. **Juristisch:** Erklärung ohne Schlichtungsabschnitt, 7-Tage-Frist, Aussage zu Sicherungen.
6. **Betrieb:** nginx bzw. Caddy validieren, Wiederherstellung testen, Header nach dem Deploy.
7. **Entscheidung:** Lastnachweis mit 2 statt 4 Workern annehmen oder nachholen.

## Zusammenfassung

Das Phasenziel ist in allen automatisiert prüfbaren Teilen erreicht. Die beiden Warnungen blockieren die Abnahme nicht; sie lassen sich als kleine Folgearbeit erledigen (axe-Zustände in die Matrix aufnehmen, `lookupOnly` in Kontakte und Übersicht auswerten).

---

_Geprüft: 2026-12-30T06:10:10Z_
_Prüfer: Claude (gsd-verifier)_
