# Phase 13: Konto, Team-Identität und Datenhoheit - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-29
**Phase:** 13-Konto, Team-Identität und Datenhoheit
**Areas discussed:** Eigener Kontakt, Export/Import, Löschen im Server-Modus, Konto löschen, Rechtstexte und Release, Überträge aus Phase 12

Autonomer Lauf: Alle Grauzonen wurden ohne Rückfrage mit der empfohlenen Option entschieden („Accept all“).

---

## Eigener Kontakt und Identität

| Option | Description | Selected |
|--------|-------------|----------|
| Kontakt bei Signup im selben Tx, Nachtrag per Migration, Identität über `account.contactId` | eindeutig pro Konto, kein Board-weites Meta | ✓ |
| Kontakt lazy beim ersten Login anlegen | weniger Migration, aber Zustand ohne Kontakt möglich | |
| Vorhandenen Kontakt mit gleicher E-Mail übernehmen | widerspricht ACC-01 | |

**User's choice:** Empfehlung (autonom). Verknüpfte Kontakte nicht löschbar, Name folgt dem Konto.

## Export und Import

| Option | Description | Selected |
|--------|-------------|----------|
| Export clientseitig über `buildExport`, Import über `POST /api/import` mit geteilter Merge-Logik | eine Formatquelle, Server validiert erneut, eine Tx | ✓ |
| Export serverseitig (`GET /api/export`) | ein Request, aber zweite Formatimplementierung | |
| Import als viele Einzel-Requests | nicht atomar („alles oder nichts“ verletzt) | |

**User's choice:** Empfehlung. Spalten/Labels per Name zusammenführen, Kontakte immer neu außer Datei-`selfContactId` → eigener Kontakt, Import-Token gegen Doppel-Import.

## Löschen und Ersetzen im Server-Modus

| Option | Description | Selected |
|--------|-------------|----------|
| Daten-Abschnitt sichtbar mit Export, Import (Hinzufügen), Konto löschen; kein „Alle löschen“/„Ersetzen“ | erfüllt ACC-05 und DSGVO-Pflichten | ✓ |
| Abschnitt weiter ausgeblendet | kein Export/Konto löschen möglich | |
| „Alle löschen“ = nur eigene Daten | unklar, da Inhalte keinen Urheber haben | |

**User's choice:** Empfehlung.

## Konto löschen

| Option | Description | Selected |
|--------|-------------|----------|
| `POST /api/auth/delete-account` mit Passwort, eine Tx, Zuweisungen lösen, Undo-Einträge des Kontakts entfernen, kein `created_by` | minimal, datensparsam | ✓ |
| `created_by` einführen und auf NULL setzen | Schema-Erweiterung ohne Anzeige | |

**User's choice:** Empfehlung. Client räumt lokale Reste (Entwürfe, Prefs, IndexedDB des Kontos) auf.

## Rechtstexte und statischer Release

| Option | Description | Selected |
|--------|-------------|----------|
| Keine neuen Platzhalter, Betreiberdaten nur über Impressum-Verweis, Abschnitt „Team-Version mit Server“ zusätzlich zur lokalen Version | Release-Tests bleiben grün, Text gilt für beide Auslieferungen | ✓ |
| Platzhalter für Betreiberdaten (Wortlaut ROADMAP) | bricht `release.test.mjs`/`check-placeholders --release` | |
| Getrennte Rechtstexte je Auslieferung | doppelte Pflege, Build-Logik nötig | |

**User's choice:** Empfehlung. Juristische Fragen in MORNING-CHECKS.

## Überträge aus Phase 12

| Option | Description | Selected |
|--------|-------------|----------|
| Hinweis statisch bei `(max-height: 700px), (max-width: 640px)`, kompakter Fuß, `scroll-padding` an echte Höhen, `scrollTop`-Ausgleich, Verwerfen-Satz sofort, Kontakt-Löschen mit Version + Konfliktdialog | Empfehlungen aus 12-UI-REVIEW/12-VERIFICATION | ✓ |

**User's choice:** Empfehlung.

---

## Claude's Discretion

Dateischnitt, Fehlercodes, Parallelität beim Export, Info-Zähler für Kontakte mit vorhandener E-Mail, genaue Breakpoints/Fußhöhe, Wellen-Schnitt.

## Deferred Ideas

`created_by`/`updated_by`, „Überall abmelden“, Moduskennzeichnung im Kopf, Kontakte zusammenführen, Retention-Jobs/Log-Audit (Phase 14), Release aus `dist/`.
