---
phase: 03-shell-auth-kontakte
reviewed: 2026-12-23T00:00:00Z
depth: standard
files_reviewed: 22
files_reviewed_list:
  - src/app/auth/gateway.js
  - src/app/auth/local-gateway.js
  - src/app/auth/password.js
  - src/app/auth/registry.js
  - src/app/auth/session.js
  - src/boot/guard.js
  - src/app/boot-page.js
  - src/app/shell.js
  - src/app/contacts/actions.js
  - src/app/contacts/avatar.js
  - src/app/contacts/controller.js
  - src/app/contacts/group.js
  - src/app/demo/seed.js
  - src/data/schema.js
  - src/pages/contacts.js
  - src/pages/login.js
  - src/pages/signup.js
  - src/pages/password-toggle.js
  - src/pages/protected.js
  - src/pages/public.js
  - src/ui/form-errors.js
  - scripts/serve.mjs
findings:
  critical: 2
  warning: 6
  info: 4
  total: 12
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-12-23
**Depth:** standard
**Files Reviewed:** 22 (HTML, CSS und Tests nur stichprobenartig: Guard-Meta, CSP-Meta, `html[data-guard]`-Regel)
**Status:** issues_found

## Summary

Die sicherheitsrelevanten Kernbausteine sind solide: `safeNext` ist robust gegen Open Redirect (Prefix-, Backslash-, Tab/Newline- und Origin-Prüfung plus Allowlist), PBKDF2 mit 600k Iterationen, Zufallssalt und konstantzeitigem Vergleich, Dummy-Ableitung gegen Nutzer-Enumeration, kein `innerHTML` (durchgehend `h()`/`textContent`), `serve.mjs` prüft die Allowlist gegen den normalisierten Pfad. Probleme liegen an den Rändern: inkonsistente Längenzählung zwischen Signup und Login (dauerhafter Kontoausschluss), eine dauerhaft unsichtbare Seite bei Boot-Fehlern, nicht-atomarer Signup, und Validierungsregeln, die zwischen UI und Repository auseinanderlaufen.

## Critical Issues

### CR-01: Passwortlänge wird bei Signup in Codepoints, beim Login in UTF-16-Einheiten gezählt – Kontoausschluss

**File:** `src/pages/signup.js:145`, `src/ui/form-errors.js:189-190`, `src/app/auth/local-gateway.js:112`
**Issue:** Signup prüft `maxLength 128` über `[...String(v)].length` (Codepoints). `logIn` prüft `password.length <= 128` (UTF-16-Code-Units). Ein Passwort mit z. B. 70 Emoji oder anderen Astral-Zeichen (70 Codepoints, `length` 140) wird bei der Registrierung akzeptiert und gehasht, der Login lehnt es danach für immer mit `INVALID_CREDENTIALS` ab. Zusätzlich validiert `signUp` im Gateway selbst gar nicht (leerer Name, Passwortlänge), obwohl das Gateway laut D-06 die Schnittstelle für das spätere HTTP-Backend ist.
**Fix:** Eine gemeinsame Regel exportieren und in Gateway und Formular nutzen:
```js
// password.js
export const pwLen = (p) => [...String(p)].length;
export const isValidPassword = (p) => typeof p === 'string' && pwLen(p) >= 8 && pwLen(p) <= 128;
// local-gateway.js signUp
if (!isValidPassword(password) || !name.trim()) throw new AuthError(AUTH_CODES.INVALID_INPUT);
// logIn
const ok = isValidPassword(password);
```

### CR-02: Fehler im Boot einer geschützten Seite lässt die Seite dauerhaft unsichtbar

**File:** `src/app/boot-page.js:493-503`, `styles/20-base.css:92-94`, `src/pages/protected.js:4`, `src/pages/contacts.js:6`
**Issue:** `guard.js` setzt bei vorhandenem Marker `data-guard="pending"`, wodurch `body` `visibility: hidden` erhält. Wirft `createAuthGateway()` (IndexedDB gesperrt/Private Mode, `openIdb`-Fehler) oder `currentAccount()` (`AuthError STORAGE`), wird `data-guard` nie entfernt. Ergebnis: weiße Seite ohne jede Rückmeldung; auch der per `installStorageNotice` gedachte Hinweis liegt im unsichtbaren `body`. `protected.js` loggt nur `console.error`, `contacts.js` hat nicht einmal ein `.catch` (unbehandelte Rejection). Genau der Fall „Speicher nicht verfügbar“ ist im Design ausdrücklich vorgesehen (AUTH_CODES.STORAGE).
**Fix:** In `bootPage` um den Auth-Teil ein `try/finally` bzw. `catch` legen, das `data-guard` entfernt und einen sichtbaren Fehlerzustand zeigt:
```js
let account;
try {
  gateway = await createAuthGateway();
  account = await gateway.currentAccount();
} catch (err) {
  document.documentElement.removeAttribute('data-guard');
  reportStorageError(err) || announce(t('error.storage'));
  throw err;
}
```
Und in `src/pages/contacts.js` ein `.catch(...)` ergänzen.

## Warnings

### WR-01: Signup ist nicht atomar – Teilfehler hinterlässt „verwaistes“ Konto

**File:** `src/app/auth/local-gateway.js:95-104`
**Issue:** `registry.create(record)` wird vor `openRepo`/`seedDefaultColumns`/Self-Kontakt ausgeführt. Scheitert der zweite Teil (Quota, Blocked), existiert das Konto in `join-accounts`, aber ohne Spalten und ohne `selfContactId`; eine Wiederholung liefert `EMAIL_TAKEN`. Später fehlt der Self-Schutz (D-11), weil `selfContactId` leer ist. Auch `writeSession` kann still fehlschlagen (Rückgabewert ignoriert).
**Fix:** Bei Fehler im Seeding den Registry-Eintrag kompensierend löschen (`registry.remove(id)`) und `join-<id>` per `deleteDatabase` entfernen; alternativ Seeding vor dem Registry-Eintrag ausführen. Rückgabewert von `writeSession` prüfen und bei `false` `AuthError(STORAGE)` werfen.

### WR-02: `writeSession`-Fehler beim Login führt zu Redirect-Schleife ohne Meldung

**File:** `src/app/auth/local-gateway.js:120,150`, `src/app/auth/session.js:365-376`
**Issue:** `writeSession` schluckt Speicherfehler und gibt `false` zurück; `logIn`/`logInGuest` ignorieren das und melden Erfolg. `login.js` leitet auf `/dashboard`, `guard.js` findet keinen Marker und leitet zurück auf `/login` – der Nutzer sieht kommentarlos wieder das Login.
**Fix:** `if (!writeSession(...)) throw new AuthError(AUTH_CODES.STORAGE);`

### WR-03: Gast-Login löscht bei jedem Fehler die Gast-Datenbank

**File:** `src/app/auth/local-gateway.js:138-149`
**Issue:** `catch {}` fängt jeden Fehler aus `#seedGuest` – auch beim zweiten Gast-Login, wenn bereits gesät wurde (`demoSeeded`) und nur `openRepo` vorübergehend scheitert (z. B. Versionskonflikt/Blocked durch anderen Tab). Dann wird `join-guest` mitsamt den Änderungen des Gastes gelöscht. `onblocked` löst zudem sofort `res()` aus, obwohl die Löschung noch aussteht; der anschließende Re-Seed läuft gegen die alte DB.
**Fix:** Nur bei nachweislichem Teil-Seed löschen (z. B. `demoSeeded` fehlt, aber Daten vorhanden) bzw. nur bei `QuotaExceededError`; bei `onblocked` mit Fehler abbrechen statt `res()`.

### WR-04: Telefonregel von UI und Repository widersprechen sich, Fehlermeldung falsch

**File:** `src/app/contacts/controller.js:57,210-212,246`, `src/data/schema.js:43`, `src/ui/form-errors.js:278-282`
**Issue:** Die UI erlaubt `.` (`/^[+0-9 ()\-/.]*$/`), das Schema nicht (`/^[+0-9 ()/-]*$/`). „030.12345“ passiert die UI, das Repository wirft `VALIDATION`, `fromValidationError` mappt jeden Fehler auf Code `required` – angezeigt wird „Pflichtfeld“ für ein ausgefülltes Telefonfeld. Für echte Telefonfehler zeigt die UI nur `error.generic` (WCAG 3.3.3 Fehlerempfehlung fehlt).
**Fix:** `PHONE_RE` aus `schema.js` exportieren und im Controller verwenden; `fromValidationError` den tatsächlichen Code übernehmen lassen (`code: f[field]?.code ?? 'invalid'`); eigenen i18n-Schlüssel `error.phone` mit Beispielformat.

### WR-05: Kontowechsel in anderem Tab wird nicht erkannt – Tab schreibt weiter in fremdes Konto

**File:** `src/app/shell.js:395-397`
**Issue:** Der `storage`-Listener reagiert nur auf `newValue === null`. Meldet sich in einem anderen Tab ein anderes Konto mit „Angemeldet bleiben“ an (Marker in `localStorage` überschrieben), zeigt und bearbeitet der alte Tab weiter das Repository des vorherigen Kontos, während Reload/Navigation plötzlich das neue Konto zeigen.
**Fix:** `if (e.key === SESSION_KEY && e.oldValue !== e.newValue) location.reload();` (bzw. Redirect auf `/login`, wenn `newValue` null).

### WR-06: Self-Kontakt-Schutz nur im UI

**File:** `src/app/contacts/controller.js:184,204-220`, `src/app/contacts/actions.js`
**Issue:** E-Mail des eigenen Kontakts ist nur per `readOnly` gesperrt; `repo.contacts.update` erhält trotzdem `email` und speichert jede Änderung (DevTools, oder andere Aufrufer). Die Konto-E-Mail in der Registry und der Self-Kontakt laufen dann auseinander. Gleiches gilt für die 60-Zeichen-Grenze (Registry vs. Kontakt).
**Fix:** In `actions.js` eine `updateContact(repo, id, patch)` analog zu `deleteContact`, die für den Self-Kontakt `email` aus dem Patch entfernt und `name` auf 60 begrenzt; Controller nutzt diese Funktion.

## Info

### IN-01: Shell-Name wird nach Umbenennen des Self-Kontakts nicht aktualisiert

**File:** `src/app/contacts/controller.js:221-223`, `src/app/shell.js:354`
**Issue:** `renameCurrent` ändert die Registry, aber das in `renderShell` gebundene `account`-Objekt bleibt alt; Name/Avatar im Header stimmen bis zum Reload nicht. Fehler werden nur per `console.warn` verschluckt.
**Fix:** `renderShell` eine `update(account)`-Funktion zurückgeben lassen bzw. ein `accountchange`-Event dispatchen.

### IN-02: Zwei abweichende Initialen-Implementierungen

**File:** `src/app/shell.js:347`, `src/app/contacts/avatar.js:36-41`
**Issue:** Shell nimmt die ersten zwei Wörter, Kontaktliste erstes+letztes Wort mit Diakritika-Entfernung. „Anna Maria Schulz“ ergibt im Header „AM“, in der Liste „AS“.
**Fix:** `initials` aus `avatar.js` in `shell.js` importieren.

### IN-03: Session-Marker ist frei fälschbar (bewusste Simulation)

**File:** `src/app/auth/session.js:344-359`, `src/boot/guard.js:410-417`
**Issue:** Wer `join.session` auf eine fremde Konto-ID setzt, ist ohne Passwort angemeldet. Laut D-04 kein Sicherheitsversprechen; sollte aber im Datenschutz-/Hilfetext für geteilte Geräte erwähnt und in v2 durch HttpOnly-Session ersetzt werden.
**Fix:** Dokumentieren; keine Codeänderung in v1.

### IN-04: `rowFor` setzt IDs unescaped in einen Selektor

**File:** `src/app/contacts/controller.js:77-78`
**Issue:** IDs stammen aus dem Repository (UUID), daher aktuell ungefährlich; bei späteren Server-IDs bricht der Selektor.
**Fix:** `CSS.escape(id)` verwenden.

---

_Reviewed: 2026-12-23_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
