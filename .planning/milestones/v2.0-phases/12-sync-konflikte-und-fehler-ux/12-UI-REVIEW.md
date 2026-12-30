# Phase 12: UI-Review

**Geprüft:** 2026-12-29
**Grundlage:** `12-UI-SPEC.md` (approved), ergänzend `12-CONTEXT.md`
**Screenshots:** erfasst in `.planning/ui-reviews/12-shots/` (per `.gitignore` ausgeschlossen). Aufgenommen gegen den echten Server (`tools/e2e-server.mjs`, Port 4174, Wegwerf-DBs danach gelöscht) mit Edge, unter anderem in 1440x900, 768x1024, 375x812, 375x667, 320x568, 812x375 sowie in Hell und Dunkel.

---

## Bewertung

| Säule | Note | Wichtigster Befund |
|-------|------|--------------------|
| 1. Copywriting | 3/4 | Alle 32 Tabellenzeilen stimmen; "dieses Label" benennt das Label nicht |
| 2. Visuals | 3/4 | Boot-Fehler unausgewogen; Übersicht zeigt "Jetzt aktualisieren" dauerhaft |
| 3. Color | 3/4 | Neuer Farbwert `--tint-remote` trotz "keine neuen Farbwerte" |
| 4. Typography | 4/4 | Keine neuen Größen oder Gewichte |
| 5. Spacing | 3/4 | 32 px statt 16 px nach dem Hinweis im Spalten-Dialog; 24 px statt 8 px beim Boot-Fehler |
| 6. Experience Design | 2/4 | Konflikt-Hinweis verdeckt auf kleinen Höhen die fokussierten Felder |

**Gesamt: 18/24**

Befunde: 1 Blocker, 9 Warnungen, 5 Hinweise.

---

## Top 3 Prioritäten

1. **BLOCKER: Konflikt-Hinweis plus Dialogfuß verdecken die Formularfelder (WCAG 2.4.11).** Bei 320x568 ist der Hinweis 335 px hoch, der Fuß 197 px. Für den Inhalt bleiben etwa 11 px; das fokussierte Feld `#title` ist an keinem von drei Messpunkten sichtbar. Bei 375x667 (Hinweis 311 px) ist die fokussierte Beschreibung vollständig verdeckt. Der Nutzer kann seine Eingaben vor "erneut anwenden" nicht prüfen. **Abhilfe:** in `styles/components/dialog.css:68` den Hinweis auch bei `(max-height: 700px)` und `(max-width: 640px)` auf `position: static` setzen. Zusätzlich den Dialogfuß mobil kompakter anordnen und `scroll-padding-block-end` an seine echte Höhe binden (`task-dialog.css:169`). E2E um eine Sichtbarkeitsprüfung des fokussierten Felds ergänzen, nicht nur des Hinweises.
2. **WARNING: Der Fremd-Hinweis verschiebt das Formular während des Tippens.** Das fokussierte Feld springt beim Einsetzen um 124 px (1440x900) bzw. 152 px (375x667), beim Zusatzsatz nach der ersten Eingabe noch einmal um 32 bzw. 56 px. Danach ist `--notice-h` veraltet (108 statt 140 px, 136 statt 192 px). **Abhilfe:** in `src/ui/notify.js` nach dem Einfügen und in `appendNoticeText` (Zeile 43) die Verschiebung über `dialog.scrollTop` ausgleichen und `--notice-h` neu setzen, am besten per `ResizeObserver`. Den Satz `sync.dialog.discardHint` von Anfang an mit ausgeben, dann entfällt der zweite Sprung (Abweichung von Spec 7b, dort nachziehen).
3. **WARNING: Boot-Fehler im Servermodus ist unfertig.** Die Fehlerbox ist 683 px breit, der Button darunter 1112 px, der Abstand 24 px statt 8 px. Beides steht über der `h1`, und darunter bleiben "Aufgabe anlegen", "Archiv" und die Filterleiste sichtbar, obwohl das Board nicht initialisiert wurde. **Abhilfe:** in `src/app/boot-page.js:43-45` Box und Button in einen gemeinsamen Block nach der `h1` setzen (`justify-items: start`) und die unverdrahteten Bedienelemente ausblenden oder sperren.

---

## Stand der Blocker aus Phase 11

| Befund Phase 11 | Stand | Nachweis |
|-----------------|-------|----------|
| Blocker 1: Hinweis außerhalb des Sichtbereichs | Behoben | Hinweis bei 1440x900, 375x812 und 812x375 sichtbar, Fokus auf dem Titel. Die Abhilfe erzeugt den neuen Blocker oben. |
| Blocker 2: "Rückgängig" im Archiv inert | Behoben | Toast liegt im Dialog, `elementFromPoint` trifft den Button |
| Labels-Dialog meldet per Toast hinter dem Modal | Behoben | Dialog-Hinweis mit beiden Aktionen |
| Doppel-Submit, Spalten-Dialog schließt vor Antwort | Behoben | `guard()` und Dialog offen bis Antwort (Code) |
| Undo im Verschiebe-Toast verpufft, doppelte Ansagen | Behoben | `pendingUndo` in `src/board/move.js`; ein Kanal (Code) |
| `.boot-error` ohne Stil, Lesefehlertext, Icon-Abstand | Behoben | Stil vorhanden (siehe Priorität 3), `server.error.read`, `gap: var(--space-xs)` |

---

## Detailbefunde

### Säule 1: Copywriting (3/4)

Erfüllt:
- Die 32 Tabellenzeilen ohne Pluralvarianten wurden maschinell gegen `de.js` und `en.js` verglichen: keine Abweichung. Beide Wörterbücher haben 595 Schlüssel. Die Pluralschlüssel `sync.announce.*` stimmen in DE laut Sichtprüfung.
- Lesefehler haben einen eigenen Text (`src/app/storage-notice.js`, `server.error.read`).

Befunde:
- **WARNING:** `server.conflict.label` (`src/i18n/de.js:46`) sagt "dieses Label", nennt aber keines. Der Hinweis steht oben im Labels-Dialog, die betroffene Zeile kann herausgescrollt sein. Die Pille zeigt den alten Namen, das Feld die eigene Eingabe. Abhilfe: Name per Platzhalter `{name}` in den Titel oder Text aufnehmen.
- **Hinweis:** Der Boot-Fehler nutzt `auth.error.network` ("Bitte versuche es gleich noch einmal"), auch wenn nur das Lesen der Aufgaben scheitert. Die Spec nennt für reine Lesefehler `server.error.read`, verlangt für diesen Fall aber zugleich `showBootError`.
- **Hinweis (Altbestand):** Der Abbrechen-Button der Spalten-Dialoge heißt "Eingabe beenden" (`quickAdd.close`, `src/board/columns.js`). Neben "Änderung nicht gespeichert" ist unklar, ob er verwirft.

### Säule 2: Visuals (3/4)

Erfüllt:
- Hervorhebung in Hell und Dunkel klar erkennbar (2 px Accent-Rand plus Tönung), ohne Maßänderung (`highlight-light.png`, `highlight-dark.png`).
- Sync-Popover sitzt unter seiner Schaltfläche, bei 320 px ohne horizontales Scrollen. Seitenbreite in allen Breiten gleich der Viewportbreite.
- Banner ist ruhig, ohne Rot, mit Icon; mobil Button in voller Breite. Der Primärbutton bleibt Blickfang.

Befunde:
- **WARNING:** Boot-Fehler, siehe Priorität 3 (`boot-error.png`).
- **WARNING:** `dashboard.html:57` enthält den Button "Jetzt aktualisieren" fest in der Statuszeile, und `src/app/sync-status.js` blendet ihn nie aus. Die Spec (Abschnitt 1) sieht ihn für "Automatik aus" vor. Er schiebt sich zwischen Begrüßung und Untertitel, ist das auffälligste Element im Seitenkopf und steht bei sichtbarem Banner doppelt da. Abhilfe: in `paintLine()` den Button nur bei `!sync.enabled` zeigen.
- **Hinweis:** Bei 375 px stapeln sich Dichte, Sync, Archiv, Anlegen und Statuszeile; mit Banner (136 bis 184 px) liegt keine Spalte mehr im ersten Sichtbereich (`banner-server-mobile.png`).

### Säule 3: Color (3/4)

Erfüllt:
- Banner und Dialog-Hinweise nutzen `--border-control` und `--text`, kein Rot, kein Accent.
- Accent neu nur an der Hervorhebung. Die CSS-Dateien der Phase enthalten keine Hex- oder `rgb()`-Werte. `forced-colors` ist für `.is-remote-changed` geregelt.

Befunde:
- **WARNING:** `styles/10-tokens.css:40` führt `--tint-remote` mit eigenen OKLCH-Werten ein. Die Spec verlangt "Keine neuen Farbwerte" und für die Karte `color-mix(in oklch, var(--accent) 10%, var(--surface))`. Die Werte sind eine von Hand gepflegte Kopie dieser Mischung und laufen auseinander, sobald `--accent` oder `--surface` geändert werden. Abhilfe: `color-mix(in oklab, ...)` verwenden (keine Farbtonverschiebung durch das farblose Weiß) oder die Abweichung in der Spec festhalten.
- **Hinweis:** `--element-shadow` (`styles/components/sync.css:65`) wird nirgends gesetzt. Derzeit folgenlos, weil Karten und Zeilen keinen eigenen Schatten haben.

### Säule 4: Typography (4/4)

- `.sync-line` 14 px in `--muted`, Banner- und Hinweistext 16/400, Hinweis-Titel 16/700, Buttons 14/700. Keine neue Größe, kein neues Gewicht (`sync.css`, `dialog.css:77`).
- Kein Abzug. Einziger Randpunkt: "Zuletzt aktualisiert" steht im Popover bewusst in 14 px unter einem 16-px-Schalterlabel, wie in der Spec vorgesehen.

### Säule 5: Spacing (3/4)

Erfüllt: Banner `gap --space-sm`, Hinweis-Padding `--space-md`, Popover `--space-md` und `--space-sm`, Icon zu Text `--space-xs`. Keine neuen freien Abstandswerte; Popover-Breite `min(320px, ...)` wie in der Spec.

Befunde:
- **WARNING:** In Spalten-Dialogen liegt der Hinweis im Grid `.dialog-body`; `margin-block-end` und `gap` addieren sich auf 32 px (`column-conflict.png`: Hinweis endet bei 494, Feld beginnt bei 526). Spec: 16 px. Abhilfe: `.dialog-body > .dialog-notice { margin-block-end: 0; }`.
- **WARNING:** `.boot-error` zum Button: 24 px statt `--space-sm`, weil sich `margin-block-end` (`sync.css:79`) und der Grid-Abstand von `main` addieren.
- **Hinweis:** Im leeren Archiv stößt der Toast ohne Abstand an die Leerzustandsfläche (567 zu 568 px, `archive-toast.png`).

### Säule 6: Experience Design (2/4)

Im Browser bestätigt: Konflikt in Aufgabe, Kontakt, Label und Spalte mit beiden Aktionen und erhaltenen Eingaben; Banner offline, Serverfehler und 429 (Button gesperrt, Wartezeit genannt); Toast im Task- und Archiv-Dialog; Automatik aus auf der Übersicht.

Blocker: siehe Priorität 1 (`conflict-title-320x568.png`, `conflict-375x667.png`). Die Spec sieht `position: static` erst ab `max-height: 500px` vor; diese Schwelle ist für die gemessenen Höhen zu niedrig. Ein Teil der Verdeckung stammt vom Dialogfuß, der schon vor Phase 12 mobil dreizeilig war. Erst der 311 bis 335 px hohe Hinweis macht daraus eine vollständige Verdeckung.

Warnungen:
- **Sprung beim Tippen** durch den Fremd-Hinweis und veraltetes `--notice-h`, siehe Priorität 2. Der Zusatzsatz wird in `src/task/dialog.js:735` und `src/app/contacts/controller.js:590` angehängt.
- **Hinweistext zu lang für mobil:** vier Sätze, zwei Buttons, bei 375 px 311 px hoch, also 38 bis 47 Prozent der Höhe. Kürzen, etwa "Jemand anderes hat diese Aufgabe geändert. Anwenden überschreibt die Änderung, Laden verwirft deine Eingaben."
- **Konfliktwahl ohne Sicht auf die fremde Änderung:** Keiner der Hinweise zeigt, was geändert wurde. Der feldweise Vergleich ist bewusst zurückgestellt (SYNC-F1); hier nur als Risiko vermerkt, ohne Punktabzug.

Nicht geprüft: Screenreader (NVDA, VoiceOver), Firefox und Safari, Forced Colors und reduced motion im Browser, Zurückstellen des Banners während eines Drags, Ablauf der Retry-After-Sperre, EN-Oberfläche visuell.

Nebenbefund außerhalb der Phase: Die Namensfelder der Label-Zeilen sind nicht im Stil der übrigen Eingaben (`label-conflict.png`).

Registry-Audit: entfällt (shadcn nicht verwendet).

---

## Geprüfte Dateien

- `src/ui/notify.js`, `toast.js`, `busy.js`, `modal.js`, `menu.js` (Ausschnitt)
- `src/app/sync.js`, `sync-status.js`, `storage-notice.js`, `boot-page.js` (Ausschnitte), `contacts/controller.js`
- `src/task/dialog.js`, `archive.js`
- `src/board/columns.js`, `labels-dialog.js`, `controller.js` (Ausschnitte), `move.js` (Ausschnitte)
- `src/pages/board.js`, `dashboard.js`
- `src/i18n/de.js`, `en.js`
- `board.html`, `contacts.html`, `dashboard.html`, `settings.html` (Ausschnitte)
- `styles/components/sync.css`, `dialog.css`, `toast.css`, `menu.css`, `card.css`, `task-dialog.css` (Ausschnitte), `styles/10-tokens.css`, `00-reset.css`, `90-utilities.css`
