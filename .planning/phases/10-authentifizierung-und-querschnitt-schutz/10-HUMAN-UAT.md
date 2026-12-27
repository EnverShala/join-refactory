---
status: partial
phase: 10-authentifizierung-und-querschnitt-schutz
source: [10-VERIFICATION.md]
started: 2026-12-27T12:00:00Z
updated: 2026-12-27T12:00:00Z
---

## Current Test

[awaiting human testing]

## Tests

### 1. Produktiv-Cookie-Attribute
expected: Nach dem Deploy zeigt DevTools für `__Host-join_session` die Attribute `Secure`, `HttpOnly`, `SameSite=Lax` und `Path=/`.
result: [pending]

### 2. Screenreader-Ansage des Stärke-Hinweises
expected: Mit NVDA und Firefox wird beim Tippen eines Passworts in Registrierung und Passwortwechsel der Stärke-Hinweis höflich (polite) angesagt.
result: [pending]

## Summary

total: 2
passed: 0
issues: 0
pending: 2
skipped: 0
blocked: 0

## Gaps
