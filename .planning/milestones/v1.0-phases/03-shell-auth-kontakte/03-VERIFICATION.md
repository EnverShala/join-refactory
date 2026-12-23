---
phase: 03-shell-auth-kontakte
verified: 2026-12-23T00:00:00Z
status: human_needed
score: 5/5 must-haves verified
overrides_applied: 0
gaps: []
human_verification:
  - test: "Shell-Seiten visuell prüfen (Sidebar/Bottom-Nav bei 860 px, Benutzermenü, Fokus nicht verdeckt, Toast über Bottom-Nav bei 375 px)"
    expected: "Layout und Fokusdarstellung sind korrekt und nichts wird verdeckt"
    why_human: "Visuelle Abnahme"
  - test: "Login/Signup mit NVDA + Firefox: Fehlerzusammenfassung wird angesagt; Auth-Karte bei 320 px"
    expected: "Fehler werden vorgelesen, kein horizontaler Scroll"
    why_human: "Screenreader-Realtest"
  - test: "Kontaktseite mit NVDA/VoiceOver, Dialog, Undo-Toast, 375 px; 200 % Zoom; Passwort-Manager; echtes Safari"
    expected: "Bedienbar und verständlich angesagt"
    why_human: "Hilfstechnik und Browser, die automatisiert nicht abgedeckt sind"
  - test: "Gast-Login im Browser: Demo-Board (12 Tasks), zweiter Login seedet nicht doppelt, zwei Tabs ohne Duplikate; Registry mit doppelter E-Mail im echten Browser"
    expected: "Keine Duplikate, saubere Fehlermeldung"
    why_human: "Reales Browserverhalten (das Board selbst folgt in Phase 4)"
  - test: "Entscheidungen aus dem Code-Review-Fix bestätigen: WR-04 (Telefon ohne Punkt), CR-01 (Code INVALID_INPUT, Signup zeigt error.generic), CR-02 (.boot-error ist noch ungestylt), WR-05 (Reload bei Kontowechsel)"
    expected: "Entscheidungen akzeptiert, Boot-Fehler optisch geprüft oder gestylt"
    why_human: "Produktentscheidung und optische Prüfung"
---

# Phase 3: Shell, Auth & Kontakte, Verifikationsbericht

**Phasenziel:** Nutzer können sich anmelden oder als Gast starten, zugänglich navigieren und ihre Kontakte verwalten
**Verifiziert:** 2026-12-23
**Status:** human_needed
**Re-Verifikation:** Nein, Erstverifikation

## Zielerreichung

### Beobachtbare Wahrheiten (ROADMAP-Erfolgskriterien)

| # | Wahrheit | Status | Beleg |
|---|----------|--------|-------|
| 1 | Registrieren (mit Datenschutz-Zustimmung), Anmelden, Gast mit Demo-Board, Abmelden von jeder Ansicht; Fehler textuell am Feld und angesagt | VERIFIZIERT | `src/pages/signup.js` (Feld `privacy`), `login.js`, `src/app/auth/local-gateway.js` mit `logInGuest` und `seedDemo`; E2E `auth.spec.js`, `shell.spec.js` (Abmelden mit Statusmeldung, Zurück zeigt keine geschützte Seite) grün |
| 2 | Sidebar (Desktop), Bottom-Nav (Mobile), Seitentitel und Fokus auf h1, Skip-Link | VERIFIZIERT | `shell.spec.js`: Sidebar/Bottom-Nav, "Nav-Klick fokussiert h1, Reload nicht", Skip-Link springt zu `#main`; elf HTML-Seiten vorhanden |
| 3 | Deep-Links teilbar, Zurück/Vor | VERIFIZIERT | `contacts.spec.js` "Deep-Link, Zurück/Vor und unbekannte ID"; `login?next=` in `shell.spec.js` |
| 4 | Kontakte alphabetisch gruppiert mit Initialen-Avatar; Anlegen, Ansehen, Bearbeiten, Löschen mit Undo | VERIFIZIERT | `contacts.spec.js` (6 Kontakte, Gruppen, Avatare, Anlegen, Bearbeiten, Löschen plus Undo) grün |
| 5 | Gelöschter Kontakt verschwindet aus allen Task-Zuweisungen | VERIFIZIERT | `actions.js` `deleteContact` über `repo.contacts.delete` mit Snapshot, `restoreDeleted` für Undo; E2E "CON-04: Zuweisungen werden entfernt und per Undo wiederhergestellt" |

**Score:** 5/5

### CONTEXT-Entscheidungen

| ID | Status | Beleg |
|----|--------|-------|
| D-01, D-02 | erfüllt | MPA-Seiten vorhanden; Wurzel leitet nach `/login` bzw. `/dashboard` (Test "Wurzel"); Guard leitet mit `?next` um |
| D-03 | erfüllt | Bottom-Nav und Sidebar im E2E getestet |
| D-04 | erfüllt, strenger als gefordert | `PBKDF2_ITERATIONS = 600_000` (gefordert ≥ 210 000) in `password.js` |
| D-05, D-06 | erfüllt | Session-Modul, Logout-Test mit storage-Event, Gateway-Interface (`local-gateway.js`, `gateway.js`) |
| D-07 | erfüllt | `src/app/demo/seed.js`, Gast-DB; Browser-Detailprüfung unter Human-Items |
| D-08 | erfüllt | Fehlerzusammenfassung und `error.*`-Schlüssel (`form-errors.js`), Passwort-Umschalter `password-toggle.js` |
| D-09 | erfüllt | Liste/Detail, Mobile-Test mit Fokus-Rückgabe, `?contact=` Deep-Link |
| D-10, D-11 | erfüllt | Test "Eigenes Konto: (Du), kein Löschen, E-Mail schreibgeschützt"; Avatar-Farbe stabil |

### Code-Review-Fixes (03-REVIEW-FIX.md)

Alle acht Fixes (CR-01, CR-02, WR-01 bis WR-06) sind im Code nachweisbar: `isValidPassword` und `pwLen` in `password.js`, `Registry.remove`, `updateContact` in `actions.js` (Zeile 25 bis 29), `PHONE_RE` im Schema, Tests dazu grün. 62 Phase-3-Commits im Verlauf.

### Anforderungen

NAV-01 bis NAV-04, AUTH-01 bis AUTH-06, CON-01 bis CON-04 sind in REQUIREMENTS.md auf Phase 3 abgebildet und als erfüllt markiert. Der Code- und Testbefund oben stützt jede ID. Keine verwaisten Anforderungen.

### Verhaltensprüfung

| Prüfung | Ergebnis |
|---------|----------|
| `npm test` (selbst ausgeführt) | 244 E2E-Tests bestanden (Chromium, Firefox, WebKit, Edge-Projekte); laut REVIEW-FIX zusätzlich 293 Unit-Tests grün |

### Anti-Muster

Keine `TBD`/`FIXME`/`XXX` in `src`; kein `innerHTML` in `src`. Info: `.boot-error` ist ungestylt (bekannt, unter Human-Items).

### Gaps

Keine. Offen sind nur manuelle Prüfungen (siehe `human_verification`, auch in `.planning/MORNING-CHECKS.md`).

---

_Verifiziert: 2026-12-23_
_Verifizierer: Claude (gsd-verifier)_
