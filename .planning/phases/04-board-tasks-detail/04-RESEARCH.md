# Phase 4: Board, Tasks & Detail - Research

**Researched:** 2026-12-23
**Domain:** Vanilla-JS Kanban-Board (MPA), native `<dialog>`, IndexedDB-Repository, Bildverarbeitung im Browser
**Confidence:** MEDIUM-HIGH (Codebasis HIGH, Browser-API-Verhalten teils MEDIUM)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Ein Task wird in einem `<dialog>` angelegt, das von überall erreichbar ist (Nav-Eintrag „Task hinzufügen“, Deep-Link `?new=1`, optional `?new=1&column=<id>`). Keine eigene Seite `/add-task`.
- **D-02:** Detail und Bearbeiten teilen sich einen Dialog (`/board?task=<id>`). „Bearbeiten“ schaltet in den Formularmodus. Schließen entfernt den Query-Parameter (`history.replaceState`), Zurück schließt den Dialog.
- **D-03:** Formularfelder: Titel (Pflicht), Beschreibung, Fälligkeit, Priorität (Dringend, Mittel, Niedrig mit Icon und Text), Zuweisung (Mehrfachauswahl Kontakte mit Avatar), Labels, Subtasks (hinzufügen, bearbeiten, abhaken, löschen), Anhänge.
- **D-04:** Desktop: Spalten nebeneinander. Mobile: Spalten horizontal wischbar mit `scroll-snap`, Spaltenkopf mit Anzahl.
- **D-05:** Karten zeigen Labels, Titel, gekürzte Beschreibung, Subtask-Fortschritt (x/y mit Balken), Avatare (max. 3 + „+n“), Prioritäts-Icon und Fälligkeits-Badge.
- **D-06:** Fälligkeits-Badge: „Überfällig“, „Heute“, „Bald“ (≤ 2 Tage), jeweils mit Icon und Text, nie nur Farbe. Datum per `Intl.DateTimeFormat` bzw. `RelativeTimeFormat`.
- **D-07:** Quick-Add: „+“ im Spaltenkopf öffnet ein Eingabefeld am Spaltenende. Enter legt einen Task (nur mit Titel) an, das Feld bleibt für den nächsten offen, Esc schließt. Das Anlegen wird angesagt (announcer).
- **D-08:** Die Kategorien des Originals (User Story, Technical Task) werden zu Standard-Labels: Feature, Bug, Technik, Design (i18n). Die Verwaltung folgt in Phase 6. Hier werden Labels nur zugewiesen.
- **D-09:** Nur Bilder (JPEG, PNG, WebP, GIF als Standbild). Neu kodieren per Canvas bzw. `createImageBitmap` und Export als WebP oder JPEG. Dadurch entfallen EXIF/GPS automatisch. Max. 2000 px Kantenlänge, Eingabe max. 5 MB pro Datei, max. 10 Bilder pro Task. Speicherung als Blob über das Repository.
- **D-10:** Anzeige als Thumbnails im Detail. Klick öffnet die Lightbox (`<dialog>`, Pfeiltasten, Esc) mit Download und Löschen. `URL.createObjectURL` aufräumen (`revokeObjectURL`).
- **D-11:** Löschen blendet sofort aus und zeigt einen Undo-Toast. Endgültig gelöscht wird erst, wenn der Toast schließt bzw. verfällt. Beim Verlassen der Seite wird sofort festgeschrieben.
- **D-12:** Archiv: „Archivieren“ für Tasks in der Erledigt-Spalte plus „Alle Erledigten archivieren“ im Spaltenmenü. Die Archiv-Ansicht (Dialog oder `/board?archive=1`) bietet Wiederherstellen und endgültiges Löschen.

### Claude's Discretion
- Exakte Kartengestaltung im Tiefsee-Stil, Ladezustände, Leerzustände je Spalte.
- Dateiaufteilung (z. B. `src/board/`, `src/task/`).
- Bildqualität bzw. Format-Wahl (WebP mit Fallback JPEG).

### Deferred Ideas (OUT OF SCOPE)
- Kommentare und Aktivitätsverlauf pro Task: nicht in v1.
- Nicht-Bild-Anhänge (PDF usw.): nicht in v1.
- Außerdem nicht Phase 4: Drag & Drop und Tastatur-Verschieben (Phase 5), Spalten-/Labelverwaltung, Filter, Command Palette (Phase 6).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| BRD-01 | Board mit 4 Standardspalten | `repo.columns.list()` (byOrder) + `repo.tasks.list({columnId})`; Spalten schon durch `seedDefaultColumns` vorhanden |
| BRD-02 | Karte mit Labels, Titel, Beschreibung, Fortschritt, Priorität, Fälligkeit, Avatare | Rein ableitbar aus Task-Record; Avatar-Modul `src/app/contacts/avatar.js` wiederverwenden |
| BRD-03 | Fälligkeits-Badge nicht nur Farbe | Reines Modul `due.js` (lokale Tagesgrenze), Icon+Text, Unit-testbar |
| BRD-07 | Quick-Add | `repo.tasks.create({title, columnId})`, Fokus bleibt, announce |
| BRD-08 | Leerzustand je Spalte | `li.empty` in `ul.cards` |
| BRD-09 | Kartendichte | `data-density` am `.board`, LocalStorage `join.density`, nur CSS |
| TSK-01 | Task anlegen mit allen Feldern | Dialog `?new=1`; Labelseed nötig (siehe Pitfall 1) |
| TSK-02 | Bilder, EXIF/GPS entfernt, Limit | `image-pipeline.js`: createImageBitmap → Canvas → Blob (neu kodiert) |
| TSK-03 | Detail, Subtasks abhaken, Lightbox + Download | Detailmodus, Lightbox-Dialog, `<a download>` auf Blob-URL |
| TSK-04 | Alle Felder bearbeiten | `repo.tasks.update(id, {version, ...})` mit Konflikt-Handling |
| TSK-05 | Löschen + Undo-Toast | `repo.tasks.delete` → Snapshot → `restoreDeleted`; deferred-commit-Variante siehe unten |
| TSK-06 | Archiv | Feld `archived` (Boolean) bereits im Schema; Archiv-Dialog |
| TSK-07 | Dialoge voll zugänglich | natives `showModal()`; `openDialog`-Helfer erweitern |
</phase_requirements>

## Summary

Die Datenschicht aus Phase 2 deckt fast alles ab: `tasks`, `attachments` (Blob-Store mit Index `byTask`), `labels`, `contacts`, optimistische Versionierung (`update(id, {version,...})`), `moveTask`, `delete` mit `DeleteSnapshot` und `restoreDeleted`, Änderungsereignisse (`Repository extends EventTarget`, `ChangeDetail{entity,op,id,remote}`) und das Feld `archived`. Es gibt **kein** `archivedAt`; der Archivierungszeitpunkt ist `updatedAt` des Tasks (Archivieren ist ein Update). Phase 4 ist daher überwiegend UI-Arbeit auf bestehenden Bausteinen (`h()`, `openDialog`, `toast`, `announce`, `form-errors`, `renderShell`, `bootPage`, Avatar-Modul, Menü) plus drei echte Neuentwicklungen: Bild-Pipeline, Task-Dialog mit URL-/History-Verwaltung und Deferred-Delete mit Undo.

Es gibt vier Stolpersteine in der bestehenden Codebasis, die der Plan explizit einplanen muss: (1) Registrierte Konten bekommen **keine Standard-Labels**, nur das Demo-Seed legt (andere) Labels an. (2) Das CSP (`tools/csp.mjs`, per Test in jede HTML-Datei gespiegelt) erlaubt `img-src 'self'` und blockiert damit `blob:`-Thumbnails. (3) `toast()` hat keinen `onClose`-Callback, und Toasts mit Aktion schließen nie automatisch, sodass „Festschreiben beim Schließen“ erst mit einer kleinen Erweiterung möglich ist. (4) Safari kodiert Canvas nicht zuverlässig als WebP und liefert stillschweigend PNG; `blob.type` muss geprüft werden.

**Primary recommendation:** Ein Modul-Baum `src/board/` (Rendering, Controller, reine Logik `due.js`, `progress.js`, `order.js`) und `src/task/` (Dialog-Controller, Formular, Bild-Pipeline, Lightbox, Archiv), alles DOM-freie Logik als reine Funktionen für `node:test`; Datenänderungen ausschließlich über das Repository und Re-Render per `repo`-Ereignis (granular pro Spalte), nie über lokalen Parallelzustand.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Board-/Kartenrendering | Browser (Vanilla-ES-Module) | — | Kein Server in v1; MPA-Seite `board.html` rendert aus IndexedDB |
| Persistenz Tasks/Anhänge | Browser Storage (IndexedDB via Repository) | — | Repository-Interface wird in v2 durch HTTP ersetzt, UI darf nur dieses nutzen |
| Bildverarbeitung (Re-Encode, EXIF-Entfernung) | Browser (createImageBitmap/Canvas) | — | Datenschutz: Bild verlässt nie das Gerät |
| Dialog-/Fokusverwaltung | Browser (natives `<dialog>`) | JS-Controller (History, Fokusrückgabe) | Native Fokusfalle/inert/Esc |
| Deep-Links `?task/?new/?archive` | Browser (History API) | — | MPA, kein Router |
| Fälligkeits-/Fortschrittslogik | reine JS-Module (DOM-frei) | — | Unit-testbar ohne Browser |
| CSP/Headers | Dev-Server `scripts/serve.mjs` + `<meta>` aus `tools/csp.mjs` | späteres Hosting | `blob:` für img-src |

## Standard Stack

Keine neuen Laufzeit- oder Dev-Abhängigkeiten. Alles ist native Plattform plus vorhandene Projektmodule. [VERIFIED: Codebasis `package.json`, `src/`]

### Core (vorhanden, wiederverwenden)
| Baustein | Pfad | Zweck |
|----------|------|-------|
| Repository | `src/data/repository.js`, `openRepository` in `src/data/index.js` | `tasks/columns/labels/contacts/attachments` mit `list/get/create/update/delete/restoreDeleted/restore`, `moveTask`, `meta`, Ereignisse |
| DOM-Helfer | `src/ui/dom.js` (`h`, `icon`, `$`, `$$`) | Rendering per `textContent`, keine HTML-Strings |
| Dialog | `src/ui/dialog.js` (`openDialog`, `initDialogs`) | `showModal()` + Fokusrückgabe an Trigger |
| Toast / Announcer | `src/ui/toast.js`, `src/ui/announcer.js` | Undo-Toast, polite Ansagen |
| Formulare | `src/ui/form-errors.js` | `validate`, `showErrors`, Fehlerzusammenfassung |
| Menü | `src/ui/menu.js` | Spaltenmenü (Popover) |
| Boot | `src/app/boot-page.js` (`bootPage`), `src/app/shell.js` | Guard, Shell, i18n |
| i18n | `src/app/i18n.js` (`t`, `plural`, `fmtDate`, `getLocale`) | Schlüsselparität per Test |
| Avatare | `src/app/contacts/avatar.js` | Initialen/Farbe |
| Muster Undo | `src/app/contacts/actions.js` (`undoDelete`), `controller.js` | Vorbild für Delete-Snapshot |

### Neue Module (Vorschlag)
| Modul | Inhalt |
|-------|--------|
| `src/board/due.js` | `dueStatus(dueDate, now)` → `overdue/today/soon/later/none` (rein) |
| `src/board/progress.js` | `subtaskProgress(task)` → `{done,total}` |
| `src/board/render.js` | `renderColumn`, `renderCard` (nur `h()`) |
| `src/board/controller.js` | Laden, Re-Render bei `repo`-Ereignissen, Quick-Add, Dichte |
| `src/task/dialog.js` | Modi view/edit/create, History, Dirty-Check |
| `src/task/form.js` | Formular lesen/validieren, Subtask-Editor |
| `src/task/image-pipeline.js` | Typ-Sniffing, Re-Encode, Limits |
| `src/task/lightbox.js`, `src/task/archive.js` | Lightbox, Archiv-Dialog |
| `src/task/delete-queue.js` | Deferred Delete + Undo (rein, Repository-injiziert, testbar) |
| `src/app/default-labels.js` | `ensureDefaultLabels(repo, names)` |
| `src/pages/board.js` | Einstieg wie `src/pages/contacts.js` |

### Alternatives Considered
| Statt | Alternative | Tradeoff |
|-------|-------------|----------|
| Eigene Bild-Pipeline | Bibliothek (browser-image-compression o. Ä.) | Verletzt Null-Abhängigkeits-Regel; 60 Zeilen reichen |
| Eigener EXIF-Parser | Re-Encode über Canvas | Re-Encode entfernt EXIF/GPS/ICC zuverlässig ohne Parser |

**Package Legitimacy Audit:** Es werden keine externen Pakete installiert. Entfällt (slopcheck nicht nötig). **Packages removed / flagged:** none.

## Architecture Patterns

### System Architecture Diagram

```
board.html (MPA, CSP aus tools/csp.mjs)
   │  bootPage({guard:'protected'}) → account, gateway
   ▼
pages/board.js ── openRepository(account.id) ── ensureDefaultLabels (einmalig, meta-Flag)
   │
   ▼
board/controller ──load──▶ repo.columns.list() + repo.tasks.list({columnId}) je Spalte
   │   ▲                  + repo.labels.list() + repo.contacts.list() (Lookup-Maps)
   │   └── repo 'change' (ChangeDetail, auch remote/andere Tabs) ──▶ gezieltes Re-Render
   ▼
render: section.column[data-column-id] > ul.cards[data-column-id] > li[data-task-id] > article.card-task
   │
   ├─ "+" ─▶ Quick-Add-Form ─▶ repo.tasks.create({title, columnId}) ─▶ announce
   ├─ Karten-Link ?task=id ─▶ task/dialog (view) ─▶ edit ─▶ form ─▶ repo.tasks.update(id,{version,…})
   │                                   │ Anhänge: File ─▶ image-pipeline ─▶ repo.attachments.create({taskId,name,blob})
   │                                   └ Thumbnails: URL.createObjectURL ─▶ Lightbox (revoke bei Wechsel/Schließen)
   ├─ Löschen ─▶ delete-queue: Karte ausblenden (UI-State) ─▶ Toast[Rückgängig]
   │               ├ Undo: UI-State zurück (nichts in DB passiert) 
   │               └ Close/neue Löschung/pagehide: repo.tasks.delete(id) festschreiben
   └─ Archiv ─▶ repo.tasks.update(id,{archived:true,version}) / Archiv-Dialog (?archive=1)
```

### Pattern 1: Deferred Delete statt sofort löschen + restoreDeleted
**Was:** D-11 verlangt „blendet sofort aus, endgültig erst beim Schließen des Toasts, bei neuer Löschaktion und `pagehide`“. Empfohlen: **Task bleibt bis zum Festschreiben in der DB**, die UI führt eine `pendingDeletes`-Menge (Set von IDs) und rendert diese Karten nicht. Undo = ID aus dem Set entfernen und neu rendern (keine DB-Operation, keine `restoreDeleted`-Fehlerfälle, Position bleibt exakt, Anhänge bleiben unberührt). Festschreiben = `repo.tasks.delete(id)` (kaskadiert Anhänge).
**Warum nicht `delete` + `restoreDeleted` sofort:** Funktioniert (Snapshot enthält Anhang-Blobs), aber (a) `restoreDeleted` kann `NOT_FOUND` werfen, wenn zwischenzeitlich ein Label oder Kontakt gelöscht wurde (`#prepare` prüft Referenzen), (b) bei Tab-Schließen ohne `pagehide`-Garantie wäre sofortiges Löschen die sicherere Variante für Datenschutz-Erwartung („gelöscht“ heißt gelöscht), (c) Blobs im Speicher halten. **Trade-off:** Crash/Tab-Kill zwischen Ausblenden und Festschreiben lässt den Task zurückkehren (harmlos, kein Datenverlust). `pagehide` kann Schreibzugriffe nicht garantieren: IDB-Transaktion beim `pagehide` anstoßen ist best effort. [ASSUMED] Entscheidung für Planer: Deferred-Variante empfohlen; Fallback bei Fehlschlag: Task erscheint beim nächsten Laden wieder.
**Wenn doch `delete`+`restoreDeleted` (Archiv „Endgültig löschen“ analog):** `restoreDeleted` fängt `NOT_FOUND` (Label/Kontakt weg) → Fallback: Snapshot-Record kopieren, `labelIds/assigneeIds` filtern auf noch existierende, über `repo.tasks.restore` bzw. erneut `restoreDeleted` mit bereinigtem Snapshot; Toast „Aufgabe wiederhergestellt, einige Zuweisungen entfielen.“ Wird nur gebraucht, wenn der Planer sich gegen Deferred entscheidet.
**Toast-Erweiterung (Pflicht):** `toast()` unterstützt `onClose` nicht und Toasts mit `actionLabel` haben bewusst keinen Timer (WCAG 2.2.1, Phase-1-Regel). Ergänzen: Option `onClose(reason: 'action'|'dismiss'|'replaced'|'evicted')`, aufgerufen aus `close()` und beim Entfernen durch `MAX_TOASTS`-Überlauf (Zeile mit `old.remove()` — dort ebenfalls `onClose`!). Sonst bleibt ein verdrängter Toast ohne Festschreiben. [VERIFIED: `src/ui/toast.js`]
**Single-Pending-Regel:** Neue Löschung committet die vorherige sofort (UI-SPEC). `delete-queue.js` hält genau einen Eintrag; `commitPending()` wird von `pagehide`, `visibilitychange→hidden` (zusätzlich, zuverlässiger auf Mobil) und Navigation aufgerufen.

### Pattern 2: Dialog-Deep-Link mit History
- Öffnen: `history.pushState({dlg:'task'}, '', '/board?task=<id>')`. Schließen **aus UI** (Button/Esc): `dialog.close()` im `close`-Event `history.replaceState(null,'', '/board')` (Query entfernt, wie D-02). Zurück-Taste: `popstate` → Dialog schließen, ohne weiteres `replaceState`. Achtung Doppelschließung: Flag `closingFromPopstate`.
- Esc löst `cancel`-Event aus: bei dirty `event.preventDefault()` und Dirty-Hinweis zeigen (UI-SPEC). `cancel` feuert in Chromium nur beim ersten Esc ohne vorherige User-Aktivierung zuverlässig; Fallback nicht nötig, da Hinweis ohnehin Button-gesteuert. [ASSUMED]
- Beim Seitenstart: `URLSearchParams` lesen; unbekannte `?task=`-ID → `repo.tasks.get` wirft `NotFoundError` → Toast `task.notFound`, `replaceState`. Ungültige UUID wirft ebenfalls `NotFoundError` (assertId). [VERIFIED: repository.js]
- `?new=1&column=<id>`: Spalte validieren (`columns.get`), sonst erste Spalte.
- Nav-Eintrag „Aufgabe hinzufügen“ auf Nicht-Board-Seiten: Link `/board?new=1`; auf Board abfangen (`click` → `pushState` + Dialog statt Navigation). Prüfen, wie `renderShell` den Eintrag heute erzeugt (Phase 3 liefert `nav.addTask`). [VERIFIED: `src/i18n/de.js` Z. 99]
- Dialog-Trigger/Fokusrückgabe: `openDialog(dialog, trigger)` merkt sich den Trigger; bei Löschen/Neuanlage ist der Trigger evtl. nicht mehr im DOM → eigene Fallback-Logik (nächste Karte, sonst Spalten-„+“) im Controller, `trigger.isConnected` wird bereits geprüft.
- **Wichtig:** `?task=` per Seitenlink ist ein normaler `<a href>`; Controller fängt Klick (ohne Modifier) ab, damit kein Seitenneuladen stattfindet, Ctrl/Cmd-Klick/Mittelklick bleibt nativ (öffnet Board mit Dialog per Deep-Link).

### Pattern 3: Rendering und Re-Render (INP)
- Initial: ein `DocumentFragment` je Spalte, `replaceChildren` einmal. Karten aus `h()` (kein `innerHTML`; die Repo-Lint-Regel `test/fixtures/bad-innerhtml.js` zeigt, dass `innerHTML` verboten ist). [VERIFIED: Dateiliste]
- Bei `repo`-Ereignissen: nur betroffene Spalte(n) neu rendern (Event liefert `entity/op/id`; bei `move` beide Spalten). Für Phase 4 genügt Spaltenneurendern; Keyed-Diff nicht nötig. Realistische Last: <= ca. 200 Karten; Neurender einer Spalte bleibt weit unter 50 ms. Bei sehr großen Spalten `content-visibility: auto` + `contain-intrinsic-size` auf `.card-task`/`li` (reines CSS, Baseline). [ASSUMED: Zahl]
- Lookup-Maps (`Map<id,Label>`, `Map<id,Contact>`) einmal pro Rendering bauen; Karten rendern ohne weitere Async-Aufrufe.
- Aktionen (Quick-Add) nicht auf Full-Reload warten: nach `create` ruft Controller `renderColumn(columnId)`; das eigene Ereignis (`remote:false`) nicht doppelt rendern (Dedupe per Flag oder idempotentes Rendering).
- `list({columnId})` liefert nach Index `byColumn` sortiert nach `[columnId, order]`; DOM-Reihenfolge = Rang, aber `archived`-Tasks **clientseitig filtern** (kein Index). Pending-Deletes ebenfalls filtern.
- Fokus nach Re-Render nicht verlieren: vor `replaceChildren` aktives Element merken (`data-task-id` / `data-quick-add`), danach per Selektor wiederherstellen.

### Pattern 4: DOM-Haken für Phase 5 (DnD)
`section.column[data-column-id]` > `h2#col-<id>`; `ul.cards[data-column-id]`; `li[data-task-id]` > `article.card-task`; `data-order` NICHT als Wahrheit duplizieren (Phase 5 nutzt `repo.moveTask({columnId,beforeId,afterId,version})`, dafür braucht `li` zusätzlich `data-version`). Empfehlung: `data-version` am `li` setzen (günstig, vermeidet Re-Fetch). Karten-Link `<a>` bleibt einziger Tab-Stopp; Phase 5 hängt Pointer-Events auf `li`/`article`. Leerzustand `li.empty` hat **kein** `data-task-id` (Phase 5 muss ihn als Drop-Ziel behandeln können, daher als Kind der `ul` belassen). Stretched-Link per `::after` fängt Pointer-Events: Phase 5 braucht `touch-action`-Entscheidung auf `article`; hier nichts vorwegnehmen, aber `-webkit-user-drag: none` nicht setzen. [ASSUMED]

### Pattern 5: Fälligkeit
`dueDate` ist ein String `YYYY-MM-DD` (Schema; Eingabe `<input type=date>`). **Niemals `new Date('YYYY-MM-DD')`** (UTC-Parsing → Off-by-one in Zeitzonen westlich/östlich); stattdessen `const [y,m,d] = s.split('-').map(Number); new Date(y, m-1, d)` (lokal) und Tagesdifferenz per `Math.round((due - todayStart)/86400000)` — DST-sicher durch `Math.round`. Status: `<0` overdue, `0` today, `1..2` soon, sonst later. Anzeige: `Intl.DateTimeFormat(locale, {day:'2-digit',month:'short'})`; relative Angabe im Detail über `Intl.RelativeTimeFormat(locale,{numeric:'auto'})`. `now` injizierbar für Tests. Erledigt-Spalte (`column.isDone`): Fälligkeit nicht als überfällig hervorheben (Empfehlung: Status `later`-Darstellung neutral, weil erledigt) [ASSUMED, Planer bestätigt].

### Pattern 6: Fortschritts-Balken ohne Inline-Style
`<progress value max>` ist nativ, Breite kommt vom Browser; Verlaufsfüllung per `progress::-webkit-progress-value` und `::-moz-progress-bar` stylen (beide Selektoren in getrennten Regeln, sonst verwirft der Browser die ganze Regel). Track mit `::-webkit-progress-bar`. `forced-colors`: Systemfarben. Kein `style=`-Attribut nötig. [CITED: developer.mozilla.org/en-US/docs/Web/HTML/Element/progress]

### Pattern 7: Bild-Pipeline
```js
// Quelle: MDN createImageBitmap / OffscreenCanvas.convertToBlob; Verhalten Safari siehe Pitfall 4
export async function processImage(file, { maxEdge = 2000, quality = 0.85 } = {}) {
  if (file.size > LIMITS.attachmentBytes) throw new ImageError('too_large');
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const kind = sniff(head); // 'jpeg'|'png'|'webp'|'gif'|null — Magic Bytes, nicht file.type/Endung
  if (!kind) throw new ImageError('type');
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { throw new ImageError('decode'); }
  const scale = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale));
  const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  let blob = await toBlob(canvas, 'image/webp', quality);
  if (!blob || blob.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', quality); // Safari-Fallback
  if (!blob || !['image/webp', 'image/jpeg'].includes(blob.type)) throw new ImageError('encode');
  return { blob, width: w, height: h, name: renameExt(file.name, blob.type) };
}
```
- **Transparenz:** PNG mit Alpha → JPEG-Fallback wird schwarz. Vor `drawImage` bei JPEG-Zielformat Hintergrund mit `--surface`-fremder neutraler Farbe füllen (`ctx.fillStyle='#fff'` wäre ein Hex-Literal im JS; Hex-Verbot gilt laut UI-SPEC für CSS/Tokens, dennoch `'white'` verwenden). Pragmatisch: erst WebP versuchen (erhält Alpha), JPEG nur bei Fallback mit weißem Untergrund.
- **GIF:** `createImageBitmap(gifFile)` liefert den ersten Frame (Standbild); Hinweis „Standbild“ in der Ergebniszeile, wenn Typ GIF. Animierte GIFs lassen sich nicht zuverlässig erkennen; Hinweis immer bei GIF anzeigen.
- **EXIF-Orientierung:** `imageOrientation: 'from-image'` ist heute Standardverhalten moderner Browser, explizit setzen schadet nicht. Re-Encode verwirft EXIF/GPS/ICC/XMP komplett, weil nur Pixel in den Canvas gelangen.
- **Decompression-Bomb:** 5 MB-Datei kann 20000x20000 px dekodieren. Vorab Header-Dimensionen lesen (PNG IHDR Byte 16-23, JPEG SOF-Scan, WebP VP8/VP8L/VP8X, GIF Byte 6-9) und ablehnen, wenn `w*h > 50e6` (Empfehlung) bzw. `createImageBitmap` mit `resizeWidth/resizeHeight` (Dekodierung direkt skaliert, spart Speicher) nutzen. Einfacher: erst `createImageBitmap(file)`, bei Erfolg `width*height` prüfen und `close()`; der Dekodierfehler wird abgefangen. [ASSUMED: Grenze 50 MP]
- **Sequenziell verarbeiten** (nicht `Promise.all`), damit nicht 10 große Bitmaps gleichzeitig im RAM liegen. Pro Datei `aria-busy`-Statuszeile.
- **Limits:** 10 Bilder/Task zählt Bestand (`attachments.list({taskId})`) + neue + noch ungespeicherte Pending-Bilder im Formular. `LIMITS.attachmentBytes` (5 MB) gilt im Schema für den **gespeicherten** Blob; Eingabegrenze 5 MB gilt für die Rohdatei (D-09). Das Schema kennt aber **kein** Limit "10 pro Task" und keine Kantenlänge: im Controller erzwingen, optional später im Repository (nicht Phase 4).
- **Persistenz erst beim Speichern:** Neue Bilder im Formular halten (Blob im Speicher) und beim Speichern des Tasks `attachments.create` aufrufen; beim Anlegen zuerst `tasks.create`, dann Anhänge mit der neuen Task-ID (zwei Transaktionen; bei Fehler Task behalten, Fehlerliste zeigen). Entfernen bestehender Bilder im Bearbeitenmodus ebenfalls erst beim Speichern (`attachments.delete`), konsistent mit Dirty-Konzept. Lightbox-„Bild löschen“ im Edit-Modus wirkt auf dieselbe Pending-Menge.
- `repo.attachments.create` verlangt `taskId, name, blob`; `type`/`size` leitet das Schema aus dem Blob ab (Typedef führt sie). Erlaubte Typen im Schema: png, jpeg, webp, gif; Output ist webp/jpeg, passt. [VERIFIED: schema.js Z. 11, 262]

### Pattern 8: Object-URL-Lebenszyklus
Zentraler `ObjectUrlScope` (Klasse mit `create(blob)`, `revoke(url)`, `revokeAll()`); ein Scope pro Dialog-Öffnung. `revokeAll()` bei Dialog-`close`, bei Lightbox-Bildwechsel (nur das alte), beim Entfernen eines Thumbnails. Download-Link nutzt dieselbe URL (nicht eigene erzeugen). Testbar mit gefälschtem `URL.createObjectURL`: Zähler erzeugt == widerrufen (Akzeptanzkriterium 8). Thumbnails von Karten: Phase 4 zeigt auf Karten **keine** Bilder (nicht in D-05), daher entstehen Object-URLs nur im Dialog.

### Pattern 9: Subtasks
Subtasks sind im Task-Record eingebettet (`{id,title,done}`, max. 50 im Schema, UI-SPEC begrenzt auf 20). Im Detailmodus speichert Abhaken sofort `tasks.update(id,{version, subtasks})` (optimistisch, bei `ConflictError` neu laden und erneut anwenden: nur den Toggle auf frischem Record wiederholen, nicht blind überschreiben). IDs beim Anlegen im Client per `crypto.randomUUID()` vergeben (Schema akzeptiert fehlende IDs und erzeugt sie).

### Pattern 10: Quick-Add
`form.quick-add` mit sichtbarem Label (Phase-3-Feldkomponente). Enter → `submit`-Event (nicht keydown-Hack). Nach Erfolg: Feld leeren, Fokus bleibt (`input.focus()` nach Re-Render, da `replaceChildren` die Spalte neu aufbaut: **Form außerhalb** des neu gerenderten `ul` halten, z. B. Geschwisterelement, sonst geht der Fokus verloren). Genau eines offen: Controller schließt das vorherige. Neue Karte `scrollIntoView({block:'nearest'})`. Doppel-Enter schnell hintereinander: Eingabe sperren (`aria-busy`) bis `create` fertig, sonst Duplikate.

### Pattern 11: Standard-Labels (D-08)
`ensureDefaultLabels(repo, names)`: `repo.meta.get('labelsSeeded')`; wenn absent und `labels.list()` leer → vier Labels (`Feature`, `Bug`, `Technik`, `Design`, feste Farben aus `LABEL_COLORS`) anlegen, `meta.set('labelsSeeded', true)`. Namen werden in der **aktuellen** Sprache gespeichert (i18n-Keys `label.default.*`) und danach vom Nutzer pflegbar (Phase 6). Aufruf im Board-Boot und im „Aufgabe anlegen“-Pfad (auch wenn Nutzer zuerst über `?new=1` auf anderer Seite startet: Der Dialog läuft nur auf `/board`, dort ist Boot garantiert). Gäste: Demo-Seed legt bereits 5 eigene Labels an (Design, Entwicklung, Marketing, Organisation, Dringend) → `meta.labelsSeeded` im Demo-Seed setzen **oder** `labels.list()`-nicht-leer-Check (Letzteres reicht, robust). Abweichung vom Wortlaut D-08 für Demo ist akzeptabel (Demo-Daten sind Beispielinhalt). Race zwischen zwei Tabs: doppelte Labels möglich; Mitigation: Check-und-Anlegen idempotent über `repo.seedLabels` analog `seedColumns` (Tx) — bevorzugt, kleine Repository-Ergänzung statt Meta-Race. [ASSUMED: Aufwand klein]

### Anti-Patterns to Avoid
- `innerHTML`/Template-Strings mit Nutzertext (Lint/Test verbietet es; XSS).
- `new Date('YYYY-MM-DD')` für lokale Tageslogik.
- Task-Zustand doppelt im UI halten (Wahrheit ist das Repository + Ereignisse).
- Inline-`style`-Attribute (CSP `style-src 'self'` blockiert sie; `el.style.setProperty` per JS ist unter CSP-Level-3 erlaubt, aber UI-SPEC verbietet Inline-Styles; Ausnahme bestehend: `--toast-stack-h` per `style.setProperty`).
- Quick-Add-Form im neu gerenderten Listen-Container.
- `Promise.all` über viele Bildverarbeitungen.
- Esc im verschachtelten Lightbox-Dialog schließt beide Dialoge: nativ schließt Esc nur den obersten Dialog; Task-Dialog-`cancel` darf bei offener Lightbox nicht reagieren (Event-Ziel prüfen: `event.target === taskDialog`).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Modale Fokusfalle, Esc, inert | Eigene Falle | `<dialog>.showModal()` | Nativ, WCAG-konform |
| Fortschrittsbalken | div mit Breiten-Style | `<progress>` | A11y-Semantik, kein Inline-Style |
| Datumsformatierung | Eigene Monatsnamen | `Intl.DateTimeFormat`, `Intl.RelativeTimeFormat` | Locale-korrekt |
| Plural | Eigene Regeln | vorhandenes `plural()` (`Intl.PluralRules`) | Paritätstest existiert |
| EXIF-Entfernung | EXIF-Parser/-Stripper | Canvas-Re-Encode | Entfernt alle Metadaten, kein Parserrisiko |
| Reihenfolge/Rang | Eigene Order-Logik | `fractional-index.js` / `moveTask` | Phase 2, getestet |
| Undo einer Kaskade | Eigene Snapshot-Logik | `DeleteSnapshot` + `restoreDeleted` (nur falls nötig) | Phase 2, atomar |
| Toast/Announcer/Menü | Neue Komponenten | `src/ui/*` | Vorhanden, getestet |
| Formularfehler | Eigene Fehlerzusammenfassung | `src/ui/form-errors.js` | Muster aus Phase 3 |

## Common Pitfalls

### Pitfall 1: Keine Labels in echten Konten
Nur das Demo-Seed legt Labels an; `local-gateway.js` seedet nur Spalten und Self-Kontakt. Ohne `ensureDefaultLabels` ist das Label-Fieldset leer (TSK-01 unerfüllbar). Warnsignal: leeres Fieldset in neuem Konto. Plan-Task + Unit-Test.

### Pitfall 2: CSP blockiert `blob:`-Bilder
Aktuelles CSP: `img-src 'self'`. Thumbnails/Lightbox aus `URL.createObjectURL` werden still blockiert (leere Bilder, CSP-Verstoß in Konsole). Änderung zentral in `tools/csp.mjs` (`CSP`/`CSP_META`) → `img-src 'self' blob:`; **alle** `*.html` müssen das identische Meta tragen (`test/unit/csp.test.mjs` erzwingt Gleichheit mit `CSP_META`), also Skript-/Sed-Update über alle HTML-Dateien, und `serve.mjs`-Header prüfen (grep fand keine CSP-Header dort; `CSP` ohne Meta-Restriktionen wird evtl. in `tools/`/`serve.mjs` importiert — vor Änderung `grep -rn CSP scripts tools` ausführen). Kein `data:` hinzufügen. `<a download href="blob:…">`: Navigation zu blob unterliegt nicht `img-src`; `default-src 'self'` gilt nicht für Download-Navigation, aber in E2E (Chromium) verifizieren. [ASSUMED] Network-Test (`network.spec.js`, „keine Drittanbieter-Requests“) muss `blob:` als lokal erlauben.

### Pitfall 3: Toast ohne `onClose`
Siehe Pattern 1. Außerdem verdrängt `MAX_TOASTS=3` älteste Toasts per `remove()` ohne Callback → Pending-Delete bliebe offen. Lösung: Callback in `close()` und im Verdrängungspfad, `delete-queue` rein über `onClose` steuern + `commitPending()` bei neuer Aktion.

### Pitfall 4: Safari/WebKit: Canvas-WebP-Export
Safari liefert beim Export `image/webp` häufig ein PNG (Fallback, kein Fehler); `OffscreenCanvas.convertToBlob` WebP laut caniuse in iOS Safari bis 26.4 nicht unterstützt. [CITED: bugs.webkit.org/show_bug.cgi?id=226950; developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob; caniuse mdn-api_offscreencanvas_converttoblob_option_type_parameter_webp] **Immer `blob.type` prüfen**, bei Abweichung JPEG erzeugen (siehe Code). `OffscreenCanvas` Existenz per Feature-Detect, sonst `<canvas>` (nur Hauptthread). Das Playwright-WebKit-Testergebnis ist **nicht** Safari-genau (Phase-2-Befund: echte Safari-Prüfung nur manuell, MORNING-CHECKS). E2E-Bildtest daher: Assertion „Typ ist webp ODER jpeg, nie png/gif“, nicht „ist webp“.

### Pitfall 5: WebKit-in-Playwright und Blobs
Phase-2-Verifikation: Blob-Persistenz in WebKit-Playwright läuft (107 bestanden), bleibt aber nicht als echtes Safari belegt. Für Phase 4: Anhänge-E2E in Chromium + Firefox verbindlich, WebKit best effort (kein Gate). Bekannt außerdem: IndexedDB-Blob-Reads in Safari können nach Re-Open mit „File“-Objekten statt reinen Blobs antworten; `blob.type` bleibt erhalten. [ASSUMED]

### Pitfall 6: Dialog `close`-Reihenfolge und Fokus
`openDialog` registriert `close` → `trigger.focus()` nur einmal pro Dialog (WeakSet `bound`), Trigger-Map wird bei jedem `openDialog` überschrieben. Für den **einen wiederverwendeten** Task-Dialog funktioniert das, aber wenn die Karte weg ist (gelöscht/neu gerendert → `isConnected` false), landet der Fokus auf `body`. Controller muss nach Close explizit Fokus setzen (nächste Karte/Spalten-„+“). Außerdem: Re-Render einer Spalte während Dialog offen ersetzt den Trigger → `trigger` über Selektor `[data-task-id=…] a` nachschlagen, nicht Elementreferenz halten.

### Pitfall 7: Optimistic-Locking-Konflikte
`update` wirft `ConflictError` bei Versionsabweichung (anderer Tab). UI: bei Konflikt im Formular Toast + Dialog bleibt offen; Detailmodus: Task neu laden. Nie blind `version` überspringen. `archive` auf mehreren Tasks („Alle Erledigten archivieren“) einzeln `update` mit eigener Version; für Atomarität/Undo fehlt eine Batch-API → Undo per Einzel-`update(archived:false)` mit neuer Version (frisch lesen). Teilfehler (einzelner Conflict) einsammeln und im Toast zählen.

### Pitfall 8: Archiv-Datum und Reihenfolge
Kein `archivedAt`-Feld. „Neueste Archivierung zuerst“ = Sortierung nach `updatedAt` absteigend; nachträgliche Bearbeitung ist im Archiv nicht möglich (Zeilen nicht öffnbar), daher stabil. Wiederherstellen: `update(archived:false)` setzt Task zurück in **seine** Spalte (Erledigt, `columnId` bleibt) mit altem `order` → liegt wieder an alter Position, nicht „Ende“ wie UI-SPEC sagt. Entscheidung: nach `update` zusätzlich `moveTask(id,{columnId:doneId, afterId:lastId, version})` ans Ende, wie UI-SPEC. Wenn der Task nie die Erledigt-Spalte verlassen hat, genügt Rang-Verschiebung ans Ende (1 Zusatzaufruf). Archivierte Tasks zählen **nicht** in Spaltenanzahl.

### Pitfall 9: `<input type=date>` und leere Werte
Leerer Wert → `''`, Schema erwartet `null` oder `YYYY-MM-DD`. In Form-Mapping `value || null`. Vergangene Daten erlaubt. Browser-Locale-Anzeige des Date-Inputs ist nicht steuerbar (folgt Systemsprache); akzeptiert.

### Pitfall 10: Labels/Kontakte gelöscht während Dialog offen
Wenn Label/Kontakt gelöscht wurde, entfernt `delete` es kaskadierend aus Tasks; Formular zeigt alte Auswahl → `update` wirft `NOT_FOUND` für die Referenz. Beim Speichern `NotFoundError` abfangen: Auswahl gegen aktuelle Listen filtern, einmal wiederholen.

### Pitfall 11: Datenhygiene
Beschreibung/Titel nur `textContent`; `white-space: pre-wrap` per CSS. Dateinamen (Anhang) können Bidi-/Steuerzeichen enthalten: vor Speichern auf `LIMITS.attachmentName` (200) kürzen und Steuerzeichen (`\p{Cc}`, `\u202A-\u202E`, `\u2066-\u2069`) entfernen; `alt` = bereinigter Name.

### Pitfall 12: Scroll-Snap und Fokus (2.4.11)
Spalten mit `scroll-snap-type: x mandatory` plus fokussierte Elemente: `scroll-padding-inline: 16px` und `scroll-margin` setzen; bei Tab in eine Karte der nächsten Spalte scrollt der Browser horizontal (`:focus-visible` bleibt sichtbar). Bottom-Nav/Toast-Stack verdecken Fokus: `scroll-padding-block-end: var(--toast-stack-h)` plus Bottom-Nav-Höhe.

## Code Examples

### Dirty-Check ohne Bibliothek
```js
// Snapshot beim Öffnen als JSON des normalisierten Formularzustands, Vergleich beim Schließen
const snapshot = JSON.stringify(readForm(form));
const isDirty = () => JSON.stringify(readForm(form)) !== snapshot || pendingFiles.length > 0 || removedAttachmentIds.size > 0;
```

### Deferred-Delete-Queue (testbar, ohne DOM)
```js
// Quelle: eigener Entwurf nach D-11
export function createDeleteQueue(repo) {
  let pending = null; // { id, version }
  const hidden = new Set();
  return {
    isHidden: (id) => hidden.has(id),
    async schedule(task, notify) {            // notify(reason) → Re-Render
      await this.commit();                    // vorherige festschreiben
      pending = { id: task.id, version: task.version };
      hidden.add(task.id); notify();
    },
    undo() { if (!pending) return; hidden.delete(pending.id); pending = null; },
    async commit() {
      if (!pending) return;
      const { id, version } = pending; pending = null;
      try { await repo.tasks.delete(id, { version }); } catch (e) { if (e.code !== 'NOT_FOUND') throw e; }
      hidden.delete(id);
    },
  };
}
// pagehide / visibilitychange(hidden) → queue.commit() (best effort)
```

### Dialog mit History
```js
function openTask(id, trigger) {
  history.pushState({ dlg: 'task', id }, '', `/board?task=${encodeURIComponent(id)}`);
  openDialog(dlg, trigger);
}
dlg.addEventListener('close', () => {
  if (!fromPopstate) history.replaceState(null, '', location.pathname);
  fromPopstate = false;
});
addEventListener('popstate', () => { if (dlg.open) { fromPopstate = true; dlg.close(); } else syncFromUrl(); });
```
Hinweis: `replaceState` beim Schließen belässt den `pushState`-Eintrag im Verlauf (Zurück führt zu `/board?task=…`-Eintrag, der denselben Stand ohne Parameter überschrieben hat). Alternative (sauberer): beim UI-Schließen `history.back()`, wenn der Dialog per `pushState` geöffnet wurde (Flag `pushedByUs`), sonst `replaceState`. D-02 sagt `replaceState`; Empfehlung: `history.back()`-Variante dokumentieren und nur bei direktem Deep-Link-Start `replaceState` nutzen, damit kein toter Verlaufseintrag entsteht. [ASSUMED] Entscheidung Planer (Standard: wie D-02 `replaceState`, einfacher).

### Fälligkeit
```js
export function dueStatus(dueDate, now = new Date()) {
  if (!dueDate) return 'none';
  const [y, m, d] = dueDate.split('-').map(Number);
  const due = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((due - today) / 86400000);
  return days < 0 ? 'overdue' : days === 0 ? 'today' : days <= 2 ? 'soon' : 'later';
}
```

## State of the Art

| Alt | Aktuell | Wirkung |
|-----|---------|---------|
| Eigene Fokusfalle/Modal-Skripte | `<dialog>.showModal()` + `inert` | Baseline, keine Library |
| `<progress>` mit Prefix-Hacks | `::-webkit-progress-value` + `::-moz-progress-bar` | beide Regeln nötig |
| `canvas.toDataURL` + base64 | `convertToBlob`/`toBlob` + IndexedDB-Blob | -33 % Platz |
| Mehrfache `touchstart`-Hacks | Pointer Events (Phase 5) | nicht Phase 4 |

**Deprecated:** base64-Anhänge in LocalStorage (nicht verwenden).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Deferred-Delete (Task bleibt bis Commit in DB) ist gegenüber sofortigem `delete`+`restoreDeleted` vorzuziehen | Pattern 1 | Gering; Fallback beschrieben. Nutzer könnte „sofort gelöscht“ erwarten; D-11 deckt Deferred ab |
| A2 | `pagehide`-Commit ist best effort | Pattern 1 | Task erscheint nach Neuladen wieder |
| A3 | Esc/`cancel` bei dirty abfangen funktioniert zuverlässig | Pattern 2 | Dirty-Hinweis erscheint evtl. nicht; Fallback: Schließen-Button |
| A4 | `content-visibility` ab ca. 200 Karten nötig | Pattern 3 | Nur Optimierung |
| A5 | Dekodier-Limit 50 MP | Pattern 7 | Speicherspitzen auf Mobil |
| A6 | `<a download>` auf Blob-URL unter CSP funktioniert | Pitfall 2 | Download braucht Alternative (`fetch(blob:)` scheitert an `connect-src`) |
| A7 | Fälligkeit in Erledigt-Spalte nicht als überfällig zeigen | Pattern 5 | UX-Entscheidung |
| A8 | `repo.seedLabels`-Transaktion statt Meta-Race | Pattern 11 | Doppelte Labels bei Tabs |
| A9 | Archiv-Wiederherstellen ans Spaltenende per `moveTask` | Pitfall 8 | Position ändert sich evtl. unerwartet |
| A10 | Verlauf: `replaceState` genügt statt `history.back()` | Code Examples | Toter Verlaufseintrag |

## Open Questions (RESOLVED)

1. **Wie wird Undo realisiert?** — RESOLVED: Deferred-Delete mit UI-seitig ausgeblendetem Task (Pattern 1); `restoreDeleted` nur als Fallback-Pfad. Toast um `onClose` erweitern.
2. **Wo kommen Standard-Labels her?** — RESOLVED: `ensureDefaultLabels` beim Board-Boot, idempotent (Labels leer → Feature/Bug/Technik/Design in aktueller Sprache); Demo behält eigene Labels.
3. **Archivierungsdatum ohne Feld?** — RESOLVED: `updatedAt` des Tasks; kein Schema-Change.
4. **CSP für `blob:`?** — RESOLVED: `img-src 'self' blob:` zentral in `tools/csp.mjs`, alle HTML-Dateien (Test erzwingt Gleichheit).
5. **WebP in Safari?** — RESOLVED: `blob.type` prüfen, JPEG-Fallback; WebKit-Playwright kein Gate, echte Safari-Prüfung manuell (MORNING-CHECKS ergänzen).
6. **Limit 10 Bilder/Task im Schema?** — RESOLVED: nur im Controller erzwingen (Schema bleibt unverändert).
7. **Dateiaufteilung?** — RESOLVED: `src/board/`, `src/task/`, `src/pages/board.js`, `board.html` bekommt Board-Markup.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | Unit-Tests, `serve.mjs` | ✓ (Projekt läuft) | 26.x lokal laut CLAUDE.md | — |
| Playwright + Browser | E2E | ✓ (vorhandene Specs, Phase 2/3 liefen in Edge/Firefox/WebKit) | 1.x | `ALL_BROWSERS=1` für alle Engines |
| Test-Bildfixtures | EXIF-Test | ✗ (keine Fixtures vorhanden) | — | Fixture-JPEG mit EXIF/GPS per Test-Skript im Node-Test **als Byte-Array erzeugen** (APP1-Segment einfügen), keine Binärdatei einchecken nötig |

Keine externen Dienste. **Missing with fallback:** EXIF-Fixture (Bytes im Test konstruieren, ca. 40 Zeilen).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Unit | `node:test` + `node:assert`, Dateien `test/unit/*.test.mjs` (`npm run test:unit`) |
| E2E | Playwright (`playwright.config.js`), Specs `test/e2e/*.spec.js`, Server `scripts/serve.mjs` |
| Gate | `npm run test:fast` (lint, contrast, deps, unit); `npm test` voll |
| A11y | axe über `test/e2e/a11y.spec.js` (Muster erweitern), Kontrast-Manifest `tools/contrast-pairs.mjs` |

### Phase Requirements → Test Map
| Req | Verhalten | Typ | Befehl | Datei |
|-----|-----------|-----|--------|-------|
| BRD-03 | `dueStatus` Grenzfälle (Mitternacht, DST, ±1/2/3 Tage) | unit | `node --test test/unit/due.test.mjs` | ❌ Wave 0 |
| BRD-02 | `subtaskProgress`, Avatar-Überlauf (max 3, +n), Beschreibungskürzung | unit | `node --test test/unit/board-render-logic.test.mjs` | ❌ Wave 0 |
| BRD-01/08 | 4 Spalten, Leerzustand, Struktur `ul.cards[data-column-id]>li[data-task-id]` | e2e | `npx playwright test test/e2e/board.spec.js` | ❌ Wave 0 |
| BRD-07 | Quick-Add mehrfach, leerer Titel Fehler, Ansage | e2e | `... board.spec.js -g quick` | ❌ Wave 0 |
| BRD-09 | Dichte-Umschalter, Persistenz `join.density` | e2e | `... -g density` | ❌ Wave 0 |
| TSK-01/04 | Anlegen/Bearbeiten alle Felder, Validierung, Dirty-Hinweis | e2e | `npx playwright test test/e2e/task-dialog.spec.js` | ❌ Wave 0 |
| TSK-02 | EXIF/GPS entfernt, max 2000 px, Limits, Fehlerarten | unit (reine Teile: sniff, Limits, Dateiname) + e2e (Re-Encode im Browser) | `node --test test/unit/image-pipeline.test.mjs`; `npx playwright test test/e2e/attachments.spec.js` | ❌ Wave 0 |
| TSK-03 | Detail, Subtask abhaken, Lightbox (Pfeile, Esc, Fokusrückgabe), Download | e2e | `... task-dialog.spec.js -g lightbox` | ❌ Wave 0 |
| TSK-05 | Delete-Queue: Undo, Commit bei neuer Löschung, `pagehide`; Toast-`onClose` | unit (`createDeleteQueue` + MemoryRepository) + e2e | `node --test test/unit/delete-queue.test.mjs` | ❌ Wave 0 |
| TSK-06 | Archivieren/Wiederherstellen/endgültig löschen, „Alle Erledigten“ | unit (Memory) + e2e | `node --test test/unit/archive.test.mjs` | ❌ Wave 0 |
| TSK-07 | Fokusfalle, Esc, inert, Fokusrückgabe, Deep-Link/Zurück | e2e | `npx playwright test test/e2e/task-dialog.spec.js -g focus` | ❌ Wave 0 |
| D-08 | `ensureDefaultLabels` idempotent, Demo nicht doppelt | unit | `node --test test/unit/default-labels.test.mjs` | ❌ Wave 0 |
| Allgemein | i18n-Parität (neue Keys), CSP-Meta, Icons-Sicherheit (8 neue), keine Inline-Styles/Hex, Kontrastpaare | unit/e2e | vorhandene `i18n.test`, `csp.test`, `svg-safety.test`, `css-rules.test`, `npm run contrast` | ✅ vorhanden, erweitern |
| a11y | axe auf Board (Standard, Quick-Add, kompakt, leer), Dialoge (anlegen, Detail, bearbeiten, Dirty), Lightbox, Archiv, Hell/Dunkel, DE/EN, 320/1280 | e2e | `npx playwright test test/e2e/a11y.spec.js` | ✅ erweitern |

Hinweis: Reine Logik (Due, Progress, Delete-Queue, Image-Sniffing/-Limits, Default-Labels, URL-Parsing `parseBoardUrl(search)`) bewusst DOM-frei halten, damit `node:test` (kein jsdom) sie abdeckt. Re-Encode (`createImageBitmap`/Canvas) nur im Browser-E2E testbar; E2E erzeugt das Testbild per Canvas im Browser (`page.evaluate`), setzt Exif per eingebettetem APP1-Byte-Segment und prüft anschließend im gespeicherten Blob (`arrayBuffer`) auf Abwesenheit von `Exif`-Marker (`0x45786966`) und GPS-Tag.

### Sampling Rate
- **Pro Task-Commit:** `npm run test:unit` (schnell) plus gezielte Datei
- **Pro Wave:** `npm run test:fast` + betroffene E2E-Specs in Chromium
- **Phase-Gate:** `npm test`; zusätzlich `ALL_BROWSERS=1` einmalig (Firefox, WebKit best effort für Anhänge)

### Wave 0 Gaps
- [ ] `test/unit/due.test.mjs`, `board-render-logic.test.mjs`, `delete-queue.test.mjs`, `archive.test.mjs`, `default-labels.test.mjs`, `image-pipeline.test.mjs` (+ Byte-Fixture-Helfer `test/fixtures/make-jpeg-exif.mjs`)
- [ ] `test/e2e/board.spec.js`, `task-dialog.spec.js`, `attachments.spec.js`; Helfer in `test/e2e/helpers.js` (Gast-Login, Seed)
- [ ] Erweiterung `tools/contrast-pairs.mjs` um neue Paare (Prioritäts-/Fälligkeits-Badges auf Tint, Spalte, Karte, Progress)
- [ ] Erweiterung `test/unit/svg-safety.test.mjs`-Abdeckung für 8 neue Icons via `scripts/build-icons.mjs`

## Security Domain

Security enforcement aktiv (nicht deaktiviert). Reine Client-Anwendung, lokale Daten, kein Netzwerk. ASVS Level 1.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | Nein (Phase 3, lokale Simulation) | unverändert |
| V3 Session Management | Nein | unverändert |
| V4 Access Control | Gering: Konto-DB-Isolierung `join-<accountId>` | `openRepository(account.id)`; Deep-Link-IDs nur gegen eigenes Repository auflösen |
| V5 Input Validation | Ja | Repository-Schema (`normalizeCreate/Patch`, Längenlimits); Anhang: Magic-Byte-Sniffing, Größen-/Pixel-/Anzahl-Limits; URL-Parameter nur als UUID-geprüfte Lookups |
| V6 Cryptography | Nein | — |
| V7/V8 Fehler & Daten | Ja | Fehlertexte ohne Interna; Blobs bleiben lokal |
| V12 Files and Resources | Ja | Nur Rasterbilder, Re-Encode (keine aktiven Inhalte, SVG verboten per `ATTACHMENT_TYPES`), Dateinamen bereinigt |
| V14 Config | Ja | CSP: nur `blob:` zu `img-src` ergänzen, kein `data:`, kein `unsafe-*` |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Stored XSS über Titel/Beschreibung/Subtask/Dateiname | Tampering/Info Disclosure | Ausschließlich `textContent`/`h()`, kein `innerHTML`; CSP `script-src 'self'`; Lint-Regel vorhanden |
| Bösartige Bilddatei (Polyglot, SVG-als-PNG, Decompression Bomb) | DoS/Tampering | Magic-Byte-Typ statt `file.type`; Pixel-Limit; Re-Encode über Canvas; sequenzielle Verarbeitung; SVG nie akzeptiert |
| EXIF/GPS-Leck | Info Disclosure | Re-Encode, Test im Blob auf Abwesenheit von Exif-/GPS-Segmenten |
| Bidi-/Steuerzeichen in Dateinamen (Spoofing im Download-Dateinamen) | Spoofing | Bereinigung vor Speichern, `download`-Attribut = bereinigter Name |
| Deep-Link-Manipulation (`?task=<fremde/ungültige ID>`) | Tampering | `assertId` → NotFound → Toast, Parameter entfernen; kein Rendern ungeprüfter Werte |
| Object-URL-Leak/Re-Use | Info Disclosure/DoS | `ObjectUrlScope`, Zähler-Test |
| Open Redirect/`javascript:`-URL in Link | Tampering | Karten-Link wird aus fester Vorlage `/board?task=<uuid>` gebaut |
| Speichererschöpfung durch Anhänge | DoS | Limits (5 MB Eingang, 10/Task, 2000 px), `QuotaError` → Toast `error.save` |
| CSP-Aufweichung | Tampering | Test `csp.test.mjs` bleibt Gate; nur `blob:` für img |

## Project Constraints (from CLAUDE.md)
- Vanilla HTML/CSS/JS, **keine Laufzeit-Abhängigkeiten**, kein Build für Entwicklung; ES-Module; JSDoc + `// @ts-check`.
- Performance: minimales JS/CSS, INP < 200 ms; Rendering granular.
- A11y: WCAG 2.2 AA/BITV, Fokus nicht verdeckt, Tastatur-Alternativen, Ziele ≥ 24 px, `prefers-reduced-motion`.
- DSGVO: alles selbst gehostet, keine Drittanbieter-Requests, keine unnötigen Cookies.
- i18n: DE/EN, eigene Lösung, Schlüsselparität per Test; deutschsprachige Nutzerausgabe, Du-Form.
- IDs: UUID via `crypto.randomUUID()`; Repository-Interface nie umgehen (v2-HttpRepository).
- Drag-and-Drop: Pointer Events, nicht HTML5-DnD (Phase 5).
- GSD-Workflow beachten; Nutzerkommunikation nur auf Deutsch (Memory).
- UI-SPEC: keine Inline-Styles, keine neuen Hex-Literale, neue Farbpaare ins Kontrast-Manifest, 8 neue Icons einzeln aus Lucide.

## Sources

### Primary (HIGH confidence)
- Codebasis (gelesen): `src/data/repository.js`, `schema.js`, `defaults.js`, `src/ui/{dialog,toast,announcer}.js`, `src/app/{boot-page,i18n}.js`, `src/app/demo/seed.js`, `board.html`, `test/unit/csp.test.mjs`, `package.json`, `04-CONTEXT.md`, `04-UI-SPEC.md`, `02-VERIFICATION.md`
- MDN (progress, createImageBitmap, HTMLCanvasElement.toBlob, `<dialog>`) — Verhalten zitiert aus Trainingswissen und Suchtreffern, Details siehe MEDIUM

### Secondary (MEDIUM confidence)
- [WebKit Bug 226950: Canvas can't export image/webp](https://bugs.webkit.org/show_bug.cgi?id=226950)
- [MDN HTMLCanvasElement.toBlob](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob)
- [caniuse OffscreenCanvas.convertToBlob webp](https://caniuse.com/mdn-api_offscreencanvas_converttoblob_option_type_parameter_webp)
- [DEV: canvas.toBlob silently returns PNG](https://dev.to/dailytechid/canvastoblob-can-silently-hand-you-back-a-png-when-it-cant-encode-what-you-asked-for-4blo)

### Tertiary (LOW confidence)
- Alle `[ASSUMED]`-Punkte (siehe Assumptions Log): Esc-/`cancel`-Verhalten, 50-MP-Grenze, Download-unter-CSP, Safari-Blob-Eigenheiten.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, rein vorhandene Bausteine, keine neuen Pakete
- Architecture: MEDIUM-HIGH, Datenschicht verifiziert; Dialog/History-Details teils angenommen
- Pitfalls: MEDIUM-HIGH, Labelseed/CSP/Toast aus Code belegt; Safari-Encoding aus Quellen belegt, aber unverifiziert auf aktueller Safari-Version

**Research date:** 2026-12-23
**Valid until:** 2027-01-22 (stabil; Safari-WebP-Stand vor Ausführung erneut prüfen)
