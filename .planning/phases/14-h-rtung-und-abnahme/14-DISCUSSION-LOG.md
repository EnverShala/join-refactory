# Phase 14: Härtung und Abnahme - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-29
**Phase:** 14-härtung-und-abnahme
**Areas discussed:** UI-Review-Überträge, Wackeltest, JS-Budget, Log-Audit und Aufräumjobs, Browser-Matrix, ACC-07-Nachweis, IN-Befunde, externe Links, Hosting-Doku

Autonomer Lauf: Jede Frage wurde ohne Rückfrage mit der empfohlenen Option beantwortet (`[auto]`). Bestätigung über `.planning/MORNING-CHECKS.md`.

---

## UI-Review-Überträge

| Option | Description | Selected |
|--------|-------------|----------|
| Alle Blocker und Warnungen aus 13 plus offene aus 12 beheben, gemeinsamer Sichtbarkeits-Helfer | ein Mechanismus für alle Dialog-Fehlerboxen, E2E misst Verdeckung | ✓ |
| Nur die zwei Blocker | Warnungen bleiben offen | |
| Blocker per Einzel-Fix je Dialog | schneller, aber uneinheitlich | |

**User's choice:** [auto] erste Option (empfohlen)
**Notes:** Mobile Hinweistexte werden nicht gekürzt (Hinweis mobil statisch seit Phase 13).

## Wackeltest auth-server.spec.js:210

| Option | Description | Selected |
|--------|-------------|----------|
| Ursache unter Last reproduzieren, App- oder Testfehler gezielt beheben | keine Retries, keine Timeouts | ✓ |
| `retries: 1` für den Test | kaschiert | |
| Timeout bzw. Pause verlängern | kaschiert | |

**User's choice:** [auto] erste Option (Vorgabe des Nutzers)

## JS-Budget der Kontaktseite

| Option | Description | Selected |
|--------|-------------|----------|
| Erst seltene Pfade nachladen, sonst mit Messwert anheben | etabliertes Verfahren | ✓ |
| Direkt anheben | einfacher, aber weniger Performance-Disziplin | |

**User's choice:** [auto] erste Option (empfohlen)

## Log-Audit und Aufräumjobs

| Option | Description | Selected |
|--------|-------------|----------|
| Automatisierter Log-Audit-Test plus 500er-Log ohne Inhalte; change_log 7 Tage | belegbar, datensparsam | ✓ |
| change_log 30 Tage | länger für Fehlersuche, weniger sparsam | |
| Nur manuelles Audit | nicht wiederholbar | |

**User's choice:** [auto] erste Option (empfohlen)

## Browser-Matrix

| Option | Description | Selected |
|--------|-------------|----------|
| Eigener Zwei-Nutzer-Spec in drei Engines, übrige Server-Specs einmal dokumentiert | Erfolgskriterium 3 bei vertretbarer Laufzeit | ✓ |
| Komplette Server-Suite in drei Engines im Standardlauf | sehr lange Laufzeit | |

**User's choice:** [auto] erste Option (empfohlen)

## ACC-07-Nachweis

| Option | Description | Selected |
|--------|-------------|----------|
| axe-Matrix aller neuen Zustände × DE/EN × Hell/Dunkel, Kontrast-Manifest, i18n-Test gegen unübersetzte Texte | vollständiger Nachweis | ✓ |
| Stichprobe der Hauptseiten | lückenhaft | |

**User's choice:** [auto] erste Option (empfohlen)

## IN-Befunde

| Option | Description | Selected |
|--------|-------------|----------|
| Nach Nutzen sichten: fast alle beheben, drei begründet akzeptieren | 11-IN-06, 12-IN-05, 13-IN-12 akzeptiert | ✓ |
| Alle beheben | auch Fälle ohne Nutzen | |
| Keine beheben | Robustheitslücken bleiben | |

**User's choice:** [auto] erste Option (empfohlen)

## Externe Links in Rechtstexten

| Option | Description | Selected |
|--------|-------------|----------|
| Impressum-Verweis und LfDI BW behalten, BGG-Schlichtungsstelle entfernen | § 16 BGG gilt für öffentliche Stellen des Bundes, nicht für private Portfolios | ✓ |
| Alle drei behalten | sachlich irreführend | |

**User's choice:** [auto] erste Option (empfohlen, juristisch zu bestätigen)

## Hosting-Doku

| Option | Description | Selected |
|--------|-------------|----------|
| Zwei Betriebsarten: statischer Release (wie gebaut) und Servermodus (VPS, Proxy, pg_dump), Abgleich-Test mit htaccess.template | passt zu Release und Zukunft | ✓ |
| Nur Servermodus ergänzen | Release-Teil bliebe ungeprüft | |

**User's choice:** [auto] erste Option (empfohlen)

---

## Claude's Discretion

- Plan- und Wellenschnitt, Dateinamen, Form des Sichtbarkeits-Helfers, Auswahl der nachzuladenden Module, Musterliste des Log-Audits.

## Deferred Ideas

- Echtes VPS-Deployment und Passwort-Reset (API-04), Aktivitätsprotokoll (API-05), esbuild-Release, strengeres Import-Timeout-Limit.
