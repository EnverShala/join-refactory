---
phase: 10-authentifizierung-und-querschnitt-schutz
plan: 10
subsystem: auth
tags: [auth, gateway, logout, error-handling, gap-closure]
requires:
  - phase: 10-authentifizierung-und-querschnitt-schutz
    provides: ServerAuthGateway, Server-Fehlercodes
provides:
  - AUTH_CODES UNAUTHENTICATED, NETWORK, SERVER
  - Logout, der bei ungültiger Serversitzung gelingt und bei Fehlern den Marker behält
  - Sperre gegen lokales Löschen von Server-Konten
affects: [10-11, 10-12, 10-13, phase-11, phase-13]
tech-stack:
  added: []
  patterns: [Fehlercode-Abbildung zentral in errorCode(), Sperr-Flag plus aria-busy statt disabled]
key-files:
  created: []
  modified:
    - src/app/auth/gateway.js
    - src/app/auth/http-gateway.js
    - src/app/shell.js
    - test/unit/http-gateway.test.mjs
    - test/unit/budget.test.mjs
key-decisions:
  - "Der Marker wird beim Abmelden nur bei Erfolg oder 401 UNAUTHENTICATED gelöscht"
  - "Server-Konten: deleteAccount wirft SERVER, bis DELETE /api/auth/me in Phase 13 existiert"
requirements-completed: [AUTH-09]
duration: 4min
completed: 2026-12-26
---

# Phase 10 Plan 10: Gateway-Fehlercodes und zuverlässiges Abmelden Summary

**Abmelden leitet bei ungültiger Serversitzung beim ersten Klick auf /login weiter, Netzwerkfehler zeigen eine Meldung statt einer Unhandled Rejection, und Server-Konten können nicht mehr scheinbar gelöscht werden.**

## Performance

- **Dauer:** ca. 4 min
- **Abgeschlossen:** 2026-12-26
- **Tasks:** 2 von 2
- **Geänderte Dateien:** 5

## Accomplishments

- `AUTH_CODES` um `UNAUTHENTICATED`, `NETWORK` und `SERVER` erweitert; nichts davon wird mehr zu `STORAGE` (WR-03).
- `logOut()` behandelt 401 `UNAUTHENTICATED` als Erfolg und behält den Marker bei Netzwerk- oder Serverfehlern (CR-02).
- Eine 401 `UNAUTHENTICATED` außerhalb von `GET /api/auth/me` löscht den Sitzungsmarker.
- `deleteAccount()` wirft für Server-Konten `SERVER` und ruft `local.deleteAccount` nicht auf (CR-03).
- Logout-Handler in `shell.js` mit Sperr-Flag, `aria-busy` und Toast bei Fehlern.

## Task Commits

1. **Task 1 (RED):** `1165340` (test)
2. **Task 1 (GREEN):** `68a4ad5` (feat)
3. **Task 2:** `75b135e` (fix), `73e8dfb` (Kommentar präzisiert)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] 401-Sonderfall galt für alle Methoden auf /api/auth/me**
- **Gefunden bei:** Task 1 (neuer Test für `PATCH /api/auth/me`)
- **Problem:** Die Bedingung prüfte nur den Pfad. Eine 401 beim Umbenennen wurde als normale Antwort durchgereicht, der Marker blieb stehen.
- **Fix:** Sonderfall auf `method === 'GET'` beschränkt.
- **Datei:** `src/app/auth/http-gateway.js`
- **Commit:** `68a4ad5`

**Gesamt:** 1 automatisch behoben, keine Ausweitung des Umfangs.

## Budget

| Seite | Messwert (gzip, JS) | alt | neu |
|-------|---------------------|-----|-----|
| dashboard.html | 51758 B | 50 KB | 51 KB |
| settings.html | 52843 B | 51 KB | 52 KB |

Gemessen im Worktree mit CRLF-Zeilenenden (`core.autocrlf=true`); mit LF fallen die Werte etwas kleiner aus.

## Verification

- `npm run test:unit`: 536 von 536 grün.
- `npm run lint`: grün.
- Playwright (Edge), `auth.spec.js` und `shell.spec.js`: 22 grün, 1 flaky (siehe unten).
- Temporärer Browsertest mit gemockter API (danach entfernt): Netzwerkfehler zeigt den Toast, nur eine Anfrage, keine Weiterleitung; der nächste Klick mit 401 leitet auf `/login` weiter.
- Die Server-E2E-Tests (`playwright.server.config.js`, benötigen die Datenbank) wurden nicht ausgeführt.

## Issues Encountered

- **Fokus nach Fehler:** Der Logout-Button ist ein `.menu-item`; `src/ui/menu.js` schließt das Menü beim Klick. Nach einem Fehler liegt der Fokus daher nicht auf dem Button (aber auch nicht auf `body`). Für den zweiten Versuch muss das Menü erneut geöffnet werden. Die Plan-Annahme "Fokus bleibt auf dem Button" trifft so nicht zu; `menu.js` wurde nicht geändert.
- **Flaky (nicht durch diesen Plan verursacht, Gast-Pfad):** `auth.spec.js` "WR-05: Kontowechsel in anderem Tab" brach einmal mit `net::ERR_ABORTED` bei `page.goto('/settings')` ab und war beim Wiederholen grün.

## Offen für Folgepläne

- `commonAuthError`, `login.js` und `signup.js` kennen `NETWORK` und `SERVER` noch nicht. Bis Plan 10-11 erscheint bei Netzwerkfehlern beim Anmelden und Registrieren die allgemeine Meldung `error.generic`.
- Die Oberfläche bietet "Konto löschen" im Servermodus weiterhin an und zeigt nun die Fehlermeldung `data.delete.error`, bis Plan 10-13 sie ausblendet.

## Known Stubs

Keine.

## Self-Check: PASSED

- Alle fünf geänderten Dateien vorhanden.
- Commits `1165340`, `68a4ad5`, `75b135e`, `73e8dfb` vorhanden.
