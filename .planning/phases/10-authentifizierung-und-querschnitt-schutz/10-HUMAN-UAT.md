---
status: partial
phase: 10-authentifizierung-und-querschnitt-schutz
source: [10-VERIFICATION.md]
started: 2026-12-27T12:00:00Z
updated: 2026-12-28T12:00:00Z
---

## Current Test

[awaiting human testing]

## Tests

### 1. Produktiv-Cookie-Attribute
expected: Nach dem Deploy zeigt DevTools für `__Host-join_session` die Attribute `Secure`, `HttpOnly`, `SameSite=Lax` und `Path=/`.
automated: server/test/auth/cookie.test.mjs prüft die Produktionskonfiguration über loadConfig (COOKIE_SECURE=true), mit und ohne Remember. Manuell bleibt nur der Blick in DevTools nach dem echten Deploy (Proxy/TLS-Kette).
result: [pending]

### 2. Screenreader-Ansage des Stärke-Hinweises
expected: Mit NVDA und Firefox wird beim Tippen eines Passworts in Registrierung und Passwortwechsel der Stärke-Hinweis höflich (polite) angesagt.
automated: E2E belegt aria-live=polite, Textänderung beim Tippen und kein redundantes Neuschreiben bei gleicher Stufe (Registrierung statisch in auth.spec.js, Passwortwechsel im Server-E2E). Die Ansage selbst bleibt manuell mit NVDA und Firefox.
result: [pending]

### 3. Screenreader-Ansage der Fehlerzustände
expected: NVDA mit Firefox sagt die Login-Fehler (INVALID_CREDENTIALS, 429 mit Wartezeit) und die Probe-Ausfall-Meldung auf /login und /signup sofort an; das Freigeben nach 429 wird nicht angesagt.
automated: Server-E2E belegt role=alert mit Text beim Einfügen (Probe-Ausfall), die fokussierte role=alert-Zusammenfassung, die aria-disabled-Sperre und das stille Freigeben; axe ohne Verstöße im gesperrten Zustand.
result: [pending]

## Summary

total: 3
passed: 0
issues: 0
pending: 3
skipped: 0
blocked: 0

## Gaps
