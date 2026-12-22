---
phase: 03-shell-auth-kontakte
fixed_at: 2026-12-23T00:00:00Z
review_path: .planning/phases/03-shell-auth-kontakte/03-REVIEW.md
iteration: 1
findings_in_scope: 8
fixed: 8
skipped: 0
status: all_fixed
---

# Phase 3: Bericht zu den Code-Review-Fixes

**Behoben am:** 2026-12-23
**Quelle:** .planning/phases/03-shell-auth-kontakte/03-REVIEW.md
**Iteration:** 1

**Zusammenfassung:**
- Befunde im Umfang (Critical und Warning): 8
- Behoben: 8
- Übersprungen: 0
- `npm test` danach grün: 293 Unit-Tests und 244 E2E-Tests.
- Info-Befunde IN-01 bis IN-04 lagen außerhalb des Umfangs (`critical_warning`).

## Behobene Befunde

### CR-01: Passwortlänge bei Signup und Login unterschiedlich gezählt

**Geänderte Dateien:** `src/app/auth/password.js`, `src/app/auth/gateway.js`, `src/app/auth/local-gateway.js`, `test/unit/auth-gateway.test.mjs`
**Commit:** 0ad4f06
**Umsetzung:** Neue gemeinsame Regel `pwLen` (zählt Codepoints) und `isValidPassword` (8 bis 128) in `password.js`. `logIn` nutzt diese Regel. `signUp` prüft im Gateway selbst Name (nicht leer, höchstens 60 Zeichen), E-Mail (nicht leer) und Passwort und wirft sonst den neuen Code `AUTH_CODES.INVALID_INPUT`. Getestet: Ein Passwort aus 70 Emoji funktioniert nach dem Signup auch beim Login.

### CR-02: Boot-Fehler ließ geschützte Seite dauerhaft unsichtbar

**Geänderte Dateien:** `src/app/boot-page.js`, `src/pages/contacts.js`, `test/e2e/auth.spec.js`
**Commit:** 28323a4
**Umsetzung:** Der Auth-Teil in `bootPage` steht jetzt in einem `try/catch`. Im Fehlerfall entfernt `showBootError()` das Attribut `data-guard` und setzt oben in `main` ein `<p role="alert">` mit `error.storage` bzw. `error.generic`. `contacts.js` hat jetzt ein `.catch`. Ein E2E-Test mit gesperrter IndexedDB deckt das ab.

### WR-01: Signup war nicht atomar

**Geänderte Dateien:** `src/app/auth/registry.js`, `src/app/auth/local-gateway.js`, `test/unit/auth-gateway.test.mjs`
**Commit:** fc41e8e
**Umsetzung:** Neue Methode `Registry.remove(id)`. Scheitert das Seeding, macht der Signup den Registry-Eintrag rückgängig und löscht die Datenbank `join-<id>` (über `dbName`), sodass ein neuer Versuch möglich ist. Liefert `writeSession` den Wert `false`, wirft der Signup `AuthError(STORAGE)`.

### WR-02: Fehler bei writeSession im Login führte zu einer Redirect-Schleife

**Geänderte Dateien:** `src/app/auth/local-gateway.js`, `test/unit/auth-gateway.test.mjs`
**Commit:** 5087570
**Umsetzung:** `logIn` und `logInGuest` werfen `AuthError(STORAGE)`, wenn die Session nicht geschrieben werden kann. Die Login-Seite zeigt dann `error.storage` an.

### WR-03: Gast-Login löschte bei jedem Fehler die Gast-Datenbank

**Geänderte Dateien:** `src/app/auth/local-gateway.js`, `test/unit/auth-gateway.test.mjs`
**Commit:** 3bd7c4e
**Umsetzung:** Die Gast-DB wird nur noch bei einem nachgewiesenen Teil-Seed (Seed-Fehler, `demoSeeded` fehlt) gelöscht und neu gesät. Schlägt das Öffnen fehl oder war die DB schon gesät, kommt `STORAGE` ohne Löschung. `deleteDatabase` bricht bei `onblocked` mit Fehler ab, statt den Vorgang als erfolgreich zu werten.

### WR-04: Telefonregel in UI und Repository widersprachen sich

**Geänderte Dateien:** `src/data/schema.js`, `src/app/contacts/controller.js`, `src/ui/form-errors.js`, `src/i18n/de.js`, `src/i18n/en.js`, `test/unit/form-errors.test.mjs`
**Commit:** 48f0be1
**Umsetzung:** `schema.js` exportiert `PHONE_RE`, und der Controller verwendet diese Regel. Der Punkt ist damit nicht mehr erlaubt, weil die strengere Schema-Regel gewinnt. `fromValidationError` übernimmt den tatsächlichen Code; bisher wurde pauschal `required` gemeldet, und bei einem Array kam ein Objekt als Feldname heraus. Der neue i18n-Schlüssel `error.phone` (DE/EN) enthält ein Beispielformat.

### WR-05: Kontowechsel in einem anderen Tab wurde nicht erkannt

**Geänderte Dateien:** `src/app/shell.js`, `test/e2e/auth.spec.js`
**Commit:** cb3f2e3
**Umsetzung:** Ändert sich der Session-Marker in `localStorage`, lädt der Tab neu. Wurde der Marker gelöscht, leitet er auf `/login` weiter. Ein E2E-Test mit zwei Tabs deckt das ab.

### WR-06: Self-Kontakt-Schutz gab es nur in der UI

**Geänderte Dateien:** `src/app/contacts/actions.js`, `src/app/contacts/controller.js`, `test/unit/contacts-undo.test.mjs`
**Commit:** da7b115
**Umsetzung:** Neue Funktion `updateContact(repo, id, patch)`. Beim eigenen Kontakt entfernt sie `email` aus dem Patch und kürzt `name` auf 60 Codepoints. Der Controller verwendet sie.

## Entscheidungen zur Bestätigung

Diese Punkte stehen auch in `.planning/MORNING-CHECKS.md` (Commit „docs(03): Morgen-Checks …“):
- WR-04: Telefonnummern dürfen keinen Punkt enthalten (Schema-Regel).
- CR-01: Neuer Code `INVALID_INPUT`; die Signup-Seite zeigt dafür `error.generic`.
- CR-02: Der Fehlerhinweis beim Boot (`.boot-error`) ist noch nicht gestylt und muss optisch geprüft werden.

---

_Behoben: 2026-12-23_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
