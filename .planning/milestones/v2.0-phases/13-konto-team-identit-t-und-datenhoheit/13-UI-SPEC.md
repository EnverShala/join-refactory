---
phase: 13
slug: konto-team-identitaet-und-datenhoheit
status: approved
reviewed_at: 2026-12-29
shadcn_initialized: false
preset: none
created: 2026-12-29
---

# Phase 13 — UI Design Contract

> Visueller und Interaktions-Vertrag für den Daten-Abschnitt im Server-Modus, die Kontolöschung, die Team-Identität auf der Kontakte-Seite, das Löschen mit Konflikt und die Nachbesserung der Dialoge auf kleinen Bildschirmen. Autonomer Lauf: Entscheidungen ohne Vorgabe sind mit **[Auto]** markiert und am Ende gesammelt.

**Quellen:** `13-CONTEXT.md` (D-01 bis D-23, gesperrt), `REQUIREMENTS.md` (ACC-01..07, SYNC-02), `ROADMAP.md` Phase 13, `12-UI-SPEC.md`, `12-UI-REVIEW.md`, Code (`settings.html`, `contacts.html`, `src/pages/settings.js`, `src/app/data-settings.js`, `src/app/contacts/{actions,controller}.js`, `src/ui/{notify,toast,busy,dialog}.js`, `src/task/{dialog,form}.js`, `styles/**`, `help.de.html`, `privacy.de.html`, `test/unit/legal-pages.test.mjs`).

**Vererbungsregel:** Tokens, Typografie, Spacing, Farbrollen, Zielgrößen und Fokusregeln aus Phase 1, 3, 10, 11 und 12 gelten unverändert. Keine neuen Farbwerte, Abstände oder Icons.

**Korrekturen an 12-UI-SPEC (diese Phase hat Vorrang):**

| 12-UI-SPEC | Neu |
|------------|-----|
| §7 „Bei `max-height: 500px` ist er `position: static`“ | `position: static` bei `(max-height: 700px), (max-width: 640px)` (D-21), siehe §6 |
| §7b Zusatzsatz `sync.dialog.discardHint` nur bei Eingaben, sonst nachgereicht | Satz steht **immer sofort** im Hinweis, nichts wird nachgereicht (D-22), siehe §7 |

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (Vanilla HTML/CSS/JS; shadcn-Gate entfällt, kein React) |
| Preset | nicht anwendbar |
| Component library | none (native `<dialog>`, `popover`; eigene Bausteine `dialog.css`, `notify.js`, `busy.js`, `toast.js`, `.settings-group`, `.settings-row--action`, `.note`, `.import-error`, `.field`, `.password-wrap`) |
| Icon library | Lucide (ISC), bestehendes Sprite: `download`, `upload`, `trash-2`, `info`, `triangle-alert`, `eye`, `x` |
| Font | Manrope Variable, selbst gehostet |

---

## Spacing Scale

Unverändert: 4, 8, 16, 24, 32, 48, 64 (`--space-xs..3xl`).

| Token | Value | Verwendung in Phase 13 |
|-------|-------|------------------------|
| xs | 4px | Abstand zwischen Einträgen der Folgenliste und der Vorschau-Zeilen |
| sm | 8px | Kompakter Dialogfuß (`padding-block`, `gap`), Abstand in `.notice-actions` |
| md | 16px | Abschnitte im Dialogkörper, `padding-inline` des kompakten Fußes |
| lg | 24px | Dialog-Innenabstand (bestehend), Einzug der Folgenliste |
| xl | 32px | Abstand zwischen `.settings-group` (bestehend) |
| 2xl, 3xl | 48px, 64px | nicht neu verwendet |

Exceptions: keine neuen Abstandswerte. Geerbte Zielgrößen: `--target` 40px, `--target-touch` 44px (unter 640px), Mindestmaß 24px (WCAG 2.5.8).

---

## Typography

Keine neuen Größen oder Gewichte.

| Role | Size | Weight | Line Height | Phase-13-Zuordnung |
|------|------|--------|-------------|--------------------|
| Body | 16px | 400 | 1.5 | Erklärtexte, Folgenliste, Vorschau, Hinweistext; Zeilentitel und Zwischenüberschrift (`h3`) 16px mit 700 |
| Label | 14px | 400 / 700 | 1.4 | `.field-hint`, `.field-error` (400); Buttons (700) |
| Heading | 20px | 700 | 1.2 | `h2` Einstellungsgruppen, Dialogtitel |
| Display | 28px | 700 | 1.2 | `h1` (bestehend) |

---

## Color

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `--bg` | Seitenhintergrund |
| Secondary (30%) | `--surface`, `--surface-solid`, `--tint-neutral` | Karten, Dialoge, Dialogfuß, sticky Hinweis (`--surface-solid`), `.note` (`--tint-neutral`) |
| Accent (10%) | `--accent`, Verlauf `--grad-a`/`--grad-b` | siehe unten |
| Destructive | `--danger-fill` / `--on-danger`, `--urgent` | Konto löschen, „Trotzdem löschen“, Fehlerrahmen |

Accent reserved for: Primärbutton (Export herunterladen im Abschnitt „Daten“; „Daten hinzufügen“ im Import-Dialog), Fokusring, Links im Fließtext, eingeschalteter Schalter.

Destructive reserved for: Button „Konto endgültig löschen“ (`data-variant="danger"`), Auslöser „Konto löschen“ und Aktion „Trotzdem löschen“ (`data-variant="secondary" data-tone="danger"`), `.import-error` und Feldfehler. Der Import-Bestätigen-Button ist im Server-Modus **nicht** `danger` (er fügt nur hinzu).

Konflikt-Hinweise bleiben neutral (`--border-control`, `--text`). `.btn[data-tone="danger"]` wandert von `settings.css` nach `button.css`, weil die Kontakte-Seite ihn braucht.

---

## Visuelle Hierarchie (Focal Point)

| Ansicht | Blickfang | Nachrangig |
|---------|-----------|------------|
| `/settings`, Abschnitt „Daten“ | Primärbutton „Export herunterladen“ | Import (`secondary`), Konto löschen (unten, `secondary` + Gefahr-Ton) |
| Import-Dialog | Vorschau, dann „Daten hinzufügen“ | „Abbrechen“ |
| Konto-löschen-Dialog | Folgenliste und Passwortfeld | „Vorher exportieren“ |
| Kontakt-Konflikt-Dialog | Hinweis (erhält den Fokus) | Schließen-Button |

---

## Komponenten und Interaktion

### 1. Abschnitt „Daten“ in `/settings` (Server-Konto, D-12, D-13)

Die bestehende `<section id="daten">` wird auch für Server-Konten eingeblendet. Reihenfolge:

```
h2 #set-data            settings.data
aside.note (info)       data.server.intro                     (D-13)
div.settings-sub
  h3                    data.backup.title
  p.field-hint          data.server.export.hint
  .cluster              [Export herunterladen] primary, data-action="export"
  p[data-last-export]   bestehend (pro Konto)
div.settings-sub
  h3                    data.server.add.title
  p.field-hint          data.server.add.hint
  .cluster              [Export importieren] secondary, data-action="import"
div.settings-sub
  h3                    data.server.account.title
  .settings-row--action#account-delete-row
    p.row-label         data.account.label
    p.field-hint#account-desc  data.server.account.desc
    [Konto löschen] secondary data-tone="danger", aria-describedby="account-desc"
```

- **Im DOM entfernt, nicht nur versteckt** (vor dem Einblenden der Section): die Zeile „Alle Daten löschen“, `#clear-dialog`, der Hinweis „Dein Browser kann gespeicherte Daten löschen“ (`data.backup.hint`), die Überschrift „Wiederherstellen“ und „Löschen“, sowie alle lokalen Texte der Dialoge.
- Gast und lokales Konto sehen den Abschnitt unverändert.
- Sprachwechsel: Die Server-Variante setzt die `data-i18n`-Schlüssel an den Elementen um, statt Text direkt zu schreiben. So bleibt `localechange` wirksam.
- `/settings#daten` springt wie bisher zur Überschrift und fokussiert sie, auch im Server-Modus.
- Die Section erscheint erst, wenn sie fertig verdrahtet ist. Export-/Import-Code bleibt lazy per `import()`.

### 2. Export (D-06)

- Verhalten wie lokal: `aria-busy` auf allen Export-Buttons, ab 200 ms Label `data.export.busy`, weitere Aktivierung ignoriert. Kein Fortschrittsbalken, auch bei Anhängen. **[Auto]**
- Alles oder nichts: Scheitert ein Anhang, wird keine Datei erzeugt.
- Erfolg: Toast `data.export.ready`, Zeile „Letzter Export“ aktualisiert.
- Fehler: Toast `data.server.export.error` (im offenen Dialog landet er über `toast()` im Dialog).

### 3. Import „Hinzufügen“ (D-07 bis D-10)

Bestehender `#import-dialog`, Server-Variante:

| Teil | Inhalt |
|------|--------|
| Titel | `data.import.button` („Export importieren“) |
| Einleitung `#import-help` | `data.server.import.help` |
| Dateifeld | bestehend, `accept="application/json,.json"` |
| Status `p[data-import-status][role="status"]` | beim Öffnen leer; nach dem Lesen `data.server.import.ready` mit Dateiname (einzige Ansage der Vorschau) |
| Vorschau `div[data-import-preview]` | siehe unten, **keine** Live-Region |
| Fehler `.import-error[role="alert"]` | bestehend |
| Dauerhinweis `.note` | `data.server.import.warn` |
| Fuß | [Abbrechen] `secondary`, [Daten hinzufügen] `primary`, `disabled` bis eine gültige Datei gelesen ist (während der Anfrage `aria-disabled`, siehe unten) |

**Vorschau** (Reihenfolge, nur Zeilen mit Inhalt):

1. `h3` `data.server.preview.title`
2. `dl` mit vier Zeilen, auch bei 0: Aufgaben, Kontakte, Labels, Anhänge (Zahlen per `Intl.NumberFormat`)
3. Spalten: `data.server.preview.columnsMatched` und `data.server.preview.columnsNew` (Texte siehe Copy-Tabelle)
4. Labels: `data.server.preview.labelsMatched` und `data.server.preview.labelsNew` (Texte siehe Copy-Tabelle)
5. `data.server.preview.self`, wenn der Kontakt `meta.selfContactId` der Datei auf den eigenen abgebildet wird
6. `data.server.preview.sameEmail.{one|other}`, wenn importierte Kontakte eine vorhandene E-Mail haben (rein informativ) **[Auto]**
7. `data.server.preview.estimate`

- Namen per `Intl.ListFormat`, höchstens 10 je Zeile, dann `data.server.preview.more`. `overflow-wrap: anywhere`. Nur `textContent`.
- `dl` als Raster `grid-template-columns: 1fr auto`, `gap: var(--space-xs) var(--space-md)`.
- Datei ohne Aufgaben, Kontakte, Labels, Anhänge und neue Spalten: Vorschau zeigt `data.server.preview.empty`, Bestätigen bleibt gesperrt.
- Ändert sich die Datei, werden Vorschau, Status, Fehler und `importId` zurückgesetzt. Je gewählter Datei eine neue `importId`; ein erneuter Versuch derselben Datei nutzt dieselbe.
- Ist der Snapshot für die Vorschau nicht ladbar: `.import-error` mit `data.server.import.error.network`, Bestätigen bleibt gesperrt.

**Absenden**

- `guard()` über Bestätigen, Abbrechen und Schließen (`aria-busy`, `aria-disabled`, Fokus bleibt). Ab 200 ms Label `data.server.import.busy`. Esc ist während der Anfrage gesperrt (bestehendes `busyDialogs`-Muster). **[Auto]**
- Erfolg: Dialog schließen, Fokus auf „Export importieren“, **ein** `toast()` mit `data.server.import.success` (tatsächliche Server-Zahlen). Kein `location.reload`, kein zusätzliches `announce()`.
- `{summary}` besteht nur aus Teilen größer 0 (Aufgaben, Kontakte, neue Spalten, neue Labels, Anhänge), je per `Intl.PluralRules`, verbunden per `Intl.ListFormat`.
- Fehler: Dialog bleibt offen, Datei und Vorschau bleiben, `.import-error` zeigt den Text, Fokus bleibt auf dem Button.

| Fall | Schlüssel |
|------|-----------|
| Format, ungültig, 422 | `data.server.import.error.invalid` |
| neuere Version | `data.import.error.version` |
| zu groß, 413 | `data.import.error.size` |
| Datei nicht lesbar | `data.import.error.read` |
| Netz, Timeout, 5xx nach dem Absenden | `data.server.import.error.unknown` |
| 429 | `data.server.import.error.rate` |
| `IMPORT_DUPLICATE` (409) | `data.server.import.error.duplicate`, Bestätigen danach gesperrt |

Gast-Daten werden nirgends automatisch angeboten oder hochgeladen (D-11).

### 4. Konto löschen (D-14 bis D-16)

`#delete-dialog`, Server-Variante. Inhalt in einem `<form novalidate>` (Enter sendet).

```
.dialog-header   h2 data.account.title ("Konto löschen?")   [x]
.dialog-body
  p#delete-text          data.server.delete.intro
  ul (5 Einträge)        data.server.delete.sessions / .account / .assignments / .kept / .final
  .cluster               [Vorher exportieren] secondary, data-action="export"
  .field                 label field.passwordCurrent
    .password-wrap       input type="password" autocomplete="current-password" required maxlength="128" + Anzeigen-Knopf
    p.field-error        (verborgen)
  .import-error[role="alert"] (verborgen)   Fehler, die nicht zum Feld gehören
.dialog-footer   [Konto behalten] secondary autofocus   [Konto endgültig löschen] danger, type="submit"
```

- `aria-describedby="delete-text"` am Dialog. Die Folgenliste ist eine echte `ul`.
- Zusätzlich ein verborgenes `input autocomplete="username"` mit der Konto-E-Mail für Passwortmanager.
- Der Bestätigen-Button ist **nicht** gesperrt, solange das Feld leer ist; leer führt zu `error.required` am Feld. **[Auto]** Das lokale Bestätigungswort entfällt, das Passwort ersetzt es.
- Busy: `guard()` über alle Buttons, ab 200 ms Label `data.server.delete.busy`, Esc und Schließen gesperrt.
- Falsches Passwort (`INVALID_PASSWORD`): kein Abmelden. Feld wird geleert, `aria-invalid="true"`, `.field-error` per `aria-describedby`, Fokus auf das Feld (der Fokus mit Beschreibung ist die Ansage, keine zweite Live-Region).
- 429: `.import-error` mit `data.server.delete.error.rate`. Netz/5xx: `data.server.delete.error.unknown`.
- „Vorher exportieren“: Dialog bleibt offen, Rückmeldung als Toast im Dialog.
- Schließen: Feld leeren, Fehler entfernen, Fokus zurück auf den Auslöser.
- Erfolg: lokales Aufräumen (D-15), `location.replace('/login')`, bestehender Flash `auth.accountDeleted`. Fehler beim Aufräumen blockieren die Weiterleitung nicht.

### 5. Team-Identität auf der Kontakte-Seite und im Task-Dialog (D-04, D-05)

- Eigener Kontakt: bestehender Zusatz `contacts.you` („(Du)“) in Liste und Detailüberschrift, `task.you` im Task-Dialog. Quelle im Server-Modus ist `account.contactId`. Kein neues Abzeichen, keine Zeile „Mir zuweisen“. **[Auto]**
- Die Oberfläche braucht je Kontakt die serverseitige, nur lesbare Angabe „mit einem Konto verknüpft“. Sie gehört nicht in die Exportdatei.

| Kontakt (Server-Modus) | `.contact-actions` |
|------------------------|--------------------|
| eigener | [Bearbeiten], `p.field-hint` `contacts.selfNoteServer` mit Link „Konto löschen“ auf `/settings#daten` |
| mit anderem Konto verknüpft | [Bearbeiten], `p.field-hint` `contacts.linkedNote` mit `{name}` = Kontaktname |
| ohne Konto | [Bearbeiten] [Löschen] (bestehend) |

- Bei den ersten beiden Fällen ist „Löschen“ nicht im DOM.
- Lokal/Gast: unverändert `contacts.selfNote`.
- `CONTACT_LINKED` trotz sichtbarem Button (veralteter Stand): Toast `contacts.error.linked`, Liste und Detail neu laden, Fokus auf den Kontakt.
- Im eigenen Kontakt bleibt die E-Mail schreibgeschützt (`contacts.emailReadonly`).

### 6. Dialoge auf kleinen Bildschirmen (D-21, WCAG 2.4.11)

Gilt für alle Dialoge (Task, Kontakt, Labels, Spalten, Import, Konto löschen, Kontakt-Konflikt).

**Hinweis**

```css
@media (max-height: 700px), (max-width: 640px) {
  .dialog-notice { position: static; }
  .dialog:has(.dialog-notice) { scroll-padding-block-start: 0; }
}
```

Darüber bleibt er sticky, `scroll-padding-block-start: var(--notice-h, 0px)`. In `.dialog-body > .dialog-notice` ist `margin-block-end: 0` (sonst 32 statt 16 px). **[Auto]**

**Kompakter Fuß** (`max-width: 640px`, gilt für `.dialog-footer` und `.task-footer`)

- `flex-wrap: wrap` (Buttons bleiben durch `flex-basis: 0` in einer Zeile), `gap: var(--space-sm)`, `padding-block: var(--space-sm) max(var(--space-sm), env(safe-area-inset-bottom))`, `padding-inline: var(--space-md)`.
- Jeder Fuß ist deckend und bündig: `background: var(--surface-solid)`, obere Linie `--line`, negative Ränder wie `.task-footer` (heute hat `.dialog-footer` keinen Hintergrund).
- Buttons: `flex: 1 1 0; min-inline-size: 0; min-block-size: var(--target-touch); padding-inline: var(--space-sm)`; Label darf auf zwei Zeilen umbrechen, nie abschneiden.
- Drei Buttons (Aufgabe bearbeiten), unter `max-width: 400px`: „Aufgabe löschen“ wird Icon-Button `trash-2` (44 x 44 px, `flex: none`); der Text bleibt visuell verborgen im Button und damit der zugängliche Name. **[Auto]**
- Die Toast-Region im Fuß behält ihre eigene Zeile (`flex-basis: 100%`).
- **Abnahme:** bei 320 px Breite ist jeder Fuß **höchstens 72 px** hoch (ohne Toast und Safe-Area), Zielgröße mindestens 24 px, kein horizontales Scrollen.
- Bei `max-height: 480px` ist jeder Fuß `position: static`.

**Scroll-Abstände**

- `.dialog { scroll-padding-block-end: var(--dialog-foot-h, 0px); }` ersetzt den festen Wert in `.task-dialog`.
- `--dialog-foot-h` und `--notice-h` werden per `ResizeObserver` auf dem Dialog gesetzt und nach Neurendern (`replaceChildren`) neu verbunden. Bei statischem Fuß ist `--dialog-foot-h` 0.

**Abnahme (E2E):** Bei 320x568 und 375x667, Konflikt-Hinweis sichtbar: fokussiertes Titel- und Beschreibungsfeld sind `toBeInViewport()`, und `elementFromPoint` in der Feldmitte trifft das Feld (nicht Fuß oder Hinweis).

### 7. Hinweis ohne Layout-Sprung (D-22)

- Liegt der Fokus auf einem Element im Dialog unterhalb des Einfügepunkts und soll der Hinweis den Fokus **nicht** übernehmen (`focus: false`), bleibt das Element an seiner Bildschirmposition (Abweichung höchstens 4 px):
  1. Position des fokussierten Elements vor dem Einfügen messen, Hinweis füllen, erneut messen.
  2. Differenz zuerst über `dialog.scrollTop += Differenz` ausgleichen (der `<dialog>` ist der Scroll-Container).
  3. Bleibt ein Rest (Dialog scrollt nicht und wird neu zentriert), wird er über `.dialog { translate: 0 var(--notice-shift, 0px); }` ausgeglichen. `translate` hat keine Transition. Beim Schließen wird `--notice-shift` entfernt.
  4. In diesem Fall **kein** `scrollIntoView`.
- Würde ein sticky Hinweis das Feld danach verdecken, hat Sichtbarkeit Vorrang: das Feld rückt genau bis unter den Hinweis. **[Auto]**
- Auf kleinen Bildschirmen kann der statische Hinweis dadurch oberhalb des Sichtbereichs stehen. Das ist gewollt: Er wird angesagt, und spätestens das Speichern führt zum Konflikt-Hinweis mit Fokus auf dessen Titel. **[Auto]**
- Ohne fokussiertes Element darunter oder mit `focus: true`: wie Phase 12 (`scrollIntoView({ block: 'nearest' })`).
- Derselbe Ausgleich gilt beim Entfernen des Hinweises.
- Der Fremd-Hinweis (Task und Kontakt) enthält immer beide Sätze: `sync.dialog.changed*` + `sync.dialog.discardHint`. `appendNoticeText` und das Nachreichen entfallen. Ansage genau einmal (`role="status"`).
- Die Rechnung liegt als DOM-freie Funktion vor und hat einen Unit-Test.

### 8. Kontakt löschen mit Konflikt (D-23, SYNC-02)

Der Normalfall bleibt unverändert: Löschen ohne Rückfrage, Toast mit „Rückgängig“. `version` = beim Anzeigen des Details bekannte Version.

Nur bei 409 (Version) öffnet ein kleiner Dialog `#contact-delete-dialog` (`.dialog`), weil es heute keinen Bestätigungsdialog gibt. **[Auto]**

```
.dialog-header   h2 contacts.deleteConflict.title ("Kontakt löschen?")   [x]
  (notify-Hinweis, role="alert", Fokus auf den Titel)
    h3     conflict.deleteTitle
    p      server.delete.contactConflict
    Aktionen: [Aktuellen Stand laden]  [Trotzdem löschen] (data-tone="danger")
.dialog-body     p: aktueller Name und E-Mail aus dem Serverstand
```

| Aktion | Ergebnis |
|--------|----------|
| Aktuellen Stand laden | Dialog schließt, Liste und Detail zeigen den neuen Stand, Fokus auf den Kontakt (Desktop Zeile, mobil Detailüberschrift), `toast(conflict.loaded)` |
| Trotzdem löschen | Löschen mit `currentVersion`; Erfolg wie Normalfall. Erneuter 409: neuer Hinweis mit neuer Version |
| Schließen oder Esc | nichts gelöscht, Stand neu laden, Fokus auf den Kontakt |

- `notify`-Aktionen erhalten dafür optional `tone: 'danger'`.
- Fremd gelöscht: `server.gone.contact`, Dialog schließen, Liste neu laden, Fokus auf Nachbarzeile bzw. „Kontakt anlegen“.
- Verknüpft: kein Dialog, siehe §5.

### 9. Datenschutz und Hilfe (D-17 bis D-20)

Nur Struktur vorgegeben. **Keine Platzhalter**, keine neuen externen Links, keine personenbezogenen Betreiberdaten (Verweis auf Impressum). DE und EN mit identischen Ids und gleicher Gliederung. Stand-Datum aktualisieren.

**`privacy.{de,en}.html`:** neuer Abschnitt nach `#server-logs`, vor `#rechtsgrundlagen`, mit Eintrag in `.legal-toc`:

| Element | Id | Inhalt |
|---------|----|--------|
| `h2` | `team-server` | Team-Version mit Server |
| `h3` | `team-daten` | Konto, Board-Inhalte, Anhänge, eigener Kontakt |
| `h3` | `team-sichtbarkeit` | sichtbar für alle Konten, Registrierungsmodus offen / Team-Code / geschlossen |
| `h3` | `team-cookie` | Name, Zweck, Attribute, Laufzeit, § 25 Abs. 2 TDDDG |
| `h3` | `team-logs` | ohne IP-Adresse und ohne Inhalte |
| `h3` | `team-loeschung` | was gelöscht wird, was bleibt, Undo 24 h, Sicherungen |
| `h3` | `team-export` | Art. 20 |
| `h3` | `team-rechtsgrundlagen` | Art. 6 Abs. 1 lit. b und f |

Zusätzlich auf „lokale Version“ eingrenzen: `#ueberblick` (Satz zur Server-Version ersetzen, Link auf `#team-server`), `#cookies`, `#daten`, `#speicherorte`, `#rechte` („Alle Daten löschen“ gibt es nur lokal), `#speicherdauer`, `#server-logs` (Logs des statischen Hosters), `#aenderungen`. Kennzeichnung der lokalen Version: Die bisherigen Abschnitte bleiben an ihrem Ort; `#ueberblick` erklärt beide Varianten, und jeder eingegrenzte Abschnitt beginnt mit dem Satz „Gilt für die lokale Version.“ bzw. „Applies to the local version.“ (keine neue Überschriftenebene, Test-Anker bleiben unverändert). [Auto, nach UI-Check] Die von den Tests verlangten Angaben bleiben stehen.

**`help.{de,en}.html`:** neue `<details name="help" class="legal-help">` in dieser Reihenfolge; die Seite hat keine Inhaltsübersicht, die Ids sind die Anker.

| Nach | Id | Titel DE / EN |
|------|----|---------------|
| `kontakte` | `team-konto` | Team-Board und Konto / Team board and account |
| `datensicherung` | `daten-uebernehmen` | Daten übernehmen / Bring your data |
| danach | `exportieren` | Exportieren / Exporting |
| danach | `konto-loeschen` | Konto löschen / Deleting your account |

Jeder neue Abschnitt verlinkt `/settings#daten`. `#datensicherung` und `#datenschutz` werden auf die lokale Version eingegrenzt („keine Cookies“ gilt nur dort). `legal-pages.test.mjs` erwartet dann 13 Ids.

### 10. Barrierefreiheit (WCAG 2.2 AA)

| Thema | Vertrag |
|-------|---------|
| Rollen | Import-Status `status`; Import- und Löschfehler `alert`; Konflikt `alert`; Fremd-Änderung `status` |
| Ansagen | Genau eine Ausgabe je Ereignis: entweder Toast, Live-Element im Dialog oder Fokus. Kein `announce()` daneben. `#announcer` ist bei offenem Modal inert |
| Fokus | Import öffnen: Dateifeld. Konto löschen öffnen: „Konto behalten“. Nach Schließen: Auslöser. Nie auf `body` |
| Zielgrößen | mindestens 24 px, unter 640 px 44 px (auch Icon-Löschen und Passwort-Anzeigen) |
| Forced Colors | `.note`, `.import-error`, Dialogfuß-Linie mit `CanvasText`; Gefahr-Buttons behalten sichtbaren Rahmen |
| Reduced Motion | keine neuen Animationen; `translate` ohne Transition |
| Reflow | 320 px und 200 % Zoom ohne horizontales Scrollen, lange Namen und E-Mails brechen um |
| Sprache | alle Texte DE/EN, nur `textContent`, keine Servertexte, keine Inline-Styles im HTML |
| axe | beide Themes und Sprachen: Daten-Abschnitt Server, Import-Dialog (leer, Vorschau, Fehler), Konto löschen (leer, Feldfehler), Kontakt verknüpft, Kontakt-Konflikt-Dialog |

---

## Copywriting Contract

| Element | Copy |
|---------|------|
| Primary CTA | „Daten hinzufügen“ (Import), „Export herunterladen“ (Abschnitt) |
| Empty state | `data.server.preview.empty` (Überschrift ist die Vorschau-Überschrift); Export ohne Verlauf: bestehend „Noch kein Export“ |
| Error state | Tabellen unten: Ursache plus Zustand bzw. nächster Schritt |
| Destructive confirmation | Konto löschen: Folgenliste plus Passwort, Button „Konto endgültig löschen“. Kontakt-Konflikt: „Trotzdem löschen“. Keine weitere destruktive Aktion |

Identische Schlüsselmengen in `de.js` und `en.js`. Zahlen mit Plural als `.one` / `.other`.

### Daten-Abschnitt und Export

| Schlüssel | DE | EN |
|-----------|----|----|
| `data.server.intro` | Das Team-Board gehört allen. Du kannst es exportieren und Daten hinzufügen, aber nicht für alle löschen. | The team board belongs to everyone. You can export it and add data, but you cannot delete it for everyone. |
| `data.server.export.hint` | Lädt das gesamte Team-Board samt Anhängen als Datei herunter. Die Datei ist unverschlüsselt. | Downloads the whole team board including attachments as a file. The file is not encrypted. |
| `data.server.export.error` | Der Export konnte nicht erstellt werden. Prüfe die Verbindung und versuche es noch einmal. | The export could not be created. Check your connection and try again. |
| `data.server.add.title` | Daten hinzufügen | Add data |
| `data.server.add.hint` | Übernimmt eine Join-Exportdatei ins Team-Board, zum Beispiel aus dem Gast-Modus. | Adds a Join export file to the team board, for example from guest mode. |
| `data.server.account.title` | Konto | Account |
| `data.server.account.desc` | Löscht dein Konto und deinen Kontakt. Das Team-Board bleibt. | Deletes your account and your contact. The team board stays. |

### Import

| Schlüssel | DE | EN |
|-----------|----|----|
| `data.server.import.help` | Wähle eine Join-Exportdatei (.json). Du siehst zuerst eine Vorschau. | Choose a Join export file (.json). You will see a preview first. |
| `data.server.import.warn` | Es wird nur hinzugefügt, nichts überschrieben oder gelöscht. Andere im Team sehen die importierten Daten sofort. | Data is only added; nothing is overwritten or deleted. Others in the team see the imported data immediately. |
| `data.server.import.ready` | Vorschau für {file} ist bereit. | Preview for {file} is ready. |
| `data.server.import.confirm` | Daten hinzufügen | Add data |
| `data.server.import.cancel` | Nichts hinzufügen | Add nothing |
| `data.server.import.busy` | Daten werden hinzugefügt… | Adding data… |
| `data.server.preview.title` | Das wird hinzugefügt | This will be added |
| `data.server.preview.tasks` | Aufgaben | Tasks |
| `data.server.preview.contacts` | Kontakte | Contacts |
| `data.server.preview.labels` | Labels | Labels |
| `data.server.preview.attachments` | Anhänge | Attachments |
| `data.server.preview.columnsMatched` | Vorhandene Spalten werden genutzt: {names} | Existing columns used: {names} |
| `data.server.preview.columnsNew` | Neue Spalten: {names} | New columns: {names} |
| `data.server.preview.labelsMatched` | Vorhandene Labels werden genutzt: {names} | Existing labels used: {names} |
| `data.server.preview.labelsNew` | Neue Labels: {names} | New labels: {names} |
| `data.server.preview.more` | und {n} weitere | and {n} more |
| `data.server.preview.self` | Dein eigener Kontakt aus der Datei wird mit deinem Konto zusammengeführt. | Your own contact from the file is merged with your account. |
| `data.server.preview.sameEmail.one` | 1 Kontakt mit vorhandener E-Mail wird zusätzlich angelegt. | 1 contact with an existing email will be added as well. |
| `data.server.preview.sameEmail.other` | {n} Kontakte mit vorhandener E-Mail werden zusätzlich angelegt. | {n} contacts with existing emails will be added as well. |
| `data.server.preview.estimate` | Ändert sich das Board inzwischen, können die Zahlen abweichen. | If the board changes in the meantime, the numbers may differ. |
| `data.server.preview.empty` | Die Datei enthält nichts zum Hinzufügen. Wähle eine andere Datei. | The file contains nothing to add. Choose another file. |
| `data.server.import.success` | Import abgeschlossen: {summary} hinzugefügt. | Import complete: {summary} added. |
| `data.server.import.successNone` | Import abgeschlossen: Es gab nichts hinzuzufügen. | Import complete: there was nothing to add. |
| `data.server.count.tasks.one` / `.other` | 1 Aufgabe / {n} Aufgaben | 1 task / {n} tasks |
| `data.server.count.contacts.one` / `.other` | 1 Kontakt / {n} Kontakte | 1 contact / {n} contacts |
| `data.server.count.columns.one` / `.other` | 1 neue Spalte / {n} neue Spalten | 1 new column / {n} new columns |
| `data.server.count.labels.one` / `.other` | 1 neues Label / {n} neue Labels | 1 new label / {n} new labels |
| `data.server.count.attachments.one` / `.other` | 1 Anhang / {n} Anhänge | 1 attachment / {n} attachments |
| `data.server.import.error.invalid` | Diese Datei ist keine gültige Join-Sicherung. Es wurde nichts hinzugefügt. Wähle eine Exportdatei aus Join. | This file is not a valid Join backup. Nothing was added. Choose an export file from Join. |
| `data.server.import.error.network` | Die Vorschau konnte nicht erstellt werden, weil der Server nicht erreichbar ist. Wähle die Datei noch einmal. | The preview could not be created because the server cannot be reached. Choose the file again. |
| `data.server.import.error.unknown` | Der Server hat nicht geantwortet. Versuche es noch einmal; bereits hinzugefügte Daten werden nicht doppelt angelegt. | The server did not respond. Try again; data that was already added will not be added twice. |
| `data.server.import.error.rate` | Zu viele Versuche. Warte einen Moment und versuche es dann noch einmal. | Too many attempts. Wait a moment and try again. |
| `data.server.import.error.duplicate` | Dieser Import wurde bereits ausgeführt. Prüfe das Board. | This import has already been applied. Check the board. |

Die Zeile „Labels“ der Zahlenliste zählt die Labels der Datei; die Aufteilung in vorhandene und neue steht darunter. Wiederverwendet: `data.import.error.{version,size,read}`.

### Konto löschen

| Schlüssel | DE | EN |
|-----------|----|----|
| `data.server.delete.intro` | Wenn du dein Konto löschst, passiert Folgendes: | When you delete your account, this happens: |
| `data.server.delete.sessions` | Du wirst auf allen Geräten abgemeldet. | You are signed out on all devices. |
| `data.server.delete.account` | Dein Konto und dein Kontakt werden gelöscht. | Your account and your contact are deleted. |
| `data.server.delete.assignments` | Deine Zuweisungen werden entfernt. | Your assignments are removed. |
| `data.server.delete.kept` | Aufgaben, Kontakte und Anhänge im Team-Board bleiben für das Team erhalten, ohne Angabe, wer sie angelegt hat. | Tasks, contacts and attachments on the team board stay for the team, without showing who created them. |
| `data.server.delete.final` | Das lässt sich nicht rückgängig machen. | This cannot be undone. |
| `data.server.delete.export` | Vorher exportieren | Export first |
| `data.server.delete.confirm` | Konto endgültig löschen | Permanently delete account |
| `data.server.delete.busy` | Konto wird gelöscht… | Deleting account… |
| `data.server.delete.error.password` | Das Passwort ist falsch. Dein Konto wurde nicht gelöscht. Gib es noch einmal ein. | The password is incorrect. Your account was not deleted. Enter it again. |
| `data.server.delete.error.rate` | Zu viele Versuche. Warte einen Moment und versuche es dann noch einmal. | Too many attempts. Wait a moment and try again. |
| `data.server.delete.error.unknown` | Der Server hat nicht geantwortet. Ob dein Konto gelöscht wurde, ist unklar. Versuche es noch einmal. | The server did not respond. It is unclear whether your account was deleted. Try again. |

„Vorher exportieren“ nutzt im Button diesen Schlüssel und behält beim Export-Zustand den Text `data.export.busy`, danach wieder `data.server.delete.export`. Wiederverwendet: `data.account.title`, `data.account.label`, `data.account.keep`, `field.passwordCurrent`, `error.required`, `auth.password.show`, `auth.accountDeleted`.

### Kontakte

| Schlüssel | DE | EN |
|-----------|----|----|
| `contacts.selfNoteServer` | Das ist dein eigener Kontakt. Er wird mit deinem Konto gelöscht. | This is your own contact. It is deleted together with your account. |
| `contacts.selfNoteLink` | Konto löschen | Delete account |
| `contacts.linkedNote` | Gehört zum Konto von {name} und wird mit dem Konto gelöscht. | Belongs to {name}'s account and is deleted with that account. |
| `contacts.error.linked` | Dieser Kontakt gehört zu einem Konto und kann nicht gelöscht werden. Er wird mit dem Konto gelöscht. | This contact belongs to an account and cannot be deleted. It is deleted with that account. |
| `contacts.deleteConflict.title` | Kontakt löschen? | Delete contact? |
| `conflict.deleteTitle` | Kontakt nicht gelöscht | Contact not deleted |
| `server.delete.contactConflict` | Jemand anderes hat diesen Kontakt inzwischen geändert. Lade den aktuellen Stand oder lösche ihn trotzdem. | Someone else has changed this contact in the meantime. Load the current version or delete it anyway. |
| `conflict.deleteAnyway` | Trotzdem löschen | Delete anyway |

Wiederverwendet: `conflict.load`, `conflict.loaded`, `server.gone.contact`, `contacts.you`, `task.you`, `sync.dialog.changedTask`, `sync.dialog.changedContact`, `sync.dialog.discardHint`, `dialog.close`.

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | none | not required (shadcn nicht verwendet) |
| Third-party | none | not applicable |

---

## Manuelle Prüfungen

- NVDA + Firefox, VoiceOver + Safari: Import-Vorschau, Importergebnis, Passwortfehler und Kontakt-Konflikt je genau einmal. Liest der Konflikt wegen `role="alert"` plus Fokus doppelt, wie in Phase 12 auflösen.
- Echtes Mobilgerät mit Bildschirmtastatur: Task- und Kontakt-Dialog mit Hinweis, fokussiertes Feld sichtbar.
- Hell/Dunkel, Forced Colors, 320 px, 200 % Zoom: Folgenliste, Vorschau, Dialogfüße.

---

## Autonome Entscheidungen

1. Kontakt-Löschen hat heute keinen Bestätigungsdialog (D-23 setzt einen voraus). Empfohlen und gewählt: Normalfall bleibt ohne Rückfrage, ein kleiner Dialog erscheint nur beim Versionskonflikt.
2. Konflikt-Dialog zeigt aktuellen Namen und E-Mail, damit die Wahl nicht blind ist.
3. Kompakter Fuß: Buttons in einer Zeile mit zweizeiligen Labels; „Aufgabe löschen“ unter 400 px als Icon-Button. Lange Labels aus D-16 bleiben erhalten.
4. Alle Dialogfüße werden mobil deckend (heute nur der Task-Fuß).
5. Abstand nach dem Hinweis im `.dialog-body` auf 16 px korrigiert (Befund aus 12-UI-REVIEW).
6. Layout-Ausgleich: `scrollTop`, Rest per `translate`; Sichtbarkeit des Feldes geht vor Positionstreue. Der statische Hinweis darf oberhalb des Sichtbereichs stehen.
7. Die Konflikttexte aus Phase 12 werden nicht gekürzt, weil der statische Hinweis den Blocker ohne Textänderung löst.
8. Kein Fortschrittsbalken beim Export.
9. Vorschau zählt Kontakte mit vorhandener E-Mail als Hinweis; Namenslisten höchstens 10 Einträge.
10. Während Import und Kontolöschung sind Esc und Schließen gesperrt (abweichend vom Busy-Guard aus Phase 12, weil das Ergebnis gemeldet werden muss).
11. Importergebnis als Toast auf der Seite, ohne Neuladen.
12. Konto löschen: kein Bestätigungswort mehr, der Button ist bei leerem Feld aktiv und meldet den Feldfehler.
13. Keine neue Funktion „Mir zuweisen“ und kein neues Abzeichen; der bestehende Zusatz „(Du)“ genügt.
14. Datenschutz-Abschnitt steht nach „Server-Logs“; vier neue Hilfe-Abschnitte mit den oben genannten Ids.
15. Keine neuen Farben, Abstände, Schriftgrößen oder Icons.

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS

**Approval:** approved 2026-12-29 (gsd-ui-checker, 6/6, Copywriting-Flags eingearbeitet)
