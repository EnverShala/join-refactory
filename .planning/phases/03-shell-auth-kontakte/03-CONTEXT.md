# Phase 3: Shell, Auth & Kontakte – Context

**Gathered:** 2026-12-22 (Smart Discuss, alle Empfehlungen angenommen)
**Status:** Ready for planning

<domain>
## Phase Boundary

App-Shell (Navigation Desktop und Mobile), simulierte Auth (Registrierung, Login, Gast, Logout, „Angemeldet bleiben“) auf Basis der Datenschicht aus Phase 2, dazu die Kontaktverwaltung (Liste, Detail, Anlegen, Bearbeiten, Löschen).
Anforderungen: NAV-01 bis NAV-04, AUTH-01 bis AUTH-06, CON-01 bis CON-04.
Nicht Teil dieser Phase: Board und Tasks (Phase 4), Dashboard-Inhalte (Phase 6; `/dashboard` ist hier ein Platzhalter), Rechtstexte (Phase 7; Footer-Links dürfen auf Platzhalter-Seiten zeigen).
</domain>

<decisions>
## Implementation Decisions

### Shell und Routing
- **D-01:** MPA: eine eigene HTML-Datei je View (`dashboard.html`, `board.html`, `contacts.html`, `help.html`, `login.html`, `signup.html`), sauber erreichbar über `/dashboard` usw. (`serve.mjs` löst bereits auf). Die gemeinsame Shell (Sidebar, Header, Bottom-Nav) baut ein JS-Modul `renderShell()`, oder sie steht statisch im HTML. Wichtig ist, dass der aktive Eintrag `aria-current="page"` trägt.
- **D-02:** `/`: Nicht angemeldet führt nach `/login`, angemeldet nach `/dashboard`. Geschützte Seiten leiten ohne Session nach `/login?next=…` um.
- **D-03:** Mobile: Bottom-Navigation mit 4 Zielen (Dashboard, Board, Task hinzufügen, Kontakte). Hilfe und Einstellungen liegen im Benutzermenü im Header. Desktop: Sidebar.

### Auth (simuliert, lokal)
- **D-04:** Passwort-Hash per WebCrypto PBKDF2 (SHA-256, ≥ 210 000 Iterationen, zufälliges Salt pro Konto). Konten stehen in der Registry-DB `join-accounts`.
- **D-05:** Session-Marker `{accountId}`: bei „Angemeldet bleiben“ in localStorage, sonst in sessionStorage. Logout löscht beides.
- **D-06:** Das Auth-Modul liegt hinter einem Interface (`signUp`, `logIn`, `logOut`, `currentAccount`), damit es in v2 gegen echte Sessions tauschbar ist.
- **D-07:** Gast-Login öffnet `join-guest` mit Demo-Daten in der aktuellen Sprache (ca. 12 Tasks über alle Spalten, 6 Kontakte, Standard-Labels). Der Seed läuft nur, wenn die Gast-DB leer ist. Ein dezenter Hinweis „Daten nur lokal in diesem Browser“ erscheint.
- **D-08:** Formulare: native Validierung plus eigene, zugängliche Fehlermeldungen (`aria-describedby`, Fehlerzusammenfassung). Passwort sichtbar umschaltbar. Neue Konten erhalten beim Anlegen die Standardspalten.

### Kontakte
- **D-09:** Desktop: Liste (alphabetisch gruppiert, `Intl.Collator('de')`) und Detail nebeneinander. Mobile: Liste, dann Detail per `?contact=<id>` (Zurück-Button). Anlegen und Bearbeiten erfolgen im `<dialog>`. Löschen mit Undo-Toast.
- **D-10:** Avatar-Farben werden fest aus der ID abgeleitet (Hash → Index), aus einer kontrastgeprüften Palette (das Kontrast-Gate aus Phase 1 einbeziehen). Initialen aus dem Namen.
- **D-11:** Das eigene Konto erscheint automatisch in den Kontakten als „(Du)“ bzw. „(You)“. Es ist nicht löschbar, kann aber bearbeitet werden (Name synchron).

### Claude's Discretion
- Konkrete Seitenstruktur, Gruppierungs-Markup und Detail-Layout im Rahmen des Tiefsee-Designsystems.
- Ob die Shell per Template oder per JS gerendert wird.
- Demo-Daten-Inhalte (realistisch, neutral, mit DE- und EN-Varianten).
</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/ui/dialog.js`, `menu.js`, `toast.js`, `announcer.js`, `dom.js` (Phase 1).
- `styles/components/*` (avatar, button, card, chip, dialog, field, menu, segmented, toast).
- `styleguide.html` zeigt die Komponenten im Tiefsee-Stil.
- `scripts/serve.mjs`: saubere URLs, 301 von `.html`.
- Datenschicht aus Phase 2 (`openRepository`, Ereignisse, Fehler).

### Established Patterns
- Theme-Init als externes Script im `<head>` (CSP). Jede neue Seite bindet es ein.
- CSS-Dateien wickeln sich selbst in `@layer`. Menüposition per CSS-Variablen.
- HTML-Regeltests (`test/unit/html-rules.test.mjs`) gelten für alle Seiten. Neue Seiten müssen sie bestehen.

### Integration Points
- Die Shell wird in Phase 4 bis 7 wiederverwendet (`/board`, `/settings`, Rechtsseiten).
- „Task hinzufügen“ in der Nav öffnet ab Phase 4 den Dialog (`?new=1`). In Phase 3 nur verlinken.
</code_context>

<specifics>
## Specific Ideas
- Inhalte und Funktionen des Original-Join beibehalten (Login, Registrierung mit Datenschutz-Checkbox, Gast-Login, Kontakte mit Avatar-Kreisen), dabei das neue Design anwenden.
- Die Datenschutz-Checkbox bei der Registrierung verlinkt `/privacy` (Inhalt folgt in Phase 7).
</specifics>

<deferred>
## Deferred Ideas
- Passwort vergessen bzw. echte E-Mail kommt in v2 mit Backend.
- Profilbild-Upload ist nicht geplant.
</deferred>
