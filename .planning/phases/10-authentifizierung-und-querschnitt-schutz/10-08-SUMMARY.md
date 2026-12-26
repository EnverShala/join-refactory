---
phase: 10-authentifizierung-und-querschnitt-schutz
plan: 08
subsystem: auth
tags: [rate-limit, brute-force, toctou, dos-schutz, node-test]

requires:
  - phase: 10-authentifizierung-und-querschnitt-schutz
    provides: "reserve/release, acquire, AUTH_LIMITS.inflightIp und /64-Normalisierung aus Plan 10-07"
provides:
  - "Login, Passwortwechsel und Signup reservieren vor der Passwort-Ableitung"
  - "höchstens inflightIp (4) gleichzeitige Ableitungen je IP bzw. IPv6-/64"
  - "Parallelitäts-Tests für /api/auth/login und /api/auth/password ohne Datenbank"
affects: []

tech-stack:
  added: []
  patterns:
    - "acquire, dann reserve, synchron vor dem ersten await auf sql oder hasher; Platzfreigabe im finally"
    - "failed(c, err, { onBusy, onError }) nimmt je nach Fehlerursache andere Reservierungen zurück"

key-files:
  created:
    - server/test/auth/rate-limit-concurrency.test.mjs
  modified:
    - server/routes/auth.mjs

key-decisions:
  - "Hasher-BUSY behält die IP-Reservierung und gibt die E-Mail-Reservierung frei (Login und Passwortwechsel)"
  - "Die In-flight-Grenze greift vor der Reservierung: Abweisungen (503 mit Retry-After 1) kosten nichts und zählen nicht"
  - "Andere Fehler als BUSY geben beide Reservierungen frei, damit ein DB-Ausfall niemanden aussperrt"
  - "Login und Passwortwechsel teilen sich die Limits login:ip und login:email"

patterns-established:
  - "reserve vor der Ableitung, release nur bei Erfolg"

requirements-completed: [AUTH-11, AUTH-13, AUTH-07]

duration: 3min
completed: 2026-12-26
---

# Phase 10 Plan 08: Drosselung bei Parallelität (Gap Closure) Zusammenfassung

**Die Auth-Routen zählen Versuche jetzt vor der Passwort-Ableitung und begrenzen gleichzeitige Ableitungen je IP. CR-01 und WR-05 sind damit für die im Plan beschriebenen Fälle geschlossen.**

## Performance

- **Dauer:** ca. 3 Minuten
- **Beginn:** 2026-12-26T22:56:15Z
- **Ende:** ca. 2026-12-26T22:59Z
- **Tasks:** 2 von 2
- **Geänderte Dateien:** 2

## Task-Commits

1. **Task 1: Parallelitäts-Tests (RED)** - `83d57e4` (test)
2. **Task 2: Routen umstellen (GREEN)** - `a3af1cf` (feat)

Ein Refactor-Commit war nicht nötig.

## RED-Nachweis (vor Task 2)

8 von 11 Fällen scheiterten:

| Fall | Beobachtet | Erwartet |
|------|------------|----------|
| 40 parallel, eine E-Mail (unbekannt und bekannt) | je 34 Ableitungen | höchstens 5 |
| IP-Limit, 40 E-Mails | 34 Ableitungen | höchstens 20 |
| In-flight-Grenze | 34x 401, 6x 503 | 4x 401, 36x 503 |
| Zwei Quellen | Quelle A: 20x 401 statt 4 | 4x 401, 16x 503 |
| Passwortwechsel, 40 parallel | 34 Ableitungen | höchstens 5 |
| Passwortwechsel, In-flight | 20x 403 | 4x 403, 16x 503 |
| Login, BUSY-Zählung | 1x 401, 9x 503 | 1x 401, 2x 503, 7x 429 |

Schon vorher grün waren "25 erfolgreiche Logins", "BUSY gibt die E-Mail-Reservierung frei" (Passwortwechsel) und "DB-Fehler gibt frei". Sie sichern Verhalten ab, das erhalten bleiben musste.

## Verifikation (nach Task 2)

- `rate-limit-concurrency.test.mjs` und `rate-limit.test.mjs`: alle grün
- `npm run test:server:full`: 263 von 263 grün, 0 übersprungen (DB-Tests liefen gegen die Test-DB)
- `npm run lint`: ohne Fehler
- grep-Kriterien: 7x `limiter.reserve(`, 1x `limiter.acquire(`, `inflightIp` vorhanden, 0x `limiter.check(`

## Abweichungen vom Plan

**1. [Rule 3 - Blocker] Abhängigkeiten im Worktree fehlten**
- `npm ci` im Wurzelverzeichnis und in `server/` aus den vorhandenen Lockfiles; keine neuen Pakete, keine versionierten Änderungen.

**2. `npm run db:test:up` nicht ausgeführt**
- Der Container `join-db-test-1` lief bereits (healthy). Ein `docker compose up` aus dem Worktree hätte den gemeinsam genutzten Container anfassen können.

**3. Zwei zusätzliche Testfälle**
- In-flight-Grenze beim Passwortwechsel und Freigabe von Reservierungen und Platz bei DB-Fehlern (11 statt 9 Fälle).

## Verbleibende Grenzen

- Ab etwa neun angreifenden Quellen (je 4 Plätze bei 34 Hasher-Plätzen) lässt sich die Warteschlange weiterhin füllen.
- Mehr als 4 gleichzeitige Anmeldungen aus demselben NAT bzw. /64 erhalten 503 mit `Retry-After: 1`.
- Die Signup-Route hat keinen eigenen Parallelitäts-Test; die bestehenden Signup-Tests sind grün.

## Bekannte Stubs

Keine.

## Self-Check: PASSED

- `server/routes/auth.mjs` und `server/test/auth/rate-limit-concurrency.test.mjs` vorhanden.
- Commits `83d57e4` und `a3af1cf` im Verlauf vorhanden.
- `STATE.md` und `ROADMAP.md` nicht verändert.
