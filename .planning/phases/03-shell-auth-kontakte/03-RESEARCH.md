# Phase 3: Shell, Auth & Kontakte - Research

**Researched:** 2026-12-22
**Domain:** Vanilla-MPA-Shell, simulierte lokale Auth (WebCrypto PBKDF2, IndexedDB-Registry), Kontaktverwaltung auf der Phase-2-Datenschicht
**Confidence:** HIGH (Codebasis direkt gelesen), MEDIUM bei Browser-Verhalten, das nur aus Trainingswissen stammt (als `[ASSUMED]` markiert)

## Summary

Phase 3 braucht keine neuen Pakete und keine neue Plattform-Technik. Alles baut auf dem vorhandenen Fundament auf: `openIdb`/`IdbEngine`/`MemoryEngine` (Registry-DB und Tests), `openRepository(accountId)` (Konto-DB), `h()`/`dialog.js`/`menu.js`/`toast.js`/`announcer.js` (UI), `theme-init.js`-Muster (Boot-Skripte), `serve.mjs` (Allowlist). Die größten Planungsrisiken sind nicht die Features, sondern die Randbedingungen: (1) CSP ohne Inline-Skript erzwingt ein zweites, klassisches Boot-Skript für den Route-Guard ohne Aufblitzen; (2) `serve.mjs`-Allowlist, `html-rules`-Test, CSP-Meta-Test und der bestehende `index.html`-Test müssen mit den neuen Seiten mitwachsen; (3) die gesperrte PBKDF2-Vorgabe (>= 210 000) liegt unter der aktuellen OWASP-Empfehlung für SHA-256 (600 000), also mit 600 000 starten (die Vorgabe sagt "≥"); (4) "eigenes Konto als Kontakt (D-11)" braucht eine Verknüpfung, die das Kontakt-Schema nicht kennt (Lösung: `meta`-Eintrag `selfContactId`).

Die Auth-Schicht wird als `AuthGateway` (Interface plus `LocalAuthGateway`) gebaut, DOM-frei und per `node:test` mit `MemoryEngine` testbar (Node hat WebCrypto). Die Kontaktseite wird in reine Module (Gruppierung, Avatar-Hue, Formular-Validierung) und einen dünnen DOM-Controller geteilt. Löschen nutzt `repo.contacts.delete()` (liefert `DeleteSnapshot`) und `repo.contacts.restoreDeleted(snapshot)` für Undo, CON-04 ist damit auf Datenebene bereits erledigt und braucht nur Tests auf UI-Ebene.

**Primary recommendation:** In dieser Reihenfolge planen: (Wave 0) Test- und Server-Infrastruktur plus Seiten-Skelette; (Wave 1) Auth-Kern (Registry, Hash, Gateway, Session, Guard) und Shell-CSS/Markup parallel; (Wave 2) Login/Signup/Gast-Seed und Kontaktmodule; (Wave 3) Kontakt-UI, E2E, axe, Kontrast, Tastaturtest.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** MPA: eine eigene HTML-Datei je View (`dashboard.html`, `board.html`, `contacts.html`, `help.html`, `login.html`, `signup.html`), sauber erreichbar über `/dashboard` usw. (`serve.mjs` löst bereits auf). Die gemeinsame Shell (Sidebar, Header, Bottom-Nav) baut ein JS-Modul `renderShell()`, oder sie steht statisch im HTML. Wichtig ist, dass der aktive Eintrag `aria-current="page"` trägt.
- **D-02:** `/`: Nicht angemeldet führt nach `/login`, angemeldet nach `/dashboard`. Geschützte Seiten leiten ohne Session nach `/login?next=…` um.
- **D-03:** Mobile: Bottom-Navigation mit 4 Zielen (Dashboard, Board, Task hinzufügen, Kontakte). Hilfe und Einstellungen liegen im Benutzermenü im Header. Desktop: Sidebar.
- **D-04:** Passwort-Hash per WebCrypto PBKDF2 (SHA-256, ≥ 210 000 Iterationen, zufälliges Salt pro Konto). Konten stehen in der Registry-DB `join-accounts`.
- **D-05:** Session-Marker `{accountId}`: bei „Angemeldet bleiben“ in localStorage, sonst in sessionStorage. Logout löscht beides.
- **D-06:** Das Auth-Modul liegt hinter einem Interface (`signUp`, `logIn`, `logOut`, `currentAccount`), damit es in v2 gegen echte Sessions tauschbar ist.
- **D-07:** Gast-Login öffnet `join-guest` mit Demo-Daten in der aktuellen Sprache (ca. 12 Tasks über alle Spalten, 6 Kontakte, Standard-Labels). Der Seed läuft nur, wenn die Gast-DB leer ist. Ein dezenter Hinweis „Daten nur lokal in diesem Browser“ erscheint.
- **D-08:** Formulare: native Validierung plus eigene, zugängliche Fehlermeldungen (`aria-describedby`, Fehlerzusammenfassung). Passwort sichtbar umschaltbar. Neue Konten erhalten beim Anlegen die Standardspalten.
- **D-09:** Desktop: Liste (alphabetisch gruppiert, `Intl.Collator('de')`) und Detail nebeneinander. Mobile: Liste, dann Detail per `?contact=<id>` (Zurück-Button). Anlegen und Bearbeiten erfolgen im `<dialog>`. Löschen mit Undo-Toast.
- **D-10:** Avatar-Farben werden fest aus der ID abgeleitet (Hash → Index), aus einer kontrastgeprüften Palette (das Kontrast-Gate aus Phase 1 einbeziehen). Initialen aus dem Namen.
- **D-11:** Das eigene Konto erscheint automatisch in den Kontakten als „(Du)“ bzw. „(You)“. Es ist nicht löschbar, kann aber bearbeitet werden (Name synchron).

### Claude's Discretion
- Konkrete Seitenstruktur, Gruppierungs-Markup und Detail-Layout im Rahmen des Tiefsee-Designsystems.
- Ob die Shell per Template oder per JS gerendert wird.
- Demo-Daten-Inhalte (realistisch, neutral, mit DE- und EN-Varianten).

### Deferred Ideas (OUT OF SCOPE)
- Passwort vergessen bzw. echte E-Mail kommt in v2 mit Backend.
- Profilbild-Upload ist nicht geplant.
- Nicht Teil der Phase: Board und Tasks (Phase 4), Dashboard-Inhalte (Phase 6), Rechtstexte (Phase 7; Footer-Links dürfen auf Platzhalter zeigen).

Zusätzlich verbindlich: `03-UI-SPEC.md` (approved), insbesondere dessen Auto-Entscheidungen (statisches Shell-Markup, kein Gastbutton auf Signup, kein FAB, Passwortschalter ohne `aria-pressed`, kein Bestätigungsdialog beim Löschen).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| NAV-01 | Navigation Sidebar/Bottom-Nav | Shell-Markup statisch pro Seite, CSS-Umschaltung bei 860/861px, `display:none` für das nicht gezeigte Pendant (Abschnitt Architektur, Pattern 3) |
| NAV-02 | Titel, Fokus auf Hauptüberschrift | `<title>` pro Seite, `h1[tabindex=-1]`, Nav-Marker in `sessionStorage` (Pattern 4) |
| NAV-03 | Skip-Link | Bereits im `html-rules`-Test erzwungen; auch auf Auth-Seiten |
| NAV-04 | Deep-Links, Zurück/Vor | `?contact=<id>`, `?next=`, `history.pushState` plus `popstate` (Pattern 6, Pitfall 7) |
| AUTH-01 | Registrierung mit Datenschutz-Zustimmung | `LocalAuthGateway.signUp`, Formularvalidierung (Pattern 1, 5) |
| AUTH-02 | Login, Passwort-Manager, kein Captcha | `autocomplete`-Tokens, kein Paste-Block, Fehler ohne Leeren des Felds (Pattern 5) |
| AUTH-03 | Gast mit Demo-Board | Seed hinter Web Lock, Demo-Module je Sprache (Pattern 7) |
| AUTH-04 | Logout von jeder Ansicht | Menüeintrag in Shell-Header, Storage-Event für andere Tabs, bfcache-Pitfall |
| AUTH-05 | Zugängliche Formularfehler | Fehlerzusammenfassung plus `aria-describedby`, eigene Regeln statt `validity.tooShort` (Pitfall 5) |
| AUTH-06 | `AuthGateway`, keine Klartext-Passwörter | Interface plus PBKDF2 mit Salt pro Konto (Pattern 1) |
| CON-01 | Gruppierte Kontaktliste mit Avatar | `groupContacts`, `hueFor` (Pattern 8) |
| CON-02 | Kontakt anlegen | `<dialog>`-Formular, `repo.contacts.create` |
| CON-03 | Detail, Bearbeiten, Löschen mit Undo | `delete` + `restoreDeleted` (Pattern 9) |
| CON-04 | Kontakt aus Zuweisungen entfernen | Kaskade ist in `Repository.delete` (Phase 2) vorhanden; Test auf Datenebene und Undo-Pfad ergänzen |
</phase_requirements>

## Architectural Responsibility Map

Hinweis: Es gibt kein Backend. "Backend-Rolle" übernimmt der Gateway/Repository-Layer im Browser, damit er in v2 austauschbar bleibt.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Route-Guard (Redirect ohne Session) | Browser, klassisches Boot-Skript im `<head>` | Modul-Check nach Registry-Lookup | Muss vor dem ersten Paint laufen, CSP verbietet Inline-Skript |
| Passwort-Hashing, Konto-Registry | Auth-Gateway (Daten-/Servicelayer im Browser) | IndexedDB `join-accounts` | v2 ersetzt das Gateway durch HTTP-Sessions, UI darf nichts über Hash/Salt wissen |
| Session-Marker | Browser Storage (local/session) | Gateway kapselt Zugriff | D-05 |
| Konto-Daten (Kontakte, Tasks) | Repository `join-<id>` | — | Phase 2, eine DB pro Konto |
| Shell/Navigation | Statisches HTML + CSS | `renderShell()` für Nutzername, Avatar, Gast-Chip | Kein Layout-Sprung, kein JS für das Grundgerüst |
| Formularvalidierung | Browser (`src/ui/form-errors.js`, DOM) | Repository-`ValidationError` als letzte Instanz | Fehler müssen feldbezogen und zugänglich sein |
| Gruppierung, Sortierung, Hue | Reine Module (DOM-frei) | — | Mit `node:test` prüfbar |
| Demo-Seed | Gateway/App-Layer (`src/app/demo/*`) | Repository-API | Nur über öffentliche Repository-Methoden, nie direkt in die Engine |
| Statisches Ausliefern neuer Seiten | `scripts/serve.mjs` Allowlist | Playwright `webServer` | Neue Root-HTML-Dateien sind sonst 404 |

## Standard Stack

Keine neuen Pakete. `package.json` bleibt unverändert (devDependencies: Playwright 1.66.1, axe 4.14.1, ESLint 10.17.0, globals). `[VERIFIED: package.json im Repo]`

### Core (alles bereits vorhanden, wiederverwenden)
| Baustein | Quelle im Repo | Verwendung in Phase 3 |
|----------|----------------|------------------------|
| `openIdb`, `IdbEngine`, `runTx`, `mapError` | `src/data/idb-engine.js` | Registry-DB `join-accounts` mit eigener Migration und eigenen `defs` |
| `MemoryEngine(defs)` | `src/data/memory-engine.js` | Unit-Tests von Gateway und Registry ohne Browser |
| `openRepository(id)`, `dbName`, `seedDefaultColumns` | `src/data/index.js`, `defaults.js` | Konto-DB öffnen, Standardspalten (i18n-Titel `column.default.*` existieren in `de.js`) |
| `repo.contacts.{list,get,create,update,delete,restoreDeleted}`, `repo.meta.{get,set}`, Event `change` | `src/data/repository.js` | Kontakte, `selfContactId`, Live-Update |
| `h()`, `icon()` | `src/ui/dom.js` | Rendering ohne innerHTML |
| `openDialog`, `toast` (mit Aktion), `announce`, `.menu[popover]` | `src/ui/*` | Dialog, Undo-Toast, Ansagen, Benutzermenü |
| `t`, `applyI18n`, `plural`, `fmtDate` | `src/app/i18n.js` | Texte; `data-i18n`-Schlüssel müssen in `de.js` existieren (Test) |
| WebCrypto `crypto.subtle` (PBKDF2), `crypto.getRandomValues`, `Intl.Collator`, `Web Locks` | Browser/Node | Hash, Salt, Gruppierung, Seed-Mutex |

### Alternatives Considered
| Statt | Alternative | Tradeoff |
|-------|-------------|----------|
| PBKDF2 | scrypt/argon2 | Nicht in WebCrypto; wäre eine Laufzeit-Abhängigkeit. PBKDF2 ist gesperrt (D-04). |
| Statische Shell | `renderShell()` komplett per JS | UI-SPEC entschied statisch (kein Layout-Sprung). Preis: 4 bis 8 Kopien, durch Drift-Test absichern. |

**Installation:** keine. **Package Legitimacy Audit:** Es werden keine externen Pakete installiert, slopcheck entfällt. Icons werden als Einzel-SVGs (Lucide, ISC) händisch ins Sprite kopiert, kein Paket.

## Architecture Patterns

### Datenfluss

```
Browser lädt /contacts
  -> <head>: theme-init.js (classic)  -> guard.js (classic, liest <meta name="guard">)
        |- kein Marker (protected)  -> location.replace('/login?next=/contacts')   [Seite bleibt hidden]
        |- Marker vorhanden          -> html[data-guard=pending] (body unsichtbar)
  -> main.js / contacts.js (module)
        initI18n -> AuthGateway.currentAccount()  (Marker lesen -> Registry-Lookup, Gast = Sonderfall)
            |- Konto fehlt/ungültig -> Marker löschen, Redirect /login
            |- ok -> openRepository(account.id) -> renderShell(account) -> data-guard entfernen
        contacts-Controller: repo.contacts.list -> groupContacts -> h()-Rendering
            |- Klick Zeile -> pushState(?contact=id) -> Detail rendern (Fokus bleibt)
            |- Dialog speichern -> create/update -> Toast + announce
            |- Löschen -> delete() => snapshot -> Undo-Toast -> restoreDeleted(snapshot)
        repo 'change' (remote:true, andere Tabs) -> Liste neu rendern
Login: Formular -> form-errors.validate -> gateway.logIn (PBKDF2 gegen Registry)
        -> Marker (local|session) -> location.replace(next|/dashboard)
Gast:  gateway.logInGuest -> Web Lock -> openRepository('guest') -> demo seed (falls leer) -> /dashboard
```

### Empfohlene Struktur
```
*.html (Root, flach: login, signup, dashboard, board, contacts, help, settings, privacy, imprint, index)
src/boot/theme-init.js        (vorhanden)
src/boot/guard.js             NEU classic: Redirect + data-guard=pending, liest <meta name="guard">
src/app/auth/gateway.js       NEU Interface-Doku (JSDoc typedef AuthGateway), AuthError
src/app/auth/local-gateway.js NEU LocalAuthGateway
src/app/auth/password.js      NEU hashPassword/verifyPassword (reine WebCrypto-Funktionen)
src/app/auth/registry.js      NEU openRegistry(): IdbEngine über join-accounts; memory-Variante für Tests
src/app/auth/session.js       NEU readSession/writeSession/clearSession, safeNext(next)
src/app/demo/demo-de.js, demo-en.js, seed.js   NEU Demo-Daten, dynamisch per import() nur beim Gast-Login
src/app/shell.js              NEU renderShell(account), Nav-Fokus-Marker, Logout-Handler
src/app/contacts/group.js, avatar.js, controller.js   NEU
src/ui/form-errors.js         NEU Fehlerzusammenfassung + Feldfehler (DOM), Regeln rein
src/pages/login.js, signup.js, contacts.js, protected.js   NEU je Seite ein Entry-Modul
styles/components/nav.css, shell.css (layout), auth.css, contacts.css, error-summary.css  NEU
```
Jede Seite lädt `main.js`-ähnliches Entry (`type=module`); gemeinsame Boot-Schritte (i18n, Prefs, Dialoge, Menüs, Guard-Check, Shell) in `src/app/boot-page.js` bündeln, damit pro Seite nur 1 Zeile Entry bleibt. Die bestehende `main.js` (Styleguide-Demos) nicht mit Seitenlogik vermischen.

### Pattern 1: PBKDF2 und Registry
Parameter: SHA-256, Salt 16 Byte (`crypto.getRandomValues`), 256 Bit Ausgabe, **600 000 Iterationen**, pro Datensatz gespeichert (`iterations`, `kdf: 'PBKDF2-SHA256'`) für spätere Hebung. Begründung: OWASP nennt 600 000 für PBKDF2-HMAC-SHA256 (210 000 war der alte Wert für SHA-512, jetzt 220 000). `[CITED: cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html]` D-04 sagt "≥ 210 000", 600 000 erfüllt das. Die Dauer ist laufzeitnah ca. 200 bis 600 ms auf Desktop, mobil ggf. über 1 s `[ASSUMED]`, daher der Busy-Zustand aus der UI-SPEC; `deriveBits` läuft asynchron außerhalb des Main Threads, INP leidet nicht. Falls Messung auf einem Low-End-Gerät > 1,5 s ergibt: Konstante `PBKDF2_ITERATIONS` senken (nicht unter 210 000), kein Umbau.

```js
// Source: MDN SubtleCrypto.deriveBits (PBKDF2); Muster, nicht aus dem Repo
const enc = new TextEncoder();
export async function hashPassword(password, salt, iterations = 600_000) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return new Uint8Array(bits);
}
export function equalBytes(a, b) { // konstante Laufzeit, kein ===
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return d === 0;
}
```
- Konto-Record: `{ id: uuid, name, email, emailNorm, salt: Uint8Array, hash: Uint8Array, iterations, kdf, createdAt }`. `Uint8Array` ist in IndexedDB strukturell klonbar (keine base64-Wandlung nötig).
- `emailNorm = email.trim().normalize('NFC').toLowerCase()`; Anzeige behält die Eingabe.
- Registry-DB: `openIdb('join-accounts', { migrations: [v1Accounts] })` mit eigener Migration (`createObjectStore('accounts', {keyPath:'id'})`, Index `byEmail` auf `emailNorm`, `unique: true` als zweite Verteidigungslinie), dazu `new IdbEngine(db, { defs: ACCOUNT_DEFS })`. Eindeutigkeit **in demselben readwrite-Tx** prüfen (`getAllByIndex('byEmail', emailNorm)` dann `put`), weil `MemoryEngine` keine Unique-Indizes kennt. `ConstraintError` wird von `mapError` schon zu `ConflictError(reason:'constraint')`. Der Registry nicht `STORE_DEFS` oder `MIGRATIONS` der Konto-DBs unterschieben.
- Login: unbekannte E-Mail führt trotzdem eine Dummy-Ableitung aus (einheitliche Dauer) und liefert denselben Fehler `INVALID_CREDENTIALS` wie falsches Passwort.
- Passwort-Obergrenze 128 Zeichen (Eingabe-DoS), Untergrenze 8, keine Kompositionsregeln (UI-SPEC).
- Wichtig für ehrliche Kommunikation: das ist eine Simulation, jeder mit Zugriff auf den Browserprofil-Speicher kann Konten löschen oder umgehen. Kein Sicherheitsversprechen in der UI.
- `crypto.subtle` gibt es nur im Secure Context (HTTPS oder `localhost`/`127.0.0.1`). Auf `http://<LAN-IP>` bricht Hashing: Fehler als `error.generic`-Toast abfangen, in Doku vermerken. `[ASSUMED]` (Standardverhalten, nicht in dieser Session geprüft)

Interface (D-06, AUTH-06):
```js
/** @typedef {{ id: string, name: string, email: string, isGuest: boolean }} Account */
/** @typedef {object} AuthGateway
 * @property {(i:{name:string,email:string,password:string}) => Promise<Account>} signUp   // meldet auch an (remember=false)
 * @property {(i:{email:string,password:string,remember:boolean}) => Promise<Account>} logIn // wirft AuthError('INVALID_CREDENTIALS')
 * @property {() => Promise<Account>} logInGuest
 * @property {() => Promise<void>} logOut
 * @property {() => Promise<Account|null>} currentAccount
 * @property {(name:string) => Promise<Account>} renameCurrent  // D-11 Namenssync
 */
```
`AuthError` mit `code` in `{ EMAIL_TAKEN, INVALID_CREDENTIALS, STORAGE }` (Muster wie `RepositoryError`, Unterscheidung per `code`). Die UI importiert nur das Gateway-Modul, nie Registry/Password direkt.

### Pattern 2: Session-Marker und Guard ohne Aufblitzen
- Schlüssel `join.session`, Wert `JSON.stringify({ accountId })`; `accountId` gegen `/^[a-z0-9-]{1,64}$/` prüfen (gleiche Regel wie `dbName`), sonst verwerfen. `remember` → `localStorage`, sonst `sessionStorage`; beim Schreiben das jeweils andere Storage leeren, damit nie zwei Marker existieren; Logout löscht beide.
- `src/boot/guard.js` (klassisch, synchron, ohne `defer`) liest `<meta name="guard" content="protected|public-only|root">`:
  - `protected` ohne Marker: `location.replace('/login?next=' + encodeURIComponent(pathname + search))`, `documentElement.dataset.guard = 'redirect'`.
  - `protected` mit Marker: `dataset.guard = 'pending'`. Eine Regel im `base`-Layer `html[data-guard] body { visibility: hidden }` verhindert Aufblitzen; das Modul entfernt das Attribut nach erfolgreichem Registry-Check. Kein `hidden`-Attribut an `<body>`-Inhalt nötig.
  - `public-only` (login, signup) mit Marker: Redirect `/dashboard`. `root` (index.html): Marker → `/dashboard`, sonst `/login`.
- Reihenfolge im `<head>` muss den `html-rules`-Test bestehen: **theme-init.js ist das erste `<script>`** und steht vor dem ersten `<link rel="stylesheet">`; `guard.js` direkt danach, ebenfalls vor dem Stylesheet.
- Marker allein ist kein Beweis (Konto könnte gelöscht sein): Modul prüft über `currentAccount()` gegen die Registry und räumt Marker auf. Gast: Sonderfall `accountId === 'guest'`, kein Registry-Eintrag nötig.
- `next`-Validierung (`safeNext`): `new URL(next, location.origin)`; Origin gleich, Pfad aus Allowlist bekannter Routen (`/dashboard`, `/board`, `/contacts`, `/help`, `/settings`), kein `//`, kein `\`, sonst `/dashboard`. Query (`?contact=`) darf erhalten bleiben. Allowlist statt nur Präfix-Regel, weil `/\evil.com` von Browsern wie `//` gedeutet wird.

### Pattern 3: Shell
- Statisches Markup in jeder geschützten Seite (dashboard, board, contacts, help, settings): Skip-Link direkt nach `<body>` (Test erzwingt `<body>\s*<a class="skip" href="#main"`), Sidebar-`<nav>`, `<header>`, `<main id="main">`, Bottom-`<nav>`, `<div id="toasts">`, `<div id="announcer" class="visually-hidden" role="status" aria-live="polite">`. `aria-current="page"` statisch pro Seite im HTML setzen (kein JS-Abhängigkeit). `renderShell(account)` füllt nur Name, Avatar-Initialen/Hue, Gast-Chip und bindet Logout.
- Drift-Schutz: Unit-Test, der aus allen Shell-Seiten den Shell-Block extrahiert, `aria-current` und `<title>` normalisiert und Gleichheit prüft (4 bis 5 Kopien sonst driften).
- Zwei `<nav>` im DOM: Das jeweils nicht angezeigte per CSS `display:none` (zählt für die Accessibility-Tree). Beide mit `aria-label` identisch ("Hauptnavigation") ist laut UI-SPEC so gewollt, weil immer nur eine sichtbar ist.
- Benutzermenü: bestehende `.menu[popover]` plus `popovertarget`. `initMenus` fokussiert beim Öffnen das erste `.menu-item`; Segmented-Controls (Theme/Sprache) im Popover sind keine `.menu-item` und schließen das Menü nicht beim Klick (gewünscht). `initPrefs` nimmt das erste `[data-pref]` im Dokument, also pro Seite genau ein Satz Schalter (im Benutzermenü bzw. im "Darstellung"-Popover der Auth-Seiten).
- Positionierung setzt `menu.js` per CSSOM (`style.setProperty`), das ist unter `style-src 'self'` erlaubt, nur `style=`-Attribute im HTML sind verboten. `[VERIFIED: bestehendes Muster in src/ui/menu.js und test/unit/html-rules]`

### Pattern 4: Seitenwechsel-Fokus (NAV-02)
Klick auf Nav-Link setzt `sessionStorage['join.nav']='1'` (ein delegierter Listener, kein Inline). Beim Laden: wenn gesetzt, löschen und `h1.focus({ preventScroll: true })`; `h1` trägt `tabindex="-1"`. Nicht bei Erstaufruf/Reload (kein Marker). Ergänzend `<title>` je Seite im Format `{Seite} · Join`, i18n: `<title data-i18n="...">` wird durch `applyI18n` per `textContent` aktualisiert (funktioniert für `<title>`, wie bei `index.html` schon in Gebrauch).

### Pattern 5: Formulare und Fehler (D-08, AUTH-05)
- `<form novalidate>` mit nativen Attributen `required`, `type`, `autocomplete` (Semantik, Autofill); Validierung in eigener, reiner Funktion `validate(values, rules)` → `[{ field, code }]`. **Nicht** auf `validity.tooShort` verlassen: `minlength` meldet nur bei nutzergetipptem Wert, programmatisch gesetzte oder per Passwort-Manager befüllte Werte können durchrutschen `[ASSUMED]`. Länge selbst prüfen.
- DOM-Teil `src/ui/form-errors.js`: setzt `aria-invalid="true"`, `aria-describedby` auf `<p id="…-error">`, baut `div.error-summary[role=alert][tabindex=-1]` mit `h2` (Plural via `plural()`/`Intl.PluralRules`) und Link-Liste (`href="#feld-id"`, Klick fokussiert das Feld, `preventDefault` nicht nötig). Summary `focus()` nach Absenden. Beim erneuten Absenden altes Summary entfernen, Fehler pro Feld räumen. Fehlertext enthält Icon plus Text (nicht nur Farbe).
- Login-Fehler: eine Summary ohne Feldbezug; `aria-invalid` nicht auf Felder (sonst verrät es, welches falsch war). Passwortfeld nicht leeren.
- Autocomplete: Login-E-Mail `autocomplete="username"`, Passwort `current-password`; Signup E-Mail `email`, Name `name`, Passwort `new-password`. Kein `autocomplete="off"`, kein Paste-Block, kein Captcha (WCAG 3.3.8).
- Busy-Zustand: `aria-busy="true"` am Button, Status in `#announcer`/eigenem `role=status`, Button während der Prüfung `disabled`. `finally` stellt wieder her.
- `form-action 'self'` und `preventDefault` im Submit-Handler; ohne JS passiert nichts, was akzeptabel ist, weil die App JS voraussetzt.

### Pattern 6: Kontaktseite, Deep-Link
- Zustand = `location.search` (`?contact=<uuid>`); `isUuid` aus `src/data/schema.js` prüfen, unbekannt → Detail-Leerzustand und `replaceState` ohne Parameter.
- Layout-Umschaltung Mobile über Attribut `data-view="list|detail"` am Container (JS setzt es aus der URL); CSS blendet je Breakpoint aus. Desktop zeigt beides immer. Kein JS-`matchMedia` nötig.
- Zeile ist `<a href="?contact=ID">`; Klick: `preventDefault`, `pushState`, Detail rendern. `popstate`: Auswahl und Fokus wiederherstellen (Mobile: Fokus zurück auf zuvor gewählte Zeile; Detail: Fokus auf Name-`h2[tabindex=-1]`). `aria-controls` zeigt auf Detailregion (`role="region" aria-label`).
- Listen-Re-Render bei `change`-Events aus anderen Tabs (`detail.remote`), Fokus per Kontakt-ID wiederfinden.

### Pattern 7: Gast-Seed (D-07)
- `logInGuest()`: Marker `guest` (sessionStorage, nie remember-persistiert, aber die Gast-DB selbst bleibt bestehen), `openRepository('guest')`, dann `seedDemo(repo, locale)` unter `navigator.locks.request('join-seed-guest', ...)` (zwei Tabs, gleichzeitiger Gast-Login). `[ASSUMED]`: Web Locks sind in allen Zielbrowsern verfügbar; Fallback ohne Locks: einfach ausführen, weil der Check unten idempotent genug ist.
- "Nur wenn leer": `await repo.meta.get('demoSeeded')` und keine Tasks/Kontakte vorhanden. Reihenfolge: `seedDefaultColumns(repo, [t('column.default.todo'), …inProgress, …awaitFeedback, …done])` → Labels → Kontakte (6) → Tasks (12) → zuletzt `meta.set('demoSeeded', …)`. Es gibt keine Bulk-API, rund 25 bis 30 sequentielle Einzel-Tx sind unkritisch (< 300 ms) `[ASSUMED]`. Bricht der Seed ab (Quota), `indexedDB.deleteDatabase('join-guest')` nach `repo.close()` und einmal wiederholen; sonst Fehlertoast `error.storage`.
- Demo-Inhalte in `demo-de.js`/`demo-en.js` (dynamisch geladen, nicht in `de.js`/`en.js`, damit jede Seite nicht ~3 kB Demo-Text lädt). Fälligkeiten relativ zu heute berechnen (`YYYY-MM-DD` lokal), Prioritäten mischen (`urgent|medium|low`), Task-Titel <= 120, Kontaktnamen <= 80, Telefon nur `[+0-9 ()/-]`, E-Mails auf reservierter Domain `example.com`/`.test` (keine realen Adressen). Verteilung z. B. 4/3/3/2 über die vier Spalten; manche Tasks mit Subtasks, 1 bis 3 Zuweisungen, 1 bis 2 Labels. Test: beide Module haben identische Struktur (Anzahl, Spalten-Index, Prioritäten).
- Gast hat kein "(Du)"-Kontakt (kein eigenes Konto). Empfehlung `[Claude-Entscheidung]`.
- "Gastmodus"-Chip kommt aus `account.isGuest`.

### Pattern 8: Gruppierung und Avatar
```js
// Reine Funktionen, node:test-geeignet
const collator = new Intl.Collator('de', { sensitivity: 'base' });
export function initialOf(name) {
  const first = [...name.trim().normalize('NFD')][0] ?? '';
  const base = first.replace(/\p{M}/gu, '').toLocaleUpperCase('de');
  return /^\p{L}$/u.test(base) ? base : '#';
}
export function groupContacts(list) { /* sort mit collator.compare(a.name, b.name), dann Map nach initialOf; '#' zuletzt */ }
export function hueFor(id) { // FNV-1a 32 Bit
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return ((h >>> 0) % 6) + 1;
}
export function initials(name) { /* erstes + letztes Wort, je initialOf, max 2 */ }
```
- Locale-Wahl: D-09 sagt `Intl.Collator('de')` fest. Behalten (deutsche Sortierung in beiden Sprachen, ein Test-Fall mit Ä/Ö/Ü/ß). Randfall `Ø`: bleibt eigene Gruppe, weil NFD sie nicht zerlegt, akzeptiert und im Test dokumentieren.
- Avatar: `data-hue="1..6"` aus `hueFor(id)`, Klasse `.avatar`; es gibt `data-size` nur für 32 und 40, **Detail-Avatar 80px erfordert neue CSS-Variante `data-size="80"`** (Schriftgröße 28, `--fs-display`). Kein Inline-Style, `on-avatar`-Kontrast ist durch bestehende Paare in `tools/contrast-pairs.mjs` abgedeckt `[VERIFIED]`.
- Gruppenkopf-Sticky mit opakem Token (`--bg`-nah, nie Alpha): neues Paar `muted` auf diesem Hintergrund im Kontrast-Manifest ergänzen.

### Pattern 9: Anlegen, Bearbeiten, Löschen
- Dialog: ein `<dialog class="dialog">` im HTML mit Formular, `openDialog(dialog, trigger)` (Fokus kehrt zum Auslöser zurück). Nach Speichern aber Fokus auf die neue/geänderte Zeile (UI-SPEC): im Controller nach dem Re-Render `row.focus()`; weil `close`-Handler den Trigger fokussiert, **Reihenfolge**: erst `dialog.close()`, dann (nach Microtask) Zeile fokussieren, sonst überschreibt der Trigger-Fokus.
- Speichern: `contacts.create({ name, email, phone })` bzw. `update(id, { name, email, phone, version })` (Pflichtfeld `version`, sonst `ValidationError`). `ConflictError` (Version) → Daten neu laden, Toast `error.generic`. Schema-Grenzen übernehmen: Name 1 bis 80 (UI-SPEC sagt 60 für Konto-Name, Kontakt-Name 80), E-Mail <= 254 und `EMAIL_RE`, Telefon <= 40 und `[+0-9 ()/-]*`; UI-Regeln sollten identisch sein (eine Konstante, nicht dupliziert). **Hinweis:** `contacts.email` ist laut Schema optional (Default `''`), die UI-SPEC macht E-Mail zur Pflicht im Dialog, das ist eine UI-Regel und ok.
- Eigenes Konto (D-11): `meta.selfContactId`. Bei `signUp` nach Standardspalten `contacts.create({ name, email })` und `meta.set('selfContactId', id)`. Im Controller `isSelf = id === selfContactId`: E-Mail-Feld `readonly`, kein Löschen-Button. Name-Edit: erst `contacts.update`, dann `gateway.renameCurrent(name)`; schlägt Schritt 2 fehl, ist der Kontaktname maßgeblich für die Anzeige und das Gateway wird beim nächsten Laden vom Kontakt nachgezogen (kleine Reparaturroutine beim Laden). Zwei DBs, keine gemeinsame Transaktion, das ist ein bekannter Schwachpunkt.
- Löschen: `const snap = await repo.contacts.delete(id)` (liefert `DeleteSnapshot`, entfernt Zuweisungen in Tasks, CON-04). Undo: `toast(msg, { actionLabel, onAction: () => repo.contacts.restoreDeleted(snap) })`. `toast.js`: mit `actionLabel` startet **kein** Auto-Schließen-Timer, maximal 3 Toasts (`MAX_TOASTS`), der Nutzer schließt per Dismiss; Snapshot lebt nur im Speicher (nach Seitenwechsel kein Undo, akzeptiert). Löschen des Self-Kontakts im Controller **und** im Gateway-Pfad verweigern (Defense in depth, weil die Datenebene das nicht kennt).
- Fokus nach Löschen: nächste Zeile, sonst vorherige, sonst "Kontakt anlegen"-Button; nach Undo auf die wiederhergestellte Zeile.
- Ansagen: `announce(t('toast.contactSaved'))`, `announce(...deleted)` zusätzlich zum Toast ist ok, weil `toast()` keine Live-Region ist (Toast-Container prüfen: falls `#toasts` bereits `aria-live` trägt, nicht doppeln).

### Anti-Patterns
- **Inline-Skript/-Style für Guard oder Seitenzustand**: CSP verbietet es; immer externe Dateien.
- **`innerHTML` mit Nutzerdaten** (Kontaktnamen, E-Mail): nur `h()`/`textContent`. ESLint-Fixture `bad-innerhtml.js` existiert als Regel.
- **Geschützten Inhalt aus der Registry per `data-i18n`-Text überschreiben**: Namen nie als `data-i18n`.
- **Session-Marker als Vertrauensanker für Datenzugriff** behandeln: es ist nur eine UI-Zustandsmarke (Simulation).
- **Mehrere `[data-pref]`-Sätze pro Seite** (initPrefs nimmt nur den ersten).

## Don't Hand-Roll

| Problem | Nicht bauen | Nutzen | Warum |
|---------|-------------|--------|-------|
| Passwort-Hash | Eigene Hash-/Salt-Logik | `crypto.subtle` PBKDF2 | Standardalgorithmus, nicht selbst erfinden |
| UUIDs | Eigener Generator | `createId()` aus `schema.js` | Secure-Context-Fallback ist dort schon gelöst |
| Fokusfalle, Esc, `inert` | JS-Fokusfalle | `<dialog>.showModal()` | Nativ |
| Menü-Overlay, Light Dismiss | Eigenes Dropdown | `.menu[popover]` + `menu.js` | Vorhanden und getestet |
| Sortierung/Umlaute | Manuelle Buchstabentabelle | `Intl.Collator('de')` | ICU-Regeln |
| Plural | `n === 1 ? …` | `plural()`/`Intl.PluralRules` | Vorhanden |
| Undo-Datenmodell | Eigene Kaskaden-Rückgabe | `delete()`/`restoreDeleted()` | Phase 2, transaktional |
| Dev-Server | Express/serve | `scripts/serve.mjs` erweitern | Zero-Dep-Regel |

**Key insight:** Alles Riskante (Kaskade, Undo, Persistenz, Dialog, Menü) existiert schon. Phase 3 ist Verdrahtung und Zugänglichkeit; wer dafür Neues baut, bricht wahrscheinlich Test-Gates.

## Common Pitfalls

### Pitfall 1: Server-Allowlist und Tests nicht erweitert
`serve.mjs` hat `ALLOW = [/^\/(index|styleguide)\.html$/ …]`; neue Seiten wären 404 (und `.html`-Links würden nicht umgeleitet). **Vermeiden:** Regex auf `/^\/(index|styleguide|login|signup|dashboard|board|contacts|help|settings|privacy|imprint)\.html$/` erweitern, `test/unit/serve.test.mjs` um Fälle (200, 301 von `.html`, 404 für Unbekanntes) ergänzen. Kein `?contact=`-Verlust: 301 erhält `url.search` bereits. **Warnzeichen:** 404 im Playwright-Lauf.

### Pitfall 2: Bestehende Tests brechen
(a) `html-rules`: `index.html verlinkt den Styleguide` (`href="/styleguide"` Pflicht) und `index.html` ist heute eine Inhaltsseite; wird sie zum Redirect, Test und `smoke.spec.js` (prüft `/`) anpassen. **Empfehlung:** `index.html` bleibt valide Seite (h1, `<noscript>`/Fallback-Link auf `/login`, Dev-Link `/styleguide`), Guard leitet per JS um; Test unverändert lassen. (b) Jede neue HTML-Datei braucht exakt das CSP-Meta aus `tools/csp.mjs` (`CSP_META`), `<html lang="de">`, `<meta name="app" content="join">`, `<meta name="color-scheme" content="dark light">`, genau ein `h1`, `<body>` direkt gefolgt vom Skip-Link, `id="announcer"` mit `role="status"`, nur `/…`-Pfade ohne `.html`, `noindex` nur im Styleguide (Auth-/App-Seiten also **kein** `noindex`, das ist durch den Test erzwungen; `robots.txt` o. Ä. gehört nicht in Phase 3). (c) `i18n.test`: Schlüsselparität `de`/`en`.
**Vermeiden:** Seiten-Skelett per Kopie einer Vorlage, Wave 0 erzeugt alle 10 Seiten lauffähig, dann erst Inhalte.

### Pitfall 3: bfcache und Multi-Tab-Logout
Nach Logout zeigt der Zurück-Button die geschützte Seite aus dem bfcache. **Vermeiden:** `pageshow`-Listener (`event.persisted`) führt den Guard erneut aus; `storage`-Event auf `join.session` (localStorage) leitet andere Tabs um. sessionStorage-Marker sind tab-lokal, dort reicht Guard bei `pageshow`. `[ASSUMED]` (Browserverhalten bekannt, nicht neu verifiziert)

### Pitfall 4: Fokus verdeckt (2.4.11)
Sticky Header und feste Bottom-Nav verdecken fokussierte Elemente. **Vermeiden:** `scroll-padding-block-start: 64px` (Mobile 56px), `scroll-padding-block-end` = Bottom-Nav plus `var(--toast-stack-h)`; `toast.js` setzt `--toast-stack-h` bereits per ResizeObserver. Test: Tab durch lange Kontaktliste bei 320x568 und prüfen, dass Fokus sichtbar bleibt (Boundingbox gegen Nav-Box).

### Pitfall 5: `minlength`/`validity` und programmatische Werte
Siehe Pattern 5, eigene Regeln statt `validity.tooShort`. Gleiches für `type=email`-Normalisierung: Browser akzeptiert `a@b` ohne TLD, Schema (`EMAIL_RE`) verlangt Punkt; UI muss dieselbe Regex verwenden, sonst `ValidationError` aus der Datenebene (dann ebenfalls feldbezogen anzeigen: `ValidationError.fields` auf Feldfehler mappen).

### Pitfall 6: Dialog-Fokus-Rückgabe überschreibt Zeilenfokus
`dialog.js` fokussiert beim `close` den Trigger. Siehe Pattern 9 (Reihenfolge, Microtask).

### Pitfall 7: popstate und Fokus
`pushState` ohne `popstate`-Handler führt zu totem Zurück-Button (NAV-04). Mobile: Rückkehr zur Liste muss Fokus auf die zuvor gewählte Zeile setzen. Reload auf `?contact=<gelöschte id>` darf nicht werfen (`NotFoundError` abfangen).

### Pitfall 8: `mailto:`/`tel:` aus Nutzerdaten
`EMAIL_RE` erlaubt `?` und `&` im lokalen Teil: `mailto:a@b.de?cc=x@y.de` wäre ein Header-Injection-artiger Link. **Vermeiden:** `href = 'mailto:' + encodeURIComponent(email).replace('%40','@')`, `tel:` nur mit `[+0-9]`-Ziffern aus dem Wert; `rel` nicht nötig. Link-Text bleibt der Rohwert via `textContent`.

### Pitfall 9: Doppelte Gast-Seeds und Teil-Seeds
Zwei Tabs oder Abbruch. Siehe Pattern 7 (Web Lock, Flag zuletzt, Recovery).

### Pitfall 10: Registry unter privatem Modus/gesperrtem Storage
`openIdb` wirft `StorageUnavailableError`. Login/Signup müssen das als `error.storage`-Meldung im Formular zeigen (nicht nur Konsole), Gast ebenfalls. `installStorageNotice` aus `main.js` (Phase 2) in den gemeinsamen Boot übernehmen.

### Pitfall 11: Theme/Sprache auf Auth-Seiten
`initPrefs` verlangt `[data-pref]`-Fieldsets im Dokument; im Auth-"Darstellung"-Popover liegen sie im geschlossenen Popover (im DOM vorhanden, passt). Sprachwechsel muss auch dynamisch erzeugte Texte (Fehlerzusammenfassung, Kontaktliste "(Du)") neu rendern: auf `localechange` re-rendern, nicht nur `applyI18n`.

### Pitfall 12: Neue Stile brechen CSS-Regeltest
`test/unit/css-rules.test.mjs` erzwingt `@layer`-Zuordnung je Dateipfad, keine Hex-Literale. Neue Dateien in `styles/components/` mit `@layer components`, in `styles/index.css` importieren. Neue Farbpaare sofort in `tools/contrast-pairs.mjs`.

## Code Examples

### Seiten-Skelett (Head-Reihenfolge, getestet durch html-rules/csp)
```html
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'">
<meta name="color-scheme" content="dark light">
<meta name="app" content="join">
<meta name="guard" content="protected">
<title data-i18n="page.contacts.title">Kontakte · Join</title>
<script src="/src/boot/theme-init.js"></script>
<script src="/src/boot/guard.js"></script>
<link rel="preload" href="/public/fonts/manrope-latin-wght.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/styles/index.css">
<!-- Icons/Manifest wie index.html -->
<script type="module" src="/src/pages/contacts.js"></script>
</head>
<body>
<a class="skip" href="#main" data-i18n="skip.toContent">Zum Inhalt springen</a>
…
```
Quelle: bestehendes `index.html` plus `test/unit/html-rules.test.mjs`. `[VERIFIED: Repo]` (Meta-Inhalt muss mit `tools/csp.mjs` `CSP_META` identisch bleiben, nicht per Hand abtippen: einmal aus index.html kopieren.)

### Fehlerzuordnung ValidationError → Feld
```js
// err.fields: [{ field:'email', code:'invalid' }, …] (src/data/errors.js)
const byField = Object.fromEntries(err.fields.map((f) => [f.field, f.code]));
```

## State of the Art

| Alt | Aktuell | Wirkung |
|-----|---------|---------|
| PBKDF2-SHA256 210 000 | 600 000 (OWASP) | Wert höher setzen, gespeicherte Iterationen erlauben Hebung |
| Passwort-Sichtbarkeit mit `aria-pressed` | Label-Wechsel (UI-SPEC) | Eindeutiger für Screenreader |
| Fokus-Verwaltung per SPA-Router | MPA mit Seitentitel plus `h1`-Fokus | Weniger Code |

## Runtime State Inventory
Nicht anwendbar (Greenfield-Features, kein Rename/Refactor). Einzige "Migration": `index.html` wird vom Inhalts- zum Redirect-Einstieg, kein Laufzeitzustand betroffen. Neue Storage-Schlüssel: `join.session`, `join.nav` (sessionStorage), `join.flash` (sessionStorage, einmalige Statusmeldung nach Logout); DB `join-accounts`, `join-guest`, `join-<uuid>`.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | Unit-Tests, serve.mjs | ✓ (Repo: engines >=24; lokal laut CLAUDE.md 26.x) | — | — |
| Playwright + Edge-Channel | E2E | ✓ (Konfig vorhanden, `channel: 'msedge'`) | 1.66.1 | `ALL_BROWSERS=1` für Firefox/WebKit |
| WebCrypto in Node | Hash-Unit-Tests | ✓ (global `crypto`) `[ASSUMED]` für Node 24+ | — | — |
| IndexedDB | Registry (Browser) | ✓ im Browser; in Node nur `MemoryEngine` | — | MemoryEngine |

Keine fehlenden Abhängigkeiten.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (Unit/Contract) plus `@playwright/test` 1.66.1 (E2E) plus `@axe-core/playwright` 4.14.1 |
| Config file | `playwright.config.js` (webServer `node scripts/serve.mjs`, Port 4173); Unit: `package.json` Script `test:unit` |
| Quick run command | `npm run test:fast` (lint, contrast, deps, unit) |
| Full suite command | `npm test` (inkl. `playwright test`) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| AUTH-06 | PBKDF2: gleiches Passwort/Salt gleicher Hash, anderer Salt anderer Hash, kein Klartext im Record | unit | `node --test test/unit/auth-password.test.mjs` | ❌ Wave 0 |
| AUTH-01/06 | signUp legt Konto an, doppelte E-Mail (Groß-/Kleinschreibung) → `EMAIL_TAKEN`; Standardspalten und Self-Kontakt entstehen | unit (Memory-Registry, Memory-Repo) | `node --test test/unit/auth-gateway.test.mjs` | ❌ Wave 0 |
| AUTH-02 | logIn richtig/falsch/unbekannt liefert gleichen Fehlercode; `remember` wählt Storage | unit | gleiche Datei | ❌ Wave 0 |
| D-05 | Session lesen/schreiben/Whitelist/`safeNext` (`//evil`, `/\evil`, `https://x`, `javascript:`) | unit | `node --test test/unit/auth-session.test.mjs` | ❌ Wave 0 |
| CON-01 | `groupContacts`: Ä/Ö/Ü/ß, Ziffern/Emoji → `#`, Sortierung, leere Namen | unit | `node --test test/unit/contacts-group.test.mjs` | ❌ Wave 0 |
| D-10 | `hueFor` deterministisch, Bereich 1..6, Verteilung grob gleich | unit | `node --test test/unit/avatar.test.mjs` | ❌ Wave 0 |
| CON-03/04 | delete entfernt Zuweisung, `restoreDeleted` stellt Kontakt und Zuweisung wieder her; Self-Kontakt-Löschen verweigert | unit (Memory-Repo) | `node --test test/unit/contacts-undo.test.mjs` | ❌ Wave 0 |
| AUTH-03 | Demo-Seed: 12 Tasks, 6 Kontakte, 4 Spalten, DE/EN strukturgleich, zweiter Aufruf ändert nichts | unit | `node --test test/unit/demo-seed.test.mjs` | ❌ Wave 0 |
| NAV-01/03 | Shell-Drift-Test, `aria-current` genau ein Eintrag je Seite, Skip-Link, Seitentitel eindeutig | unit | `node --test test/unit/shell-markup.test.mjs` | ❌ Wave 0 |
| NAV-02..04, AUTH-01..05 | Login/Signup/Gast/Logout/Guard/Deep-Link/Tastaturfluss | e2e | `npx playwright test test/e2e/auth.spec.js` | ❌ Wave 0 |
| CON-01..04 | Kontaktseite: anlegen, bearbeiten, löschen, Undo, Mobile/Desktop | e2e | `npx playwright test test/e2e/contacts.spec.js` | ❌ Wave 0 |
| A11y | axe WCAG 2.2 AA auf allen Seiten, dark/light, DE/EN, 320 und 1280 px, Dialog offen | e2e | `npx playwright test test/e2e/a11y.spec.js` (erweitern) | ✅ bestehend, Phase-3-Fälle ergänzen |
| Kontrast | neue Farbpaare | script | `npm run contrast` | ✅ bestehend, Paare ergänzen |
| i18n | Schlüsselparität, `data-i18n`-Keys existieren | unit | `node --test test/unit/i18n.test.mjs test/unit/html-rules.test.mjs` | ✅ |
| Server | neue Routen 200/301/404 | unit | `node --test test/unit/serve.test.mjs` | ✅ erweitern |
| Netz/CSP | keine Fremd-Requests, keine CSP-Verletzung | e2e | `npx playwright test test/e2e/network.spec.js` | ✅ erweitern um neue Seiten |

### Sampling Rate
- **Pro Task-Commit:** `npm run test:fast`
- **Pro Wave-Merge:** `npm test`
- **Phase Gate:** Gesamte Suite grün vor `/gsd:verify-work`; zusätzlich manuelle Checks (siehe unten).

### Wave 0 Gaps
- [ ] Alle ❌-Testdateien oben als Skelette
- [ ] `test/e2e/helpers.js`: Hilfen `loginAsGuest(page)`, `signUp(page, …)`, Storage vor Test leeren (`gotoClean` existiert; prüfen, ob es IndexedDB `join-*` und beide Storages leert)
- [ ] `serve.mjs`-Allowlist, `playwright`-Läufe benötigen die Seiten, also Skelette zuerst
- [ ] Test-Hook für PBKDF2-Iterationen (Konstante überschreibbar, damit Unit-Tests nicht je 400 ms zahlen; Standard bleibt 600 000, ein einziger Test prüft den Defaultwert)

**Manuell (nicht automatisierbar, in HUMAN-UAT eintragen):** NVDA+Firefox/VoiceOver: Fehlerzusammenfassung, Seitenwechsel-Ansage, Liste/Detail; 200 % Zoom, 320 px Reflow; echter Passwort-Manager; echtes Safari (IndexedDB, Web Locks).

## Security Domain

Security enforcement aktiv (Config ohne `security_enforcement: false`). ASVS Level 1, Kontext: lokale Simulation ohne Server.

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | ja (simuliert) | PBKDF2-SHA256 600 000, Salt pro Konto, einheitliche Fehlermeldung, Länge >= 8, kein Kompositionszwang, Paste erlaubt |
| V3 Session Management | eingeschränkt | Marker nur `{accountId}`, Whitelist-Format, Logout löscht beide Storages, Multi-Tab-/bfcache-Handling; keine echte Serversession (v2) |
| V4 Access Control | eingeschränkt | Route-Guard und Registry-Check; Self-Kontakt-Löschschutz; `safeNext` gegen Open Redirect. Kein Schutz gegen lokalen Angreifer (Simulation) |
| V5 Input Validation | ja | Schema-Validierung der Datenschicht (`ValidationError`), identische Client-Regeln, `h()`/`textContent`, `mailto:`/`tel:`-Encoding |
| V6 Cryptography | ja | Nur WebCrypto (`getRandomValues`, PBKDF2), keine Eigenkonstruktion, konstante Vergleichszeit |
| V8 Data Protection | ja | Keine Klartext-Passwörter, nichts in `console`/URL; Passwort nie in Storage/Event-Details |
| V14 Config | ja | CSP ohne Inline, `form-action 'self'`, `referrer-policy: no-referrer`, keine Drittanbieter |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Open Redirect über `?next=` | Tampering | `safeNext` mit Origin-Check und Routen-Allowlist |
| Stored XSS über Kontaktname/E-Mail | Tampering | `h()`/`textContent`, ESLint-Regel gegen `innerHTML`, kein `style=` |
| `mailto:`-Parameterinjektion | Tampering | `encodeURIComponent` für Adresse |
| Account-Enumeration | Information Disclosure | Einheitliche Login-Fehlermeldung und Dummy-Ableitung; Signup verrät Existenz nur feldbezogen (UI-SPEC verlangt das, bewusster Kompromiss, im lokalen Kontext unkritisch) |
| Passwort in URL/Storage/Log | Information Disclosure | Nur im Formularfeld und Funktionsargument, nie loggen; Fehlerobjekte ohne Eingabewerte |
| Brute Force | Denial/Elevation | Lokal nicht sinnvoll abzuwehren; PBKDF2-Kosten reichen für Simulation, in v2 serverseitig Rate Limit `[ASSUMED]` |
| Session-Fixation/-Diebstahl | Spoofing | Nicht relevant lokal; Marker enthält kein Geheimnis. In v2 HttpOnly-Cookie |
| Clickjacking | Spoofing | `frame-ancestors 'none'` (Header, nicht Meta) |
| Gast-Daten bleiben im Browser | Information Disclosure | Hinweistext (D-07), Datenschutzseite Phase 7 |

Datenschutz-Hinweis `[ASSUMED]`, keine Rechtsberatung: Der Session-Marker ist für den Betrieb notwendig und wird deshalb in der Regel ohne Einwilligung zulässig eingeordnet (§ 25 Abs. 2 TDDDG); die Datenschutzerklärung in Phase 7 sollte `join.session`, `join.theme`, `join.lang` und die IndexedDBs auflisten.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | PBKDF2 mit 600 000 Iterationen dauert auf Zielgeräten < ca. 1,5 s | Pattern 1 | Zäher Login auf Low-End-Mobil; Konstante senken (nicht < 210 000) |
| A2 | `crypto.subtle` nur im Secure Context, 127.0.0.1/localhost zählen als sicher | Pattern 1 | Entwicklung über LAN-IP schlägt fehl; Fehlerbehandlung vorhanden |
| A3 | `validity.tooShort` greift nur bei Nutzereingabe | Pitfall 5 | Wäre es anders, wäre die Eigenprüfung nur redundant, kein Schaden |
| A4 | Web Locks in allen Zielbrowsern verfügbar | Pattern 7 | Fallback ohne Lock (idempotenter Check) |
| A5 | bfcache zeigt geschützte Seite nach Logout | Pitfall 3 | Zusätzlicher Listener schadet nicht |
| A6 | Demo-Seed < 300 ms mit Einzel-Tx | Pattern 7 | Busy-Zustand auf Button deckt längere Dauer ab |
| A7 | Gast erhält keinen "(Du)"-Kontakt | Pattern 7 | UI-SPEC nennt nur Konto-Fall; gering |
| A8 | Lucide-SVG-Pfade der 13 neuen Icons stammen aus dem offiziellen Repo (ISC) und müssen beim Ausführen von dort kopiert werden (Netzzugriff nötig oder aus lokalem Lucide-Download) | Icons | Falsche/unsichere SVGs; `svg-safety.test` fängt aktive Inhalte |
| A9 | Rechtliche Einordnung des Session-Markers (TDDDG) | Security | Formulierung in Phase 7 prüfen lassen |

## Open Questions (RESOLVED)

> RESOLVED (Orchestrator, 2026-12-22): alle Empfehlungen übernommen und in den Plänen 03-01..03-09 umgesetzt (PBKDF2 600k, index.html-Guard-Redirect, Gast-Marker sessionStorage, Namenslimit 60, Platzhalterseiten settings/privacy/imprint).

1. **Iterationen 600 000 statt 210 000?** Empfehlung: 600 000 (D-04 sagt "≥"). Wert pro Datensatz speichern.
2. **`index.html` als Redirect-Seite?** Empfehlung: bleibt gültige HTML-Seite mit Fallback-Links (`/login`, `/styleguide`), `guard.js` mit `content="root"` leitet um; `smoke.spec.js` prüfen und anpassen.
3. **Wo liegt `renderShell()`?** Empfehlung: `src/app/shell.js`, nur dynamische Teile; Markup statisch (UI-SPEC).
4. **Gast-Session persistent?** Empfehlung: Marker im sessionStorage (Tab-Sitzung), Gast-DB bleibt bestehen, kein Reset-Button in Phase 3 (in Einstellungen Phase 7 nachziehen).
5. **Kontaktname im Dialog 80 vs. Konto-Name 60?** Empfehlung: Schema-Limit 80 gilt für Kontakte; Konto-Name 60 bei Signup. Self-Kontakt-Edit begrenzt auf 60, damit der Sync konsistent bleibt.
6. **Fehlt `column.default.*` in `en.js`?** `de.js` enthält die Schlüssel; Paritätstest erzwingt Gleichstand, kein Handlungsbedarf außer neuen Keys für Phase 3 (ca. 80 bis 100 Schlüssel je Sprache, `auth.*`, `nav.*`, `contacts.*`, `page.*`, `error.*`).
7. **Einstellungen/Datenschutz/Impressum-Platzhalter:** Empfehlung: drei Root-Seiten (`settings.html`, `privacy.html`, `imprint.html`) mit Shell bzw. Auth-Kopf, gleicher Aufbau wie Dashboard-Platzhalter; Footer-Links auf Auth-Seiten zeigen darauf.

## Project Constraints (from CLAUDE.md)
- Vanilla HTML/CSS/JS (ES-Module), keine Laufzeit-Abhängigkeiten, kein Build für v1; nur Dev-Tools.
- CSP ohne Inline-Skript/-Style; keine Drittanbieter-Requests; Fonts/Assets selbst gehostet.
- WCAG 2.2 AA/BITV: Kontraste, Fokus sichtbar und nicht verdeckt, Tastaturbedienung, Zielgrößen >= 24 px, Screenreader-Ansagen, `prefers-reduced-motion`.
- i18n DE/EN eigene Lösung, `<html lang>` setzen, Rechtstexte als eigene Seiten pro Sprache (Phase 7).
- Routing: MPA, Deep-Links per Query-Parameter, nicht Hash.
- Daten: IndexedDB; LocalStorage nur für kleine UI-Prefs (hier zusätzlich Session-Marker, klein); Repository-Interface und UUIDs.
- Tests: `node:test` und Playwright; Logik DOM-frei halten; JSDoc mit `// @ts-check`.
- GSD-Workflow: Änderungen nur über GSD-Befehle. Memory: Ausgaben an den Nutzer nur auf Deutsch.

## Sources

### Primary (HIGH)
- Repo-Dateien direkt gelesen: `scripts/serve.mjs`, `index.html`, `src/main.js`, `src/app/{i18n,prefs}.js`, `src/boot/theme-init.js`, `src/data/{index,repository,schema,defaults,idb-engine,errors,migrations}.js`, `src/ui/{dialog,menu,toast,announcer,dom}.js`, `tools/csp.mjs`, `test/unit/{html-rules,csp,css-rules}.test.mjs`, `playwright.config.js`, `package.json`, `styles/index.css`, `styles/components/avatar.css`, 02-VERIFICATION.md.
- `03-CONTEXT.md`, `03-UI-SPEC.md`, `REQUIREMENTS.md`.
- OWASP Password Storage Cheat Sheet (600 000 für PBKDF2-HMAC-SHA256, 220 000 für SHA-512): https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html (abgerufen in dieser Session)

### Secondary / Tertiary (MEDIUM/LOW)
- Browserverhalten (bfcache, `validity.tooShort`, Web Locks, Secure Context, TDDDG-Einordnung): Trainingswissen, in Assumptions Log markiert.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH (keine neuen Pakete, Repo gelesen)
- Architektur: HIGH für Einbindung in vorhandene Module, MEDIUM für Guard-/bfcache-Details
- Pitfalls: HIGH für Repo-Kollisionen (Tests, Allowlist, CSP), MEDIUM für Browserverhalten

**Research date:** 2026-12-22
**Valid until:** 30 Tage (stabile Plattform, Repo-Stand kann sich durch Phase 2/3-Änderungen verschieben)
