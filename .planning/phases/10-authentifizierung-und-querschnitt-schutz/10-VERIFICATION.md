---
phase: 10-authentifizierung-und-querschnitt-schutz
verified: 2026-12-27T12:00:00Z
status: human_needed
score: 5/5 must-haves verified
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 4/5
  gaps_closed:
    - "Drosselung pro IP und E-Mail greift auch bei parallelen Anfragen (CR-01, ROADMAP SC3, AUTH-11)"
    - "Abmelden mit ungültiger Serversitzung leitet beim ersten Klick zum Login (früher W-01)"
    - "Konto löschen ist im Servermodus ausgeblendet, keine falsche Erfolgsmeldung (früher W-02)"
    - "Remember-Cookie folgt SESSION_REMEMBER_DAYS (früher W-03)"
    - "Vorübergehender Probe-Ausfall (Netz, Timeout, 5xx) meldet Server-Nutzer nicht ab (früher W-04, Restfälle siehe Warnungen)"
  gaps_remaining: []
  regressions: []
deferred:
  - truth: "Konto löschen entfernt das Serverkonto samt Sitzungen"
    addressed_in: "Phase 13"
    evidence: "Phase 13 SC4: 'Nutzer löscht sein Konto nach Passwortbestätigung; Sitzungen, Konto und eigener Kontakt verschwinden'"
  - truth: "Abgelaufene Sitzung führt während der Nutzung mit Hinweis zum Login"
    addressed_in: "Phase 11"
    evidence: "Phase 11, AUTH-14"
human_verification:
  - test: "Nach dem Deploy auf join.enver-shala.de mit COOKIE_SECURE=true in den DevTools die Cookies prüfen"
    expected: "Cookie __Host-join_session mit Secure, HttpOnly, SameSite=Lax, Path=/"
    why_human: "Braucht einen Produktiv-Host mit HTTPS. Die Konfiguration ist nur per Test belegt, der Standardwert von COOKIE_SECURE ist false."
  - test: "NVDA mit Firefox: auf Registrierung und Passwortwechsel ein Passwort tippen"
    expected: "Der Stärke-Hinweis wird höflich angesagt"
    why_human: "Screenreader-Ausgabe ist nur mit Hilfstechnik prüfbar"
---

# Phase 10: Authentifizierung und Querschnitt-Schutz, Prüfbericht

**Phasenziel:** Nutzer können sich je nach Registrierungsmodus registrieren, anmelden und abmelden, und jede API-Route entsteht hinter Default-deny, CSRF-Schutz und Rate-Limit
**Geprüft:** 2026-12-27
**Status:** human_needed
**Erneute Prüfung:** Ja, nach den Gap-Plänen 10-07 bis 10-13

## Zielerreichung

| # | Wahrheit (ROADMAP-Erfolgskriterium) | Status | Nachweis |
|---|---|---|---|
| 1 | Registrierung je Modus open, code, closed; Maske passend | VERIFIED | `server/routes/auth.mjs`, `signup.html` (`#closed-card`); Server-Tests und Server-E2E grün |
| 2 | Anmeldung bleibt über Seitenwechsel, neue Sitzung je Login, Logout serverseitig | VERIFIED | `store.rotate`, `store.delete`, `cookie.mjs`; E2E Tests 2, 3, 9, 11 |
| 3 | Gleiche Antwort und Zeit; Drosselung pro IP und E-Mail; keine dauerhafte IP-Speicherung | VERIFIED | `reserve()` vor der Ableitung; eigene Nachmessung mit Standard-Limits (unten) |
| 4 | Passwortwechsel mit altem Passwort, andere Sitzungen beendet, lokaler Stärke-Hinweis | VERIFIED | Transaktion in `auth.mjs`; E2E Test 5 |
| 5 | Nur Hashes in der DB; 401 ohne Cookie, 403 bei fremdem Origin | VERIFIED | `app.mjs` Zeilen 51-55 (CSRF, Sitzung, Default-deny vor allen Routen); `default-deny.test.mjs` |

**Ergebnis:** 5/5

### Nachmessung der früheren Lücke (eigenes Skript, `createApp`, Stub-Store und Stub-SQL)

| Fall | Antworten | Ableitungen |
|---|---|---|
| 34 parallele Fehlversuche, eine E-Mail (früher 34 Ableitungen) | 4x 401, 30x 503 | 4 |
| 100 parallele Fehlversuche, eine E-Mail | 4x 401, 96x 503 | 4 |
| 100 parallele Fehlversuche, 100 verschiedene IPs, eine E-Mail | 5x 401, 95x 429 | 5 |
| 40 parallele Passwortwechsel mit falschem Passwort | 4x 403, 36x 503 | 4 |

Das E-Mail-Limit von 5 und die Grenze von 4 gleichzeitigen Ableitungen je IP halten.

### Artefakte und Verdrahtung

`gsd-sdk verify.artifacts` meldet für die Pläne 10-01 bis 10-07 und 10-09 alle Artefakte als vorhanden. Für 10-08 und 10-10 bis 10-13 lieferte das Werkzeug kein auswertbares Ergebnis; diese Dateien wurden von Hand gelesen und durch die Testläufe belegt. Drei als nicht verifiziert gemeldete Key-Links (10-02, 10-07, 10-09) sind Fehlalarme durch die Schreibweise in `from`/`to`: `app.use('/api/*', ...)`, `normalizeIp` in `getClientIp` und `createSessionCookie(config)` sind im Code verdrahtet. Datenfluss: Kontodaten kommen aus `/api/auth/*`, keine Stubs. Keine TBD-, FIXME-, XXX-, TODO- oder HACK-Marker in den Auth-Verzeichnissen.

### Verhaltensprüfungen (selbst ausgeführt)

| Prüfung | Ergebnis | Status |
|---|---|---|
| `npm run test:unit` | 540/540 | PASS |
| `npm run lint` | sauber | PASS |
| `npm run test:server` und `test:server:full` | je 263/263, 0 übersprungen | PASS |
| `npm run test:e2e:server` | 11/11, inklusive axe DE und EN | PASS |
| `npm run test:e2e` (statisch) | 555 bestanden, 5 fehlgeschlagen, 4 flaky | WARNUNG (W-06) |
| `HEAD /api/health` | 401 | WARNUNG (W-01) |
| 4x Signup bei DB-Fehler | 500, 500, 500, 429 | WARNUNG (W-05) |

Probes: keine vorhanden oder deklariert.

### Abdeckung der Anforderungen

| Anforderung | Pläne | Status | Nachweis |
|---|---|---|---|
| AUTH-07 | 03, 05, 06, 08, 11 | SATISFIED | Wahrheit 1 |
| AUTH-08 | 01, 03, 04, 06, 09, 12, 13 | SATISFIED (Produktiv-Cookie: Mensch) | Wahrheit 2 |
| AUTH-09 | 03, 04, 06, 10, 13 | SATISFIED | Wahrheit 2 |
| AUTH-10 | 01 | SATISFIED | Wahrheit 5 |
| AUTH-11 | 02, 03, 05, 07, 08, 11, 13 | SATISFIED | Wahrheit 3 |
| AUTH-12 | 02, 03, 06, 09 | SATISFIED | Wahrheit 5 |
| AUTH-13 | 03, 04, 05, 06, 08 | SATISFIED | Wahrheit 4 |
| AUTH-15 | 04, 05, 06, 11 | SATISFIED | Wahrheit 4 |

Alle acht IDs sind von Plänen beansprucht und in REQUIREMENTS.md Phase 10 zugeordnet. Keine verwaisten IDs. AUTH-14 gehört zu Phase 11.

### Warnungen (kein Erfolgskriterium verletzt)

| Nr. | Befund | Bewertung | Empfehlung |
|---|---|---|---|
| W-01 | `HEAD /api/health` liefert 401 (Review WR-01), nachgemessen | GET ist korrekt. Betrifft Monitoring per HEAD | `'HEAD /api/health'` in `PUBLIC_ROUTES`; vor dem Deploy |
| W-02 | Voller `signup-code:ip`-Bucket lehnt neue IPs ab (WR-02), per Code bestätigt | Verlangt etwa 10.000 verschiedene Schlüssel mit je 10 Fehlversuchen. Drosselung wird nicht schwächer, nur die Registrierung kann blockiert werden | Vor öffentlichem Betrieb beheben |
| W-03 | Jede Probe-Antwort 4xx oder ohne JSON gilt als statischer Betrieb, der Server-Marker geht dann verloren (WR-03), per Code bestätigt | Tritt nur mit vorgeschaltetem Proxy auf | Phase 11 (kein Rückfall auf IndexedDB im Server-Modus, SC5) |
| W-04 | Ohne Marker schaltet ein Probe-Ausfall auf `/login` und `/signup` still auf lokal (WR-04), per Code bestätigt | Ein neuer Nutzer kann im Störfall ein nur lokales Konto anlegen. Berührt SC1 nur im Fehlerfall | Entwicklerentscheidung: jetzt beheben oder verbindlich in Phase 11 aufnehmen |
| W-05 | Signup gibt Reservierungen bei BUSY und Serverfehler nicht frei (WR-05), nachgemessen | Zu strenge Drosselung, keine Umgehung | Kleine Korrektur in `auth.mjs` |
| W-06 | Statische E2E-Suite nicht grün: `layout.spec.js:176` (2x), `network.spec.js:71` und `:90`, `keyboard-flow.spec.js:46` (1280 px) | Die ersten vier sind durch Phase 10 entstanden: mehrdeutiger Locator (verstecktes `#closed-card`) und Konsolen-404 von `/api/auth/config` im statischen Betrieb. `keyboard-flow` ist nicht in `deferred-items.md` notiert: Fokus auf `h1` nach der Navigation bleibt aus, einzeln wiederholt 1 von 3 Läufen bei 1280 px fehlgeschlagen und im Retry bestanden; Ursache und Zusammenhang mit Phase 10 ungeklärt. Kein Erfolgskriterium betroffen, aber `npm test` ist rot | Vor Phase 11 beheben, sonst verdeckt die rote Suite neue Regressionen |

Info: IN-02 (Zeile "Konto löschen" kurz sichtbar, bevor sie ausgeblendet wird) und die in `deferred-items.md` notierte Abweichung zur `10-UI-SPEC.md` (Login-Fehlerzustände) sind offen.

### Menschliche Prüfung erforderlich

1. **Produktiv-Cookie:** nach dem Deploy `__Host-join_session` mit Secure, HttpOnly, SameSite=Lax und Path=/ prüfen.
2. **Screenreader:** Ansage des Stärke-Hinweises mit NVDA und Firefox prüfen.

### Zusammenfassung

Die blockierende Lücke der Erstprüfung ist geschlossen. Alle fünf Erfolgskriterien sind im Code belegt. Offen sind zwei Prüfungen durch einen Menschen sowie die Warnungen oben.

---

_Prüfer: Claude (gsd-verifier)_
