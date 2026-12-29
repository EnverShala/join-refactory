# Phase 12: Sync, Konflikte und Fehler-UX - Context

**Gathered:** 2026-12-29
**Status:** Ready for planning
**Mode:** Autonom (Lauf Phasen 9–14). Smart-Discuss-Empfehlungen ohne Rückfrage übernommen ("Accept all" für 4 Grey Areas). Grundlage: `research/ARCHITECTURE.md` (Abschnitt „Änderungserkennung für Polling“), `research/PITFALLS.md` (K7, M4, M10), `research/SUMMARY.md` (Phase 5 „Sync, Konflikte und Fehler-UX“), 11-CONTEXT.md, 11-UI-REVIEW.md, 11-REVIEW.md (IN-xx), 11-HUMAN-UAT.md, MORNING-CHECKS.md (Abschnitt Phase 11). Alle Entscheidungen stehen zusätzlich als Info in `.planning/MORNING-CHECKS.md` (Abschnitt Phase 12).

<domain>
## Phase Boundary

Server: `GET /api/changes` über den bestehenden `change_log` (Trigger aus 0002, Spalte `by` = Instanz-ID), Echo-Filter, `reset`-Pfad; kleine Härtungen der Konfliktsemantik (Move ohne `version` ablehnen, `done-column` ohne `id` → 422). Frontend: DOM-freier `Poller` (Takt, Pause bei verborgenem Tab, Backoff, ein Request in Flight), Übernahme fremder Änderungen ohne Fokus-/Eingabeverlust (Puffern bei Drag, offenem Dialog, Tippen), dezente Hervorhebung plus eine gebündelte höfliche Ansage, vollständige Konflikt-UX (SYNC-02) für Task-, Kontakt-, Labels- und Spalten-Dialoge inklusive der Blocker und Warnungen aus dem Phase-11-UI-Review, persistente Verbindungs-/Fehleranzeige mit manuellem Neuladen und abschaltbarer automatischer Aktualisierung (WCAG 2.2.2). Tests: Unit (Poller, Feed, Bündelung), Server-Tests (`/api/changes`), Zwei-Nutzer-E2E (Sync, Konflikt, Offline), axe auf allen neuen Zuständen.

Requirements: SYNC-02, SYNC-04, SYNC-05, SYNC-06 (plus Anteil ACC-07 für die neuen Konflikt- und Fehlermeldungen: DE/EN, beide Themes, axe-frei).

Nicht in dieser Phase: feldweises Zusammenführen mit Vergleichsdialog (SYNC-F1, Future); WebSocket/SSE; Leader-Tab per BroadcastChannel/Web Locks; Retention-Job für `change_log` und Polling-Lasttest (Phase 14); Import/Export des Server-Boards, eigener Kontakt, Konto löschen (Phase 13); IN-01, IN-04, IN-06 (Phase 14 Härtung).

</domain>

<decisions>
## Implementation Decisions

### Änderungsfeed und Poller (SYNC-04)
- Vertrag: `GET /api/changes?since=N` → `{ cursor, changes: [{ entity, id, op: 'upsert' | 'delete' }], reset?: true }`. Pro `(entity, id)` dedupliziert (letzter Stand, `i`/`u` → `upsert`, `d` → `delete`). Echo-Filter über `by <> instanceId` aus dem bereits gesendeten Header `X-Join-Instance` (kein zusätzlicher Query-Parameter; andere Tabs desselben Nutzers haben eine andere Instanz-ID und bekommen die Änderungen). Ohne `since` liefert die Route nur `{ cursor, changes: [] }`. `reset: true`, wenn `since` > aktueller Cursor, `since` < kleinstes vorhandenes `seq` (nach späterer Bereinigung) oder mehr als 500 Zeilen anstehen; der Client lädt dann alles neu. Anhänge (`attachments`) werden als Änderung des zugehörigen Tasks gemeldet, sofern der Trigger sie erfasst (Planner prüft die Trigger in 0002). Index-Scan `WHERE seq > $1`, `Cache-Control: no-store`, hinter Session/CSRF wie alle `/api`-Routen.
- Takt: 5 s bei sichtbarem Tab mit ±1 s Jitter, Pause bei `visibilityState === 'hidden'`, sofortiger Abruf bei `visibilitychange` → visible, `online`, Fenster-Fokus und `pageshow` mit `persisted` (bfcache). Genau ein Request in Flight (`AbortController`, Antworten mit veralteter Sequenz verwerfen). Exponentieller Backoff bei Fehlern (5 → 10 → 20 → 40 → 60 s), `Retry-After` bei 429/503 respektieren. Kein automatischer Retry von Schreibzugriffen (bleibt wie Phase 11).
- Start-Cursor: Bevorzugt der `cursor` aus `GET /api/snapshot`; Seiten ohne Snapshot holen den Cursor per `GET /api/changes` ohne `since` VOR dem ersten Laden ihrer Daten (doppelte Ereignisse sind harmlos, verlorene nicht). Poller-Instanz lebt am `HttpRepository` (`src/data/poller.js`, DOM-frei, Uhr/Sichtbarkeit/`fetch` injizierbar, mit `node:test` testbar) und wird über `src/app/page-repo.js` auf Board, Kontakten und Dashboard gestartet; Einstellungen, Login und statische Seiten pollen nicht. Gast-Modus: kein Poller, BroadcastChannel bleibt.
- Wirkung: Pro Runde und Entitätstyp höchstens ein `change`-Ereignis `{ entity, op: 'update' | 'delete', ids, remote: true }` (bestehende Controller reagieren bereits per Entität und laden neu; Planner prüft `board/controller.js`, `contacts/controller.js`, `toolbar.js`, `pages/dashboard.js` auf `ids`/`id`). Bei `reset` ein Neuladen aller Entitäten. 401 im Poll läuft über den bestehenden AUTH-14-Pfad (Entwurf sichern, Redirect), deckt damit auch Abmelden in einem anderen Tab ab.

### Nicht stören: Puffern, Übernehmen, Hinweis und Ansage (SYNC-04, SYNC-05)
- Der Poller läuft auch während Interaktion weiter (Cursor schreitet fort), nur das Anwenden wird gepuffert: während Zeiger-/Tastatur-Drag oder laufendem Eigen-Schreibvorgang (`mover.isBusy()`/`shouldDefer` ausbauen), bei offenem modalem Dialog und während der Fokus in einem Texteingabefeld liegt (Quick-Add, Suche, Filter). Gepufferte Änderungen werden einmal zusammengefasst übernommen, sobald die Geste endet, der Dialog schließt bzw. das Feld den Fokus verliert.
- Übernahme ohne Fokusverlust: nach dem Neurendern den Fokus per `data-id` auf dieselbe Karte bzw. dasselbe Element zurücksetzen, Scroll-Positionen der Spalten erhalten. Ist das fokussierte Element fremd gelöscht, geht der Fokus auf die Nachbarkarte, sonst auf die Spaltenüberschrift (Muster aus 11: Quick-Add in gelöschte Spalte), mit kurzer Ansage. Keyed DOM-Diff nur, wenn das Neurendern den Fokus nicht halten kann (Planner misst).
- Offener Task- bzw. Kontakt-Dialog und fremde Änderung am SELBEN Element: Dialoginhalt bleibt unangetastet; proaktiver, nicht blockierender Hinweis im Dialog („Diese Aufgabe wurde inzwischen von jemand anderem geändert.“, `role="status"`, einmal) mit Aktion „Aktuellen Stand laden“. Fremd gelöscht → bestehende `server.gone.*`-Meldung im Dialog. Änderungen an anderen Elementen bleiben gepuffert.
- Hinweis: Kein Toast pro Runde. Betroffene Karten (bzw. Kontakte in der Liste) erhalten für ca. 2 s eine Hervorhebung über CSS-Klasse (Umriss plus Tint per `color-mix` aus bestehenden Tokens, nicht nur Farbe: zusätzlich dickerer Rand); bei `prefers-reduced-motion` statisch ohne Ein-/Ausblendanimation; `forced-colors` mit Systemfarbe. Dashboard aktualisiert nur die Zahlen, ohne Hervorhebung. Eine dezente Statuszeile („Zuletzt aktualisiert: gerade eben“, relative Zeit per `Intl.RelativeTimeFormat`) zeigt den Sync-Stand als Text.
- Ansage: höchstens eine höfliche Sammelansage pro Übernahme über die bestehende Live-Region (`announceQueued`, `role="status"`), z. B. „Board aktualisiert: 3 Änderungen von anderen“ (Plural per `Intl.PluralRules`), mit mindestens 15 s Abstand; weitere Übernahmen in dieser Zeit werden aufsummiert. Nie pro Karte, nie während getippt oder gezogen wird (dann nach der gepufferten Übernahme). Leere Runden sagen nichts an.

### Konflikt-UX in Dialogen und Fehlerpfade aus Phase 11 (SYNC-02)
- Task-Dialog bei 409 nach „Änderungen speichern“: Eingaben bleiben erhalten, ein blockierender Konflikthinweis erscheint im Dialog mit zwei Aktionen: „Meine Änderung erneut anwenden“ (speichert die Formularwerte mit `currentVersion` aus der 409-Antwort) und „Aktuellen Stand laden“ (ersetzt die Formularwerte durch den Serverstand, Text nennt ausdrücklich, dass die eigenen Eingaben verworfen werden). Erneutes „Speichern“ ohne Wahl sendet weiter die alte Version und überschreibt nie still (löst die Info „bis Phase 12 überschreibt erneutes Speichern“ aus MORNING-CHECKS Phase 11 ab; der dort genannte Hinweistext wird angepasst). Bei 409 geht der Fokus auf den Hinweis (`tabindex="-1"`, Überschrift im Hinweis), weil eine Entscheidung nötig ist; Ansage genau einmal (`role="alert"` für Konflikt, `role="status"` für Informationen).
- Einheitlich für alle versionierten Dialoge über eine gemeinsame Hinweis-Komponente (Erweiterung von `src/ui/notify.js` um Aktionen): Task-Dialog, Kontakt-Dialog (bisher „erneutes Speichern überschreibt bewusst“ → ebenfalls zwei Aktionen), Labels-Dialog (`toast` in `labels-dialog.js:41/:95` durch Dialog-Hinweis ersetzen, UI-Review Prio 3) und Spalten-Dialoge (Umbenennen, WIP, Löschen: Dialog bleibt bis zur Serverantwort offen, `columns.js:90/:125/:173`, Fehler und Konflikt im Dialog, Eingaben bleiben). Lösch-Konflikt (fremd geändert/gelöscht): klare Meldung, Fokus bleibt im Kontext, Board lädt neu.
- Position und Sichtbarkeit (UI-Review Blocker 1 und Warnung Visuals/Spacing): Hinweis wird nach `.dialog-header` am Anfang des Dialogkörpers eingefügt (nicht mehr vor Titel und Schließen-Button), `position: sticky; top: 0` im scrollenden Dialogkörper, `margin-block-end: var(--space-md)`, zusätzlich `scrollIntoView({ block: 'nearest' })`; gilt auch für `server.error.unreachable`, `server.gone.task`, `server.gone.column`. E2E prüft `toBeInViewport()` in 1440×900 und 375×812.
- Doppel-Submit und Busy-Zustand (UI-Review Experience): ein gemeinsamer Busy-Guard für schreibende Dialogaktionen mit `aria-busy="true"` und `aria-disabled="true"` statt `disabled` (Fokus bleibt), zweite Aktivierung wird ignoriert. Betrifft Labels anlegen (zweimal Enter erzeugt kein zweites Label)/umbenennen/löschen (`labels-dialog.js:133/:170`), Archiv „Wiederherstellen“/„Endgültig löschen“ (`archive.js:80/:94`), Spalten-Dialoge, Task- und Kontakt-Speichern.
- Toasts hinter modalen Dialogen (UI-Review Blocker 2, Altbestand, und `contacts/controller.js:321`): Ist ein modaler Dialog offen, rendert `toast()` in eine Toast-Region innerhalb des obersten Dialogs (Top Layer), sodass „Rückgängig“ nach „Endgültig löschen“ im Archiv bedienbar ist; schließt der Dialog, wandert ein noch laufender Toast zurück in `#toasts`. „Rückgängig“ im Verschiebe-Toast wird bei laufendem Schreibvorgang eingereiht statt still verworfen (`move.js:260`).
- Genau eine Ausgabe pro Meldung: doppelte `toast()` + `announce()` mit gleichem Text entfernen (`task/dialog.js:318/320`, `contacts/controller.js:294`, `archive.js`). Wiederholter gleicher Fehler gibt eine sichtbare Rückmeldung (Hinweis kurz neu einsetzen, damit er erneut angesagt wird).
- Phase-11-Review-Befunde mit Konflikt-/Fehlerbezug werden hier behoben: IN-11 (`create-once.js` reicht `NOT_FOUND` als `ConflictError` mit `reason: 'gone'` weiter, nie stilles Neuanlegen eines fremd gelöschten Tasks), IN-10 (Kontaktdialog meldet die eigene Anlage nicht als „E-Mail vergeben“), IN-08 (`draft.pendingId` sichern und übernehmen, kein Duplikat nach Timeout plus Sitzungsablauf), IN-05 (fremden Entwurf nach Login mit anderem Konto verwerfen), IN-02 (Move ohne `version` → 422) und IN-03 (`done-column` mit ungültiger `id` → 422).

### Netzfehler, Offline und Abschalten (SYNC-06)
- Persistente Verbindungsanzeige statt flüchtiger Toasts: ein Status-Banner unter dem Seitenkopf (Board, Kontakte, Dashboard), kein Rot, gleiche Hinweis-Optik wie `.inline-notice`, Icon plus Text. Zustände: offline/nicht erreichbar bzw. Timeout („Keine Verbindung zum Server. Änderungen anderer werden gerade nicht angezeigt.“), Serverfehler 5xx/503 („Der Server antwortet gerade nicht richtig.“), 429 mit Wartezeit aus `Retry-After`. Jeweils mit Button „Jetzt aktualisieren“. Meldung einmal beim Zustandswechsel (`role="status"`), einmal „Verbindung wiederhergestellt“ beim ersten Erfolg, nie pro Poll-Runde. Der Banner verdeckt keinen Fokus (WCAG 2.4.11, `scroll-padding` anpassen).
- Erkennung: Fehlerklassifizierung über `src/data/wire.js`/`http-client` (Netz/Timeout → `unavailable`, 503 → `STORAGE_UNAVAILABLE`, 5xx → `server`, 429 → `rate`). Banner sofort beim `offline`-Ereignis, sonst erst nach zwei aufeinanderfolgenden Poll-Fehlern (gegen Flackern). Bei Wiederherstellung sofort nachholen. Speicherfehler bleiben im Kontext (Dialog-Hinweis, `role="alert"`), der Banner ergänzt nur. Für reine Lesefehler gibt es einen neutralen Text („Der Server ist nicht erreichbar. Prüfe die Verbindung und versuche es noch einmal.“) statt „Deine letzte Änderung wurde möglicherweise nicht gespeichert“ (UI-Review Copywriting).
- Abschalten (WCAG 2.2.2): Einstellung „Automatisch aktualisieren“ (Standard an) als UI-Präferenz in LocalStorage (Muster `readShortcutsEnabled`/`setShortcutsEnabled` in `src/app/prefs.js`), global für alle Seiten, umschaltbar in `/settings` und direkt über eine kompakte Sync-Status-Schaltfläche in der Board- und Kontakt-Toolbar (Popover mit Schalter, „Jetzt aktualisieren“ und „Zuletzt aktualisiert“). Aus → kein Polling, Statuszeile „Automatische Aktualisierung aus“, manuelles „Jetzt aktualisieren“ bleibt. Umschalten wird angesagt und wirkt in anderen Tabs über das `storage`-Ereignis.
- „Jetzt aktualisieren“ lädt die Daten über das Repository neu (kein `location.reload`), Fokus bleibt auf dem Button, Ergebnis wird einmal angesagt. Boot-Fehler im Server-Modus bekommen einen Stil für `.boot-error` und einheitlich `showBootError` statt `board.loadError`, wenn erst das Laden der Aufgaben scheitert (UI-Review Hinweise). Nur Server-Modus zeigt Sync-UI; der Gast-Modus bleibt unverändert.

### Claude's Discretion
- Dateischnitt (`server/routes/changes.mjs`, `src/data/poller.js`, `src/app/sync-status.js`, Hinweis-Komponente), exakte Schwellen (Jitter, 500-Zeilen-Grenze, 15-s-Ansageabstand, 2-s-Hervorhebung) nach Messung anpassbar, Plan-Wellen-Schnitt (Empfehlung: (a) Feed + Poller + Puffern, (b) Konflikt-UX und Dialog-Fixes parallel, (c) Banner/Abschalten, (d) Zwei-Nutzer-E2E und axe), genaue Formulierungen der neuen i18n-Schlüssel (DE/EN, Schlüsselgleichheit per Test), ob `attach.error.size` das Limit aus der Schema-Konstante statt fest „5 MB“ nennt.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `server/migrations/0002_entities.sql`: `change_log (seq bigserial, entity, id, op 'i'|'u'|'d', by, at)` plus Trigger `log_change()` mit `join.by` aus der Instanz-ID; globaler Advisory-Lock garantiert Commit-Reihenfolge = `seq`.
- `server/routes/entities.mjs:114`: `GET /api/snapshot` liefert `cursor` (`max(seq)`) im selben Tx.
- `src/data/http-repository.js` (`instanceId`, `remote`, Envelope-Ereignisse `remote: false`), `http-client.js` (Timeouts 20/60 s, 401-Handler), `wire.js` (Fehlercodes), `create-once.js`.
- `src/board/move.js` (`isBusy`, `shouldDefer`, Rollback), `src/board/controller.js:282` (Change-Handler, `load`/`load2`), `contacts/controller.js:379` (reagiert auf `remote`).
- `src/ui/notify.js` (Dialog-Hinweis vs. Toast, `pickChannel`), `toast.js`, `announcer.js` (`announce`, `announceQueued`, `announceDebounced`).
- `src/app/prefs.js` (LocalStorage-Präferenzen mit `storage`-Sync), `page-repo.js` (gemeinsamer Repository-Helfer der Seiten), `boot-page.js`, `session-expiry.js` (AUTH-14, `holdSessionExpiry`).
- `src/data/repository.js:94` (BroadcastChannel-Muster für `remote: true` im Gast-Modus).

### Established Patterns
- DOM-freie Logikmodule mit `node:test`, i18n DE/EN mit identischer Schlüsselmenge, kein `innerHTML` mit Servertexten, `html[data-ready]` als Boot-Signal.
- Ein Meldungskanal (UI-SPEC 11 §1): bei offenem modalem Dialog Hinweis im Dialog; Hinweise `.inline-notice` ohne Rot und ohne Accent.
- Server: Hono-Routen dünn, `createApp({ ... })`, Tests per `app.request`, Fehler `{ error: { code } }` über `wire.js`; Server-E2E auf Port 4174 (streng) bzw. 4175 (Contract).
- Budgets je Seite (gzip) im Budget-Test; `board.html` liegt bei ca. 116–128 KB, wenig Luft: Poller und Sync-UI schlank halten, Budget nur mit Messwert anheben.

### Integration Points
- Neue Route in `server/app.mjs` hinter Session/CSRF; Header `X-Join-Instance` existiert.
- `src/app/page-repo.js` startet/stoppt den Poller; Controller in `src/board/controller.js`, `src/board/toolbar.js`, `src/app/contacts/controller.js`, `src/pages/dashboard.js`.
- Konfliktpfade: `src/task/dialog.js:345/403`, `src/app/contacts/controller.js`, `src/board/labels-dialog.js`, `src/board/columns.js`, `src/task/archive.js`, `src/board/move.js:260`.
- Einstellungen: `src/pages/settings.js` / `settings.html` (neuer Schalter), Toolbar-Markup in `board.html`/`contacts.html`.

</code_context>

<specifics>
## Specific Ideas

Research-Flag (ROADMAP): Konflikt- und Sync-Ansagen für Screenreader (NVDA + Firefox, VoiceOver + Safari) gezielt recherchieren und manuell testen (MORNING-CHECKS); Zusammenspiel Polling und optimistische Updates (eigene Schreibvorgänge kommen über den Envelope, der Echo-Filter verhindert Doppelmeldungen; Poll-Antwort darf einen laufenden optimistischen Move nicht zurückspringen lassen); prüfen, ob `attachments` einen `change_log`-Trigger hat und wie Anhangsänderungen im Feed erscheinen; Fokus-Erhalt beim bestehenden `rerender()` messen.

Übernommen aus 11-UI-REVIEW.md: (a) Konflikthinweis außerhalb des Sichtbereichs, zweiter Klick überschreibt ungelesen → sticky Hinweis, Fokus auf Hinweis, kein stilles Überschreiben; (b) „Rückgängig“ nach „Endgültig löschen“ im Archiv nicht bedienbar → Toast-Region im obersten Dialog; (c) Labels-Dialog meldet Konflikte nur per Toast hinter dem Dialog → Dialog-Hinweis; (d) doppeltes Label bei zweimal Enter, Spalten-Dialog schließt vor der Serverantwort, Hinweis über dem Dialog-Titel → Busy-Guard, Dialog offen bis Antwort, Hinweis nach `.dialog-header`. Dazu: Icon-Abstand im Sitzungshinweis `--space-xs` statt `--space-sm` (`auth.css:49`), `.boot-error` stylen, neutraler Lesefehlertext, Move-Undo einreihen, doppelte Ansagen entfernen.

Gefühl: Das Board soll ruhig bleiben. Nichts springt, nichts redet dazwischen; wer gerade arbeitet, merkt fremde Änderungen erst, wenn er fertig ist, und dann dezent.

</specifics>

<deferred>
## Deferred Ideas

- Feldweises Zusammenführen mit Vergleichsdialog (SYNC-F1) → Future.
- Leader-Tab-Polling (BroadcastChannel/Web Locks), SSE/WebSocket, adaptives Intervall über Jitter/Backoff hinaus → später, nur bei gemessener Last.
- `change_log`-Retention-Job (der `reset`-Pfad existiert ab Phase 12), Polling-Lasttest, IN-01 (Undo-Restore umgeht Anhangs-Höchstzahl), IN-04 (500er protokollieren, Teil des Log-Audits), IN-06 (Undo-Kopien nur bei UI-Undo) → Phase 14.
- Entwurfserhalt bei 401 für Spalten- und Labels-Dialog (Override aus Phase 11 bleibt bestehen) → nur bei Bedarf nachrüsten.
- Nebenbefund UI-Review: Button „Unteraufgabe hinzufügen“ ragt bei 375 px über den Rand → Phase 14 bzw. Quick-Fix.

</deferred>
