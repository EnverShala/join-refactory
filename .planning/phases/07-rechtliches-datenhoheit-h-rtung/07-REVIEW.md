---
phase: 07-rechtliches-datenhoheit-h-rtung
reviewed: 2026-12-23T00:00:00Z
depth: standard
files_reviewed: 30
files_reviewed_list:
  - src/data/export.js
  - src/data/export-migrations.js
  - src/data/repository.js
  - src/data/idb-engine.js
  - src/data/memory-engine.js
  - src/app/auth/local-gateway.js
  - src/app/backup-prefs.js
  - src/app/data-actions.js
  - src/app/data-settings.js
  - src/app/legal-links.js
  - src/app/boot-page.js
  - src/app/storage-notice.js
  - src/boot/theme-init.js
  - src/pages/settings.js
  - src/pages/dashboard.js
  - scripts/serve.mjs
  - tools/build.mjs
  - tools/check-deps.mjs
  - tools/check-placeholders.mjs
  - tools/lighthouse-audit.mjs
  - docs/hosting-headers.md
  - settings.html
  - imprint.de.html
  - privacy.de.html
  - privacy.en.html
  - help.de.html
  - accessibility.de.html
  - package.json
  - playwright.config.js
  - .gitignore
findings:
  critical: 1
  warning: 10
  info: 4
  total: 15
status: issues_found
---

# Phase 07: Code-Review-Bericht

**Geprüft:** 2026-12-23
**Tiefe:** standard
**Dateien:** 30 (Tests nur überflogen)
**Status:** issues_found

## Zusammenfassung

Die Import-Validierung (`parseExport`) ist solide: Größenlimit vor dem Parsen, `isPlain`-Prüfungen, Allowlist-Felder über `validateRecord` (unbekannte Felder wie `__proto__` werden abgelehnt), Meta über `safeValue`, Data-URL mit Regex, Längengrenze und Magic-Bytes, Graph-Integrität mit doppelten IDs und Fremdschlüsseln. `replaceAll`/`clearAll` laufen atomar in einem readwrite-Tx. Im Dev-Server habe ich keinen Pfad-Traversal und keinen Open Redirect gefunden. `innerHTML` kommt nirgends vor.

Die Mängel liegen woanders: Die nginx-Vorlage liefert HTML ohne CSP und Sicherheits-Header aus. Der Release-Build ist unvollständig (`/src/main.js` und `/src/i18n/en.js` fehlen in `dist/`). Beim Konto-Löschen stimmt die versprochene Atomarität bei einem Timeout nicht. Ein gültiger Export mit ungültigem `exportedAt` wird als Lesefehler abgewiesen. In `settings.html` steht ein Python-Artefakt (`<built-in function input>`).

## Critical Issues

### CR-01: nginx-Vorlage verliert CSP und alle Sicherheits-Header auf HTML-Seiten

**Datei:** `docs/hosting-headers.md:54-76`
**Problem:** nginx erbt `add_header` nur, wenn der `location`-Block selbst kein `add_header` setzt. `location /` (Z. 73-76) setzt `Cache-Control`, die Rechtsseiten-Location (Z. 62-66) setzt `Vary`/`Content-Language`, die Asset-Location (Z. 68-70) setzt `Cache-Control`. Dadurch fehlen auf **allen** HTML-Seiten, Rechtsseiten und Fonts/Icons `Content-Security-Policy` (inkl. `frame-ancestors 'none'`, die per Meta-Tag nicht wirkt), `X-Content-Type-Options`, `Referrer-Policy`, HSTS, `Permissions-Policy`, COOP und CORP. Der Hinweis in Z. 80 benennt das Problem, die Vorlage selbst ist aber falsch. Wer sie kopiert, hat in Produktion keinen Clickjacking-Schutz und keine Header-CSP.
**Fix:** Die Header in ein Snippet auslagern und in jeder `location` mit eigenem `add_header` einbinden:
```nginx
# /etc/nginx/snippets/join-security.conf
add_header Content-Security-Policy "default-src 'self'; ... frame-ancestors 'none'" always;
add_header X-Content-Type-Options nosniff always;
# ... restliche Header

location / {
  include snippets/join-security.conf;
  add_header Cache-Control "no-cache" always;
  try_files $uri $uri.html =404;
}
```
Dazu einen Test in `csp.test.mjs`, der prüft, dass jede `location` mit `add_header` auch das `include` enthält.

## Warnings

### WR-01: Release-Build ohne `/src/main.js` und `/src/i18n/en.js`

**Datei:** `tools/build.mjs:20-23`, `src/boot/theme-init.js:13-17`
**Problem:** Als Einstiegspunkte nimmt der Build nur `src/pages/*.js` und `src/boot/*.js`. `index.html` und `styleguide.html` laden aber `/src/main.js`. Das liegt nicht in `dist/` (geprüft: `dist/src` enthält nur `boot`, `chunks`, `pages`), also 404 und ein kaputter Styleguide. `theme-init.js` legt für englische Nutzer auf jeder Seite `<link rel="modulepreload" href="/src/i18n/en.js">` an. Im Bundle heißt die Datei `chunks/en-<hash>.js`, das ergibt in Produktion auf jeder Seite einen 404 und eine Konsolenfehlermeldung (Lighthouse Best Practices). `lighthouse:dist` fällt das nicht auf, weil `/` und `/styleguide` nicht in `ALL_VIEWS` stehen.
**Fix:** `src/main.js` in die ESM-Entries aufnehmen. Den Preload im Build entfernen bzw. umschreiben oder `src/i18n/*.js` als eigene Entries ohne Hash bauen (`entryNames: '[dir]/[name]'`). In `build.mjs` nach dem Build prüfen, ob jede `src=`/`href=`-Referenz der kopierten HTML-Dateien in `dist/` existiert.

### WR-02: Konto löschen: Timeout macht die Löschung nicht rückgängig, die Zusage „bleibt alles unverändert“ stimmt nicht

**Datei:** `src/app/auth/local-gateway.js:160-179, 198-206`; `src/app/data-settings.js:309-320`
**Problem:** `deleteDatabaseWait` lehnt nach 5 s ab, aber der `IDBOpenDBRequest` von `deleteDatabase` lässt sich nicht abbrechen. Er läuft weiter und löscht die DB, sobald die blockierende Verbindung zu ist. Der Nutzer sieht „Fehler“, Registry-Eintrag (Name, E-Mail, Hash) und Session bleiben, die Daten verschwinden später trotzdem. Danach existiert ein Konto ohne Spalten und ohne Self-Kontakt, und `seedColumns` greift nicht erneut, weil `deleteAccount` ein Neu-Seeding nicht vorsieht. Außerdem ruft `data-settings.js:313` vor dem Versuch `repo.close()` auf. Schlägt der Versuch fehl, bleibt die Seite mit geschlossenem Repo stehen, und Export, Import und Löschen scheitern dann bis zum Reload.
**Fix:** Bei Timeout nicht ablehnen, sondern weiter auf `onsuccess` warten und den Status „wartet auf andere Tabs“ anzeigen (`onblocked` an die UI weiterreichen). Alternativ den Fehlerfall mit `location.reload()` abschließen und den Kommentar korrigieren. Nach einem Fehlschlag in `data-settings.js` das Repository neu öffnen oder neu laden.

### WR-03: Paralleler Tab kann nach dem Konto-Löschen eine verwaiste DB neu anlegen

**Datei:** `src/app/auth/local-gateway.js:167-176`, `src/data/idb-engine.js:101`
**Problem:** Die Reihenfolge ist DB, dann Registry. `deleteDatabase` löst in anderen Tabs `versionchange` aus, die Repos schließen sich, und der Toast bietet einen Reload an. Lädt der andere Tab neu, bevor `registry.remove` gelaufen ist, findet `currentAccount()` das Konto noch und öffnet per `openRepository` eine **neue** leere `join-<id>`-DB, die danach ohne Registry-Eintrag liegen bleibt. `ensureDefaultLabels` kann dort beim Board-Besuch sogar noch schreiben. Datensparsamkeit und „keine Reste“ sind damit nicht garantiert.
**Fix:** Vor der DB-Löschung die Registry als „gelöscht“ markieren (Tombstone) oder in `openRepository`/`currentAccount` einen Lock (`navigator.locks.request('join-delete-'+id)`) nehmen, den `deleteAccount` über die ganze Sequenz hält.

### WR-04: Ungültiges `exportedAt` lässt einen sonst gültigen Import mit „Lesefehler“ scheitern

**Datei:** `src/data/export.js:246`; `src/app/data-settings.js:223-229, 251-252`
**Problem:** `parseExport` akzeptiert jeden String als `exportedAt`. `paintSummary` ruft `fmtDate(new Date(exportedAt))` auf, und `Intl.DateTimeFormat#format` wirft bei Invalid Date einen `RangeError`. Der Fehler landet im `.catch` in Z. 258 und erscheint als `data.import.error.read`, obwohl alle Daten gültig sind. Die Meldung ist irreführend, und der Import ist blockiert.
**Fix:**
```js
exportedAt: typeof doc.exportedAt === 'string' && !Number.isNaN(Date.parse(doc.exportedAt)) ? doc.exportedAt : null,
```

### WR-05: Python-Artefakt `<built-in function input>` im Label des Lösch-Dialogs

**Datei:** `settings.html:156`
**Problem:** `Gib zur Bestätigung <built-in function input> ein` stammt offenbar aus einem Python-f-String-Template. Der Parser erzeugt daraus ein unbekanntes Element `<built-in>` mit den Attributen `function` und `input`. Bis `paintDeleteLabel()` beim Öffnen läuft (oder wenn JS fehlschlägt), fehlt im Label das Bestätigungswort. Ein Screenreader liest dann „Gib zur Bestätigung ein“. `html-rules.test.mjs` fängt das nicht ab.
**Fix:** `Gib zur Bestätigung <strong data-delete-word>LÖSCHEN</strong> ein` oder neutral `Gib zur Bestätigung den angezeigten Text ein`. Zusätzlich eine HTML-Regel gegen `<built-in` bzw. `{…}`-Reste im statischen Markup.

### WR-06: Import übernimmt `selfContactId` aus fremdem Kontext bzw. entfernt den Self-Kontakt

**Datei:** `src/data/export.js:162`, `src/data/repository.js:211-218`
**Problem:** `replaceAll` schreibt die Meta-Daten aus der Datei ungeprüft gegen das aktuelle Konto. (a) Stammt der Export vom Gast oder aus einem Export ohne Self-Kontakt, hat ein echtes Konto danach keinen `selfContactId`: „Mir zugewiesen“ und der Löschschutz des eigenen Kontakts fallen weg, und anders als `resetAccountData` legt der Import keinen neuen Self-Kontakt an. (b) Stammt der Export von Konto A und wird in B importiert, gilt A's Kontakt als „ich“. (c) Ein Gast-Import ohne `demoSeeded` mit 0 Tasks und 0 Kontakten wird beim nächsten Gast-Login von `seedDemo` mit Demo-Daten vermischt.
**Fix:** In `data-settings.js` nach `replaceAll` dieselbe Nachbehandlung wie bei `resetAccountData`: Ist `account.isGuest` falsch, Self-Kontakt per E-Mail-Abgleich suchen oder neu anlegen und `selfContactId` setzen. Beim Gast `demoSeeded: true` erzwingen.

### WR-07: nginx-Vorlage liefert das ganze Webroot ohne Allowlist aus

**Datei:** `docs/hosting-headers.md:50, 71-76`
**Problem:** `root /srv/join` mit `try_files $uri $uri.html` liefert jede Datei unter dem Root aus. Wird das Repo statt `dist/` deployt, sind `.git/`, `.planning/`, `package.json`, `tools/` und `test/` öffentlich. Z. 35 verlangt selbst „nur Allowlist“, die Vorlage setzt das aber nicht um (anders als `serve.mjs`). Caddy hat dasselbe Problem (`file_server` ohne Einschränkung).
**Fix:** `root /srv/join/dist;` ausdrücklich angeben und eine Deny-Regel ergänzen: `location ~ /\. { deny all; }` sowie `location ~ ^/(tools|test|docs|scripts|\.planning)/ { return 404; }`. In Caddy `@hidden path /.* /tools/* /test/*` und `respond @hidden 404`.

### WR-08: `check-deps` prüft CSS nicht auf externe Ressourcen (DSGVO-Gate unvollständig)

**Datei:** `tools/check-deps.mjs:26-34, 49-58`
**Problem:** Geprüft werden nur `src/**/*.js` und Root-HTML. `@import url("https://fonts.googleapis.com/...")` oder `src: url(https://...)` in `styles/**/*.css` gingen unbemerkt durch, und das ist genau das LG-München-Risiko, gegen das das Gate schützen soll. Dynamische Imports mit Template-Literal (`` import(`https://…`) ``) erkennt `IMPORT_RE` ebenfalls nicht.
**Fix:** `walk(path.join(root, 'styles'), '.css')` ergänzen und dort auf `url\(\s*['"]?(https?:)?//` und `@import\s+['"](https?:)?//` prüfen. In `IMPORT_RE` Backticks zulassen.

### WR-09: Release-Build prüft keine Platzhalter: Impressum mit `[NAME]` kann ausgeliefert werden

**Datei:** `tools/build.mjs:34-37`, `package.json` (Skript `build`)
**Problem:** `check:placeholders --release` gibt es, aber weder `build` noch `lighthouse:dist` ruft es auf. `npm run build` erzeugt ohne Warnung ein `dist/` mit `[NAME]`, `[ADRESSE]`, `[DATUM]` in Impressum und Datenschutz. Ein unvollständiges Impressum (§ 5 DDG) ist abmahnfähig.
**Fix:** `"build": "node tools/check-placeholders.mjs --release && node tools/build.mjs"` oder ein separates `release`-Skript, das das Gate erzwingt. Den Dev-Build ohne Gate unter eigenem Namen anbieten.

### WR-10: „Alle Daten löschen“ ist nicht atomar mit dem Neu-Seeding

**Datei:** `src/app/data-actions.js:12-19`
**Problem:** `clearAll()` committet zuerst, erst danach laufen `seedDefaultColumns` und `contacts.create`. Scheitert der zweite Schritt (Quota, Tab-Schließen, `versionchange`), bleibt ein Konto ohne Spalten und ohne `selfContactId`. Weil `clearAll` auch `seeded` löscht, sät der nächste Aufruf zwar Spalten neu, den Self-Kontakt aber legt niemand mehr an. Der Fehler-Toast verspricht keinen Zustand.
**Fix:** Spalten und Self-Kontakt im selben Tx wie das Leeren anlegen, d. h. `clearAll` einen `fill`-Callback geben, analog zu `#resetStores(fill, …)`. Mindestens beim Board- bzw. Settings-Boot einen fehlenden `selfContactId` für Nicht-Gäste reparieren.

## Info

### IN-01: Doppelte `perEntity`-Prüfung

**Datei:** `src/data/export.js:140` und `:209`
**Problem:** Die Länge wird in `parseExport` und noch einmal in `validateGraph` geprüft. Das ist harmlos, aber redundant.
**Fix:** Eine der beiden Prüfungen entfernen oder `validateGraph` ausdrücklich als eigenständige Funktion dokumentieren.

### IN-02: sessionStorage-Schlüssel `data.flash` steht nicht in der Datenschutzerklärung und hat kein `join.`-Präfix

**Datei:** `src/app/data-settings.js:98`; `privacy.de.html:76`, `privacy.en.html:76`
**Problem:** Die Erklärung listet nur `join.session`, `join.nav` und `join.flash`.
**Fix:** In `join.dataFlash` umbenennen und in beiden Sprachfassungen ergänzen.

### IN-03: Sprachaushandlung in der nginx- und Caddy-Vorlage weicht von `pickLang` ab

**Datei:** `docs/hosting-headers.md:46, 100-103`
**Problem:** `~^en` bzw. `Accept-Language en*` werten nur das erste Tag aus und ignorieren q-Werte. `de-CH;q=0.1, en` ergibt in Produktion `de`, im Dev-Server `en`. Caddy setzt außerdem kein `Content-Language`.
**Fix:** Die Abweichung dokumentieren oder ein map mit Regex auf `en(?!;q=0)` vor `de` verwenden. In Caddy `header Content-Language` je Matcher setzen.

### IN-04: Toter Allowlist-Eintrag und doppelte CSS-Bündel

**Datei:** `scripts/serve.mjs:24`, `tools/build.mjs:32`
**Problem:** `help.html` und `privacy.html` existieren nicht mehr, stehen aber noch in `ALLOW[0]`. Außerdem bündelt `index.css` Reset, Tokens und Base erneut, während die HTML-Seiten diese drei Dateien zusätzlich einzeln laden. In `dist/` werden die Regeln also doppelt ausgeliefert.
**Fix:** `help|privacy` aus der ersten Regex streichen. In den HTML-Seiten entweder nur `index.css` oder nur die Einzeldateien einbinden.

---

_Geprüft: 2026-12-23_
_Reviewer: Claude (gsd-code-reviewer)_
_Tiefe: standard_
