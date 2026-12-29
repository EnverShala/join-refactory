# Phase 12: Sync, Konflikte und Fehler-UX - Research

**Researched:** 2026-12-29
**Domain:** Polling-Änderungsfeed (Hono/Postgres), Übernahme ohne Fokusverlust (Vanilla JS), Konflikt- und Fehler-UX (WCAG 2.2 AA)
**Confidence:** HIGH für Codebasis-Befunde, MEDIUM-LOW für Screenreader-Verhalten

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Änderungsfeed und Poller (SYNC-04)
- Vertrag: `GET /api/changes?since=N` → `{ cursor, changes: [{ entity, id, op: 'upsert' | 'delete' }], reset?: true }`. Pro `(entity, id)` dedupliziert (letzter Stand, `i`/`u` → `upsert`, `d` → `delete`). Echo-Filter über `by <> instanceId` aus dem bereits gesendeten Header `X-Join-Instance` (kein zusätzlicher Query-Parameter; andere Tabs desselben Nutzers haben eine andere Instanz-ID und bekommen die Änderungen). Ohne `since` liefert die Route nur `{ cursor, changes: [] }`. `reset: true`, wenn `since` > aktueller Cursor, `since` < kleinstes vorhandenes `seq` (nach späterer Bereinigung) oder mehr als 500 Zeilen anstehen; der Client lädt dann alles neu. Anhänge (`attachments`) werden als Änderung des zugehörigen Tasks gemeldet, sofern der Trigger sie erfasst (Planner prüft die Trigger in 0002). Index-Scan `WHERE seq > $1`, `Cache-Control: no-store`, hinter Session/CSRF wie alle `/api`-Routen.
- Takt: 5 s bei sichtbarem Tab mit ±1 s Jitter, Pause bei `visibilityState === 'hidden'`, sofortiger Abruf bei `visibilitychange` → visible, `online`, Fenster-Fokus und `pageshow` mit `persisted` (bfcache). Genau ein Request in Flight (`AbortController`, Antworten mit veralteter Sequenz verwerfen). Exponentieller Backoff bei Fehlern (5 → 10 → 20 → 40 → 60 s), `Retry-After` bei 429/503 respektieren. Kein automatischer Retry von Schreibzugriffen (bleibt wie Phase 11).
- Start-Cursor: Bevorzugt der `cursor` aus `GET /api/snapshot`; Seiten ohne Snapshot holen den Cursor per `GET /api/changes` ohne `since` VOR dem ersten Laden ihrer Daten (doppelte Ereignisse sind harmlos, verlorene nicht). Poller-Instanz lebt am `HttpRepository` (`src/data/poller.js`, DOM-frei, Uhr/Sichtbarkeit/`fetch` injizierbar, mit `node:test` testbar) und wird über `src/app/page-repo.js` auf Board, Kontakten und Dashboard gestartet; Einstellungen, Login und statische Seiten pollen nicht. Gast-Modus: kein Poller, BroadcastChannel bleibt.
- Wirkung: Pro Runde und Entitätstyp höchstens ein `change`-Ereignis `{ entity, op: 'update' | 'delete', ids, remote: true }` (bestehende Controller reagieren bereits per Entität und laden neu; Planner prüft `board/controller.js`, `contacts/controller.js`, `toolbar.js`, `pages/dashboard.js` auf `ids`/`id`). Bei `reset` ein Neuladen aller Entitäten. 401 im Poll läuft über den bestehenden AUTH-14-Pfad (Entwurf sichern, Redirect), deckt damit auch Abmelden in einem anderen Tab ab.

#### Nicht stören: Puffern, Übernehmen, Hinweis und Ansage (SYNC-04, SYNC-05)
- Der Poller läuft auch während Interaktion weiter (Cursor schreitet fort), nur das Anwenden wird gepuffert: während Zeiger-/Tastatur-Drag oder laufendem Eigen-Schreibvorgang (`mover.isBusy()`/`shouldDefer` ausbauen), bei offenem modalem Dialog und während der Fokus in einem Texteingabefeld liegt (Quick-Add, Suche, Filter). Gepufferte Änderungen werden einmal zusammengefasst übernommen, sobald die Geste endet, der Dialog schließt bzw. das Feld den Fokus verliert.
- Übernahme ohne Fokusverlust: nach dem Neurendern den Fokus per `data-id` auf dieselbe Karte bzw. dasselbe Element zurücksetzen, Scroll-Positionen der Spalten erhalten. Ist das fokussierte Element fremd gelöscht, geht der Fokus auf die Nachbarkarte, sonst auf die Spaltenüberschrift (Muster aus 11: Quick-Add in gelöschte Spalte), mit kurzer Ansage. Keyed DOM-Diff nur, wenn das Neurendern den Fokus nicht halten kann (Planner misst).
- Offener Task- bzw. Kontakt-Dialog und fremde Änderung am SELBEN Element: Dialoginhalt bleibt unangetastet; proaktiver, nicht blockierender Hinweis im Dialog („Diese Aufgabe wurde inzwischen von jemand anderem geändert.“, `role="status"`, einmal) mit Aktion „Aktuellen Stand laden“. Fremd gelöscht → bestehende `server.gone.*`-Meldung im Dialog. Änderungen an anderen Elementen bleiben gepuffert.
- Hinweis: Kein Toast pro Runde. Betroffene Karten (bzw. Kontakte in der Liste) erhalten für ca. 2 s eine Hervorhebung über CSS-Klasse (Umriss plus Tint per `color-mix` aus bestehenden Tokens, nicht nur Farbe: zusätzlich dickerer Rand); bei `prefers-reduced-motion` statisch ohne Ein-/Ausblendanimation; `forced-colors` mit Systemfarbe. Dashboard aktualisiert nur die Zahlen, ohne Hervorhebung. Eine dezente Statuszeile („Zuletzt aktualisiert: gerade eben“, relative Zeit per `Intl.RelativeTimeFormat`) zeigt den Sync-Stand als Text.
- Ansage: höchstens eine höfliche Sammelansage pro Übernahme über die bestehende Live-Region (`announceQueued`, `role="status"`), z. B. „Board aktualisiert: 3 Änderungen von anderen“ (Plural per `Intl.PluralRules`), mit mindestens 15 s Abstand; weitere Übernahmen in dieser Zeit werden aufsummiert. Nie pro Karte, nie während getippt oder gezogen wird (dann nach der gepufferten Übernahme). Leere Runden sagen nichts an.

#### Konflikt-UX in Dialogen und Fehlerpfade aus Phase 11 (SYNC-02)
- Task-Dialog bei 409 nach „Änderungen speichern“: Eingaben bleiben erhalten, ein blockierender Konflikthinweis erscheint im Dialog mit zwei Aktionen: „Meine Änderung erneut anwenden“ (speichert die Formularwerte mit `currentVersion` aus der 409-Antwort) und „Aktuellen Stand laden“ (ersetzt die Formularwerte durch den Serverstand, Text nennt ausdrücklich, dass die eigenen Eingaben verworfen werden). Erneutes „Speichern“ ohne Wahl sendet weiter die alte Version und überschreibt nie still (löst die Info „bis Phase 12 überschreibt erneutes Speichern“ aus MORNING-CHECKS Phase 11 ab; der dort genannte Hinweistext wird angepasst). Bei 409 geht der Fokus auf den Hinweis (`tabindex="-1"`, Überschrift im Hinweis), weil eine Entscheidung nötig ist; Ansage genau einmal (`role="alert"` für Konflikt, `role="status"` für Informationen).
- Einheitlich für alle versionierten Dialoge über eine gemeinsame Hinweis-Komponente (Erweiterung von `src/ui/notify.js` um Aktionen): Task-Dialog, Kontakt-Dialog (bisher „erneutes Speichern überschreibt bewusst“ → ebenfalls zwei Aktionen), Labels-Dialog (`toast` in `labels-dialog.js:41/:95` durch Dialog-Hinweis ersetzen, UI-Review Prio 3) und Spalten-Dialoge (Umbenennen, WIP, Löschen: Dialog bleibt bis zur Serverantwort offen, `columns.js:90/:125/:173`, Fehler und Konflikt im Dialog, Eingaben bleiben). Lösch-Konflikt (fremd geändert/gelöscht): klare Meldung, Fokus bleibt im Kontext, Board lädt neu.
- Position und Sichtbarkeit (UI-Review Blocker 1 und Warnung Visuals/Spacing): Hinweis wird nach `.dialog-header` am Anfang des Dialogkörpers eingefügt (nicht mehr vor Titel und Schließen-Button), `position: sticky; top: 0` im scrollenden Dialogkörper, `margin-block-end: var(--space-md)`, zusätzlich `scrollIntoView({ block: 'nearest' })`; gilt auch für `server.error.unreachable`, `server.gone.task`, `server.gone.column`. E2E prüft `toBeInViewport()` in 1440×900 und 375×812.
- Doppel-Submit und Busy-Zustand (UI-Review Experience): ein gemeinsamer Busy-Guard für schreibende Dialogaktionen mit `aria-busy="true"` und `aria-disabled="true"` statt `disabled` (Fokus bleibt), zweite Aktivierung wird ignoriert. Betrifft Labels anlegen (zweimal Enter erzeugt kein zweites Label)/umbenennen/löschen (`labels-dialog.js:133/:170`), Archiv „Wiederherstellen“/„Endgültig löschen“ (`archive.js:80/:94`), Spalten-Dialoge, Task- und Kontakt-Speichern.
- Toasts hinter modalen Dialogen (UI-Review Blocker 2, Altbestand, und `contacts/controller.js:321`): Ist ein modaler Dialog offen, rendert `toast()` in eine Toast-Region innerhalb des obersten Dialogs (Top Layer), sodass „Rückgängig“ nach „Endgültig löschen“ im Archiv bedienbar ist; schließt der Dialog, wandert ein noch laufender Toast zurück in `#toasts`. „Rückgängig“ im Verschiebe-Toast wird bei laufendem Schreibvorgang eingereiht statt still verworfen (`move.js:260`).
- Genau eine Ausgabe pro Meldung: doppelte `toast()` + `announce()` mit gleichem Text entfernen (`task/dialog.js:318/320`, `contacts/controller.js:294`, `archive.js`). Wiederholter gleicher Fehler gibt eine sichtbare Rückmeldung (Hinweis kurz neu einsetzen, damit er erneut angesagt wird).
- Phase-11-Review-Befunde mit Konflikt-/Fehlerbezug werden hier behoben: IN-11 (`create-once.js` reicht `NOT_FOUND` als `ConflictError` mit `reason: 'gone'` weiter, nie stilles Neuanlegen eines fremd gelöschten Tasks), IN-10 (Kontaktdialog meldet die eigene Anlage nicht als „E-Mail vergeben“), IN-08 (`draft.pendingId` sichern und übernehmen, kein Duplikat nach Timeout plus Sitzungsablauf), IN-05 (fremden Entwurf nach Login mit anderem Konto verwerfen), IN-02 (Move ohne `version` → 422) und IN-03 (`done-column` mit ungültiger `id` → 422).

#### Netzfehler, Offline und Abschalten (SYNC-06)
- Persistente Verbindungsanzeige statt flüchtiger Toasts: ein Status-Banner unter dem Seitenkopf (Board, Kontakte, Dashboard), kein Rot, gleiche Hinweis-Optik wie `.inline-notice`, Icon plus Text. Zustände: offline/nicht erreichbar bzw. Timeout („Keine Verbindung zum Server. Änderungen anderer werden gerade nicht angezeigt.“), Serverfehler 5xx/503 („Der Server antwortet gerade nicht richtig.“), 429 mit Wartezeit aus `Retry-After`. Jeweils mit Button „Jetzt aktualisieren“. Meldung einmal beim Zustandswechsel (`role="status"`), einmal „Verbindung wiederhergestellt“ beim ersten Erfolg, nie pro Poll-Runde. Der Banner verdeckt keinen Fokus (WCAG 2.4.11, `scroll-padding` anpassen).
- Erkennung: Fehlerklassifizierung über `src/data/wire.js`/`http-client` (Netz/Timeout → `unavailable`, 503 → `STORAGE_UNAVAILABLE`, 5xx → `server`, 429 → `rate`). Banner sofort beim `offline`-Ereignis, sonst erst nach zwei aufeinanderfolgenden Poll-Fehlern (gegen Flackern). Bei Wiederherstellung sofort nachholen. Speicherfehler bleiben im Kontext (Dialog-Hinweis, `role="alert"`), der Banner ergänzt nur. Für reine Lesefehler gibt es einen neutralen Text („Der Server ist nicht erreichbar. Prüfe die Verbindung und versuche es noch einmal.“) statt „Deine letzte Änderung wurde möglicherweise nicht gespeichert“ (UI-Review Copywriting).
- Abschalten (WCAG 2.2.2): Einstellung „Automatisch aktualisieren“ (Standard an) als UI-Präferenz in LocalStorage (Muster `readShortcutsEnabled`/`setShortcutsEnabled` in `src/app/prefs.js`), global für alle Seiten, umschaltbar in `/settings` und direkt über eine kompakte Sync-Status-Schaltfläche in der Board- und Kontakt-Toolbar (Popover mit Schalter, „Jetzt aktualisieren“ und „Zuletzt aktualisiert“). Aus → kein Polling, Statuszeile „Automatische Aktualisierung aus“, manuelles „Jetzt aktualisieren“ bleibt. Umschalten wird angesagt und wirkt in anderen Tabs über das `storage`-Ereignis.
- „Jetzt aktualisieren“ lädt die Daten über das Repository neu (kein `location.reload`), Fokus bleibt auf dem Button, Ergebnis wird einmal angesagt. Boot-Fehler im Server-Modus bekommen einen Stil für `.boot-error` und einheitlich `showBootError` statt `board.loadError`, wenn erst das Laden der Aufgaben scheitert (UI-Review Hinweise). Nur Server-Modus zeigt Sync-UI; der Gast-Modus bleibt unverändert.

### Claude's Discretion
- Dateischnitt (`server/routes/changes.mjs`, `src/data/poller.js`, `src/app/sync-status.js`, Hinweis-Komponente), exakte Schwellen (Jitter, 500-Zeilen-Grenze, 15-s-Ansageabstand, 2-s-Hervorhebung) nach Messung anpassbar, Plan-Wellen-Schnitt (Empfehlung: (a) Feed + Poller + Puffern, (b) Konflikt-UX und Dialog-Fixes parallel, (c) Banner/Abschalten, (d) Zwei-Nutzer-E2E und axe), genaue Formulierungen der neuen i18n-Schlüssel (DE/EN, Schlüsselgleichheit per Test), ob `attach.error.size` das Limit aus der Schema-Konstante statt fest „5 MB“ nennt.

### Deferred Ideas (OUT OF SCOPE)
- Feldweises Zusammenführen mit Vergleichsdialog (SYNC-F1) → Future.
- Leader-Tab-Polling (BroadcastChannel/Web Locks), SSE/WebSocket, adaptives Intervall über Jitter/Backoff hinaus → später, nur bei gemessener Last.
- `change_log`-Retention-Job (der `reset`-Pfad existiert ab Phase 12), Polling-Lasttest, IN-01 (Undo-Restore umgeht Anhangs-Höchstzahl), IN-04 (500er protokollieren, Teil des Log-Audits), IN-06 (Undo-Kopien nur bei UI-Undo) → Phase 14.
- Entwurfserhalt bei 401 für Spalten- und Labels-Dialog (Override aus Phase 11 bleibt bestehen) → nur bei Bedarf nachrüsten.
- Nebenbefund UI-Review: Button „Unteraufgabe hinzufügen“ ragt bei 375 px über den Rand → Phase 14 bzw. Quick-Fix.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Beschreibung (REQUIREMENTS.md) | Research-Grundlage |
|----|--------------------------------|--------------------|
| SYNC-02 | Versionen prüfen; bei 409 nie still überschreiben, verständliche Meldung und aktueller Stand | Pattern 5, Pitfalls 8 und 9 |
| SYNC-04 | Hintergrund-Abfrage mit Cursor, Pause bei verborgenem Tab, sofortiges Nachholen, stört nichts | Pattern 1 bis 4, Pitfalls 1 bis 7 |
| SYNC-05 | Dezenter Hinweis, Hervorhebung, gebündelte Ansage, reduced motion | Pattern 4, Pitfall 12, Abschnitt Screenreader |
| SYNC-06 | Netz- und Serverfehler sichtbar und angesagt, manuell neu laden, Abfrage abschaltbar | Pattern 6, Pitfall 10 |
</phase_requirements>

## Summary

Die Phase braucht keine neue Abhängigkeit. Server-seitig liegt fast alles bereit (`change_log`, Trigger, globaler Schreib-Lock für Commit-Reihenfolge = `seq`, `X-Join-Instance`). Die Arbeit liegt im Frontend: ein DOM-freier Poller, eine Anwende-Schicht mit Sperrbedingungen ("Gate") und ein Umbau der heutigen Neurender- und Konfliktpfade, die mehrere Zusagen der Phase aktuell verletzen.

Die wichtigsten Befunde, die CONTEXT bzw. UI-SPEC noch nicht abdecken: (1) `board.load()` leert das Board per `replaceChildren()` vor dem Laden und verwirft Quick-Add-Text, "Spalte hinzufügen"-Eingabe, Scroll-Position und Fokus. (2) Anhangs-Löschungen lassen sich im Feed keinem Task zuordnen; dafür ist Migration 0008 nötig. (3) Die wörtliche Reset-Regel `since < min(seq)` löst auf leerem Log falsch aus, und `by <> instanceId` verschluckt Zeilen mit `by is null`. (4) Ein Poll alle 5 s hält die Sitzung endlos am Leben (`store.touch`). (5) IN-02 darf die Contract-Instanz nicht treffen. (6) Das CSS-Budget hat nur ca. 550 B Luft.

**Primary recommendation:** Erst Feed, Poller und ein atomares, fokus-erhaltendes Neurendern bauen (Daten laden, Gate erneut prüfen, dann synchron tauschen); Konflikt-UX parallel; Banner und Schalter danach; Budget-Anhebung mit Messwert einplanen.

## Project Constraints (from CLAUDE.md)

- Vanilla HTML, natives CSS, ES-Module; keine Laufzeit-Abhängigkeiten im Frontend; Build nur wenn unvermeidbar.
- WCAG 2.2 AA / BITV 2.0: Fokus sichtbar und nicht verdeckt, Tastaturbedienung, Ziele >= 24 px, Screenreader-Ansagen, `prefers-reduced-motion`.
- DSGVO: keine Drittanbieter-Requests, Datensparsamkeit.
- i18n DE/EN ohne Bibliothek, identische Schlüsselmengen; `Intl` für Plural und relative Zeit.
- JSDoc plus `// @ts-check`; Tests mit `node:test`, `@playwright/test`, `@axe-core/playwright`.
- Kein ORM; SQL-Migrationen als nummerierte `.sql`-Dateien.
- Änderungen nur innerhalb eines GSD-Workflows. Ausgaben an den Nutzer auf Deutsch (Memory). Nie pushen (Nachtlauf-Regeln).

## Architectural Responsibility Map

| Capability | Primär | Sekundär | Begründung |
|------------|--------|----------|------------|
| Änderungsfeed, Echo-Filter, Reset | API | Datenbank (Trigger) | Nur der Server kennt Reihenfolge und Urheber |
| Takt, Pause, Backoff | Browser (`src/data/poller.js`) | - | Sichtbarkeit und Netz sind Client-Zustand |
| Puffern, Fokus/Scroll, Hervorhebung, Ansage | Browser (App-Schicht) | - | DOM-Zustand |
| Versionsprüfung | API/Repository | Browser (Konflikt-UX) | Besteht bereits in `repository.js` |
| Schalter "Automatisch aktualisieren" | Browser (LocalStorage) | - | UI-Präferenz |

## Standard Stack

Keine neuen Pakete. [VERIFIED: codebase]

| Baustein | Einsatz |
|----------|---------|
| `hono`, `postgres` (vorhanden in `server/`) | `GET /api/changes`, Migration 0008 |
| `AbortController`, `visibilitychange`, `online`/`offline`, `pageshow` | Poller |
| `Intl.RelativeTimeFormat`, `Intl.PluralRules` | Statuszeile, Ansagen (`plural()` aus `src/app/i18n.js` existiert) |
| `popover`, `<dialog>`, `input[role="switch"]` | Sync-Menü, Hinweise |
| `node:test` (`mock.timers` oder injizierte Uhr), Playwright 1.66.1 | Tests |

## Package Legitimacy Audit

Entfällt: Die Phase installiert keine externen Pakete. Entfernt: keine. Verdächtig: keine.

## Architecture Patterns

### System Architecture Diagram

```
Nutzer A schreibt --> REST-Route --> PgEngine (Advisory-Lock) --> Tabellen --Trigger--> change_log(seq, by, parent)
                                                                                           |
Nutzer B:  Timer 5 s / visible / focus / online / pageshow / "Jetzt aktualisieren"         |
              |                                                                            |
           Poller --GET /api/changes?since=N (X-Join-Instance)--> Route (Echo-Filter) <----+
              |  Fehler --> Klassifizieren --> Banner, Backoff
              |  401    --> http-client --> expireSession (Entwurf sichern, Redirect)
              v
           {cursor, changes | reset}
              |-- sofort ("raw") --> offener Task-/Kontakt-Dialog: gleiche id? get() --> Version neuer? --> Hinweis
              v
           Puffer (merge je entity:id)
              |-- Gate zu (Drag, Schreibvorgang, Modal, Textfeld, Menü) --> warten (Events + nächster Takt)
              v Gate offen
           Daten laden --> Gate erneut prüfen --> DOM synchron tauschen --> Fokus/Scroll zurück
              --> Hervorhebung --> gedrosselte Sammelansage
```

### Recommended Project Structure

```
server/routes/changes.mjs            # registerChangesRoute(app, { sql })
server/migrations/0008_change_parent.sql
src/data/poller.js                   # DOM-frei: Takt, Backoff, Sequenz; Uhr/Sichtbarkeit/fetch injiziert
src/app/sync-logic.js                # DOM-frei: Puffer-Merge, Ansage-Drossel, Fehlerklasse, relative Zeit
src/app/sync.js                      # DOM: Gate, Übernahme, Banner, Statuszeile, Menü (nur per import() im Servermodus)
src/ui/notify.js                     # Dialog-Hinweis mit Titel/Aktionen
src/ui/busy.js                       # gemeinsamer Busy-Guard
styles/components/sync.css
```

`sync.js` und `poller.js` per dynamischem `import()` nur bei `repo.remote` laden (Muster: `palette.js` in `boot-page.js`). Der Gast lädt nichts davon, und das JS-Budget (statischer Graph) bleibt entlastet.

### Pattern 1: Feed-Route

```js
// server/routes/changes.mjs (Skizze)
const since = c.req.query('since');
if (since !== undefined && !/^\d{1,9}$/.test(since)) throw invalid('since');
const header = c.req.header('x-join-instance');
const me = isUuid(header) ? header : null;
return sql.begin('isolation level repeatable read read only', async (tx) => {
  const [{ cursor, first }] = await tx`select coalesce(max(seq),0)::int as cursor, min(seq)::int as first from change_log`;
  if (since === undefined) return { cursor, changes: [] };
  const n = Number(since);
  // first - 1: since=0 auf frischem Log ist kein Verlust
  if (n > cursor || (first !== null && n < first - 1)) return { cursor, changes: [], reset: true };
  const rows = await tx`select entity, id, op, parent from change_log
    where seq > ${n} and by is distinct from ${me} order by seq limit 501`;
  if (rows.length > 500) return { cursor, changes: [], reset: true };
  return { cursor, changes: collapse(rows) };   // reine Funktion, eigener Unit-Test
});
```

- `cursor` und Zeilen kommen aus **einer** Transaktion, sonst gehen Commits dazwischen verloren.
- `cursor` = `max(seq)` über alle Zeilen (auch eigene).
- Lücken durch zurückgerollte Sequenzwerte sind harmlos (höchstens ein unnötiger Reset). Retention (Phase 14) muss mindestens die letzte Zeile behalten.
- `Cache-Control: no-store` kommt bereits aus `HEADERS` [VERIFIED: scripts/serve.mjs]; Default-deny und CSRF greifen automatisch, GET ist CSRF-"safe".
- Antwort: nur `entity`, `id`, `op`. `parent` verlässt den Server nicht.

### Pattern 2: Anhänge im Feed (Migration 0008)

`attachments_log` existiert, schreibt aber nur die Anhangs-id; `repository.js` ändert beim Anlegen/Löschen eines Anhangs den Task nicht. [VERIFIED: codebase] Nach einem Löschen ist der Task nicht mehr ermittelbar.

```sql
-- 0008_change_parent.sql (0002 nie ändern: Checksumme)
alter table change_log add column parent uuid;
create function log_attachment_change() returns trigger language plpgsql as $$
begin
  insert into change_log (entity, id, op, by, parent)
  values ('attachments', case when tg_op = 'DELETE' then old.id else new.id end,
          lower(left(tg_op, 1)), nullif(current_setting('join.by', true), ''),
          case when tg_op = 'DELETE' then old.task_id else new.task_id end);
  return null;
end $$;
drop trigger attachments_log on attachments;
create trigger attachments_log after insert or update or delete on attachments
  for each row execute function log_attachment_change();
```

`collapse()`: Attachment-Zeilen werden zu `{ entity: 'tasks', id: parent, op: 'upsert' }`; ein direkter Task-Eintrag (besonders `delete`) hat immer Vorrang (Kaskade beim Task-Löschen). Die Task-Version ändert sich bei Anhängen nicht: Der Dialog darf deshalb den Hinweis nicht allein am Versionsvergleich festmachen (Vergleich zusätzlich über die Anhangsliste oder ein Flag `attachmentsOnly`, das `collapse()` intern bildet und mitliefert).

### Pattern 3: Poller (DOM-frei)

Zustände: `gestoppt | pausiert (hidden/pagehide) | wartet | läuft`.

- Nächsten Takt erst **nach** Abschluss planen (`setTimeout`, kein `setInterval`).
- Trigger während eines laufenden Requests nicht verwerfen, sondern `again = true` (sofortiger Folgeabruf), sonst fehlt eine Änderung bis zum nächsten Takt.
- Bei Wake (`visible`, `pageshow.persisted`) einen hängenden Request abbrechen und neu starten; `seq++`, veraltete Antworten verwerfen (auch den Fehler des Abbruchs).
- `online` nur als Anstoß nutzen, nie das Pollen wegen `navigator.onLine === false` einstellen. [CITED: developer.mozilla.org/en-US/docs/Web/API/Navigator/onLine]
- Start-Cursor: `await poller.prime()` in `pages/{board,contacts,dashboard}.js` **vor** dem ersten Laden. Scheitert das, gilt der erste spätere Erfolg als `reset` (nicht nur Cursor merken). `GET /api/snapshot` wird von `HttpRepository` heute gar nicht angeboten [VERIFIED: codebase], also überall `GET /api/changes` ohne `since`.
- `HttpRepository.changes(since, { signal })` ergänzen; `http-client.request` braucht dafür eine `signal`-Option. So laufen Instanz-Header und 401-Fluss unverändert.
- Auf das Ereignis `closed` des Repositorys stoppen. Nach 401 bleibt der Aufruf absichtlich offen.

Fehlerklassifizierung: `http-client` hängt an den Fehler `status`, `retryAfter` (Sekunden oder HTTP-Datum, `res.headers?.get`) und `read = method === 'GET'`. Ohne `status` = `offline`; 429 = `rate` (heute fällt 429 als `internal` durch, `Retry-After` wird nirgends gelesen) [VERIFIED: codebase]; sonst `server` (auch 200 mit HTML von einem Captive Portal). `read` steuert `server.error.read` statt `server.error.unreachable` (`remoteMessageKey` in `storage-notice.js`).

### Pattern 4: Gate, atomare Übernahme, Fokus

Gate geschlossen, wenn: `mover.isBusy()` (deckt Zeiger- und Tastatur-Drag sowie Verschiebe-Schreibvorgänge ab), `dialog:modal`, Fokus in `input[type=text|search|email|tel|date]`/`textarea`/`select` (nicht Checkbox/Radio), `:popover-open` im Board (in `try`), **außer `#sync-menu`**. "Jetzt aktualisieren" übergeht die Menü-Sperre, sonst passiert im eigenen Popover nichts.

Gate-Wechsel erkennen: `close` und `toggle` in der Capture-Phase (bubbeln nicht), `focusout` (danach per `setTimeout` prüfen), Ende von `flushDirty` im Mover, zusätzlich jeder Poll-Takt als Sicherheitsnetz.

Heutiges Verhalten, das ersetzt werden muss [VERIFIED: codebase]:

| Stelle | Problem |
|--------|---------|
| `board/controller.js` `doLoad()` | `board.replaceChildren()` vor `await`: Board kollabiert, Scroll (Seite, `.board`, Spalten) und Fokus weg, "Spalte hinzufügen"-Text weg |
| `renderOne()` | Spaltenweise, je ein `tasks.list({columnId})`: Zwischenzustände, N Requests; Quick-Add wird leer neu geöffnet |
| `rerender()` | Fokus nur für Kartenlink, Kartenmenü, Quick-Add; Spaltenmenü, "+", Überschrift, Leerzustand-Button landen auf `body` |
| `contacts/controller.js` Change-Handler | reagiert auf **jede** Entität (auch Tasks); `renderDetail()` verliert Fokus im Detail |

Vorgabe: **zweiphasig**. Erst alles laden (`tasks.list()` einmal, Spalten, Labels, Kontakte parallel), dann prüfen, ob das Gate noch offen und keine neuere Runde da ist, dann in einem synchronen Block tauschen. Ohne die zweite Prüfung landet ein während des Ladens begonnener Drag im Neurendern. Davor einen Schnappschuss nehmen: Fokus-Schlüssel (`data-task-id`, `data-column-menu`, `data-quick-open`, Spalten-id, Kontakt-`data-id`), `scrollX/Y`, `board.scrollLeft`, je Spalte `scrollTop`, Werte und Selektion von Quick-Add und Spalte-hinzufügen; danach mit `focus({ preventScroll: true })` zurücksetzen. Unter 640 px hat `.board` `scroll-snap-type: x mandatory`, dort die Scroll-Position im E2E prüfen. Ein Keyed-Diff ist damit nicht nötig.

Wirkung weiter über die gesperrte Ereignisform `change { entity, op, ids, remote: true }`, ausgelöst erst vom Gate (nicht vom Poller). `await board.settled()`, dann hervorheben. Die hervorgehobenen ids mit Ablaufzeit im Controller halten, damit ein Neurendern innerhalb der 2 s die Klasse nicht verliert. Der Selektor heißt **`.card-task.is-remote-changed`**: die UI-SPEC schreibt `.card.`, Board-Karten sind aber `article.card-task` (`render.js`), `.card` ist eine andere Komponente. [VERIFIED: codebase]

Sammelansage: `announceQueued` hat nur **einen** Warteplatz, ein zweiter Aufruf ersetzt den ersten [VERIFIED: announcer.js]. Deshalb Fokus-Meldung und Summe zu einem String verbinden; die 15-s-Drossel liegt in `sync-logic.js` (Menge von `entity:id`, injizierte Uhr).

### Pattern 5: Konflikt-UX

Heute wird nach 409 die neue Version als Basis übernommen, das nächste "Speichern" überschreibt also [VERIFIED: codebase]:

- `task/dialog.js`: `state.task = await repo.tasks.get(...)` im Konfliktzweig; im Anlegen-Pfad setzt `onExists` `state.task = stored`.
- `contacts/controller.js` `saveFailed`: `baseVersion = ...version`, `pendingBase = pending.version`.

Alle vier Stellen ändern: Basisversion bleibt, die `currentVersion` aus dem Fehler wird nur vom Knopf "erneut anwenden" benutzt. Damit trägt auch der Sitzungs-Entwurf die alte Basis. Bestehende Tests, die "erneutes Speichern überschreibt" erwarten, anpassen.

API-Vorschlag: `notify(message, { title?, actions?: [{ label, onSelect }], role? })`. Einfügen nach `.dialog-header`, sonst erstes Kind von `.dialog-body` (heute `form.prepend`). Gleicher Text erneut: entfernen und neu einsetzen (heute früher `return`). Weiterhin erst leeren Container, dann Inhalt; Fokus auf den Titel erst **nach** dem Befüllen. `askDiscard()` unterscheidet sich per `:not([data-notice])`, das beibehalten.

Spalten-Dialoge: `col` wird per Closure festgehalten; für "Aktuellen Stand laden" und Lösch-Konflikt `col` neu holen (`await controller.reload()`, dann `colOf(id)`) und Formular neu füllen. Das Neuladen zerstört den Auslöser-Button: Fokus beim `close` explizit per `focusColumnMenu` setzen.

### Pattern 6: Banner, Schalter, Einstellung

- `readAutoRefresh`/`setAutoRefresh` in `prefs.js` wie `readShortcutsEnabled`. Ein `storage`-Listener existiert dort noch **nicht** (CONTEXT nimmt das an) [VERIFIED: prefs.js]; neu bauen.
- Banner-Ansage bei offenem Modal zurückhalten: `#announcer` ist dann inert.
- `.boot-error` hat keinen Stil; `doLoad` fängt den ersten Ladefehler selbst ab. Für `showBootError` muss der erste Lauf im Servermodus den Fehler weiterwerfen.

### Server-Härtung und Review-Reste

```js
// beide Move-Routen: Contract-Instanz (contractRoutes) ausgenommen
if (!deps.contractRoutes && !Number.isInteger(version)) throw invalid('version', 'required');
// done-column
if (id !== null && !isUuid(id)) throw invalid('id');
```

`test/contract/cases.mjs` ruft `moveTask`/`moveColumn` vielfach ohne `version` auf, auch über HTTP gegen 4175 und in `contract-http.db.test.mjs` (beide `contractRoutes: true`). Ohne die Ausnahme wird die Contract-Suite rot. [VERIFIED: codebase] `entities.db.test.mjs` nutzt ebenfalls `contractRoutes: true`, der 422-Test braucht eine App ohne das Flag.

IN-11 (`create-once.js`: `NOT_FOUND` aus `get` wird `ConflictError reason 'gone'`; `wire.js`-`REASONS` betrifft das nicht, da clientseitig erzeugt), IN-10 (`c.id !== pendingId` steht laut Code bereits in `contacts/controller.js`; nur per Test absichern), IN-08 (`pendingId` in den Entwurf; `Draft`-Typ erweitern), IN-05 (`login.js`: fremden Entwurf verwerfen).

### Anti-Patterns to Avoid

- `setInterval` fürs Pollen; Überlappung.
- `repo.dispatchEvent` direkt aus dem Poller (umgeht das Gate).
- `aria-live` auf `.sync-line` oder Banner (Daueransagen).
- `aria-live` zusätzlich auf `role="alert"` (Doppelansage, siehe unten).
- `disabled` als Busy-Zustand (Fokusverlust); `labels-dialog.js` `ok.disabled = true` ersetzen.

## Don't Hand-Roll

| Problem | Nicht bauen | Stattdessen | Grund |
|---------|-------------|-------------|-------|
| Änderungserkennung | Diff aller Listen je Takt, `updatedAt`-Vergleich | `change_log.seq` | Löschungen und Reihenfolge |
| Popover-Fokus/Esc | eigene Logik | `popover` + `positionMenu` | nativ |
| Plural/relative Zeit | String-Tabellen | `Intl` | DE/EN korrekt |
| Fokusfalle | eigene | `<dialog>` | vorhanden |
| Zweiter Request-Pfad | eigenes `fetch` im Poller | `http-client` | 401, Header, Fehlerabbildung |

## Common Pitfalls

1. **Reset auf leerem Log.** `since=0`, erster Eintrag `seq=1`: `since < min` ist wahr. Regel `since < min - 1`. Test: frische DB.
2. **`by <> me` verschluckt NULL.** `is distinct from` verwenden.
3. **Sitzung läuft nie mehr ab.** `createSessionMiddleware` ruft bei jedem Request `store.touch` [VERIFIED: session.mjs]; ein offener, sichtbarer Tab verlängert die 12-h-Sitzung bis `absolute_expires_at` (30 Tage). `GET /api/changes` vom `touch` ausnehmen. Rest: Nachlade-Requests nach fremden Änderungen verlängern weiterhin (siehe Offene Fragen).
4. **Gate nur vor dem Laden geprüft.** Drag beginnt während des Fetch, Neurendern reißt die Karte weg. Test mit verzögerter Route.
5. **Optimistischer Move springt zurück.** Gate zusammen mit zweiter Prüfung; `getVersion` = max(taskMap, movedVersions) beibehalten.
6. **Menü-Gate blockiert den eigenen Sync-Knopf** (Pattern 4).
7. **`load()` verwirft Eingaben** auch ohne Fokus im Feld (Spalte hinzufügen): Werte sichern.
8. **Stilles Überschreiben bleibt** (Pattern 5). Test: nach 409 zweimal "Speichern", Serverstand bleibt der fremde.
9. **`replaceChildren` löscht Hinweis und Toast-Region im Dialog.** `frame()` (Task) und `render()` (Archiv) ersetzen den ganzen Inhalt. Die Dialog-Toast-Region muss denselben Knoten behalten und wieder angehängt werden.
10. **Archiv "Rückgängig" nach Schließen ist wirkungslos.** Der `close`-Handler ruft `queue.commit()` [VERIFIED: archive.js]; ein nach `#toasts` gewanderter Lösch-Toast zeigt dann ein totes "Rückgängig". Diesen Toast beim Schließen über sein Handle beenden (abweichend von "laufender Toast wandert" nur für diesen Fall).
11. **`announce()` ist bei offenem Modal stumm** (`#announcer` inert). Betrifft heute z. B. "gespeichert" nach dem Bearbeiten und Unteraufgaben. Beim Entfernen doppelter `toast()`+`announce()` immer den Kanal behalten, der hörbar ist (Toast im Dialog).
12. **CSS-Budget.** Gemessen heute (gzip) [VERIFIED: `BUDGET_DUMP=1`]:

| Seite | JS / Budget | CSS / Budget |
|-------|-------------|--------------|
| board | 122488 / 131072 | 21976 / 22528 |
| contacts | 67079 / 70656 | 21976 / 22528 |
| dashboard | 57910 / 63488 | 21976 / 22528 |
| settings | 55589 / 59392 | 23049 / 23552 |

CSS reißt sicher, contacts-JS wahrscheinlich. Ein Task "Budget mit Messwert anheben" je Welle einplanen.
13. **Testserver teilt das Board** (4174, alle Tests): eindeutige Titel, Zählansagen nicht exakt aus Altbestand ableiten.

## Screenreader-Verhalten (Research-Flag)

| Befund | Quelle | Confidence |
|--------|--------|------------|
| NVDA+Firefox: `role="alert"` unterbricht und wird mit "alert" eingeleitet; polite/assertive-Regionen verhalten sich eher höflich | [CITED: adrianroselli.com/2026/01/live-region-support.html] | MEDIUM |
| VoiceOver+Safari: `alert` unterbricht; `<output>` doppelt; höfliche Meldungen können verloren gehen | ebd. | MEDIUM |
| `role="alert"` **plus** `aria-live="assertive"` wird von NVDA+Firefox doppelt gesprochen | [github.com/statebloom/statebloom/issues/451](https://github.com/statebloom/statebloom/issues/451), Einzelbericht | LOW |
| Live-Region vor dem Text einsetzen (Projektmuster, 50 ms) | [ASSUMED] plus Bestand `notify.js`/`announcer.js` | MEDIUM |
| Alert plus Fokus auf den Titel kann doppelt lesen | [ASSUMED] | LOW |

Vorgehen: Konflikt-Hinweis wie in der UI-SPEC bauen, Fallback (ohne `role="alert"`, `aria-describedby` am fokussierten Titel) als dokumentierte Ein-Zeilen-Umstellung; kein `<output>`; Ergebnis in MORNING-CHECKS (NVDA+Firefox, VoiceOver+Safari). Automatisiert lässt sich nur DOM-Zustand (Rolle, Anzahl Einfügungen, Fokus) prüfen.

WCAG 2.2.2 verlangt für automatisch startende, parallel dargestellte Aktualisierungen Pause, Stopp, Ausblenden **oder** Frequenzsteuerung. [CITED: w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html] Der Schalter erfüllt das.

## Plan-Zuschnitt (Empfehlung)

| Welle | Inhalt |
|-------|--------|
| 0 | Testgerüste, E2E-Helfer "zwei Nutzer" und "Abruf anstoßen" |
| 1 | (a) Migration 0008, Route, Härtung IN-02/03, touch-Ausnahme; (b) Poller und `sync-logic` (DOM-frei); (c) `notify`-Erweiterung, Busy-Guard |
| 2 | Atomares Neurendern Board/Kontakte; parallel Konflikt-UX Task und Kontakt |
| 3 | Gate, Hervorhebung, Ansage; parallel Labels, Spalten, Archiv, Toast im Dialog, IN-05/08/10/11 |
| 4 | Banner, Statuszeile, Menü, Einstellung, Boot-/Lesefehler |
| 5 | Zwei-Nutzer-E2E, axe, Kontrast-Manifest, Budget, MORNING-CHECKS |

`task/dialog.js`, `contacts/controller.js`, `i18n/*.js` werden von mehreren Paketen berührt: nicht parallel in derselben Welle planen.

## Assumptions Log

| # | Annahme | Risiko bei Irrtum |
|---|---------|-------------------|
| A1 | Verhalten "Region vor Text" und Alert+Fokus (s. o.) | Doppel- oder Nichtansage; nur Handtest klärt |
| A2 | 5-s-Takt ist für kleine Teams ohne Lastproblem (Lasttest erst Phase 14) | höhere DB-Last |
| A3 | `context.setOffline(true)` in Edge löst `offline` aus und blockt Requests | E2E auf `route.abort()` plus `dispatchEvent` umstellen |
| A4 | Scroll-Snap springt beim atomaren Tausch nicht | zusätzliche Korrektur unter 640 px |

## Open Questions (RESOLVED)

1. **Sitzungsverlängerung durch Nachladen.** Bekannt: `/api/changes` lässt sich leicht ausnehmen. Offen: Die Folge-Reads nach fremden Änderungen verlängern weiter. Empfehlung: nur `/api/changes` ausnehmen, Rest in MORNING-CHECKS vermerken (30 Tage harte Grenze bleibt).
   **RESOLVED:** Nur `GET /api/changes` wird vom `store.touch` ausgenommen (`UNTOUCHED_PATHS`, Plan 12-01 Task 2). Folge-Reads verlängern weiterhin; die absolute 30-Tage-Grenze bleibt. Vermerk als Info in MORNING-CHECKS (Plan 12-13 Task 2), Threat T-12-37 `accept`.
2. **Stumme `announce()` in Dialogen (Altbestand).** Empfehlung: nur die in dieser Phase berührten Pfade über Toast/Hinweis lösen; generelle Lösung in Phase 14.
   **RESOLVED:** In dieser Phase nur die berührten Pfade umgestellt (Task-, Kontakt-, Labels-, Spalten- und Archiv-Dialog über Toast-Region im Dialog bzw. Dialog-Hinweis; Pläne 12-03, 12-07, 12-08, 12-09). Generelle Lösung in Phase 14; Vermerk in MORNING-CHECKS (Plan 12-13).
3. **Zweiter Tab desselben Nutzers** wird als "von anderen" gezählt. Empfehlung: so lassen.
   **RESOLVED:** Bleibt so (Echo-Filter je Instanz-ID, D-01); Sammelansage zählt Änderungen aus einem zweiten eigenen Tab mit. Vermerk als Info in MORNING-CHECKS (Plan 12-13).

## Environment Availability

| Dependency | Benötigt für | Verfügbar | Version | Fallback |
|------------|--------------|-----------|---------|----------|
| Node | alles | ja | 26.1.0 | - |
| Docker | Server-Tests, Server-E2E | ja | 29.6.1 | ohne Docker werden Server-Tests still übersprungen |
| Postgres `db` und `db-test` | Tests | ja (healthy) | - | `npm run db:test:up` |
| Edge (Playwright-Kanal) | E2E | ja (in Phase 11 genutzt, nicht neu geprüft) | - | - |
| NVDA, VoiceOver | Handprüfung | nicht automatisierbar | - | MORNING-CHECKS |

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `node:test`; `@playwright/test` 1.66.1 |
| Config | `playwright.config.js` (lokal, 2 Worker), `playwright.server.config.js` (1 Worker) |
| Quick run | `node --test test/unit/<datei>.test.mjs` |
| Full suite | `npm run lint && npm test && npm run test:server:full && npm run test:e2e:server` |

Playwright-Läufe dauern über 60 s und der RAM ist knapp: **pro Task nur gezielte Dateien**, nie die ganze E2E-Suite, Worker nicht erhöhen, keine zwei Playwright-Läufe parallel (auch nicht aus parallelen Plänen). Voll nur am Phasen-Gate.

- Unit: `node --test test/unit/poller.test.mjs`
- Server, einzeln: `node --test server/test/changes.db.test.mjs` (vorher `npm run db:test:up`; Ausgabe auf SKIP prüfen)
- Server-E2E: `npm run test:e2e:server -- sync.spec.js`
- Lokal-E2E: `npm run test:e2e -- columns.spec.js --workers=1`

E2E ohne Wartezeiten: Abruf per `page.evaluate(() => window.dispatchEvent(new Event('focus')))` anstoßen; Verbergen über überschriebenes `document.visibilityState` plus `visibilitychange`; Takt/Backoff nur im Unit-Test mit injizierter Uhr.

### Phase Requirements -> Test Map

| Req | Verhalten | Typ | Command | Datei |
|-----|-----------|-----|---------|-------|
| SYNC-04 | Feed: Dedupe, Echo (inkl. `by` null), Reset-Grenzen, >500, 401, Anhang -> Task, kein touch | server | `node --test server/test/changes.db.test.mjs` | Wave 0 |
| SYNC-04 | Takt, Jitter, Pause, Wake, ein Request, veraltete Antwort, Backoff, Retry-After | unit | `node --test test/unit/poller.test.mjs` | Wave 0 |
| SYNC-04 | B sieht A ohne Reload; verborgen kein Request; Rückkehr sofort | e2e | `npm run test:e2e:server -- sync.spec.js` | Wave 0 |
| SYNC-04 | Drag, Dialog, Tippen: nichts springt, Fokus und Scroll bleiben (auch verzögerte Antwort) | e2e | `npm run test:e2e:server -- sync-busy.spec.js` | Wave 0 |
| SYNC-05 | Merge, Zählung, 15-s-Drossel, Fokus+Summe in einem Text | unit | `node --test test/unit/sync-logic.test.mjs` | Wave 0 |
| SYNC-05 | Klasse 2 s, eine Ansage, reduced motion | e2e | `sync.spec.js` | Wave 0 |
| SYNC-02 | 409 in Task/Kontakt/Label/Spalte: Eingaben bleiben, zweites Speichern überschreibt nicht, beide Aktionen, `toBeInViewport` 1440x900 und 375x812 | e2e | `npm run test:e2e:server -- conflict.spec.js` | Wave 0 |
| SYNC-02 | IN-02/03 | server | `node --test server/test/entities.db.test.mjs` | erweitern |
| SYNC-02 | IN-11/08 | unit | `node --test test/unit/create-once.test.mjs test/unit/session-expiry.test.mjs` | erweitern |
| SYNC-06 | Banner offline/server/rate (per `page.route`), Wiederherstellung, Schalter, Tab-Sync | e2e | `npm run test:e2e:server -- sync-errors.spec.js` | Wave 0 |
| ACC-07 (Anteil) | axe: alle neuen Zustände, 2 Themes, DE/EN; Schlüsselgleichheit; Kontrast; Budget | e2e/unit | `npm run test:e2e:server -- sync-a11y.spec.js`; `node --test test/unit/i18n.test.mjs test/unit/budget.test.mjs`; `npm run contrast` | Wave 0 |
| Gast unverändert | keine Sync-UI, kein `/api/changes` | e2e | `npm run test:e2e -- network.spec.js --workers=1` | erweitern |

### Sampling Rate

- **Pro Task:** betroffene Unit-/Server-Datei, bei UI eine gezielte Spec.
- **Pro Welle:** `npm run lint && npm run test:unit && npm run test:server:full`.
- **Phasen-Gate:** Full suite.

### Wave 0 Gaps

- [ ] `test/unit/poller.test.mjs`, `test/unit/sync-logic.test.mjs`
- [ ] `server/test/changes.db.test.mjs`
- [ ] `test/e2e-server/{sync,sync-busy,conflict,sync-errors,sync-a11y}.spec.js`
- [ ] Helfer in `test/e2e-server/helpers.js` (`newUserContext` existiert): Abruf anstoßen, Sichtbarkeit setzen

## Security Domain

| ASVS | Trifft zu | Kontrolle |
|------|-----------|-----------|
| V2 Authentication | nein (unverändert) | - |
| V3 Session Management | ja | Poll ohne `touch`; 401 über AUTH-14 |
| V4 Access Control | ja | Default-deny deckt die Route; ein gemeinsames Board |
| V5 Input Validation | ja | `since` per Regex, Instanz-ID per `isUuid`, parametrisierte Queries |
| V6 Cryptography | nein | - |

| Bedrohung | STRIDE | Gegenmaßnahme |
|-----------|--------|---------------|
| SQL-Injection über `since`/Header | Tampering | Tagged Templates plus Format-Prüfung |
| XSS über fremde Inhalte in Hinweisen | Tampering | nur `textContent`/`h()`, Texte aus `t()` |
| Gefälschte `X-Join-Instance` unterdrückt fremde Einträge | Spoofing | niedrig: fremde Instanz-IDs werden nie ausgeliefert (`by` verlässt den Server nicht) |
| Datenabfluss über Feed | Information Disclosure | nur entity/id/op, `no-store` |
| Poll-Last | Denial of Service | Limit 501, Index-Scan, Pause, Backoff |

## Sources

**Primary (HIGH):** Codebasis (`server/{app,routes/entities,db/pg-engine,middleware/*,auth/sessions,migrations/0002}`, `src/{data,board,task,ui,app}/*`, Tests, Budget-Messung); [MDN Navigator.onLine](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/onLine); [MDN visibilitychange](https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event); [WCAG 2.2.2 Understanding](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)

**Secondary (MEDIUM):** [Roselli, Live Region Support](https://adrianroselli.com/2026/01/live-region-support.html)

**Tertiary (LOW):** [statebloom #451](https://github.com/statebloom/statebloom/issues/451)

## Metadata

- Standard Stack: HIGH (keine neuen Pakete)
- Architektur und Pitfalls: HIGH (am Code geprüft, Skizzen noch nicht ausgeführt)
- Screenreader: MEDIUM-LOW (nur Handtest belastbar)
- **Gültig bis:** 2027-01-28 (bei Codeänderungen an den genannten Dateien früher prüfen)
