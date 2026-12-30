---
phase: 11
slug: rest-api-httprepository-und-moduswechsel
status: approved
shadcn_initialized: false
preset: none
created: 2026-12-29
reviewed_at: 2026-12-29
---

# Phase 11 — UI Design Contract

> Visueller und Interaktions-Vertrag für die Frontend-Anteile von Phase 11: Meldungen im Servermodus (Konflikt, gelöscht, Undo, Netz), Sitzungsablauf mit Entwurfserhalt und Ausblendungen in den Einstellungen. Autonomer Lauf: Entscheidungen ohne Vorgabe sind als **[Auto]** markiert.

**Quellen:** `11-CONTEXT.md` (gesperrt), `10-UI-SPEC.md`, vorhandener Code (`src/ui/{toast,announcer,dialog}.js`, `src/board/move.js`, `src/task/{dialog,archive,attachments,delete-queue}.js`, `src/app/{boot-page,storage-notice}.js`, `src/app/contacts/controller.js`, `src/pages/{login,settings}.js`, `styles/components/{toast,task-dialog,auth,error-summary}.css`).

**Vererbungsregel:** Tokens, Typografie, Spacing, Farbrollen, Zielgrößen und Fokusregeln aus Phase 1, 3 und 10 gelten unverändert. Phase 11 führt **keine neuen Farben, Abstände, Icons, CSS-Klassen oder Komponenten** ein. Verwendet werden nur: Toast, `.inline-notice`, `.boot-error`, `.auth-card`.

**Nicht Teil dieser Phase (Phase 12):** Konflikt-Dialog "Neu laden / erneut anwenden", Offline-Banner, Änderungshinweis, Hervorhebungen.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (Vanilla HTML/CSS/JS; shadcn-Gate entfällt) |
| Preset | nicht anwendbar |
| Component library | none (native Elemente) |
| Icon library | Lucide (ISC), bestehendes Sprite; nur `info`, `x` |
| Font | Manrope Variable, selbst gehostet |

---

## Spacing Scale

Unverändert: 4, 8, 16, 24, 32, 48, 64 (`--space-xs..3xl`).

| Token | Value | Verwendung in Phase 11 |
|-------|-------|------------------------|
| xs | 4px | Icon zu Text im Sitzungshinweis |
| sm | 8px | Abstände in `.inline-notice` und Toast (bestehend) |
| md | 16px | Padding `.inline-notice` (bestehend), Abstand Hinweis zum Login-Formular |

Exceptions: none.

---

## Typography

Keine neuen Stile.

| Role | Size | Weight | Line Height | Phase-11-Zuordnung |
|------|------|--------|-------------|--------------------|
| Body | 16px | 400 | 1.5 | Toast-Text, `.inline-notice`, Sitzungshinweis |
| Label | 14px | 700 | 1.4 | Buttons in Toast und Hinweis |
| Heading | 20px | 700 | 1.2 | Dialogtitel (bestehend) |
| Display | 28px | 700 | 1.2 | `h1` (bestehend) |

---

## Color

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `--bg` | Hintergrund |
| Secondary (30%) | `--surface`, `--surface-solid` | Karten, Dialoge, Toast (bestehend) |
| Accent (10%) | `--accent` | siehe unten |
| Destructive | `--danger-fill` | nur bestehende Löschen-Buttons |

Accent reserved for: Primärbutton (einer pro Ansicht), Fokusring, Links im Fließtext. Konflikt-, Gelöscht-, Netz- und Sitzungshinweise sind **nicht** Accent und **nicht** rot: `.inline-notice` mit `--border-control` und `--text`. Die Bedeutung steht immer im Text, nie nur in der Farbe.

---

## Visuelle Hierarchie (Focal Point)

Phase 11 hat keine neuen Screens. Die bestehenden Blickfänge jeder Ansicht bleiben unverändert. Auf dem Login bei `reason=expired` bleibt der Primärbutton "Anmelden" der Anker; der Sitzungshinweis ist visuell nachrangig (`.inline-notice` ohne Accent und ohne Warnfarbe).

---

## Interaktions-Vertrag

### 1. Ein Meldungskanal (gilt für alle Meldungen unten)

Jede Meldung wird **genau einmal** ausgegeben. Kein zusätzliches `announce()` zu einem Toast (`#toasts` ist selbst Live-Region).

| Situation | Kanal |
|-----------|-------|
| Kein modaler Dialog offen | `toast(message)` ohne Aktion (mindestens 8 s, pausiert bei Hover und Fokus) |
| Modaler Dialog offen (Task, Kontakt, Labels, Archiv, Spalte) | Hinweis **im obersten Dialog**: `.inline-notice` am Anfang des Dialoginhalts. `#toasts` und `#announcer` liegen außerhalb und sind bei `showModal()` inert |

Dialog-Hinweis: Zuerst einen leeren Container mit `role="status"` einsetzen, Text nach 50 ms einfügen (wie `announcer.js`). Kein Fokuswechsel. Höchstens ein Server-Hinweis je Dialog; ein neuer ersetzt den alten. Er verschwindet beim Schließen oder beim nächsten erfolgreichen Speichern. **[Auto]** Ein gemeinsamer Helfer `notify(message)` setzt diese Regel um.

Gleiche Meldung bereits sichtbar: nicht erneut anzeigen (Muster `toastOnce` aus `storage-notice.js`). Servertexte nie anzeigen; nur i18n-Schlüssel per `textContent`.

### 2. Karte verschieben (Drag, Tastatur, Menü)

- Optimistisches Update und Animation bleiben unverändert. Kein Ladeindikator.
- Verschiebungen derselben Karte laufen nacheinander und verwenden die `version` aus der letzten Antwort. Schnelle Tastaturfolgen dürfen keinen Schein-Konflikt auslösen. Das gilt auch für "Rückgängig" im Verschiebe-Toast.

| Fehler | Verhalten | Fokus | Text |
|--------|-----------|-------|------|
| 409, `reason: 'version'` | zurückrollen, Board neu laden | dieselbe Karte, auch wenn sie jetzt in einer anderen Spalte liegt | `move.error.conflict` |
| 404 | Board neu laden | nächste Karte am alten Platz, sonst Spalten-Fallback (`focusCardOrFallback`) | `server.gone.task` |
| 409 `neighbor`, Netz, sonstige | wie bisher | dieselbe Karte | `move.error` (bestehend) |

Im Move-Menü innerhalb des Task-Dialogs gilt Regel 1 (Hinweis im Dialog).

### 3. Löschen und Undo

**Aufgaben** (verzögertes Löschen bleibt wie bisher: Toast "Aufgabe gelöscht." mit "Rückgängig"):

| Fall | Verhalten |
|------|-----------|
| "Rückgängig" vor dem Commit | Ausblendung aufheben, neu laden. Ist die Karte noch da: Fokus darauf, `toast.restored`. Ist sie weg: `server.gone.task`, **nicht** "wiederhergestellt" melden |
| Commit liefert 404 | `server.gone.task`, Board neu laden. `delete-queue.js` verschluckt `NOT_FOUND` im Servermodus nicht mehr |
| Commit liefert 409 | Karte erscheint wieder, Board neu laden, `server.delete.conflict` |
| Commit beim Verlassen der Seite | `DELETE` mit `keepalive: true`, damit gelöschte Karten nicht zurückkehren |

Gilt ebenso für "Endgültig löschen" im Archiv (auch wenn schon `tasks.get` 404 liefert; heute bliebe das stumm).

**Kontakte** (sofortiges Löschen, Undo über `restoreDeleted` mit `undoId`):

| Fall | Text |
|------|------|
| Löschen 404 | `server.gone.contact`, Liste neu laden, Fokus auf Nachbarzeile |
| Undo 404 (Token abgelaufen oder unbekannt) | `undo.error.expired` |
| Undo 409 | `undo.error.conflict`, Liste neu laden |
| Undo erfolgreich | `toast.contactRestored` (bestehend) |

**Spalten, Labels:** Bei 404 `server.gone.column` bzw. `server.gone.label`, neu laden. Bei 409 bleibt `column.error.save`.

**Archivieren rückgängig** (`unarchive`): 404/409 abfangen und mit `server.gone.task` bzw. `server.conflict.generic` melden, danach neu laden. Kein stiller Fehler.

### 4. Speichern in Dialogen und Server-Fehler

- **Task speichern, 409:** Dialog bleibt offen, Eingaben bleiben, Hinweis `server.conflict.task` (im Servermodus statt `task.error.conflict`, weil das Formular nicht neu geladen wird und erneutes Speichern überschreibt). Fokus bleibt auf "Speichern".
- **Task speichern, 404:** Dialog bleibt offen, Eingaben bleiben, Hinweis `server.gone.task`. Board im Hintergrund neu laden.
- **Kontakt speichern, Basis-Version:** Der Kontakt-Dialog merkt sich die `version` beim Öffnen und sendet diese, nicht die aus der aktuellen Liste (heute `cur?.version` in `contacts/controller.js`, das überschreibt still).
- **Kontakt speichern, 409:** Dialog bleibt offen, Eingaben bleiben, Hinweis `server.conflict.contact`. Liste im Hintergrund neu laden. Wie beim Task übernimmt der Dialog danach die aktuelle `version`, erneutes Speichern überschreibt also bewusst. Fokus bleibt auf "Speichern".
- **Kontakt speichern, 404:** Dialog bleibt offen, Eingaben bleiben, Hinweis `server.gone.contact`. Liste im Hintergrund neu laden.
- **Laufende Anfrage:** Submit- und Löschen-Buttons erhalten `aria-busy="true"` und `aria-disabled="true"` (nicht `disabled`, Fokus bleibt), Label unverändert, Doppelklick wird ignoriert. Kein Spinner.
- **Netzfehler, Timeout, 503:** Der Fehler bleibt `STORAGE_UNAVAILABLE`, ist aber als Serverfehler markiert (z. B. `err.remote = true`). `reportStorageError` zeigt dann `server.error.unreachable` statt der Browser-Speicher-Texte.
- Im Servermodus darf **nie** ein Browser-Speicher-Text erscheinen (`storage.*`, `error.storage`, `task.error.save`). Ersatz: `server.error.unreachable` (Netz) bzw. `error.generic` (500, sonstige).
- **413 `QUOTA` / 422 bei Anhängen:** je Datei `attach.error.size`, `attach.error.type` oder `attach.error.limit` (bestehend), sonst `attach.error.save`.
- **Boot schlägt fehl** (Seed, erstes Laden): `showBootError` mit `auth.error.network` und "Erneut versuchen" (bestehend). Keine leere Seite, kein Rückfall auf IndexedDB.
- `UNAUTHENTICATED` erzeugt **keinen** Fehler-Toast; es gilt Abschnitt 5.

### 5. Sitzungsablauf (AUTH-14)

**Vor der Weiterleitung**
- Erste 401 gewinnt; weitere werden ignoriert. Kein Toast, kein Bestätigungsdialog.
- Nur ein Task- oder Kontakt-Dialog mit ungespeicherten Änderungen wird gesichert (`sessionStorage`): Konto-ID, Pfad, Dialogart, Datensatz-ID, Spalte, Formularfelder, **Basis-`version` beim Öffnen**, Merker "hatte nicht hochgeladene Bilder". Keine Bytes.
- Danach den Server-Marker löschen (`clearSession`, laut `11-CONTEXT.md`); die Konto-ID steht vorher im Entwurf.
- Zuletzt `location.replace('/login?next=…&reason=expired')`.

**Login-Seite**
- Im HTML steht oberhalb des Formulars in `.auth-card` ein leerer Container `<div id="login-notice" role="status"></div>`.
- Bei `reason=expired` wird nach dem Boot darin eingefügt: `.inline-notice` mit `<p>` aus `info`-Icon (`aria-hidden`) und `auth.error.sessionExpired`.
- Kein Fokuswechsel, kein Schließen-Button. Bei Sprachwechsel neu zeichnen. Erscheint eine Fehlerzusammenfassung, wird der Hinweis entfernt.
- Nach Anmeldung Rückkehr über `safeNext`.

**Rückkehr**

| Fall | Verhalten |
|------|-----------|
| Gleiches Konto, Entwurf vorhanden | Dialog öffnen (Bearbeiten im **Bearbeiten-Modus**, nicht Ansicht), Felder setzen, Dialog gilt als ungespeichert (`dirty`), Fokus auf Titel- bzw. Namensfeld, Hinweis `draft.restored` im Dialog, Eintrag löschen |
| Entwurf hatte neue Bilder | zusätzlich im selben Hinweis `draft.restored.attachments` |
| Datensatz inzwischen geändert | Speichern mit Basis-`version` führt zu `server.conflict.task` bzw. `server.conflict.contact` (kein stilles Überschreiben) |
| Task inzwischen gelöscht | **[Auto]** Anlegen-Dialog mit den Entwurfswerten öffnen, Hinweis `draft.taskGone` |
| Kontakt inzwischen gelöscht | **[Auto]** Anlegen-Dialog mit den Entwurfswerten, Hinweis `draft.contactGone` |
| Anderes Konto, Gast, Abmelden, anderer Pfad | Entwurf verwerfen, keine Meldung |

Schließen des wiederhergestellten Dialogs fragt wie gewohnt "Änderungen verwerfen?".

### 6. Einstellungen im Servermodus

- Der Abschnitt `#daten` bleibt für Server-Konten vollständig ausgeblendet (`hidden`; im HTML startet er `hidden` und wird nur lokal eingeblendet, damit nichts aufblitzt). Damit entfallen Ersetzen-Import und "Alle Daten löschen"; der Export folgt mit dem Import in Phase 13. **[Auto]**
- Verweise auf diesen Abschnitt (Befehlspalette, Sicherungs-Erinnerung, `storage.quota.export`) erscheinen im Servermodus nicht.
- Gast und lokaler Betrieb: unverändert.
- Hinweis: Die Links auf `/settings#daten` in `help.de.html`, `help.en.html`, `privacy.de.html` und `privacy.en.html` zeigen für Server-Konten bis Phase 13 auf einen ausgeblendeten Abschnitt (die Seite öffnet oben). **[Auto]** Die statischen Seiten bleiben in Phase 11 unverändert, weil sie auch für Gäste gelten; Phase 13 (ACC-06) passt Texte und Ziel an.

### 7. Barrierefreiheit (WCAG 2.2 AA)

- 4.1.3: Alle Statusmeldungen über vorhandene Live-Regionen (`role="status"`), höflich. Nur bestehende Fehlerzusammenfassungen nutzen `role="alert"`.
- 2.4.3: Fokus nach Rollback, Neuladen oder Löschen nie auf `body`.
- 2.2.1 / 3.3.7: Eingaben bleiben bei Konflikt und Sitzungsablauf erhalten.
- Keine neuen Animationen; Zielgrößen >= `--target` (40px), Touch 44px.

---

## Copywriting Contract

Neue i18n-Schlüssel (identische Schlüsselmenge DE/EN):

| Schlüssel | DE | EN |
|-----------|----|----|
| `move.error.conflict` | Verschieben nicht möglich, die Aufgabe wurde inzwischen geändert. | Cannot move the task, it has been changed in the meantime. |
| `server.gone.task` | Diese Aufgabe wurde bereits von jemand anderem gelöscht. | Someone else has already deleted this task. |
| `server.gone.contact` | Dieser Kontakt wurde bereits von jemand anderem gelöscht. | Someone else has already deleted this contact. |
| `server.gone.column` | Diese Spalte wurde bereits von jemand anderem gelöscht. | Someone else has already deleted this column. |
| `server.gone.label` | Dieses Label wurde bereits von jemand anderem gelöscht. | Someone else has already deleted this label. |
| `server.delete.conflict` | Die Aufgabe wurde nicht gelöscht, weil sie inzwischen geändert wurde. Prüfe sie und lösche sie bei Bedarf erneut. | The task was not deleted because it has been changed in the meantime. Check it and delete it again if needed. |
| `server.conflict.task` | Jemand anderes hat diese Aufgabe inzwischen geändert. Deine Eingaben bleiben erhalten. Erneutes Speichern überschreibt die Änderung. | Someone else has changed this task in the meantime. Your entries are kept. Saving again overwrites that change. |
| `server.conflict.contact` | Jemand anderes hat diesen Kontakt inzwischen geändert. Deine Eingaben bleiben erhalten. Erneutes Speichern überschreibt die Änderung. | Someone else has changed this contact in the meantime. Your entries are kept. Saving again overwrites that change. |
| `server.conflict.generic` | Die Daten wurden inzwischen geändert und neu geladen. Prüfe sie und versuche es noch einmal. | The data has changed in the meantime and was reloaded. Check it and try again. |
| `server.error.unreachable` | Der Server ist nicht erreichbar. Deine letzte Änderung wurde möglicherweise nicht gespeichert. Prüfe die Verbindung und versuche es noch einmal. | The server cannot be reached. Your last change may not have been saved. Check your connection and try again. |
| `undo.error.expired` | Rückgängig ist nicht mehr möglich. Lege den Eintrag bei Bedarf neu an. | Undo is no longer possible. Create the item again if needed. |
| `undo.error.conflict` | Rückgängig ist nicht möglich, weil der Eintrag bereits wiederhergestellt oder geändert wurde. | Undo is not possible because the item has already been restored or changed. |
| `draft.restored` | Entwurf wiederhergestellt. | Draft restored. |
| `draft.restored.attachments` | Noch nicht hochgeladene Bilder musst du erneut hinzufügen. | Please add images that were not uploaded yet again. |
| `draft.taskGone` | Die Aufgabe wurde inzwischen gelöscht. Deine Eingaben stehen als neue Aufgabe bereit. | The task has been deleted in the meantime. Your entries are ready as a new task. |
| `draft.contactGone` | Der Kontakt wurde inzwischen gelöscht. Deine Eingaben stehen als neuer Kontakt bereit. | The contact has been deleted in the meantime. Your entries are ready as a new contact. |

Wiederverwendet: `auth.error.sessionExpired`, `auth.error.network`, `auth.error.retry`, `move.error`, `toast.taskDeleted`, `toast.restored`, `toast.contactDeleted`, `toast.contactRestored`, `attach.error.*`, `error.generic`, `column.error.save`.

| Element | Copy |
|---------|------|
| Primary CTA | keine neue; Anmelden, Speichern (bestehend) |
| Empty state | Keine neuen Zustände. Gemeinsames Board startet mit den Standardspalten (`seedColumns`), Spalten ohne Karten wie bisher |
| Error state | siehe Schlüssel oben: Problem plus nächster Schritt |
| Destructive confirmation | keine neue destruktive Aktion; bestehende Bestätigungen und Undo bleiben |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | none | not required (shadcn nicht verwendet) |
| Third-party | none | not applicable |

---

## Checker Sign-Off

- [ ] Dimension 1 Copywriting: PASS
- [ ] Dimension 2 Visuals: PASS
- [ ] Dimension 3 Color: PASS
- [ ] Dimension 4 Typography: PASS
- [ ] Dimension 5 Spacing: PASS
- [ ] Dimension 6 Registry Safety: PASS

**Approval:** approved 2026-12-29
