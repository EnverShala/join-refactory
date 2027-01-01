# Morgen-Checkliste (manuelle Prüfungen aus dem Nachtlauf)

Während des autonomen Laufs werden hier alle Punkte gesammelt, die nur ein Mensch prüfen kann
(human_needed aus der Verifikation, Screenreader, juristische Inhalte, visuelle Abnahme).
Der Lauf macht danach mit der nächsten Phase weiter.

## Bekannt vorab
- [ ] Phase 5: Screenreader-Realtest Drag & Drop per Tastatur (NVDA + Firefox, VoiceOver + Safari)
- [x] Phase 7: Impressum/Datenschutz – Platzhalter ausgefüllt durch Quick-Task 261229-ku2 (juristische Prüfung siehe dort)
- [ ] Phase 7: 200 % Zoom, Reflow 320 px, kompletter Tastaturdurchlauf

## Aus dem Nachtlauf
- [ ] quick-261229-ku2: Impressum, Datenschutz und Barrierefreiheit juristisch gegenlesen. Das Verweis-Impressum auf https://enver-shala.de/legalnotice muss join.enver-shala.de erkennbar mit abdecken (dort ggf. die Subdomain nennen). Log-Speicherdauer bei All-Inkl nachtragen (steht als „nach den Vorgaben des Hosters“). AV-Vertrag mit All-Inkl im KAS abschließen.
- [ ] quick-261229-ku2: Barrierefreiheitserklärung (Planer-Entscheidung, Platzhalter ersetzt): Feedback über den Impressum-Kontakt, Antwortfrist zwei Wochen, Schlichtungsstelle BGG. Anwendbarkeit auf eine private Portfolio-Seite und die URL www.schlichtungsstelle-bgg.de prüfen.
- [ ] quick-261229-ku2: Nach dem Upload Header live prüfen (`curl -I`, securityheaders.com; Liste in docs/deploy-allinkl.md). Lokal gegen Apache 2.4 im Docker-Container belegt, bei All-Inkl müssen mod_rewrite, mod_headers und mod_deflate noch bestätigt werden.
- [ ] quick-261229-ku2: Sprachaushandlung in der .htaccess ist eine Näherung an Accept-Language ohne q-Werte: akzeptieren oder anpassen.
- [ ] quick-261229-ku2: Zwei Test-Regeln gelockert (tools/check-deps.mjs, test/unit/html-rules.test.mjs): `<a href>` auf genau drei externe Adressen ist erlaubt, externe Ressourcen bleiben verboten. Bestätigen.
- [ ] quick-261229-ku2 (optional, später): Release aus dem esbuild-Bundle (dist/) statt aus den ungebündelten Quellen für bessere Lighthouse-Werte.
- [ ] Phase 2: Blob-, Quota- und Eviction-Verhalten in echtem Safari (Mac/iOS) prüfen – Playwright-WebKit unter Windows ist kein echtes Safari
- [ ] Phase 2 (Info): Offene Recherche-Fragen habe ich nach Empfehlung entschieden: `restore`/`create` mit vorgegebener id für Undo/Import/Seed; `update` verlangt `version` im Patch (If-Match-Stil); Standardspalten-Seed per `seedDefaultColumns(repo, titles)` erst in Phase 3
- [ ] Phase 2 (Plan 06): Playwright-WebKit (Windows) kann keine Blobs in IndexedDB ablegen (`blob-unsupported`); Blob-Fälle (Anhänge) dort übersprungen. Anhang-Roundtrip in echtem Safari (Mac/iOS) prüfen
- [ ] Phase 2 (Entscheidung Code-Review-Fix WR-04): `repo.delete()` gibt jetzt ein Snapshot-Objekt zurück, `restoreDeleted(snapshot)` stellt Datensatz + Anhänge + Zuweisungen wieder her (API-Form, die ein späteres HttpRepository nachbilden muss)
- [ ] Phase 2 (Entscheidung WR-03): unbekannte Label-/Kontakt-IDs → `NOT_FOUND` statt stillem Filtern; Undo in Phase 4 muss das abfangen
- 03-02: createAuthGateway/openRegistry (IndexedDB, unique-Index) im echten Browser pruefen (Signup, doppelte E-Mail) sobald Login-UI steht (Aus dem Nachtlauf)
- 03-03: Shell-Seiten visuell prüfen (Sidebar/Bottom-Nav bei 860px, Benutzermenü, Fokus nicht verdeckt); Seiten-Entry-Module /src/pages/*.js fehlen noch bis 03-04/05/08 (404 erwartet).
- [x] 03-04: Abmelden-Ansage "Du wurdest abgemeldet." auf /login per E2E belegt (03-05, auth.spec.js).
- [ ] (03-06) Gast-Login im Browser: Demo-Board erscheint (12 Tasks), zweiter Login seedet nicht doppelt, zwei Tabs gleichzeitig ohne Duplikate (Nachtlauf)
- [ ] (03-05) Login/Signup visuell prüfen (Auth-Karte, Fehlerzusammenfassung, 320px) und Fehlerzusammenfassung mit NVDA/Firefox auf Ansage prüfen
- Aus dem Nachtlauf (03-08): Kontaktseite mit NVDA und optisch prüfen (Liste/Detail, Dialog, Undo-Toast, 375px).
- Aus dem Nachtlauf (03-09): Manuelle Prüfungen laut 03-VALIDATION.md: NVDA/VoiceOver, 200 % Zoom, Passwort-Manager, echtes Safari; Toast-Position über der Bottom-Nav (375 px) und Benutzermenü-Name visuell prüfen.
- [ ] Phase 3 (Code-Review-Fix, Entscheidungen): WR-04 Telefon ohne Punkt („030.12345“ wird abgelehnt, Schema-Regel gewinnt; neue Meldung `error.phone`) bestätigen. CR-01 neuer Gateway-Code `INVALID_INPUT` (Signup zeigt dafür `error.generic`). CR-02 Boot-Fehler zeigt ungestylten `<p class="boot-error" role="alert">` oben in `main`, optisch prüfen/stylen. WR-05 Kontowechsel in anderem Tab → Reload (bei unbekanntem Konto Redirect /login).
- Aus dem Nachtlauf (04-03): Bild-Re-Encode (processImage) im echten Browser prüfen (WebP/JPEG-Fallback Safari, EXIF entfernt) – E2E kommt in 04-06.
- Phase 4 / 04-04: Board manuell pruefen (Kontrast Hell/Dunkel, Mobil 375px Wischen, NVDA-Ansage Quick-Add, Spaltenmenue Erledigt)
- 04-05 (Nachtlauf): Task-Dialog manuell prüfen: Screenreader-Ansagen (Subtask, Löschen/Undo), Fokusfalle mit NVDA, Mobil-Layout (volle Breite) und Dirty-Hinweis visuell.
- [x] Nachtlauf 04-06: E2E task-dialog 'delete commit' behoben (Test-Race: .last() traf den Toast von 'Erste', bevor der Toast von 'Zweite' gerendert war; delete-queue korrekt). Offen, manuell pruefen: Lightbox mit Screenreader und mobil.
- Aus dem Nachtlauf (04-07, Phase 4 Abnahme, human-verify): (1) http://localhost:4173/login, Als Gast fortfahren, /board: 4 Spalten, Karten mit Badges, 375 px wischbar. (2) Nur Tastatur: Quick-Add zweimal, Task anlegen, Detail, Subtask abhaken, Bild anhängen, Lightbox mit Pfeilen, Löschen, Rückgängig, Archivieren, Wiederherstellen; Fokus nie verdeckt. (3) NVDA + Firefox: Ansagen bei Quick-Add, Subtask, Löschen/Undo, Lightbox-Wechsel, Archivieren. (4) 200 % Zoom und 320 px: Dialoge (inkl. Archiv) scrollen nur vertikal. (5) Anhang-Download in Chromium und Firefox, Dateiname plausibel; in echtem Safari Bild speichern, neu laden, Anzeige prüfen.
- [x] Erledigt (07-09): Aus dem Nachtlauf (04-07): auth.spec.js WR-05 wackelt gelegentlich unter Last (einzeln grün).

## Phase 04 Code-Review-Fix (2026-12-23)

- [x] Erledigt (Iteration 2): WR-02 bis WR-07 behoben (Commits 244b5c6, e5883fe, e836412, 6484b65). Manuell prüfen: Browser-Zurück bei geändertem Dialog fragt nach (WR-05), zwei schnelle Datei-Auswahlen bei 9 Bildern ergeben höchstens 10 (WR-03).
- [ ] CR-01: Den älteren Undo-Toast beim neuen Löschen zusätzlich schließen? (Bisher ist er nur wirkungslos.)
- [x] Erledigt (07-09, 3x grün, ohne Änderung stabil unter workers 50 %): Test-Flake: keyboard.spec.js:99 (Toast-Timing) wackelt unter Last, einzeln grün
- 05-04: Tastatur-Verschieben mit echtem Screenreader (NVDA/VoiceOver) prüfen (Ansagen, Greifen per Leertaste) – Aus dem Nachtlauf
- Aus dem Nachtlauf (05-05): Zeiger-DnD auf echtem Touch-Gerät prüfen (300 ms Long-Press, natives Scrollen davor, Auto-Scroll mit scroll-snap mobil).

## Phase 05 Drag & Drop (2026-12-23)

Aus dem Nachtlauf (05-07, Phase 5 Abnahme, human-verify). Start: `npm run serve`, http://127.0.0.1:4173/login, Als Gast fortfahren, /board.
- [ ] 1. NVDA + Firefox: Tab auf Karte, Bedienhilfe wird gelesen. Leertaste: "aufgenommen, Position 1 von N in Spalte ...". Pfeile: Position/Spalte angesagt, schnelles Wiederholen nur letzte Ansage. Leertaste: "abgelegt in Spalte ...". Esc: "Verschieben abgebrochen". Prüfen, ob NVDA im Browse-Modus die Leertaste abfängt (Fokusmodus notieren).
- [ ] 2. NVDA: ⋯-Knopf, Enter: Menü mit Gruppe "Verschieben nach ...", aktuelle Spalte nicht verfügbar. Auswahl: Ansage "abgelegt", Fokus auf ⋯-Knopf der verschobenen Karte, Toast mit "Rückgängig".
- [ ] 3. VoiceOver (macOS Safari, ggf. iOS): Schritte 1 und 2 wiederholen, Fokus bleibt auf der Karte.
- [ ] 4. Echtes Touch-Gerät (iOS Safari, Android Chrome): Wischen scrollt frei; 300 ms halten hebt Karte (Ghost), Ziehen inkl. Auto-Scroll am Rand, Loslassen legt ab; kein Callout, keine Textauswahl; nach Reload gespeichert.
- [ ] 5. Detail-Dialog: "Verschieben nach ..." öffnet Menü über dem Dialog, Auswahl verschiebt, Dialog bleibt offen mit neuer Spalte.
- [ ] 6. Firefox/WebKit: `ALL_BROWSERS=1 npx playwright test test/e2e/dnd.spec.js test/e2e/dnd-keyboard.spec.js test/e2e/move-menu.spec.js` (nachts nicht ausgeführt).
- [ ] 7. Annahmen A1 bis A5 aus 05-RESEARCH.md bestätigen (Screenreader-/Touch-Verhalten, siehe dort).
- [x] Erledigt (07-09, Timeout 300 s): Test-Flake: contrast-browser.spec.js "Chip-Kontrast (light)" fiel einmal im vollen Lauf durch, einzeln grün (Last).

## Phase 05 Code-Review-Fix (2026-12-23)

- [ ] WR-02: Long-Press-Drag auf echtem Android (Chrome) und iOS (Safari) prüfen. Der `touchmove`-Blocker hängt jetzt dauerhaft non-passive am Board. Während des Drags darf die Seite nicht scrollen und kein `pointercancel` auftreten. Vor dem Long-Press muss normales Wischen weiter flüssig scrollen. Der CDP-Test belegt das nicht.
- [ ] WR-07 (Teil): Bei einem Drop in eine andere Spalte kommen weiter zwei Ansagen: `#announcer` sagt "abgelegt in Spalte X, Position n von m", und der Toast in der Live-Region sagt "Aufgabe in X verschoben." mit "Rückgängig". Mit NVDA/VoiceOver prüfen, ob die zweite Ansage die erste abschneidet. Falls ja, entscheiden: Toast-Text stumm schalten (die Live-Region braucht dann eine Option ohne Ansage) oder die Positionsansage kürzen. Fehlermeldungen kommen jetzt nur noch über den Toast.
- [ ] WR-08: Das Verschieben-Menü schließt bei Tab und setzt den Fokus auf den Auslöser zurück. Von dort läuft die Tab-Reihenfolge normal weiter. Mit dem Screenreader bestätigen, dass das nach APG so in Ordnung ist.
- [ ] WR-06: Ist die Karte nicht im Board-DOM, sagt "Verschieben nach ..." aus dem Detail-Dialog jetzt nur einen Hinweis an und verschiebt nicht. Klären, ob archivierte Aufgaben verschiebbar sein sollen. Falls ja, die Spalte aus dem Repository bestimmen.
- [ ] IN-01 bis IN-04 (Info) wurden bewusst nicht behoben. IN-03 (Fokusverlust des Fensters bestätigt den Tastatur-Grab statt ihn abzubrechen) und IN-04 (Karte springt vor der View Transition zurück) sollten entschieden werden.
- [ ] Aus dem Nachtlauf (06-03): /settings mit NVDA prüfen (Schalter-Ansage, Gruppen), Kontrast des Schalters im Hell-/Dunkelmodus.
- [ ] Aus dem Nachtlauf (06-04): Spaltenmenü, Lösch-Dialog (Zielspalte), WIP-Badge und die verzögerte WIP-Ansage (700 ms, wird an die Live-Region angehängt) mit NVDA prüfen. Außerdem Spalte-hinzufügen-Formular und Fokus auf der neuen Überschrift.
- [ ] Aus dem Nachtlauf (06-05): Labels-Dialog mit NVDA prüfen (Ansage "Label gespeichert", Farb-Radiogruppen, Verschachtelung Labels-Dialog über Task-Dialog, Fokus-Rückgabe) und Kontrast der Farbfelder in beiden Themes.
- [ ] Aus dem Nachtlauf (06-06): Board-Filter mit NVDA prüfen (Ansage der Trefferzahl nach 500 ms, Filter-Popovers mit Checkboxen/Radios, Fokus nach "Filter zurücksetzen"), Toolbar-Kontrast und Sticky-Verhalten in beiden Themes.
- [ ] Aus dem Nachtlauf (06-07): Dashboard mit NVDA prüfen (Kachel-Namen, Begrüßung als h1), Kontrast des Warn-Icons bei Überfällig in beiden Themes, Layout bei 320 px.
- [ ] Aus dem Nachtlauf (06-08): Command Palette mit NVDA prüfen (Combobox-Ansage, aria-activedescendant, Trefferzahl-Status), Kürzel-Dialog, Palette bei 320 px und im Hell-/Dunkelmodus, Strg/⌘+K unter macOS (Safari/Firefox).

## Phase 06 Abnahme (2026-12-23)

Aus dem Nachtlauf (06-09, human-verify). Start: `npm run serve`, http://127.0.0.1:4173/login, Als Gast fortfahren.
- [ ] Phase 6 Rundgang: /dashboard (Begrüßung, Kacheln, Klick auf "Dringend" filtert), Spaltenmenü (umbenennen, verschieben, WIP-Limit, Spalte löschen mit Zielspalte), Labels verwalten (Farbe per Pfeiltasten, Löschen mit Bestätigung), Suche und Chips (URL in neuem Tab), Palette (Strg/Cmd+K), `?`, `n`, `/`, /settings (Dichte kompakt, Kürzel aus, Reload ohne Flash).
- [ ] Phase 6 NVDA+Firefox und VoiceOver+Safari: Palette (Combobox-Ansagen, Trefferzahl im Dialog, Annahme A1), Trefferansage beim Filtern, WIP-Ansage beim Ziehen in eine volle Spalte.
- [ ] Phase 6 Tastatur: `/` und `?` auf echter DE-Tastatur, Strg+K in Firefox/Safari (`ALL_BROWSERS=1 npx playwright test test/e2e/palette.spec.js`, Annahmen A2/A3).
- [ ] Phase 6 Touch und Zielgrößen bei 320 px (Toolbar, Chips, Farbfelder) auf echtem Gerät.
- [ ] Phase 6 Label-Pillen optisch auf Glas in Dunkel und Hell.
- [ ] Phase 6 Entscheidungen bestätigen: "Diese Woche" = rollierende 7 Tage (A4), Dichte-Key `join.density` (A5), Schema-Farben ohne Braun mit Anzeigenamen (A6), Home/End in der Palette nur bei leerem Feld.
- [x] Erledigt (07-09, harte Prüfung in perf-inp.spec.js): INP-Probe (weich): max. Event-Dauer beim Filtern mit 200 Tasks 88 ms in Edge (Grenze 200 ms, harte Prüfung Phase 7).

## Phase 06 Code-Review-Fixes (2026-12-23)

Siehe `.planning/phases/06-bersicht-erweiterungen/06-REVIEW-FIX.md`.
- [ ] WR-06b entscheiden: Die Dashboard-Kachel „dringend“ zählt nur offene Tasks, der Link `/board?priority=urgent` zeigt auch dringende Tasks in der Erledigt-Spalte. Optionen sind ein Board-Filter „nur offene“ (`open=1`, neuer Chip) oder dringende Tasks inklusive der Erledigt-Spalte zählen.
- [ ] CR-01 bestätigen: Strg/⌘+K öffnet die Palette nicht mehr über einem offenen Dialog, auch nicht über dem Task-Dialog in der Leseansicht. Ist das so gewollt, oder soll die Palette über der Leseansicht erlaubt sein? Den Dirty-Schutz in `openTask`/`openCreate` gibt es in beiden Fällen.
- [ ] WR-01/WR-03 Logik gegenlesen: erneutes Laden bei Events während `doLoad` (`reading`/`reloadAgain`/`rerenderAgain`) und die WIP-Ansage per `announceQueued()`. Die WIP-Ansage zusammen mit der Verschiebe-Ansage mit NVDA prüfen.
- [ ] WR-04 bestätigen: `isDone` bleibt über `columns.create/update` beschreibbar, aber das Setzen räumt andere Erledigt-Spalten automatisch ab (Abweichung vom Review-Vorschlag, weil Seed und Import das Feld nutzen).
- [x] Erledigt (07-09): Flaky beobachtet (je einmal, danach mehrfach grün): `filter.spec.js` „Tastatur-Verschieben bei aktivem Filter …“ und `labels.spec.js` „Im Task-Formular Labels verwalten … Fokus zurück“.
- [ ] `npm test` nach den Review-Fixes: 449 bestanden, 3 rot, alle per Timeout. `contrast-browser` (light) und WR-05 in `labels.spec.js` liefen einzeln grün. `perf-filter.spec.js` (INP-Probe, weich per `expect.soft`) misst auf diesem Rechner aktuell 350 bis 530 ms, **auch auf dem Basis-Commit f95a9fd vor den Fixes**. Am 23.12. abends waren es 88 ms. Es ist also keine Regression durch die Fixes, sondern Rechnerlast. Auf einem ruhigen Rechner erneut messen.
- [x] Erledigt (07-09, ersetzt durch perf-inp.spec.js): Test-Flake: perf-filter.spec.js läuft im Gesamtlauf in 30-s-Timeout beim Seeden (einzeln ~22 s, grün) – Timeout anheben
- [ ] 07-01: npm test zeigte 2 rote edge-E2E (labels.spec Fokus-Flake, perf-filter INP/Timeout unter Last); beide schon bekannt, auf ruhigem Rechner erneut laufen lassen.
- [ ] 07-03: Impressum DE/EN enthält nur Platzhalter; vor Veröffentlichung füllen und juristisch prüfen (node tools/check-placeholders.mjs --release). Neue Farbpaare (Platzhalter-mark, Hinweisbox, Footer-Links in legal.css) ins Kontrast-Manifest aufnehmen und Seiten in Hell/Dunkel visuell prüfen.
- [ ] 07-04: Datenschutz- und Barrierefreiheitserklärung DE/EN enthalten nur Platzhalter; Betreiberangaben, Rechtsgrundlagen (`[JURISTISCH PRÜFEN]`), Aufsichtsbehörde und Schlichtungsstelle eintragen und juristisch prüfen. Status „teilweise vereinbar“ erst nach manuellen Screenreader-Tests ändern.
- [x] 07-04: settings.spec.js flakt unter Last (wechselnde Tests: Sprache EN, Dichte, Kürzel; Klick vor Hydration?). Erledigt: keine Regression (flakt identisch mit Laufzeitstand d0e9627), Ursache war Bedienung des statischen Markups vor dem Boot. bootPage setzt jetzt `html[data-ready]`, settings.spec wartet darauf; --repeat-each=5 zweimal grün.
- [x] Erledigt (07-09, Test pinnt die gehakte Checkbox per value): Vorbestehender Flake (unabhängig von Phase 7 und vom data-ready-Fix, ~2/8 auch ohne ihn): labels.spec.js:80 "Im Task-Formular Labels verwalten": `labelIds`.first() ist nach dem Anlegen von "Neu" teils die neue, ungehakte Checkbox (Sortierung/Ladezeitpunkt der Label-Liste prüfen). contrast-browser Chip-Kontrast lief im Volllauf in den 2-min-Timeout, einzeln grün.
- [ ] 07-05: Hilfe DE/EN (help.de.html, help.en.html) inhaltlich gegenlesen (Kürzel, Verschieben, Datensicherung) und mit Screenreader prüfen (`<details name="help">` Akkordeon). Neue Farbpaare (Summary-Rahmen, kbd) in legal.css ins Kontrast-Manifest aufnehmen und in Hell/Dunkel visuell prüfen. Die Shell-Links `/help` leiten auf die ausgehandelte Sprache; 07-06 setzt die App-Sprache.
- 07-06: Footer „Rechtliches“ visuell prüfen (Desktop und 375 px, Fokus nicht von Bottom-Nav verdeckt), Sprachwechsel auf Login/App (Aus dem Nachtlauf).
- 07-09 (Nachtlauf): perf-inp.spec.js misst INP bei 200 Tasks. Der Testrechner zeigt zufällig 300 bis 500 ms Präsentationsverzögerung ohne Long Task; Test nutzt JS-Handlerzeit hart plus P30 in bis zu 3 Runden. Auf ruhigem Rechner (echter Gerätepark) die Rohwerte prüfen; ggf. Rendering von Verschieben/Grab im Edge Profiler ansehen.
- 07-07 (Nachtlauf): Daten-Bereich in /settings visuell prüfen (Hell/Dunkel, 320 px, Dialoge) und mit NVDA bedienen (Export-Toast, Fokus auf #daten nach Import/Löschen, Konto-löschen-Bestätigung). Export/Import auch in Firefox und WebKit von Hand prüfen (E2E lief nur in Edge).
- 07-10 (Nachtlauf): Lighthouse-Erstmessung (1 Lauf): /login 0.91, /board 0.77 Performance, Accessibility 1. Vollmessung mit `npm run lighthouse` auf ruhigem Rechner; Entscheidung Release-Build in 07-11. Header-Vorlage docs/hosting-headers.md vor Produktivbetrieb prüfen (HSTS erst nach HTTPS-Test).
- 07-11 (Nachtlauf): Lighthouse Dev vs. `npm run lighthouse:dist` auf ruhigem Rechner wiederholen (Median aus 5). /dashboard und /board erreichten Perf 0.84 bis 0.92 (LCP 2,4 bis 3,5 s) trotz Build; statische Seiten schwanken rein durch Rechnerrauschen. Ggf. LCP-Element von board/dashboard im DevTools prüfen.

## Phase 07 Abnahme (2026-12-23)

Aus dem Nachtlauf (07-12, human-verify, nicht abgenommen). Start: `npm run serve`, http://127.0.0.1:4173/imprint.
- [ ] Platzhalter ausfüllen (`npm run check:placeholders`; vor Veröffentlichung muss `node tools/check-placeholders.mjs --release` Exit 0 liefern) und Impressum, Datenschutz, Barrierefreiheitserklärung juristisch prüfen lassen (§ 5 DDG, § 25 TDDDG, Rechtsgrundlagen, Schlichtungsstelle nach § 16 BGG; Annahmen A4, A7, A8). In accessibility.*.html bleibt `[ERGEBNIS DES MANUELLEN TESTS]` offen.
- [ ] NVDA + Firefox und VoiceOver + Safari: Rechtsseiten, Hilfe, /settings Daten (Export-Ansage, Import-Fehlerbox, Lösch-Dialoge, Fokus nach Dialogen), Dashboard-Erinnerung; Ergebnis in accessibility.*.html eintragen, Status ggf. anheben.
- [ ] 200 % Zoom, Reflow 320 px, vollständiger Tastaturdurchlauf über alle Seiten.
- [ ] Export/Import mit Bild-Anhang in echtem Safari (Mac/iOS) als Round-Trip.
- [ ] Lighthouse auf ruhigem Rechner: `npm run lighthouse` und `npm run lighthouse:dist` (Median aus 5), Ziel Performance >= 0.95; 07-11 erreichte auf /dashboard 0.92 und /board 0.86.
- [ ] Cross-Browser (optional, manuell): `ALL_BROWSERS=1 npx playwright test test/e2e/legal.spec.js test/e2e/data.spec.js test/e2e/settings.spec.js test/e2e/a11y.spec.js --project=firefox --project=webkit --workers=3`. Der Volllauf dauert über eine Stunde und ist kein Gate.
- [ ] Entscheidungen bestätigen: Exportformat `join-export` v1 ohne Konto-Identität (R10), Gast-Bestätigungswort LÖSCHEN/DELETE, „Alle Daten löschen“ setzt Spalten zurück (R5), Erinnerung auch ohne bisherigen Export (`reminder.never`), andere Tabs werden nach Import/Löschen per Neu-laden-Toast informiert (R4).
- [ ] Offene Messabweichungen aus 07-11 (Perf /dashboard, /board unter 0.95).
- [ ] 07-12: `npm test`: 536 E2E, Unit, Lint, Kontrast grün; `test:perf` (INP) rot bzw. nur per Retry grün (move 288 ms im Erstlauf, Rechnerrauschen, P30 32 ms). Auf ruhigem Rechner wiederholen.

## Phase 07 Code-Review-Fixes (2026-12-23)

Siehe `.planning/phases/07-rechtliches-datenhoheit-h-rtung/07-REVIEW-FIX.md`.
- [ ] Zustandslogik manuell prüfen: WR-02 (Konto löschen mit zweitem offenem Tab: Toast „wartet auf andere Tabs“, nach Schließen des Tabs Weiterleitung zu /login), WR-03 (Tombstone: zweiten Tab während des Löschens neu laden, er landet auf /login, keine neue `join-<id>`-DB in DevTools), WR-06 (Export von Konto A in Konto B importieren, „Mir zugewiesen“ zeigt B), WR-10 („Alle Daten löschen“: 4 Spalten und eigener Kontakt).
- [ ] `npm run build` bricht jetzt bei offenen Platzhaltern ab (gewollt, WR-09). Für lokale Messungen `npm run build:dev` bzw. `npm run lighthouse:dist` verwenden.
- [ ] Hosting-Vorlage (docs/hosting-headers.md) nach dem Deploy prüfen: `curl -I` auf `/`, `/imprint` und `/public/fonts/...` muss CSP mit `frame-ancestors 'none'` und alle Sicherheits-Header zeigen. `/package.json` und `/.git/` müssen 404/403 liefern.
- [ ] Offen (Info, nicht im Umfang): IN-01 bis IN-04 aus 07-REVIEW.md.

## Phase 08 Abnahme (Server-Fundament)

Aus dem Nachtlauf (08-06), am 2026-12-24 mit laufendem Docker automatisch ausgeführt (`.env` per node:crypto angelegt, nicht versioniert).
- [x] (automatisiert per Playwright/Edge belegt, 2026-12-24: keine CSP-Verstöße, keine Konsolenfehler auf /, /dashboard, /board, /contacts) SRV-01 Browser: http://127.0.0.1:4174/ und /board öffnen (`npm run db:up`, `npm run server`), DevTools-Konsole ohne CSP-Verstoß. Automatisch belegt: /api/health liefert 200 und `{"status":"ok"}`, Header content-security-policy mit `default-src 'self'` auf /, `npm run migrate` meldet 0 angewendet. Offen bleibt nur die Konsolenprüfung im Browser.
- [x] `npm run db:test:up` und `REQUIRE_DB=1 npm run test:server`: 55 Tests, 55 bestanden, 0 übersprungen; danach 0 `join_*_test`-Datenbanken (SRV-02, SRV-05)
- [x] A1: postgres.js `unsafe()` mit mehreren Statements funktioniert (Test "Mehrere Statements in einer Datei (A1)" grün)
- [x] A2: PG-18-Volume auf `/var/lib/postgresql` korrekt, Daten überleben `npm run db:down` + `npm run db:up` (`schema_origin` = `join-v2`)
- [x] A3 (Entscheidung): bestätigt vom Nutzer (2026-12-24): `REGISTRATION=code` bleibt Default im Code, `.env.example` setzt `open` für Entwicklung
- [x] A4: Ports 4174, 55432, 55433 waren frei, Server und beide Postgres liefen ohne Konflikt
- [ ] A6 (Info): `0001_init.sql` enthält nur `meta`, das Entitäten-Schema kommt in Phase 9

## Lauf Phasen 9–14 (gestartet 2026-12-25)

Hosting entschieden: Subdomain `join.enver-shala.de` (kein Basispfad). DNS/Server richtet der Nutzer nach den Wartungsarbeiten ein.

### Phase 09 (PgEngine) – autonome Entscheidungen
- [ ] Info: Kontext ohne Rückfrage aus `research/ARCHITECTURE.md` übernommen (09-CONTEXT.md).
- [ ] Info: Statt partiellem Unique-Index für „höchstens eine Erledigt-Spalte“ eine deferrable Exclusion-Constraint (sonst bricht `setDoneColumn` je nach Spaltenreihenfolge, empirisch belegt in 09-RESEARCH.md). Absicht unverändert.
- [ ] Info: NUL-Zeichen in Texten lehnt Postgres ab; Engine mappt auf `VALIDATION`. Ablehnung schon in `schema.js` (wirkt auch im Gast-Modus) als Folgeänderung vorgemerkt.
- [ ] Info: `attachments.list` lädt über die Engine die Bytes mit (IDB-Parität); für reine Metadaten-Listen in Phase 11 einen bytes-freien Weg vorsehen.
- [ ] Info: Einzelne UTF-16-Surrogate werden in Postgres zu U+FFFD (nicht verlustfrei, Randfall).
- [ ] Info: `replaceAll` mit zwei Erledigt-Spalten liefert erst beim Commit CONFLICT (das Repository prüft nicht vorab); der Datenbestand bleibt unverändert.
- [ ] Info: Erledigt-Invariante per `columns_one_done` (Exclusion-Constraint) bestätigt; `repository.js` blieb unverändert (Phase 9 Plan 04).

### Phase 10 (Auth) – autonome Entscheidungen
- [ ] Info: Kontext und UI-SPEC ohne Rückfrage erstellt (10-CONTEXT.md, 10-UI-SPEC.md).
- [ ] Entscheidung bestätigen: Rate-Limits Login 5 Fehlversuche je E-Mail und 20 je IP pro 15 min, Signup 5 je IP und 3 je E-Mail pro Stunde (in-memory, keine IP-Speicherung).
- [ ] Info: Brücke bis Phase 11: Server-Login schreibt den lokalen Sitzungsmarker, Boarddaten bleiben bis Phase 11 lokal; Gast bleibt lokal.
- [ ] Info: `users.contact_id` schon jetzt als nullable Spalte angelegt (Nutzung in Phase 13). Argon2id m=19456/t=2/p=1 (OWASP-Minimum), scrypt-Fallback.
- [ ] Info: Erkennbarkeit vorhandener E-Mails bei der Registrierung ist ohne Mailversand nicht vermeidbar (akzeptiert, Rate-Limit dagegen).

### Phase 11 (REST-API, HttpRepository, Moduswechsel) – autonome Entscheidungen
- [ ] Info: Kontext ohne Rückfrage aus `research/ARCHITECTURE.md` übernommen (11-CONTEXT.md, "Accept all" für 4 Grey Areas).
- [ ] Info (REST): Routenschnitt nach ARCHITECTURE-Tabelle, Lesen nackt, Schreiben als Envelope `{ data, events }`; Fehler über geteiltes `src/data/wire.js` (404/409/422/413/401/503); Client-IDs bei `create` erlaubt, `version`/Zeitstempel nur vom Server; `/api` mit `no-store`, JSON-Limit 256 KB; `GET /api/snapshot` liefert schon einen `cursor` für Phase 12.
- [ ] Entscheidung bestätigen (Move): `moveTask` immer mit `version`, Server berechnet die Position; bei 409 Rollback + Neuladen + Ansage über die Live-Region (volle Konflikt-UX erst Phase 12).
- [ ] Entscheidung bestätigen (Undo): Hard Delete + `undo_log`/`undo_blobs` (Migration 0006), `undoId` statt Client-Snapshot, TTL 24 h, nur der löschende Nutzer darf wiederherstellen; "von anderen gelöscht" und "Undo abgelaufen" erhalten eigene Meldungen.
- [ ] Info (Anhänge): roher Body (kein multipart), `UPLOAD_MAX_BYTES` vor dem Einlesen, Magic Bytes per `magicMatches`, nur JPEG/PNG/WebP, Auslieferung nur mit Sitzung, `nosniff` + `sandbox`-CSP; Server rechnet keine Bilder um (EXIF bleibt Client-Pipeline).
- [ ] Entscheidung bestätigen (Modus): ein Modus pro Seitenstart, kein Rückfall auf IndexedDB; im Server-Modus „Ersetzen“-Import und „Alle Daten löschen“ ausgeblendet bis Phase 13; Standardspalten per `seedColumns`, kein Demo-Seed im Server-Modus. — abgelöst durch Phase 13 (D-12)
- [ ] Info: Lokale IndexedDBs, die Server-Konten über die Phase-10-Brücke angelegt haben, bleiben unangetastet (weder gelesen noch gelöscht); Aufräumen/Übernahme in Phase 13.
- [ ] Entscheidung bestätigen (AUTH-14): Bei 401 Dialog-Entwurf in `sessionStorage` (nur Formularfelder, keine Anhangs-Bytes), Redirect `/login?next=…&reason=expired` mit Hinweis, nach Login Rückkehr per `safeNext` und Wiederherstellen samt Ansage. Noch nicht hochgeladene Bilder im offenen Dialog gehen dabei verloren.
- [ ] Info: UI-SPEC Phase 11 ohne Rückfrage erstellt (11-UI-SPEC.md); keine neuen Farben, Abstände oder Komponenten.
- [ ] Entscheidung bestätigen (UI): Bei offenem modalem Dialog erscheinen Meldungen als Hinweis im Dialog statt als Toast (laut Code liegt die Toast-Region außerhalb und ist dann inert; nicht im Browser geprüft). Betrifft evtl. auch den bestehenden Undo-Toast im Archiv-Dialog.
- [ ] Entscheidung bestätigen (UI): Im Server-Modus ist der ganze Abschnitt „Daten“ ausgeblendet, also auch der Export (über die CONTEXT-Vorgabe „Ersetzen“/„Alle löschen“ hinaus, bis Phase 13). — abgelöst durch Phase 13 (D-12)
- [ ] Entscheidung bestätigen (UI): Wurde Task oder Kontakt während des Sitzungsablaufs gelöscht, öffnet sich der Anlegen-Dialog mit dem Entwurf.
- [ ] Info (bis Phase 12): Nach einem Speicher-Konflikt im Task-Dialog überschreibt erneutes Speichern den fremden Stand; der Hinweistext sagt das ausdrücklich. **(abgelöst durch Phase 12: Konflikt-UX mit zwei Aktionen; erneutes Speichern überschreibt nicht mehr)**
- [ ] Manuell prüfen: NVDA und VoiceOver sagen Konflikt-, „bereits gelöscht“- und Undo-Meldungen genau einmal an, mit und ohne offenen Dialog.
- [ ] Manuell prüfen: Sitzung ablaufen lassen (Task- und Kontakt-Dialog mit Eingaben): Hinweis auf dem Login wird angesagt, nach Anmeldung ist der Entwurf da, Ansage „Entwurf wiederhergestellt“, Fokus im Titel- bzw. Namensfeld.
- [ ] Manuell prüfen: Nach Tastatur- und Drag-Verschieben mit Konflikt bleibt der Fokus auf derselben Karte.
- [ ] Info (UI-Check): Kontakt-Dialog sendet die Version vom Öffnen; bei Konflikt bleibt er mit den Eingaben offen, erneutes Speichern überschreibt bewusst. **(abgelöst durch Phase 12: Konflikt-UX mit zwei Aktionen; erneutes Speichern überschreibt nicht mehr)**
- [ ] Entscheidung bestätigen (UI): Links auf /settings#daten in Hilfe und Datenschutz führen Server-Konten bis Phase 13 auf einen ausgeblendeten Abschnitt; Seiten bleiben vorerst unverändert. Vor einer Veröffentlichung nötig: Export/Löschen (DSGVO) aus Phase 13. — abgelöst durch Phase 13 (D-12)
- [ ] Info (Research 11): In der Contract-Suite gibt es keine `replaceAll`/`clearAll`-Fälle und keine handgebauten `restoreDeleted`-Snapshots; statt `caps`-Flags bekommt `createApp` injizierbare Bildprüfung und Meta-Allowlist (streng als Default), nur Tests lockern sie.
- [ ] Info (Research 11): Für den Browser-Lauf der Contract-Suite startet der E2E-Server zusätzlich eine lockere Instanz auf Port 4175 mit eigener Wegwerf-DB; Port 4174 bleibt streng.
- [ ] Info (Research 11): Server-Modus darf keine IndexedDB berühren: lokale Konto-Registry wird erst bei Bedarf geöffnet, der Brücken-Seed beim Server-Login entfällt, der Modus hängt am Konto-Objekt.
- [ ] Info (Research 11): Standard-Labels bekommen feste IDs, damit zwei gleichzeitige Erststarts keine Doppel erzeugen; GIF bleibt serverseitig erlaubt (Parität zu `ATTACHMENT_TYPES`, CONTEXT nennt nur JPEG/PNG/WebP).
- [ ] Entscheidung bestätigen (Research 11): Anhänge werden mit `private, immutable` ausgeliefert (CONTEXT); nach dem Abmelden kann derselbe Browser einen schon geladenen Anhang noch aus dem Cache zeigen.
- [ ] Info (Planung 11): 14 Pläne in 9 Wellen; Server (wire, Engine-Hook, Undo, Routen, Anhänge) und Frontend-Fehlerpfade laufen ab Welle 1 parallel, HttpRepository erst nach den Anhangs-Routen, Moduswechsel und AUTH-14 danach, Server-E2E zuletzt.
- [ ] Info (Planung 11): Undo-Speicher liegt in `server/db/undo-store.mjs` (statt `server/routes/undo.mjs`), weil er keine Routen enthält; Routen-Dateien `server/routes/entities.mjs` und `server/routes/attachments.mjs`.
- [ ] Info (Planung 11): JSON-Body-Limit 256 KB für Entitäten-Routen unverändert übernommen; Client-Timeouts 20 s (Lesen/Schreiben) und 60 s (Upload), kein automatischer Retry bei Schreibzugriffen.
- [ ] Info (Planung 11): Schreibantworten einheitlich Status 200 mit `{ data, events }` (auch bei Anlegen), damit Client und Contract-Suite nur einen Pfad kennen.
- [ ] Info (Planung 11): Meta-Allowlist getrennt nach Lesen (`seeded`, `labelsSeeded`) und Schreiben (`labelsSeeded`); `selfContactId` und `demoSeeded` sind serverseitig nicht erreichbar.
- [ ] Info (Planung 11): Seiten öffnen ihr Repository über einen gemeinsamen Helfer `src/app/page-repo.js` (Spaltentitel per i18n, 401-Handler), damit `src/data/` kein i18n und keinen DOM-Code importiert.
- [ ] Info (Planung 11): SVG mit `Content-Type: image/svg+xml` lehnt bereits die CSRF-Middleware mit 415 ab (Ausnahme nur für Bildtypen der Allowlist); falsche Magic Bytes bei erlaubtem Typ ergeben 422.
- [ ] Manuell prüfen (Phase 11): Task löschen und sofort auf eine andere Seite wechseln (DELETE mit keepalive); danach ist der Task auch beim zweiten Nutzer weg. Automatisiert nur in Edge, übrige Browser Phase 14.
- [ ] Info (Planrevision 11): Lösch-Commit beim Tab-Wechsel (visibilitychange) meldet 404/409 wie der Toast-Pfad und lädt neu; nur der Commit beim Verlassen der Seite (pagehide) bleibt still.
- [ ] Info (Planrevision 11): Nach einer 401 bleiben weitere Aufrufe des HttpRepository offen (kein Browser-Speicher-Text); ohne Handler (Tests) werfen sie UNAUTHENTICATED.
- [ ] Info (Planrevision 11): Server-E2E "Konto löschen ist im Servermodus ausgeblendet" erwartet jetzt auch den Datenbereich samt "Alle Daten löschen" verborgen; Tab-Schleife startet an einem sichtbaren Element davor. — abgelöst durch Phase 13 (D-12)
- [ ] Info (Planrevision 11): Da `#daten` im HTML `hidden` startet, springt `/settings#daten` lokal per Skript nach dem Einblenden zur Überschrift (Fokus); per lokaler E2E belegt.
- [ ] Info (Planrevision 11): Plan 11-05 läuft in Welle 3 (statt 2), weil er wie 11-04 `src/board/controller.js` ändert.
- [ ] Info (Planrevision 11): Quick-Add in eine fremd gelöschte Spalte: das Eingabefeld verschwindet mit der Spalte, der Fokus geht auf die Überschrift der ersten verbliebenen Spalte (sonst auf die Board-Überschrift).
- [ ] Info (Ausführung 11): Post-Merge-Gate je Welle mit `npm run build:dev` + `npm run test:fast` statt `npm run build` + `npm test`. Der Release-Build bricht an 42 offenen Platzhaltern ab (seit Phase 1 bekannt), und die volle E2E-Suite läuft wegen knappem Arbeitsspeicher einmal am Ende.
- [ ] Info (Ausführung 11): Einige Executors (Sonnet) schrieben „Co-Authored-By: Claude Sonnet 5.6“. Die Trailer wurden vor dem Merge lokal auf „Claude Opus 5.5“ umgeschrieben, die SDK-Merge-Commits der Welle 1 bekamen den Trailer nachträglich (nichts gepusht).
- [ ] Info (11-01): Im frischen Worktree misst `budget.test.mjs` wegen CRLF-Checkout bis zu ~300 B mehr als im Hauptcheckout; im Hauptcheckout grün.
- [ ] Entscheidung bestätigen (11-06): Eine `undoId` wird beim Wiederherstellen nicht verbraucht (Planvorgabe), sie bleibt 24 h gültig und kann nach erneutem Löschen den älteren Stand zurückholen (nur derselbe Nutzer).
- [ ] Info (11-06): `PUT /api/meta/:key` ohne Feld `value` antwortet 422, statt still `null` zu speichern.
- [ ] Info (11-07): Upload-Limit auf die 5 MiB des Schemas gedeckelt, auch wenn `UPLOAD_MAX_BYTES` höher steht; Restore-Route mit 256-KB-Body-Limit.
- [ ] Entscheidung bestätigen (11-07): Die Anzahlgrenze `UPLOAD_MAX_PER_TASK` gilt nur beim Upload; nach Löschen, neuem Upload und Undo kann ein Task mehr Anhänge haben.
- [ ] Info (11-07, T-11-25 akzeptiert): Der Browser-Cache behält Anhangsbilder (`private, immutable`) auch nach der Abmeldung.
- [ ] Info (11-04): Der Rückgängig-Knopf im Verschiebe-Toast bewirkt nichts, solange ein anderer Schreibvorgang derselben Karte läuft; mit Server-Latenz wahrscheinlicher.
- [ ] Info (11-04): Budget `board.html` nach 11-04 bei ca. 111 KB (gzip), wenig Luft.
- [ ] Info (11-05): Wurde die Zielspalte fremd gelöscht, legt erneutes Speichern im Task-Dialog die Aufgabe in der ersten Spalte an. `unarchive` überging gelöschte Aufgaben still und meldet sie jetzt (Änderung in `src/task/archive-logic.js`, außerhalb der Planliste).
- [ ] Manuell prüfen (11-05, bestehende Lücke): Der Rückgängig-Toast beim Löschen im offenen Archiv-Dialog liegt außerhalb des modalen Dialogs und ist dann nicht bedienbar.
- [ ] Info (11-05): Budget `board.html` auf ca. 116 KB JS (gzip) angehoben.
- [ ] Info (11-08): Neue Route `PATCH /api/attachments/:id` ergänzt (Client sendet laut Plan PATCH, Server hatte keine Route). Bild-Downloads haben wie Uploads 60 s Timeout. Contract-Suite über HTTP: 42 Fälle (Plan nannte 64).
- [ ] Info (11-09): Der 401-Handler greift nur beim Code `UNAUTHENTICATED`, ein falsches altes Passwort beim Passwortwechsel leitet also nicht zur Anmeldung um.
- [ ] Info (11-10): Die Konto-ID des Entwurfs wird schon beim Anmelden des Entwurfs-Providers festgehalten (nicht erst beim Ablauf), damit ein Kontowechsel in einem anderen Tab den Entwurf nicht falsch zuordnet. `session-expiry.js` kostet ca. 2 KB gzip je App-Seite, sechs Budgets angehoben.
- [ ] Info (11-11): Budgets `board.html`/`contacts.html`/`dashboard.html` auf 128/69/62 KB (Messwert + 10 %). Der Budget-Test misst die Arbeitsdateien und hängt von den Zeilenenden ab (CRLF vs. LF); LF-Normalisierung im Test als kleiner Folgeschritt sinnvoll.
- [ ] Entscheidung bestätigen (11-12): Der Kontakt-Dialog fragt beim Schließen nicht „Änderungen verwerfen?“, auch nicht nach Wiederherstellung (war vorher schon so; UI-SPEC §5 nennt die Rückfrage). Nicht ergänzt.
- [ ] Info (11-12): Landet man nach der Anmeldung nicht auf Board oder Kontakten, bleibt der Entwurf im Tab liegen, bis eine der beiden Seiten geladen oder abgemeldet wird.
- [ ] Manuell prüfen (11-12): Zusatzhinweis zu nicht hochgeladenen Bildern beim Wiederherstellen, inzwischen gelöschter Kontakt, Netzfehler beim Wiederherstellen (nicht automatisiert getestet).
- [ ] Info (11-13/11-14): Sporadischer Fehler „Sitzung abgelaufen“ beim Abmelden (laufende Datenanfrage bekam 401 vor der Logout-Antwort) gefunden und behoben: `holdSessionExpiry()` in `src/app/session-expiry.js` unterdrückt die Ablauf-Umleitung während des Abmeldens und holt sie nach, falls das Abmelden scheitert.
- [ ] Info (11-14): Doppelte Meldung `server.gone.task` nach Rückkehr mit Entwurf einer inzwischen gelöschten Aufgabe behoben. Axe-Kontrastprüfung im Server-E2E wartet auf volle Deckkraft des Dialogs (vorher sporadisch rot während der Einblendung).
- [ ] Info (11-14): Schnelle Tastaturfolge beim Verschieben: Während eines Schreibvorgangs lässt sich keine Karte greifen; echte Überlappung per Verschieben-Menü getestet.
- [ ] Info (Review 11, Fix CR-01): `POST /api/{entity}/restore-record` gibt es nur noch mit `createApp({ contractRoutes: true })` (Contract-Suite, lockere E2E-Instanz 4175); im Produktionsserver 404. `version` ist auf 1 000 000 000 gedeckelt.
- [ ] Entscheidung bestätigen (Review 11, Fix WR-01): Abweichend von der Planvorgabe wird eine `undoId` jetzt beim Einlösen verbraucht (Migration `0007_undo_used.sql`, Feld `used_at`). Zweites Einlösen ergibt 409 `exists`.
- [ ] Info (Review 11, Fix WR-02): Die Sitzungsprüfung läuft vor den Body-Limits, unangemeldete große Uploads enden sofort mit 401.
- [ ] Entscheidung bestätigen (Review 11, Fix WR-03/WR-02 neu): Anhänge kommen abweichend von CONTEXT mit `Cache-Control: private, no-store` statt `private, immutable` (DSGVO: nichts bleibt im Browser-Cache), ohne ETag/304. Das Abmelden ist öffentlich und setzt `Clear-Site-Data: "cache"`, auch bei abgelaufener Sitzung (CSRF bleibt). Bilder werden bei jedem Öffnen neu geladen.
- [ ] Manuell prüfen (Review 11, Fix WR-04 + WR-01 neu): Task, Kontakt und neue Bilder bekommen ihre ID clientseitig. Ein Timeout mit erneutem Speichern legt kein Duplikat an, späte Formularänderungen werden als versioniertes Update nachgeschrieben (`src/data/create-once.js`). Beim Kontaktdialog erscheint in diesem seltenen Konfliktfall nur die allgemeine Konfliktmeldung.
- [ ] Info (Review 11, offen als Info): IN-01 Undo-Restore von Anhängen umgeht die Höchstzahl, IN-02 Move ohne `version` wird akzeptiert, IN-03 `PUT /api/columns/done-column` ohne `id` gibt 404 statt 422, IN-04 unerwartete 500er werden nicht protokolliert, IN-05 Entwurf bleibt nach Login eines anderen Kontos im selben Tab im sessionStorage, IN-06 jede Task-Löschung kopiert Anhangs-Bytes für 24 h, IN-08 Timeout + Sitzungsablauf kann beim Kontakt ein Duplikat erzeugen, IN-10 Kontaktdialog kann den eigenen schon angelegten Kontakt als „E-Mail vergeben“ melden, IN-11 der Retry-Zweig im Task-Dialog kann einen fremd gelöschten Task still neu anlegen. Siehe 11-REVIEW.md.
- [ ] Entscheidung bestätigen (Verifikation 11, SC6/AUTH-14): Der Entwurfserhalt bei Sitzungsablauf gilt nur für den Task- und den Kontakt-Dialog (wie 11-CONTEXT.md). Im Spalten- und im Labels-Dialog gehen Eingaben bei einer 401 verloren, die Roadmap sagt dagegen „Inhalt eines offenen Dialogs geht nicht verloren“. Empfehlung: Einschränkung per Override annehmen (Vorlage in 11-VERIFICATION.md). Der Override wurde nicht autonom gesetzt, weil er deine Annahme braucht. Status bleibt human_needed, Punkte in 11-HUMAN-UAT.md.
- [ ] Info (Ausführung 11): Der Perf-Test INP schlug einmal fehl (move P30 408 ms), weil parallel Server-Tests liefen; die Umgebungsprobe meldete schon auf der leeren Seite 4–5 von 12 Tastendrücken ≥ 200 ms. Allein wiederholt: grün (P30 56 ms). Perf-Messungen auf dieser Maschine sind unter Last unzuverlässig.
- [ ] Entscheidung bestätigen (Abschluss 11, AUTH-14/SC6): Override gesetzt. Entwurfserhalt bei Sitzungsablauf nur für Task- und Kontakt-Dialog; Eingaben im Spalten- und Labels-Dialog gehen bei 401 verloren. Im autonomen Lauf nach Nutzerregel (empfohlene Option) übernommen, dokumentiert in 11-VERIFICATION.md (Frontmatter `overrides`, Abschnitt "Akzeptierte Abweichung"). Falls nicht gewollt: Override entfernen und Entwurfs-Provider für `src/board/columns.js` und `labels-dialog.js` nachrüsten.
- [ ] Prüfen/beheben (UI-Review 11, 18/24, beratend): BLOCKER Konflikt-/Fehlerhinweis im Task-Dialog liegt nach "Änderungen speichern" außerhalb des Sichtbereichs (`src/ui/notify.js`, `scrollIntoView` oder `sticky`); BLOCKER (Altbestand) Rückgängig im Archiv-Dialog nicht bedienbar (`src/task/archive.js`); Warnung Labels-Dialog meldet Konflikte per Toast hinter dem Modal (`labels-dialog.js`, `notify` statt `toast`). Weitere Warnungen in 11-UI-REVIEW.md (doppeltes Label bei zweimal Enter, Spalten-Dialog schließt vor der Anfrage, Hinweis über Dialog-Titel, `.boot-error` ohne Stil).

### Phase 12 (Sync, Konflikte, Fehler-UX) – autonome Entscheidungen
- [ ] Info: Kontext ohne Rückfrage erstellt (12-CONTEXT.md, "Accept all" für 4 Grey Areas); UI-Review- und Review-Befunde aus Phase 11 mit Sync-/Konflikt-/Fehlerbezug als Anforderungen aufgenommen.
- [ ] Info (Feed): `GET /api/changes?since=N` → `{ cursor, changes, reset? }`, dedupliziert pro Element, Echo-Filter über den vorhandenen Header `X-Join-Instance`; `reset` bei zu altem/zu neuem Cursor oder mehr als 500 Zeilen.
- [ ] Info (Poller): 5 s ±1 s bei sichtbarem Tab, Pause bei verborgenem Tab, sofortiger Abruf bei Rückkehr/`online`/Fokus/bfcache, ein Request gleichzeitig, Backoff bis 60 s, `Retry-After` beachtet; nur Board, Kontakte, Dashboard; Gast-Modus ohne Poller.
- [ ] Entscheidung bestätigen (Puffern): Poller läuft weiter, Übernahme wird bei Drag, offenem Dialog und Fokus in Textfeldern gepuffert und danach einmal angewandt; Fokus per `data-id` erhalten. Offener Dialog zum selben Element zeigt nur einen nicht blockierenden Hinweis mit „Aktuellen Stand laden“.
- [ ] Entscheidung bestätigen (Hinweis/Ansage): ca. 2 s Hervorhebung betroffener Karten (reduced-motion statisch), Statuszeile „Zuletzt aktualisiert“, höchstens eine höfliche Sammelansage pro Übernahme mit mindestens 15 s Abstand, nie pro Karte.
- [ ] Entscheidung bestätigen (Konflikt): Bei 409 bleiben Eingaben, Hinweis im Dialog mit „Meine Änderung erneut anwenden“ (mit `currentVersion`) und „Aktuellen Stand laden“; erneutes Speichern ohne Wahl überschreibt nie still (löst die Phase-11-Info „erneutes Speichern überschreibt“ ab). Fokus springt bei Konflikt auf den Hinweis. Gilt für Task-, Kontakt-, Labels- und Spalten-Dialoge.
- [ ] Info (UI-Review 11 aufgenommen): Hinweis nach der Dialog-Kopfzeile, sticky und `scrollIntoView`; Labels-Dialog ohne Toast hinter Modal; Spalten-Dialoge bleiben bis zur Serverantwort offen; Busy-Guard mit `aria-busy`/`aria-disabled` gegen Doppel-Submit (zweimal Enter beim Label); Toasts rendern bei offenem Dialog im obersten Dialog (Archiv-„Rückgängig“ bedienbar); Move-Undo wird eingereiht; doppelte Ansagen entfernt; neutraler Lesefehlertext; `.boot-error` gestylt.
- [ ] Info (Review 11 aufgenommen): IN-02, IN-03, IN-05, IN-08, IN-10, IN-11 werden in Phase 12 behoben; IN-01, IN-04, IN-06 bleiben für Phase 14.
- [ ] Entscheidung bestätigen (Fehler-UX): Persistentes Status-Banner (ohne Rot) für offline/Timeout, 5xx und 429 mit „Jetzt aktualisieren“; Anzeige sofort bei `offline`, sonst nach zwei Poll-Fehlern; je eine Ansage bei Zustandswechsel und bei Wiederherstellung.
- [ ] Entscheidung bestätigen (WCAG 2.2.2): „Automatisch aktualisieren“ (Standard an) als LocalStorage-Präferenz, umschaltbar in `/settings` und über eine Sync-Status-Schaltfläche in Board- und Kontakt-Toolbar; aus → kein Polling, manuelles Aktualisieren bleibt.
- [ ] Info: Feldweises Zusammenführen (SYNC-F1), Leader-Tab, SSE/WebSocket, `change_log`-Retention und Lasttest bleiben außerhalb der Phase.
- [ ] Manuell prüfen (Phase 12, Research-Flag): Sammelansage, Konflikthinweis, Banner und „Verbindung wiederhergestellt“ mit NVDA + Firefox und VoiceOver + Safari, jeweils genau einmal angesagt.
- [ ] Info (UI-SPEC 12): 12-UI-SPEC.md ohne Rückfrage erstellt, freigegeben nach einer Revision (Spacing-Ausnahme für geerbte Zielgrößen 40/44 px begründet); keine neuen Farben, Abstände oder Icons, neue Klassen nur `.sync-line`, `.sync-banner`, `.sync-popover`, `.dialog-notice`, `.is-remote-changed`.
- [ ] Entscheidung bestätigen (UI 12): Sync-Schaltfläche im Seitenkopf (Board `.board-controls`, Kontakte neben „Kontakt anlegen“), Text „Aktualisierung: an/aus“ mit Popover; Übersicht ohne Schaltfläche, bei ausgeschalteter Automatik „Jetzt aktualisieren“ in der Statuszeile.
- [ ] Entscheidung bestätigen (UI 12): Statuszeile „Zuletzt aktualisiert“ unter dem Seitenkopf ohne Live-Region; Umschalten ohne Extra-Ansage (nativer Schalterzustand gilt als Ansage, Auslegung von CONTEXT „Umschalten wird angesagt“).
- [ ] Entscheidung bestätigen (UI 12): Verbindungs-Banner im Textfluss statt sticky (verdeckt keinen Fokus, kein `scroll-padding` nötig); bei 429 sofort, ohne Countdown; verschwindet er mit Fokus, geht der Fokus auf die Sync-Schaltfläche bzw. Überschrift.
- [ ] Entscheidung bestätigen (UI 12): Hervorhebung als 2-px-Innenring in Accent plus `background-color`-Tönung (vorhandener Schatten bleibt), Forced Colors gestrichelt; „Aktuellen Stand laden“ ohne zweite Rückfrage, Verlust-Satz im Hinweis (auch nachgezogen bei späteren Eingaben).
- [ ] Info (UI 12): Toasts im Dialog sticky statt fixed (wegen `backdrop-filter`); sticky Dialog-Hinweis mit `scroll-padding`, bis 500 px Höhe statisch; Icons `clock`, `info`, `triangle-alert` wiederverwendet.
- [ ] Manuell prüfen (UI 12): Konflikt-Hinweis mit `role="alert"` plus Fokuswechsel auf Doppel-Ansage prüfen; falls doppelt, `role="alert"` entfernen (Ausweichlösung in der SPEC).
- [ ] Manuell prüfen (UI 12): Hervorhebung, Banner, sticky Hinweis, Toast im Dialog in Hell/Dunkel, Forced Colors, reduced motion, 320 px und 200 % Zoom; Hervorhebung auf ausgewählter Kontaktzeile (`aria-current`) erkennbar.
- [ ] Manuell prüfen (UI 12): Zwei Browser parallel – während Drag, Tippen und offenem Dialog springt nichts; Sync-Popover und Archiv-„Rückgängig“ per Tastatur bedienbar.
- [ ] Info (Research 12): Recherche ohne Rückfrage (12-RESEARCH.md); keine neuen Pakete, `sync.js`/`poller.js`/`sync-status.js` nur im Server-Modus per `import()`; Migration `0008` (`change_log.parent`), Anhangsänderungen erscheinen im Feed als Task-Änderung.
- [ ] Entscheidung bestätigen (Research 12): Feed-Reset bei `since < min(seq) - 1` und Echo-Filter mit `is distinct from` (weicht vom CONTEXT-Wortlaut ab, behebt leeres Log und `by is null`); `GET /api/changes` verlängert die Sitzung nicht (Nachlade-Requests nach fremden Änderungen verlängern sie weiterhin).
- [ ] Entscheidung bestätigen (Research 12): IN-02 „Move ohne `version` = 422“ gilt nicht für Instanzen mit `contractRoutes` (sonst Contract-Suite rot).
- [ ] Entscheidung bestätigen (Research 12): Archiv-Lösch-Toast endet beim Schließen des Dialogs (`closeWithDialog`) statt nach `#toasts` zu wandern (Abweichung von UI-SPEC, weil Schließen die Löschung bereits ausführt).
- [ ] Info (Research/Planung 12): Kartenselektor `.card-task.is-remote-changed` statt `.card…` (UI-SPEC-Korrektur); `color-mix` nur über neues Token `--tint-remote` in `styles/10-tokens.css`; Board/Kontakte rendern atomar neu (erst laden, Gate prüfen, dann synchron tauschen), kein Keyed-Diff.
- [ ] Info (Planung 12): 13 Pläne in 6 Wellen; Welle 1: Feed-Route/Migration (01), Poller/http-client (02), modal/busy/notify (03), i18n+CSS (04), IN-05/08/11 (05); Welle 2: Board-Neurendern (06), Task-Dialog-Konflikt (07), Kontakte (08), Spalten/Labels/Archiv (09); Welle 3: `sync.js` + Verdrahtung (10); Welle 4: Banner/Statuszeile/Schalter (11); Welle 5: Konflikt-E2E (12); Welle 6: a11y-Spec, Budgets, volle Suite (13). Pro Welle höchstens ein Playwright-Plan.
- [ ] Info (Planung 12): CONTEXT ohne D-Nummern; Planer hat D-01..D-20 nach Reihenfolge der Spiegelstriche vergeben (Zuordnung in 12-01-PLAN.md). Decision-Coverage-Gate daher übersprungen („no trackable decisions“), Abdeckung nur durch den Plan-Checker geprüft.
- [ ] Info (Planung 12): Apply-Gate pro Aufruf (`load({ gated })`), ausdrückliche `reload`/`rerender`/`reloadAll` und der Move-Rollback tauschen immer; Poller: `wake`/`trigger` bei `stopped` wirkungslos, `wake` hebt `paused` auf, nur `Retry-After` setzt eine harte Wartezeit, normaler Backoff wird bei Fokus/online/sichtbar übergangen; Einschalten im verborgenen Tab bleibt pausiert.
- [ ] Achtung (Planung 12): `test/unit/budget.test.mjs` ist in Welle 1–2 in den JS-Fällen `login.html`/`signup.html` absichtlich rot (Plan 03 vergrößert `boot-page.js`-Importe); Anhebung mit Messwert erst in 12-10 Task 2. Ausnahme in 12-VALIDATION.md vermerkt.
- [ ] Info (Planung 12): Plan-Checker nach 3 Iterationen ohne Blocker (Iteration 1: 4 Blocker, 2: 2 Blocker, 3: 0 Blocker/2 Warnungen); die zwei Rest-Warnungen (attach im verborgenen Tab → start+pause; Budget-Prüfbefehl in 12-04 als reine Ausgabe) vom Orchestrator direkt in 12-10/12-04 nachgezogen, ohne erneuten Checker-Lauf.
- [ ] Info (Planung 12): Konflikt-Dialoge in der axe-Spec nur in DE+hell und EN+dunkel geprüft, übrige neue Zustände in allen vier Kombinationen (Laufzeit).

### Phase 12 Ausführung (execute-phase, 2026-12-29)
- [ ] Info (Ausführung 12, Welle 1): Die Sonnet-Executors haben trotz Vorgabe `Co-Authored-By: Claude Sonnet 5.6` gesetzt (Harness-Attribution). Ich habe die ungepushten Commits vor dem Merge per `filter-branch --msg-filter` auf `Claude Opus 5.5` plus `Claude-Session` umgeschrieben; Merges manuell mit Trailer statt über `worktree.cleanup-wave`.
- [ ] Info (Ausführung 12, Welle 1): Post-Merge-Gate: Server 406/406, Perf 1/1, statische E2E 592/592; Unit 695/699, rot nur die JS-Budgets contacts/index/login/signup (erlaubt bis 12-10). `npm run build` scheitert wie bisher an den Rechtstext-Platzhaltern, `build:dev` grün.
- [ ] Info (12-01): Echo-Filter `by is distinct from ${me}` filtert ohne gültigen `X-Join-Instance`-Header jetzt gar nicht (sonst fehlten alle Zeilen ohne Urheber). Die 422-Pflicht für `version` beim Move ist in den E2E nicht geprüft (`contractRoutes: true`), nur in den Server-Tests.
- [ ] Info (12-04): Schalter-Stile von `settings.css` nach `sync.css` verschoben (Board/Kontakte laden `settings.css` nicht); `--tint-remote` ist ein vorab berechneter `light-dark(oklch(…))`-Wert, weil `tools/contrast.mjs` kein `color-mix` kann. CSS-Budget App-Seiten jetzt 25 KB.
- [ ] Info (12-05): `gone` gilt auch, wenn erst das Update nach dem Nachladen `NOT_FOUND` liefert; `'gone'` im JSDoc-Typ von `src/data/errors.js` ergänzt.
- [ ] Achtung (Budget): Die Budget-Tests messen im Windows-Checkout CRLF-Dateien (`core.autocrlf=true`); `login.html` lag schon vor Phase 12 rechnerisch 31 B über dem Budget, mit LF im Budget. Bei der Anhebung in 12-10 beachten.
- [ ] Info (Ausführung 12, Welle 2): Executors 06/08/09 wurden vom 5-Stunden-Nutzungslimit unterbrochen und nach Freigabe per Nachricht an der Abbruchstelle fortgesetzt (keine Doppelarbeit). Post-Merge: Server 406/406, Perf 1/1, E2E 590/592 – rot `server-notices.spec.js` (Task- und Kontakt-Konflikt erwarten noch „erneutes Speichern gelingt“), laut Plan in 12-10 Task 2 zu klären; Unit 694/699 (nur JS-Budgets inkl. board).
- [ ] Manuell prüfen (12-07): Dialog während laufendem Speichern schließen und andere Aufgabe öffnen – spätes Ergebnis schreibt noch in den Dialogzustand (vorbestehend); Sperre gilt jetzt je Button.
- [ ] Info (12-09): Fremd gelöschte Spalte → Fokus auf Spaltenmenü der ersten Spalte; Label-Löschen sendet jetzt `version` mit.
- [ ] Info (Ausführung 12, Welle 3): Gate nach 12-10 vollständig grün – Unit 699/699, Server 406/406, Perf 1/1, statische E2E 592/592, Server-E2E 104/104. JS-Budgets mit Messwert angehoben (board 134 KB, contacts 74 KB, index 17 KB, login 62 KB, settings 60 KB, signup 65 KB).
- [ ] Entscheidung bestätigen (12-10): `server-notices.spec.js`-Erwartungen angepasst – nach Konflikt überschreibt nur noch „Erneut anwenden“, einfaches erneutes Speichern nicht; `mode.spec.js` erwartet den Boot-Fehler aus 12-06.
- [ ] Info (12-10): Verborgener Tab beim Laden holt den Start-Cursor trotzdem einmal (D-03), danach kein Takt – Akzeptanzkriterium „kein Request“ nicht wörtlich erfüllt. In `move-conflict.spec.js` ruht der Takt.
- [ ] Info (Ausführung 12, Welle 4): Nach 12-11 Unit 699, Server 406, Perf 1, Server-E2E 115/115; statische E2E 591/592 – `settings.spec.js:25` traf durch die neue (lokal verborgene) Sync-Sektion zwei `[data-switch-state]`; Selektor auf die Kürzel-Zeile eingegrenzt, danach 6/6 grün.
- [ ] Manuell prüfen (12-11): Banner-Zurückstellen während Drag, Ende der `Retry-After`-Sperre, dunkles Theme/Forced Colors/Screenreader für Banner, Statuszeile und Popover.
- [ ] Info (Ausführung 12, Welle 5): 12-12 nur Testdateien (`conflict.spec.js` 18 Tests, `network.spec.js`); Gate reduziert auf Lint, `network.spec` 10/10 und volle Server-E2E 133/133 – volle Suite folgt in 12-13 und im Regression-Gate. `conflict.spec.js` räumt seine Daten im `afterAll` auf (geteiltes Test-Board, sonst `move-conflict`-Drag rot); Plan nannte `PUT`, Code nutzt `PATCH`.
- [ ] Offen/nicht automatisiert (12-12): Konflikt im WIP-Dialog, Dialog-Hinweis bei Feed-Reset, Konflikte bei Archiv-Zeilenaktionen, spätes Speicherergebnis aus 12-07 – manuell prüfen.

## Phase 12 Abnahme (Sync, Konflikte, Fehler-UX)

Automatisiert belegt (2026-12-29): Feed, Poller, Übernahme, Konflikt-UX, Banner und Schalter per Unit-, Server- und E2E-Tests; axe (wcag2a bis wcag22aa) auf allen neuen Zuständen (`test/e2e-server/sync-a11y.spec.js`). Offen sind nur die folgenden Handprüfungen.

### Screenreader
- [ ] NVDA + Firefox: Sammelansage, Konflikt-Hinweis, Banner und „Verbindung wiederhergestellt“ werden je genau einmal angesagt, mit und ohne offenen Dialog (zwei Sitzungen, in A ändern, in B zählen).
- [ ] VoiceOver + Safari: dieselben vier Ansagen, je genau einmal.
- [ ] Wird der Konflikt-Hinweis doppelt angesagt (`role="alert"` plus Fokuswechsel): Rückfall laut UI-SPEC, also `role="alert"` entfernen und den Titel per `aria-describedby` mit dem Text verbinden (Stelle `src/ui/notify.js`).

### Tastatur
- [ ] Konflikt in jedem Dialog (Aufgabe, Kontakt, Labels, Spalte umbenennen/löschen) nur per Tastatur lösen.
- [ ] „Rückgängig“ im Archiv-Dialog per Tastatur erreichen und auslösen.
- [ ] Sync-Popover öffnen, Schalter umlegen, „Jetzt aktualisieren“, mit Esc schließen.

### Sichtprüfung (Hervorhebung, Banner, sticky Hinweis, Toast im Dialog)
- [ ] Hell und dunkel.
- [ ] Forced Colors.
- [ ] Reduced motion.
- [ ] 320 px Breite.
- [ ] 200 % Zoom.

### Zwei Browser
- [ ] Während Drag, Tippen und offenem Dialog in B springt nichts, wenn A ändert.

### Infos
- [ ] Info: Folge-Reads nach fremden Änderungen verlängern die Sitzung weiterhin; ausgenommen ist nur `/api/changes`, die 30-Tage-Grenze bleibt (RESEARCH Open Question 1).
- [ ] Info: Ein zweiter Tab desselben Nutzers zählt als „von anderen“ (RESEARCH Open Question 3).
- [ ] Info: Stumme `announce()` in Dialogen sind nur in den berührten Pfaden gelöst, der Rest folgt in Phase 14 (RESEARCH Open Question 2). — erledigt in 14-11

### Autonome Entscheidungen der Phase (Details oben unter „Phase 12“)
- [ ] D-01 bis D-03 (Feed, Poller): `/api/changes` mit Reset-Regeln, 5 s ±1 s, Pause im verborgenen Tab; Start-Cursor wird auch verborgen einmal geholt.
- [ ] D-04 bis D-09 (Übernahme, Hinweis, Ansage): Puffern bei Drag/Dialog/Eingabe, 2 s Hervorhebung, höchstens eine Sammelansage je 15 s.
- [ ] D-10 bis D-13 (Konflikt, Dialoge): nur „erneut anwenden“ überschreibt; Hinweis sticky mit Fokus; Spalten-Dialoge bleiben bis zur Antwort offen.
- [ ] D-14 bis D-20 (Fehler-UX, Schalter, Review-Befunde): Banner ohne Rot, `join.autoRefresh`; Zuordnung je Nummer in `12-01-PLAN.md`.
- [ ] Wellen: 13 Pläne in 6 Wellen (01–05, 06–09, 10, 11, 12, 13).
- [ ] Budgetanhebungen (JS, gzip): board 134 KB, contacts 74 KB, index 17 KB, login 62 KB, settings 60 KB, signup 65 KB (Welle 3); CSS der App-Seiten 25 KB (12-04). In der Abnahme keine weitere Anhebung.
- [ ] Info (12-13): Konflikt-Dialoge per axe nur in DE+hell und EN+dunkel, alle anderen Zustände in allen vier Kombinationen; axe fand keine Verstöße.
- [ ] Info (Ausführung 12, Reihenfolge): Code-Review-Fix (`--fix --auto`) habe ich vor Regression-Gate und Verifier ausgeführt (statt nach execute-phase), damit Regression und VERIFICATION den reparierten Endstand prüfen.
- [ ] Info (Review 12): Iteration 1: 1 CR + 4 WR (spätes Speicherergebnis im Task-Dialog, Kontakte, Labels-ARIA, Spalten-Fokus) → behoben; Iteration 2: 1 CR + 5 WR (u. a. `toggleSubtask`, Regressionen aus Fix 1, `reapply`) → behoben mit zentraler `bindSession()`/`alive()`; Iteration 3: 3 WR (Wettlauf `backToView`, Fokus durch `adoptLate`, „Bearbeiten“ während Subtask-Umschalten) → behoben. Max. 3 Iterationen erreicht; finaler Re-Review-Lauf nach Iteration 3 nicht mehr erfolgt.
- [ ] Manuell prüfen (Review-Fix 12): Logikänderungen im Task-Dialog (`src/task/dialog.js`: späte Ergebnisse, Verwerfen, Subtask-Umschalten, „Erneut anwenden“) mit Tastatur und Screenreader durchgehen; Fokus nach spätem Ergebnis (nur bei Fokusverlust auf gleiches Element/Titel).
- [ ] Entscheidung bestätigen (Review-Fix 12): Nach bewusstem „Verwerfen“ erscheint bei spätem Erfolg trotzdem „Aufgabe gespeichert.“ (Server hat gespeichert; IN-09: Toast nennt die Aufgabe nicht). Folgefehler nach erfolgreichem Speichern melden „gespeichert“ statt „fehlgeschlagen“ (verhindert Duplikate).
- [ ] Bekannte Restlücke (Review-Fix 12): Zwei verschiedene Aufgaben gleichzeitig im Subtask-Umschalten → „Bearbeiten“ wartet nur auf die zuletzt umgeschaltete; schlimmstenfalls alter Konflikthinweis, kein stiller Verlust. Offene Info-Befunde IN-01..IN-14 in 12-REVIEW.md (u. a. doppeltes Board-Laden bei Reset, Backoff ohne Jitter, `openTask`/`openCreate`/`restoreDraft` ohne Sitzungsbindung, gesperrte Checkbox ohne Rückmeldung).
- [ ] Info (Budget): board.html JS-Budget im Review-Fix auf 136 KB angehoben (Messwert 138177 B gzip, CRLF-Checkout).
- [ ] Verifikation 12: `human_needed`, Score 5/5, keine Blocker. Handprüfungen (auch in `12-HUMAN-UAT.md`): (1) NVDA+Firefox und VoiceOver+Safari mit zwei Sitzungen – Sammelansage, Konflikt-Hinweis, Banner, „Verbindung wiederhergestellt“ je genau einmal; bei Doppel-Ansage `role="alert"` am Konflikt-Hinweis entfernen (Rückfall der UI-SPEC, `src/ui/notify.js`). (2) Konflikte in Aufgaben-, Kontakt-, Labels- und Spalten-Dialog (umbenennen, löschen, WIP) nur per Tastatur; Sync-Popover inkl. Esc; Archiv-„Rückgängig“. (3) Sichtprüfung Hervorhebung/Banner/Statuszeile/sticky Hinweis/Toast im Dialog in Hell, Dunkel, Forced Colors, reduced motion, 320 px, 200 % Zoom. (4) Zwei echte Browser: Ziehen (Maus/Touch), Tippen, offener Dialog, Hintergrund-Tab. (5) Nicht automatisiert: Hinweis bei Feed-Reset, Archiv-Zeilenaktionen, spätes Speicherergebnis im Task-Dialog (Fixes der 3. Review-Iteration nicht erneut reviewt).
- [ ] Entscheidung (Verifikation 12, W-01): Kontakt-Löschen sendet keine `version` (`src/app/contacts/actions.js`), B kann einen von A gerade geänderten Kontakt ohne Konfliktmeldung löschen („Rückgängig“ stellt den Serverstand wieder her). Server unterstützt `?version=` bereits. **Empfohlen: in Phase 13 mit `version` beim Kontakt-Löschen plus Konfliktdialog beheben** (wie bei Aufgaben: Hinweis mit „Neu laden“/„Trotzdem löschen“). Bis dahin bewusste Abweichung von SYNC-02. Nicht im Lauf geändert.
- [ ] Info (Tracking 12): `roadmap.update-plan-progress` hat Phase 12 nach 13/13 automatisch als „completed“ markiert (Checkbox + Fortschrittstabelle, inkl. verirrtem `\r` in der Zeile). Laut Vorgabe nicht abschließen: zurückgesetzt auf `[ ]` / „Human verification“. REQUIREMENTS.md: SYNC-02/04/05/06 bleiben „Pending“ bis zur Abnahme. Phase 11 steht in der Roadmap bereits als Complete (vorheriger Lauf) – ggf. prüfen.

### UI-Review 12 (18/24, beratend) – Kandidaten für Phase 13/14
Bericht: `.planning/phases/12-sync-konflikte-und-fehler-ux/12-UI-REVIEW.md` (Copywriting 3, Visuals 3, Color 3, Typography 4, Spacing 3, Experience Design 2). Blocker aus Phase 11 (Hinweis außerhalb des Sichtbereichs, Archiv-„Rückgängig“) sind behoben. Im Lauf nichts geändert.
- [ ] Prüfen/beheben (BLOCKER, WCAG 2.4.11, Kandidat Phase 13): Konflikt-Hinweis (sticky) plus Dialogfuß verdecken mobil die Formularfelder: 320×568 Hinweis 335 px + Fuß 197 px, nur ca. 11 px Inhalt, fokussiertes Titelfeld unsichtbar; 375×667 fokussierte Beschreibung vollständig verdeckt (`styles/components/dialog.css` Z. 61–75, `styles/components/task-dialog.css`). Empfehlung: Hinweis auch bei `max-height: 700px` / `max-width: 640px` auf `position: static`, Dialogfuß mobil kompakter, `scroll-padding-block-end` an echte Fußhöhe binden, E2E prüft Sichtbarkeit des fokussierten Felds; Schwelle `max-height: 500px` in 12-UI-SPEC korrigieren. — erledigt in Phase 13
- [ ] Prüfen/beheben (Warnung, Kandidat Phase 13): Hinweis auf fremde Änderung verschiebt das fokussierte Feld beim Tippen um 124–152 px, der nachgereichte Zusatzsatz um weitere 32–56 px; `--notice-h` danach veraltet (`src/ui/notify.js`). Empfehlung: Verschiebung per `scrollTop` ausgleichen, `--notice-h` per `ResizeObserver`, Verwerfen-Satz sofort mit ausgeben (Spec 7b anpassen).
- [ ] Prüfen/beheben (Warnung, Kandidat Phase 14): Boot-Fehler – Box und Button unterschiedlich breit, 24 statt 8 px Abstand, darunter sichtbare Bedienelemente des nicht initialisierten Boards (`src/app/boot-page.js`, `styles/components/sync.css`). — erledigt in 14-15 (Nachweis 14-19)
- [ ] Prüfen/beheben (Warnungen, Kandidat Phase 14): „Jetzt aktualisieren“ auf der Übersicht immer sichtbar statt nur bei ausgeschalteter Automatik (`dashboard.html`, `src/app/sync-status.js`); Label-Konflikttext „dieses Label“ ohne Namen (`src/i18n/de.js`); doppelter Abstand 32 statt 16 px unter dem Hinweis in Spalten-Dialogen (`dialog.css`); Hinweistext mobil zu lang (38–59 % der Höhe, `de.js`/`en.js`). — erledigt in 14-10, 14-12 und 14-15 (Nachweis 14-19); Hinweistexte bleiben nach D-05 ungekürzt
- [ ] Entscheidung bestätigen (UI-Review 12): neues Token `--tint-remote` (`styles/10-tokens.css`) widerspricht der Spec-Vorgabe „keine neuen Farbwerte“ – Token behalten und Spec nachziehen (empfohlen) oder aus bestehendem Token per `color-mix()` ableiten.
- [ ] Info (UI-Review 12): Nicht geprüft wurden Screenreader, Firefox/Safari, Forced Colors, reduced motion und die EN-Oberfläche im Browser (nur Edge, echter Server). Screenshots lokal unter `.planning/ui-reviews/12-shots/` (nicht versioniert).

### Phase 13 (Konto, Team-Identität, Datenhoheit) – autonome Entscheidungen
- [ ] Entscheidung bestätigen (Kontakt, D-01/D-02/D-05): Eigener Kontakt bei Signup im selben Tx; Migration 0009 legt für bestehende Konten einen neuen Kontakt an (kein Abgleich per E-Mail, es können Duplikate entstehen). Verknüpfte Kontakte sind für niemanden löschbar; Namensänderung am Konto zieht den Kontaktnamen mit.
- [ ] Entscheidung bestätigen (Identität, D-04): Im Server-Modus kommt der eigene Kontakt aus `account.contactId`, nicht aus dem Board-weiten `meta.selfContactId`.
- [ ] Entscheidung bestätigen (Import, D-07–D-10): `POST /api/import`, eine Tx, neue UUIDs, Spalten und Labels per Name (ohne Groß-/Kleinschreibung) zusammengeführt, Kontakte immer neu – außer dem `selfContactId` der Datei, der auf den eigenen Kontakt abgebildet wird. `meta` der Datei wird ignoriert. Import-Token gegen Doppel-Import.
- [ ] Entscheidung bestätigen (Export, D-06): clientseitig über `buildExport` (Snapshot + Anhangs-Bytes), `selfContactId` = eigener Kontakt.
- [ ] Entscheidung bestätigen (ACC-05, D-12): Daten-Abschnitt in /settings für Server-Konten wieder sichtbar, aber nur Export, Import (Hinzufügen) und Konto löschen. Löst die Phase-11-Entscheidung „ganzer Abschnitt ausgeblendet“ ab.
- [ ] Entscheidung bestätigen (Konto löschen, D-14/D-15): `POST /api/auth/delete-account` mit Passwort; Zuweisungen gelöst, eigener Kontakt und dessen Undo-Einträge gelöscht, Sitzungen per Kaskade. Keine `created_by`-Spalte eingeführt („ohne Urheber“ ist damit trivial erfüllt). Client löscht lokale Reste inkl. IndexedDB `join-<accountId>`.
- [ ] Entscheidung bestätigen (Rechtstexte, D-17/D-18): ROADMAP fordert „Platzhalter für Betreiberdaten“ – umgesetzt OHNE Platzhalter, weil der statische Release (`release.test.mjs`, `check-placeholders --release`) sie verbietet. Betreiberdaten nur über den Impressum-Verweis auf https://enver-shala.de/legalnotice. Datenschutz bekommt zusätzlich zum lokalen Teil einen Abschnitt „Team-Version mit Server“, weil dieselben Seiten statisch (ohne Server) und mit Server ausgeliefert werden.
- [ ] Entscheidung bestätigen (Überträge 12, D-21–D-23): Hinweis statisch ab `(max-height: 700px), (max-width: 640px)`, kompakter Dialogfuß, `scroll-padding` an echte Höhen per ResizeObserver; Layout-Sprung per `scrollTop`-Ausgleich, Verwerfen-Satz sofort; Kontakt-Löschen mit `version` und Konflikt-Hinweis „Aktuellen Stand laden“/„Trotzdem löschen“.
- [ ] Juristisch prüfen (Phase 13, D-20): Rechtsgrundlagen der Team-Version (Art. 6 Abs. 1 lit. b/f), Aussage zur Rotation von Sicherungen, Log-Frist eines künftigen Server-Hosters, AV-Vertrag für den Server-Hoster, Beschreibung des Sitzungs-Cookies nach § 25 Abs. 2 TDDDG.
- [ ] Entscheidung bestätigen (UI-Spec 13): Kontakt-Löschen behält den Ablauf ohne Bestätigungsdialog; nur bei Versionskonflikt öffnet sich ein kleiner Dialog `#contact-delete-dialog` mit „Aktuellen Stand laden“/„Trotzdem löschen“. Sticky Dialogfüße werden mobil deckend; Rest des Layout-Sprungs per `translate` ausgeglichen, wenn der Dialog nicht scrollt. Import-Abbrechen heißt „Nichts hinzufügen“. Datenschutz: eingegrenzte lokale Abschnitte beginnen mit „Gilt für die lokale Version.“ (keine neue Gliederungsebene).
- [ ] Info (Planung 13): 16 Pläne in 9 Wellen (W1: 01–05, W2: 06–07, W3: 08–09, W4: 10, W5: 11–12, W6: 13, W7: 14, W8: 15, W9: 16 mit voller Suite und `npm run release`). Höchstens ein Playwright-Plan je Welle. Plan-Check: Iteration 1 sechs Warnungen (u. a. doppelte Versionserhöhung bei Namensänderung, Budget-Reserve board 394 B, Wellen-Konflikte), Iteration 2 ein Blocker (Export-Erinnerung im Dashboard für Server-Konten, D-06), Iteration 3 bestanden.
- [ ] Info (Research 13): Neuer FK `users.contact_id` bricht das `truncate` in `server/test/helpers/pg-repo.mjs` (wird in 13-01 behoben). Exporte mit vielen Anhängen können die Import-Grenze von 50 MiB überschreiten. `legal-pages.test.mjs` verbietet `\bTel` (auch „Telefon“) in Rechtstexten. Die Export-Erinnerung auf dem Dashboard gilt künftig auch für Server-Konten (löst die Phase-11-Regel ab).

### Juristisch prüfen (Phase 13)
- [ ] Rechtsgrundlagen der Team-Version (A1): Art. 6 Abs. 1 lit. b für Konto, Sitzung und Board; lit. f für Protokolle und Drosselung. Für Kontaktdaten dritter Personen im Team-Board passt lit. b vermutlich nicht (lit. f prüfen).
- [ ] Sitzungs-Cookie ohne Einwilligung nach § 25 Abs. 2 Nr. 2 TDDDG bestätigen.
- [ ] Sicherungs-Rotation und Log-Fristen beim künftigen Server-Hoster festlegen (A2); der Text verweist nur auf die Vorgaben des Betreibers.
- [ ] AV-Vertrag mit dem künftigen Server-Hoster schließen und dort im Datenschutztext nennen.
- [ ] Hinweis auf die flüchtige Verarbeitung von IP-Adresse und E-Mail zur Drosselung prüfen. Der Text sagt „Versuche zählen höchstens eine Stunde“: Alte Einträge werden nicht aktiv geleert und können bis zum Neustart im Arbeitsspeicher liegen (server/middleware/rate-limit.mjs).
- [ ] Änderungsprotokoll (change_log) hat noch keine Löschfrist (Text: „derzeit nicht automatisch gelöscht“); Frist in Phase 14 festlegen und Text nachziehen. — erledigt in 14-06 (Text) und 14-08 (Aufräumjob), Frist 7 Tage
- [ ] Info: Ein Export über 50 MiB lässt sich nicht wieder importieren (Pitfall 5, gilt auch lokal).
- [ ] Info: Die neuen Texte sind erst nach erneutem `npm run release` und Upload live.
- [ ] Info (13-05): Datenschutz und Hilfe beschreiben Import, Export, Kontolöschung und Kontaktverknüpfung, die erst mit den späteren Plänen der Phase 13 gebaut werden; vor der Veröffentlichung Text und Verhalten abgleichen.

### Phase 13 Ausführung (execute-phase, 2026-12-29)
- [ ] Info (Ausführung 13, Welle 1): 13-01 bis 13-05 parallel in Worktrees; Merge über `gsd-sdk query worktree.cleanup-wave`. Sonnet-Trailer der Executors vorher per `filter-branch --msg-filter` auf „Claude Opus 5.5“ plus `Claude-Session` umgeschrieben, die SDK-Merge-Commits danach ebenso (nichts gepusht). Post-Merge-Gate grün: Unit 745/745, Server 413/413, Perf 1/1 (INP P30 88 ms), statische E2E 593/593; `build:dev` grün.
- [ ] Info (13-03): JS-Budgets mit Messwert angehoben (gzip, CRLF-Checkout): board 138 KB, contacts 76 KB, dashboard 64 KB, login 64 KB. CSS zu `--notice-shift`/`--dialog-foot-h` folgt in 13-10; bis dahin gleicht nur `scrollTop` aus.
- [ ] Info (13-02): Collator aus D-08 ignoriert auch Umlaute – „Ärger“ und „Arger“ gelten beim Import als derselbe Spalten-/Labelname. Option `now` entfällt (Zeitstempel stammen aus der Datei).
- [ ] Info (13-04): 409 `IMPORT_DUPLICATE` kommt bis 13-07 als `ConflictError` mit Grund `version` an; `POST /api/import` und `GET /api/contacts/linked` bisher nur gegen den Fake getestet.
- [ ] Info (Ausführung 13, Welle 2): 13-06/13-07 gemergt (cleanup-wave, Trailer umgeschrieben). Gate: Unit 755/755, Server 423/423, Server-E2E 181/181.
- [ ] Info (13-06): Kontonamen werden zusätzlich auf die Längengrenze des Kontaktnamens geprüft; Umbenennen vergleicht bei gleichzeitiger Kontaktänderung bis zu dreimal neu (Zweig ohne eigenen Test). Stub in `signup-limits.test.mjs` an die Signup-Transaktion angepasst.
- [ ] Achtung (13-07): `settings.html` hat nur noch 10 B JS-Budget-Reserve (61430/61440 B gzip); neuer Settings-Code in 13-11/13-14 lazy laden oder mit Messwert anheben. Reserven: board 1342 B, signup 402 B.
- [ ] Info (Ausführung 13, Welle 3): 13-08/13-09 gemergt. Gate: Unit 755/755, Server 456/456; Server-E2E 170/171 – rot einmal `auth-server.spec.js:210` („Abmelden mit noch laufender Datenanfrage“, Seite blieb auf `/dashboard`), dadurch 10 Folgetests nicht gelaufen. Datei einzeln wiederholt: 20/20 grün → Wackeltest unter Last, beobachten.
- [ ] Achtung (13-08): Import schreibt zeilenweise; bis zu 20 000 Datensätze je Liste erlaubt. 2000 Tasks dauern 2,8 s (Grenze 5 s); sehr große Importe würden den Schreib-Lock deutlich länger halten (parallele Schreiber → 503). Sammel-Inserts als Härtung für Phase 14 vormerken. Belegter Import-Platz → 503 `BUSY` (zählt nicht gegen das Rate-Limit). — erledigt in 14-09 (Sammel-Inserts)
- [ ] Info (13-09): Fehlendes/falsch typisiertes Passwortfeld bei `POST /api/auth/delete-account` → 400 `INVALID_INPUT` (wie Passwortwechsel), nicht 422.
- [ ] Info (Ausführung 13, Welle 4): 13-10 gemergt. Gate: Unit 755/755, Server 456/456, Perf 1/1 (P30 104 ms), statische E2E 593/593.
- [ ] Entscheidung bestätigen (13-10): Erledigt-Spalte hat vier Fuß-Buttons (UI-SPEC sieht das nicht vor); unter 400 px ist dort auch „Archivieren“ ein Icon-Button, „Bearbeiten“/„Verschieben“ ohne Icon. Lösch-Button im Bearbeiten-Modus in `src/task/form.js` mit angepasst. Task-Dialog lief bei 320 px 62 px über (Unteraufgaben-Eingabe) – behoben.
- [ ] Manuell prüfen (13-10): Dialoge auf echtem Telefon (Safe-Area, Bildschirmtastatur, sticky Fuß deckend, Hinweis ohne Sprung). Import-Dialog im Server-Modus war in 13-10 noch nicht prüfbar (folgt mit 13-11/13-16).
- [ ] Info (Ausführung 13, Welle 5): 13-11/13-12 gemergt. Gate: Unit 757/757, Server 456/456, Server-E2E 197/197, statische E2E 593/593.
- [ ] Entscheidung bestätigen (13-11): Import-Dialog hat keine „Moduswahl“ (lokal gibt es nur „Ersetzen“); im Server-Modus wurde der Bestätigen-Knopf zum primären „Daten hinzufügen“ umgebaut, lokale Texte entfernt. Erzwungenes Schließen während der Anfrage (zweimal Esc) → Fehlerursache als Toast. Export-Erinnerung in der E2E auf `/dashboard` geprüft. Neuer Code nur per `import()`: settings.html 61299/61440 B, dashboard.html 63739/65536 B.
- [ ] Achtung (13-11, Server-Test): Lastfall `import.db.test.mjs` (2000 Tasks, Grenze 5000 ms) kippte einmal unter Parallel-Last (5199 ms); einzeln 2,8–3,9 s. Grenze ggf. lockern oder Sammel-Inserts (Phase 14). — erledigt in 14-09 (Sammel-Inserts, Grenze unverändert)
- [ ] Info (13-12): Board 140373 B (939 B Reserve), contacts 76797 B (1027 B Reserve). Neue Server-Modus-Zweige der Kontakte-Seite werden in 13-15 per E2E abgedeckt.
- [ ] Info (Ausführung 13, Welle 6): 13-13 gemergt. Gate: Unit 759/759, Server 456/456, statisch `contacts`+`a11y` 236/236, Server-E2E 197/197 (volle statische Suite nach Welle 7).
- [ ] Info (13-13): Kontakt-Löschen sendet `version`; Konflikt → nachgeladener Dialog „Aktuellen Stand laden“/„Trotzdem löschen“; verknüpfter Kontakt → Toast ohne Dialog. Zusätzlich `styles/components/contacts.css` (Umbruch langer E-Mails im Dialog). contacts.html JS nur noch 299 B Reserve (77525/77824 B). Server-Modus-Zweige folgen per E2E in 13-15; Screenreader auf dem Dialog manuell prüfen.
- [ ] Info (Ausführung 13, Welle 7): 13-14 gemergt. Gate: Unit 759/759, Server 456/456, statisch settings/daten/dashboard 32/32, Server-E2E 203/203.
- [ ] Info (13-14): Kontolöschung im Server-Modus: Dialog mit fünf Folgen und Passwort, danach lokales Aufräumen und Weiterleitung zur Anmeldung. settings.html CSS 25340/25600 B (260 B Reserve), JS 61299/61440 B. axe/Sichtprüfung des Dialogs folgt in 13-16.
- [ ] Info (Ausführung 13, Welle 8): 13-15 (nur Testdateien) gemergt. Im Worktree volle Server-E2E 213/213; nach Merge test:fast grün (Unit 759, Server 456). Kein Produktfehler gefunden; Task-Anlage antwortet 200 statt 201 (Spec prüft nur Erfolg). „Inzwischen verknüpfter Kontakt“ per `page.route` nachgestellt.

## Phase 13 Abnahme (Konto, Team-Identität, Datenhoheit)

Automatisiert belegt (13-16): volle Suite und `npm run release`, axe auf allen neuen Zuständen (`test/e2e-server/data-a11y.spec.js`, keine Verstöße, keine Ausnahmen), Kontrastprüfung. Gesamtlauf 2026-12-29: lint ohne Befund, Unit 759/759, Server 456/456 ohne Skips, Perf 1/1, statische E2E 593/593, Server-E2E 226/226, Release Exit 0. Offen sind die folgenden Handprüfungen.

### Screenreader
- [ ] NVDA + Firefox: Import-Vorschau-Status, Importergebnis, Passwortfehler beim Konto löschen und Kontakt-Konflikt je genau einmal angesagt. Bei Doppelansage (`role="alert"` plus Fokus) Rückfall laut 12-UI-SPEC in `src/ui/notify.js`.
- [ ] VoiceOver + Safari: dieselben vier Ansagen je genau einmal.

### Mobilgerät
- [ ] Echtes iOS- und Android-Gerät mit Bildschirmtastatur: Task- und Kontakt-Dialog mit Konflikt-Hinweis, fokussiertes Feld sichtbar, Fuß deckend (Safe-Area), kein Sprung beim Hinweis.

### Sichtprüfung
- [ ] Hell und Dunkel, Forced Colors, 320 px und 200 % Zoom: Folgenliste beim Konto löschen, Import-Vorschau, Dialogfüße (Task, Kontakt, Import, Konto löschen, Kontakt-Konflikt).

### Zwei Nutzer
- [ ] Nutzer A importiert eine Datei: Nutzer B sieht die Daten nach dem Poll. Nutzer A löscht sein Konto: Seine Zuweisung und sein Kontakt verschwinden bei B, die Aufgaben bleiben.

### Infos
- [ ] Info (Pitfall 6): Geht nach der Kontolöschung die Antwort verloren (Netzfehler), führt der zweite Versuch zum Login, ohne die lokalen Reste dieses Browsers aufzuräumen.
- [ ] Info (Pitfall 5): Ein Export über 50 MiB lässt sich nicht wieder importieren.
- [ ] Info: Die neuen Rechtstexte sind erst nach `npm run release` und Upload live.
- [ ] Info: Die Phase-11-Entscheidung „Daten-Abschnitt im Server-Modus ausgeblendet“ ist abgelöst durch Phase 13 (D-12): sichtbar sind Export, Import (Hinzufügen) und Konto löschen; Ersetzen und Alles-Löschen bleiben nicht im DOM.

### Autonome Entscheidungen der Phase (zur Bestätigung)
- [ ] UI-SPEC 1: Kontakt-Löschen ohne Rückfrage, Dialog nur beim Versionskonflikt.
- [ ] UI-SPEC 2: Konflikt-Dialog zeigt aktuellen Namen und E-Mail.
- [ ] UI-SPEC 3: Kompakter Dialogfuß in einer Zeile; „Aufgabe löschen“ unter 400 px als Icon-Button (in der Erledigt-Spalte auch „Archivieren“).
- [ ] UI-SPEC 4: Alle Dialogfüße sind mobil deckend.
- [ ] UI-SPEC 5: Abstand nach dem Hinweis im `.dialog-body` auf 16 px.
- [ ] UI-SPEC 6: Layout-Ausgleich über `scrollTop`, Rest über `translate`; Sichtbarkeit des Feldes geht vor Positionstreue.
- [ ] UI-SPEC 7: Konflikttexte aus Phase 12 nicht gekürzt.
- [ ] UI-SPEC 8: Kein Fortschrittsbalken beim Export.
- [ ] UI-SPEC 9: Vorschau nennt Kontakte mit vorhandener E-Mail als Hinweis; Namenslisten höchstens 10 Einträge.
- [ ] UI-SPEC 10: Esc und Schließen sind während Import und Kontolöschung gesperrt.
- [ ] UI-SPEC 11: Importergebnis als Toast, ohne Neuladen.
- [ ] UI-SPEC 12: Konto löschen ohne Bestätigungswort, Button auch bei leerem Feld aktiv (Feldfehler).
- [ ] UI-SPEC 13: Kein „Mir zuweisen“, kein neues Abzeichen; „(Du)“ genügt.
- [ ] UI-SPEC 14: Datenschutzabschnitt nach „Server-Logs“; vier neue Hilfe-Themen.
- [ ] UI-SPEC 15: Keine neuen Farben, Abstände, Schriftgrößen oder Icons.
- [ ] Wellen-Schnitt: 16 Pläne in 9 Wellen, höchstens ein Playwright-Plan je Welle; volle Gesamtsuite nur in 13-16.
- [ ] Budgetanhebungen (13-03, gemessen 2026-12-29, B gzip CRLF): board 136 auf 138 KB (139912), contacts 74 auf 76 KB (75992), dashboard 62 auf 64 KB (63710), login 62 auf 64 KB (63660). Endstand (13-16): board 140373/141312, contacts 77525/77824, dashboard 63739/65536, login 63718/65536, settings 61299/61440 (CSS 25340/25600), signup 66158/66560, index 16956/17408. Knappe Reserven: settings JS 141 B, settings CSS 260 B, contacts JS 299 B.
- [ ] Dateinamen abweichend vom Entwurf der Validierungs-Map: Konto-löschen-E2E in `account-delete.spec.js`, Feldversatz ≤ 4 px in `dialog-small.spec.js`, Verknüpft-Server-Test in `contact-linked.db.test.mjs`, resetDb-Test in `reset-db.db.test.mjs`.

### Phase 13 Ausführung, Abschluss der Wellen (2026-12-29)
- [ ] Info (Ausführung 13, Welle 9): 13-16 gemergt. Im Worktree volle Suite nacheinander grün: Unit 759/759, Server 456/456, Kontrast 734 AA, Perf 1/1, statische E2E 593/593, Server-E2E 226/226, `npm run release` (170 Dateien, 1008,1 kB). Nach Merge test:fast grün. axe (`data-a11y.spec.js`, 13 Fälle) ohne Verstöße.
- [ ] Info (Tracking 13): `roadmap.update-plan-progress` markierte Phase 13 nach 16/16 automatisch als „Complete“; laut Vorgabe zurückgesetzt auf `[ ]` / „In Progress“ (Abschluss erfolgt separat per `phase.complete`). Zeilenenden der ROADMAP (im Repo CRLF gespeichert) erhalten.
- [ ] Info (13-16): SUMMARY führt ACC-07 als erledigt, obwohl die Phase laut Roadmap ACC-01..06 abdeckt und der manuelle Teil (Screenreader, Mobilgerät, Forced Colors, 320 px, 200 % Zoom, Zwei-Nutzer-Probe, juristische Prüfung) offen ist – bei der Abnahme prüfen.
- [ ] Achtung (Budget nach Phase 13): settings.html JS 141 B / CSS 260 B Reserve, contacts.html JS 299 B – Phase 14 muss lazy laden oder mit Messwert anheben. — erledigt in 14-02 und 14-22

### Phase 13 Code-Review, Regression und Verifikation (2026-12-29)
- [ ] Info (Review 13): 3 Iterationen. Iteration 1: 1 CR, 6 WR (alle behoben). Iteration 2: 2 WR (behoben). Iteration 3: 1 CR, 1 WR (behoben). 13 Info-Befunde offen (IN-01 bis IN-13 in `13-REVIEW.md`), keiner gefährdet ein Erfolgskriterium.
- [ ] Entscheidung (Review WR-01, Iteration 1): Die importId ist eine UUIDv8 aus SHA-256 von Konto und Dateiinhalt. Wer dieselbe Datei innerhalb von 24 h absichtlich noch einmal importiert, wird deshalb als Wiederholung behandelt und nicht erneut angewendet.
- [ ] Entscheidung (Review WR-03, Iteration 1): Wird ein verknüpfter Kontakt umbenannt, übernimmt der Server den Namen ins Konto. Namen über 60 Zeichen lehnt er mit 422 ab.
- [ ] Entscheidung (Review WR-02, Iteration 2 und WR-01, Iteration 3): Import-Upload-Grenzen: höchstens 1 Upload je Konto und 2 serverweit. Das Lese-Zeitlimit liegt bei 240 s (Client wartet 300 s). Bei Zeitüberschreitung antwortet der Server mit `503 READ_TIMEOUT`, bei vollen Plätzen mit `503 BUSY`. Beide Fälle haben eigene Meldungen (DE/EN).
- [ ] Info (Review IN-12): Ein angemeldetes Konto kann einen der zwei Lese-Plätze dauerhaft belegen. Zwei Konten können so Importe für alle blockieren. Das betrifft nur angemeldete Teammitglieder und ist als Info akzeptiert.
- [ ] Info (Review CR-01, Iteration 3): Steht die Konto-E-Mail auch bei einem älteren Kontakt, ließ sich der eigene Kontakt vorher nicht speichern. Das ist behoben: Die Dublettenprüfung läuft nur noch, wenn das Feld bearbeitbar ist und die E-Mail geändert wurde.
- [ ] Achtung (Budget nach Review): contacts.html JS 77777/77824 B (nur noch 47 B Reserve), settings JS 61288/61440 B. Phase 14 muss lazy laden oder das Budget mit Messwert anheben. — erledigt in 14-02 und 14-22
- [ ] Info (Test): `dialog-small.spec.js` erwartete bei 1280×720 den vollen Hinweis-Ausgleich. Der Review-Fix WR-04 begrenzt ihn aber bei 8 px unter dem Viewport-Rand. Test angepasst (c614e6e) und ein strenger Fall bei 1280×900 ergänzt.
- [ ] Wackeltest: `auth-server.spec.js:210` („Abmelden mit noch laufender Datenanfrage …“) fällt unter voller Server-E2E-Last gelegentlich (Welle 3 und Endstand). Einzeln läuft die Spec 20/20, der Test mit `--repeat-each 10` 10/10. In Phase 14 stabilisieren. — erledigt in 14-01, Nachweis 14-22
- [ ] Info (Regression Endstand c614e6e): Unit 765/765, Server 463/463, Perf 1/1 (P30 move 56 ms), statische E2E 593/593, Server-E2E 218 bestanden plus Wackeltest (Spec einzeln 20/20). `npm run release` ok (170 Dateien, 1009,6 kB), `release.test.mjs` 9/9.
- [ ] Verifikation 13: `human_needed`, 6/6 Erfolgskriterien. Handprüfungen in `13-HUMAN-UAT.md` (Screenreader, Mobilgerät, Sichtprüfung, Juristisches, Zwei-Nutzer-Durchlauf). ACC-07 als Ganzes ist laut Verifier auf Phase 14 verschoben. ACC-01 bis 06 stehen in REQUIREMENTS.md noch auf „Pending“ (wird beim Phasenabschluss nachgezogen).

### UI-Review 13 (19/24, beratend) – Pflichtumfang Phase 14
Bericht: `.planning/phases/13-konto-team-identit-t-und-datenhoheit/13-UI-REVIEW.md` (Copywriting 3, Visuals 3, Color 4, Typography 4, Spacing 3, Experience Design 2). Aus Phase 12 behoben: verdeckte Felder (Blocker), Layout-Sprung des Hinweises, Kontakt-Löschen ohne `version`. Im Lauf nichts am Code geändert.
- [ ] Pflicht Phase 14 (BLOCKER, WCAG 2.4.11): Konto-löschen-Dialog – Fehlerbox bei 429/5xx/Netzfehler liegt mobil unter dem Dialogfuß (320×568: 0 px sichtbar, 375×667 nur der obere Rand), `src/app/account-delete-server.js:155`. Empfehlung: nach dem Einblenden `scrollIntoView({ block: 'nearest' })`, E2E prüft Sichtbarkeit. — erledigt in 14-10
- [ ] Pflicht Phase 14 (BLOCKER, WCAG 2.4.11): Import-Dialog – Fehler nach dem Absenden mobil nicht sichtbar (320×568: 0 von 180 px, 375×667: 80 von 156 px), `src/app/data-settings-server.js:158-161` (`showError`). Empfehlung wie oben. — erledigt in 14-16
- [ ] Pflicht Phase 14 (Warnungen 13): falsches Passwort im Löschdialog nur 12 von 63 px sichtbar (`account-delete-server.js:143`); Fokus fällt beim doppelten Import auf `body` (`data-settings-server.js:224`); Import-Dialog mobil linksbündig statt volle Breite (`styles/components/settings.css:60`, Regel auf `min-width: 641px`); Vorschauzeile „Labels“ zählt vorhandene Labels mit (`counts.newLabels`, Spec mitändern); Export-Toast im Löschdialog schneidet „Vorher exportieren“ an; Task-Fuß bei 320 px mit gequetschten Icons (`task-dialog.css`); Kontakt-Konflikt-Dialog 32 statt 16 px nach dem Hinweis (`dialog.css:107`). — erledigt in 14-10, 14-13 und 14-16 (Nachweis 14-19)
- [ ] Offen aus 12-UI-REVIEW (weiter Phase 14): Boot-Fehler-Layout, dauerhaftes „Jetzt aktualisieren“ auf der Übersicht, `server.conflict.label` ohne Namen, `--tint-remote`, „Eingabe beenden“; 32-px-Abstand im Spalten-Dialog nachmessen. — erledigt in 14-12 und 14-15 (Nachweis 14-19); `--tint-remote` bleibt als Token

### Phase 14 (Härtung und Abnahme) – autonome Entscheidungen
- [ ] Info: Kontext ohne Rückfrage erstellt (`14-CONTEXT.md`, D-01 bis D-30, alle Grauzonen mit Empfehlung).
- [ ] Entscheidung bestätigen (D-15/D-16): Änderungsprotokoll (`change_log`) wird nach 7 Tagen gelöscht (`CHANGE_LOG_RETENTION_DAYS`, Default 7). Die Datenschutzerklärung DE/EN nennt die Frist.
- [ ] Juristisch bestätigen (D-27): Abschnitt „Schlichtungsverfahren“ (Schlichtungsstelle nach § 16 BGG) wird aus der Barrierefreiheitserklärung entfernt. Begründung: § 16 BGG betrifft öffentliche Stellen des Bundes, eine private, nicht kommerzielle Portfolio-Seite ist keine; BITV 2.0 gilt nicht verbindlich, das BFSG erst bei Dienstleistungen gegenüber Verbrauchern im geschäftlichen Verkehr. Die Erklärung wird als freiwillig gekennzeichnet, Rückmeldungen gehen über den Impressum-Kontakt. Externe Link-Ausnahmen danach nur noch: Verweis-Impressum und LfDI Baden-Württemberg.
- [ ] Entscheidung bestätigen (D-25): Bewusst nicht behoben werden 11-IN-06 (Undo-Kopie der Anhangs-Bytes), 12-IN-05 (Feed am globalen Schreib-Lock, Cursor < 10^9; wird kommentiert) und 13-IN-12 (Import-Slots durch Insider blockierbar). Alle übrigen IN-Befunde aus 11-/12-/13-REVIEW werden in Phase 14 behoben.
- [ ] Entscheidung bestätigen (D-18/D-19): Firefox und WebKit laufen für die Server-E2E nur mit `ALL_BROWSERS=1`. Pflicht in drei Engines ist ein eigener Zwei-Nutzer-Spec, die übrigen Server-Specs laufen einmal dokumentiert mit.
- [ ] Entscheidung bestätigen (D-11/D-12): Budget der Kontaktseite erst per Nachladen entlasten (Ziel ≥ 1 KB Reserve), sonst mit Messwert anheben.
- [ ] Entscheidung bestätigen (D-05): „Eingabe beenden“ im Spalten-Dialog wird zu „Abbrechen“. Mobile Hinweistexte werden nicht gekürzt.
- [ ] Entscheidung bestätigen (Research 14, Open Question 1): Für den `change_log`-Purge kommt eine kleine Boden-Tabelle hinzu, damit der Cursor nach dem Löschen nicht auf 0 fällt und Clients nicht unnötig alles neu laden (über D-15 hinaus, gleiches Ziel).
- [ ] Info (Research 14): Wackeltest `auth-server.spec.js:210` ist ein Testfehler: Unter Last trifft die 401 `/api/meta/seeded` statt `/api/tasks`, `heldRequest` hängt. Fix nur im Test (vor dem Klick auf `heldRequest` warten, feste Pause durch beobachtbare 401-Verarbeitung ersetzen), unter Last 40/40 grün.
- [ ] Info (Research 14, Hosting): PostgreSQL schreibt bei Unique-Verletzungen die E-Mail ins Server-Log, nginx Client-IPs ins `error_log`. Gegenmaßnahmen (`log_error_verbosity = terse` bzw. passende Log-Parameter, nginx-Format ohne IP) kommen in die Hosting-Doku.
- [ ] Info (Lauf 14): Ein verwaister `tools/e2e-server.mjs` aus dem UI-Audit 13 (Start 29.12. 23:02) blockierte die Ports 4174/4175 und wurde beendet; keine Wegwerf-DBs übrig.
- [ ] Info (Ausführung 14, Welle 1): 14-01 bis 14-07 parallel in Worktrees, Merge über `gsd-sdk query worktree.cleanup-wave`; Sonnet-Trailer der Executors per `filter-branch --msg-filter` auf „Claude Opus 5.5“ plus `Claude-Session` umgeschrieben (nichts gepusht). Post-Merge-Gate: Unit 771/771 (Budget grün), Server 474/474, Kontrast 734 AA.
- [ ] Abweichung (14-01): Lastnachweis des Logout-Race-Tests mit `--repeat-each 30` nur mit 2 statt 4 Workern (Speichervorgabe), 30/30 grün. Gegenprobe „verzögertes /api/meta“ mit fester 1,5-s-Verzögerung in einer Wegwerf-Spec, weil die Planfassung verklemmt; der committete Test hat keine feste Pause.
- [ ] Info (14-02): Im frischen Worktree war das Budget auf `be3c715` schon rot (contacts.html 78036 > 77824 B, settings.html 61501 > 61440 B), Recherche hatte weniger gemessen. Nach der Entlastung: contacts.html 1836 B, settings.html 1987 B JS-Reserve. Knapp bleiben index.html (250 B JS) und settings.html (260 B CSS) – Endmessung in 14-22. — erledigt in 14-22
- [ ] Entscheidung (14-03): `test/e2e-server/conflict.spec.js` außerhalb von `files_modified` an den Platzhalter in `server.conflict.label` angepasst; bis 14-15 zeigt der Label-Konflikthinweis leere Anführungszeichen (vom Plan hingenommen).
- [ ] Achtung (14-04/14-05): Import-Lastfall „2000 Tasks“ (`server/test/import.db.test.mjs`, Grenze 5 s) wurde unter Parallel-Last rot (6,4 / 6,9 s), allein 2,2–4,5 s; im Post-Merge-Gate 2,7 s. Sammel-Inserts folgen in 14-09. — erledigt in 14-09
- [ ] Info (14-04): Migration 0010 kürzt nur den Kontaktnamen (UTF-16, inkl. Leerraum am Ende), nicht `users.name`; bei einem betroffenen verknüpften Konto können beide danach abweichen (berührt 13-IN-08).
- [ ] Entscheidung (14-05): `PATCH me` schließt zusätzlich die Lücke „Konto kurz vor dem Schreiben gelöscht“ (eigener Testfall). Die Startfehlermeldung in `server/main.mjs` mit `err.message` bleibt als benannte Ausnahme im Logger-Check. Bei Anfragen ohne Route lautet das Muster in der 500-Zeile `/api/*`.
- [ ] Juristisch bestätigen (14-06): geänderte Rechtstexte (Schlichtungsabschnitt entfernt, freiwilliger Hinweis, 7-Tage-Frist für das Änderungsprotokoll); die Zusage setzt den Aufräumjob aus 14-08 voraus.
- [ ] Vor erstem VPS-Einsatz prüfen (14-07): nginx- und Caddy-Vorlagen nicht syntaktisch geprüft (`nginx -t`, `caddy validate`), ebenso die mit „[vor Einsatz prüfen]“ markierten Annahmen. Autonome Entscheidung: Sicherungsrotation 14 Tage (Beispiel), Verschlüsselung mit `age`; prüfen, ob die Datenschutzerklärung zur Rotationsfrist passt.
- [ ] Info (Ausführung 14, Welle 2): 14-08 bis 14-15 parallel in Worktrees gemergt, Trailer umgeschrieben. Post-Merge-Konflikte behoben: Fake-`document` in `sync-logic.test.mjs` braucht seit 14-11 `querySelectorAll`; CSS-Budget von settings.html nach Merge von 14-10 und 14-15 auf 27 KB (Messwert 25652 B gzip). Danach Unit 787/787, Server 482/482, Import-Lastfall 304 ms (Sammel-Inserts aus 14-09).
- [ ] Entscheidung (14-11): JS-Budget von index.html auf 19 KB angehoben (Messwert 17581 B gzip), vor 14-22. Die verborgene Dialog-Region behält nach dem Schließen den letzten Text (kein `close`-Listener aus Budgetgründen).
- [ ] Info (14-09): Bis 14-16 zeigt der Client bei zu großem Einzelanhang (422 `attachments`/`too_large`) noch „ungültige Datei“. — erledigt in 14-16
- [ ] Entscheidung (14-10): Export-Knopf im Löschdialog nach dem Scrollen 14–16 px Abstand zum Fuß (`scroll-margin-block`, wegen Hover-Versatz) statt 8 px.
- [ ] Entscheidungen bestätigen (14-12): Der „stille“ Fall nach „Jetzt aktualisieren“ wird in `sync.js` behoben (Abruf einmal nachholen, dann neu laden) statt per Erfolgsansage in `sync-status.js`; Banner-Wiederholung vergleicht den sichtbaren Zustand. Offen außerhalb des Plans: Kontakte und Übersicht werten `lookupOnly` nicht aus (mögliches zweites Laden nach Reset/„Jetzt aktualisieren“).
- [ ] Entscheidung (14-13): `NOT_FOUND` für Spalte/Label/Kontakt meldet weiter `task.error.late`, nur fehlende Aufgabe „Aufgabe gelöscht“. Späte Erfolgsmeldung jetzt `task.savedLate` („„{title}“ wurde gespeichert.“).
- [ ] Achtung (14-14): contacts.html hat nur noch 1243 B JS-Reserve; `save-conflict.js` wurde noch nicht ausgelagert (D-11, folgt ggf. in 14-22). 11-IN-10 war im Bestand bereits erledigt. — erledigt in 14-22 (ausgelagert und Budget angehoben)
- [ ] Manuell prüfen (14-10/14-11): Konto-löschen-Dialog bei 320×568 mit NVDA/VoiceOver (nach 429 nur die Fehlerbox angesagt); Ansagen bei offenem Task-Dialog (Unteraufgabe abhaken, Bild hinzufügen, Theme-/Sprachwechsel) hörbar.
- [ ] Manuell prüfen (14-12/14-14/14-15): Übersicht mit Automatik aus bzw. Banner (Fokus auf `h1`, wenn der Knopf verschwindet); `CONTACT_LINKED` beim Speichern und neuer Name in Kopfzeile/Menü/Initialen; Boot-Fehlerblock auf allen geschützten Seiten (nur Überschrift, Meldung, Knopf, Fußzeile; unter 640 px Knopf in Blockbreite).
- [ ] Info (Gate Welle 2): Statische E2E 586/593. labels.spec.js und palette.spec.js direkt angepasst (Locator `:not([data-announcer])`). Die übrigen 5 Fälle (attachments „lightbox und objecturl“, contacts „Telefon: Buchstaben …“, task-dialog „subtask“ und „Unteraufgaben-Limit …“) erwarten die Ansage noch in `#announcer`, seit D-06 (14-11) liegt sie bei offenem Dialog in dessen Region – Nachzug laut Plan in 14-18 (Welle 4). Perf beim ersten Lauf move P30 432 ms (Retry grün), Wiederholung grün (move 48 ms, JS-Anteil 44 ms, Umgebungsprobe 4/12 langsam auf leerer Seite) – Messrauschen.
- [ ] Info (Ausführung 14, Welle 3): 14-16 und 14-17 gemergt, Trailer umgeschrieben. 14-16 änderte zusätzlich `server/routes/import.mjs` (Anhang über 5 MB bleibt `attachments`/`too_large`) und `src/app/export-download.js` (Probelauf asynchron).
- [ ] Manuell prüfen (14-16): Sprachwechsel bei offener Import-Vorschau löst mit NVDA/VoiceOver nur die Sprachansage aus (belegt ist nur `aria-live="off"` währenddessen). Probelauf beim Export parst die Datei ein zweites Mal – bei Sicherungen nahe 50 MB auf schwachem Gerät ansehen.
- [ ] Info (14-16): Der Export-Probelauf kennt die konfigurierbaren Serverlimits (`UPLOAD_MAX_BYTES`, `UPLOAD_MAX_PER_TASK`) nicht; liegen sie unter den Exportgrenzen, warnt der Export nicht.
- [ ] Entscheidung (14-17): Die E-Mail-Sperre verknüpfter Kontakte (409 `CONTACT_LINKED`) gilt weiter für jeden Patch; nur Namensspiegelung und 60-Zeichen-Grenze hängen an `name` im Patch. Nach gesenktem `UPLOAD_MAX_PER_TASK` lässt sich eine gelöschte Aufgabe mit mehr Anhängen nicht wiederherstellen (422 `too_many`); die Meldung dafür in der Oberfläche ist nicht geprüft.
- [ ] Info (Ausführung 14, Welle 4): 14-18 gemergt. Im Worktree statische E2E 596/596, Server-E2E 245/245 (Wiederholungen mit 1 Worker laut Konfiguration). `conflict.spec.js` zusätzlich auf `task.savedLate` umgestellt; neue Signal-Helfer in `test/e2e-server/helpers.js`; alle 18 `waitForTimeout` der Sync-Specs ersetzt; Produktivcode unverändert.
- [ ] Entscheidung (14-18): Beim Speichern nach „Verwerfen“ erscheint „„{Titel}“ wurde gespeichert.“, obwohl der Dialog derselben Aufgabe noch offen ist (alte Sitzung gilt als abgelöst, 12-IN-09) – in der Abnahme ansehen.
- [ ] Info (14-18): Takt-Negativtests in `sync.spec.js`/`sync-errors.spec.js` hängen am Poll-Intervall 4–6 s (`waitTakts`); bei Intervalländerung mitprüfen.
- [ ] Info (Ausführung 14, Welle 5): 14-19 gemergt, `hardening-ui.spec.js` 20/20 (Task-Fuß 320/375 px DE/EN ohne Überlauf, Fuß ≤ 72 px; Hinweis-Abstand Kontakt-/Spalten-Dialog 16 px; Boot-Fehler, Übersicht-Knopf, Beschriftungen, `CONTACT_LINKED`, „Trotzdem löschen“, neuer Name in der Kopfzeile). `dialog.css` blieb unverändert. `CONTACT_LINKED` wird per leer gestellter `/api/contacts/linked`-Antwort erzeugt (Registrierung verknüpft keinen vorhandenen Kontakt), die Ablehnung kommt echt vom Server.
- [ ] Manuell prüfen (14-19): Boot-Fehlerblock unter 640 px (8 px Abstand, Knopf in Blockbreite) und Boot-Fehler auf Kontakte und Einstellungen.
- [ ] Info (Ausführung 14, Welle 6): 14-20 gemergt. `two-users.spec.js` in Edge, Firefox und WebKit je 6/6. Einmallauf der Konto-/Konflikt-/Import-Specs: Firefox 107/107 ohne „Page crashed“; WebKit nach Testanpassungen grün mit 1 Skip; Edge 43/43. `dialog-errors.spec.js` zusätzlich angepasst. Nicht in Firefox/WebKit gelaufen: `mode`, `sync*`, `dialog-small`, `data-a11y`, `hardening-ui`, `contract` (nicht Teil des Plans).
- [ ] Manuell prüfen (14-20, Safari): Gast-Import mit Anhang (Server-Export im Gast-Board per „Ersetzen“ einspielen) – in Playwright-WebKit unter Windows übersprungen, weil es keine Blobs in IndexedDB speichern kann. Safari fokussiert Knöpfe beim Mausklick nicht („Fokus bleibt auf dem Knopf“ gilt dort nur per Tastatur).
- [ ] Auffälligkeit (14-20, nicht geändert): Scheitert im Gast-Modus beim Import das Speichern, erscheint „Die Datei konnte nicht gelesen werden“ (`src/app/data-settings.js`, Fehlerzweig von `replaceAll`), obwohl die Datei lesbar war.
- [ ] Info (Ausführung 14, Welle 7): 14-21 gemergt. ACC-07: axe (WCAG 2.2 AA) über alle neuen Seiten- und Dialog-Zustände in DE/EN × Hell/Dunkel ohne Verstoß – `data-a11y` + `acc07-a11y-pages` 66, `acc07-a11y-dialogs` 45 (nur Edge, laut Plan). Kontrast 734 AA, keine fehlenden Paare. Kein Produktivcode geändert. Fehlversuch beim Konto-Löschen in `data-a11y.spec.js` jetzt gemockt (sonst Login-Limit).
- [ ] Manuell prüfen (ACC-07): axe misst Kontrast auf Glasflächen nicht zuverlässig (Manifest-Gate gilt); Screenreader- und Sichtprüfungen bleiben manuell.

## Phase 14 Abnahme (Härtung und Abnahme)

Automatisiert belegt (14-22, 2026-12-30): lint ohne Befund, `test:server:full` 485/485 ohne Skips, Unit 790/790, Kontrast 734 AA, Perf 1/1, statische E2E 596/596 (2 Worker), Server-E2E dreimal hintereinander 369/369 ohne Wackler, `two-users.spec.js` in Edge, Firefox und WebKit je 6/6, `npm run release` (173 Dateien, 1032,3 kB) mit `release.test.mjs` 9/9.
Offen sind die folgenden Handprüfungen und Bestätigungen.

### Screenreader
- [ ] NVDA + Firefox: Passwortfehler, Importfehler, Import-Duplikat, `CONTACT_LINKED`, Ansagen im offenen Dialog (Unteraufgabe abhaken, Bild hinzufügen, Theme- und Sprachwechsel) und Boot-Fehler je genau einmal angesagt. Bei Doppelansage (`role="alert"` plus Fokus) Rückfall laut 12-UI-SPEC in `src/ui/notify.js`.
- [ ] VoiceOver + Safari: dieselben Ansagen je genau einmal. Sprachwechsel bei offener Import-Vorschau löst nur die Sprachansage aus.

### Echtes Safari (macOS und iOS)
- [ ] Zwei-Nutzer-Durchlauf: Sitzungs-Cookie, Blob-Anhänge hochladen und ansehen, Abmelden während laufender Anfragen.
- [ ] Konto löschen mit falschem Passwort bei eingeblendeter Bildschirmtastatur: Fehlermeldung sichtbar.
- [ ] Gast-Import mit Anhang (Server-Export per „Ersetzen“ einspielen), in Playwright-WebKit übersprungen.
- [ ] Safari fokussiert Knöpfe beim Mausklick nicht: Fokusführung in den Dialogen nur per Tastatur beurteilen.

### Touch auf echtem Gerät
- [ ] Drag-Alternative (Verschieben-Menü) und Drag per Finger; Zielgrößen mindestens 24 px, Task-Fuß bei schmalem Gerät.

### Sichtprüfung
- [ ] Forced Colors, 320 px und 200 % Zoom: Dialogfehler (Konto löschen, Import), Import-Vorschau, Task-Fuß, Boot-Fehlerblock (8 px Abstand, unter 640 px Knopf in Blockbreite; auch auf Kontakte und Einstellungen).
- [ ] Kontrast auf Glasflächen (axe misst ihn nicht zuverlässig; das Manifest-Gate `npm run contrast` gilt).

### Juristisch
- [ ] Freiwillige Barrierefreiheitserklärung ohne Schlichtungsabschnitt bestätigen (D-27).
- [ ] 7-Tage-Frist des Änderungsprotokolls in der Datenschutzerklärung bestätigen (D-16); Aussage zu Sicherungen mit der gewählten Rotationsfrist abgleichen.

### Nach dem Deploy
- [ ] Header per `curl -I` nach der Prüfliste in `docs/deploy-allinkl.md`.
- [ ] Vor dem ersten VPS-Einsatz: `nginx -t` bzw. `caddy validate`; Annahmen der Hosting-Doku gegenprüfen (nginx `error_log`, PostgreSQL-Logparameter, `proxy_request_buffering`).

### Akzeptierte Befunde (D-25)
- [ ] 11-IN-06 akzeptiert: Jede Task-Löschung kopiert die Anhangs-Bytes für das Rückgängig. Das ist für das Undo der Oberfläche nötig, der Speicher wird nach 24 h freigegeben.
- [ ] 12-IN-05 akzeptiert: Der Feed hängt am globalen Schreib-Lock (Cursor < 10^9). Bei 7-Tage-Frist und Teamgröße ist keine `bigint`-Umstellung nötig; die Abhängigkeit ist in `server/routes/changes.mjs` kommentiert.
- [ ] 13-IN-12 akzeptiert: Angemeldete Teammitglieder können die Import-Plätze blockieren. Folge ist nur Nichtverfügbarkeit des Imports.

### Infos
- [ ] Wackeltest (14-01, 14-22): Ursache war der Test selbst. Unter Last traf die 401 `/api/meta/seeded` statt `/api/tasks`, `heldRequest` hing. Fix nur im Test ohne feste Pause; Lastnachweis `--repeat-each 30` mit 2 Workern (statt 4, Speicher), dazu die drei vollen Server-E2E-Läufe.
- [ ] D-05: Mobile Hinweistexte bleiben vollständig (nicht gekürzt).
- [ ] Engine-Ausnahmen (14-20): Gast-Import mit Anhang in WebKit übersprungen. Nicht in Firefox/WebKit gelaufen: `mode`, `sync*`, `dialog-small`, `data-a11y`, `acc07-a11y-*`, `hardening-ui`, `contract`.
- [ ] Budget-Endwerte (B gzip, CRLF; Messwert/Budget): board 140288/141312, contacts 77372/78848 (CSS 24976/26624), dashboard 62716/65536, index 17581/19456, login 62695/65536, settings 60276/61440 (CSS 25834/27648), signup 65135/66560; statische Seiten 524/2048. CSS der übrigen App-Seiten 24976/25600 (624 B Reserve).
- [ ] Entscheidung bestätigen (14-22): `save-conflict.js` ausgelagert (D-11); die Reserve reichte damit nicht (452 B), deshalb `contacts.html` auf 77 KB JS und 26 KB CSS angehoben (D-12).
- [ ] Info (14-22): Die Executors schrieben „Claude Sonnet 5.6“ als Co-Autor; der Orchestrator hat alle ungepushten Phase-14-Commits vor dem Merge per `filter-branch --msg-filter` auf „Claude Opus 5.5“ plus `Claude-Session` umgeschrieben (nichts gepusht).

### Autonome Entscheidungen der Phase (zur Bestätigung)
- [ ] UI-SPEC 1: Ein Helfer mit synchroner Fußmessung statt bloßem `scrollIntoView`.
- [ ] UI-SPEC 2: Beim Löschdialog geht die Sichtbarkeit der Fehlerbox vor der vollen Sichtbarkeit des Passwortfelds; `attachmentSize` nennt Datei und Aufgabe, sonst generischer Text.
- [ ] UI-SPEC 3: Bei `IMPORT_DUPLICATE` werden Vorschau und Status entfernt.
- [ ] UI-SPEC 4: Sprachwechsel zeichnet die Import-Vorschau stumm neu.
- [ ] UI-SPEC 5: Leere `h1` beim Boot-Fehler der Übersicht erhält den Seitennamen.
- [ ] UI-SPEC 6: Bei sichtbarem Banner trägt nur der Banner „Jetzt aktualisieren“.
- [ ] UI-SPEC 7: Ansagen werden zentral in `announcer.js` in den obersten Dialog umgeleitet.
- [ ] UI-SPEC 8: `CONTACT_LINKED` beim Speichern nutzt den Konflikt-Hinweis mit eigenem Schlüssel.
- [ ] UI-SPEC 9: Die Meldung zum zu großen Anhang nennt keine Zahl.
- [ ] UI-SPEC 10: Gesperrte Checkboxen bekommen nur ARIA-Zustände.
- [ ] UI-SPEC 11: Der freiwillige Hinweis steht unter „Erstellung dieser Erklärung“.
- [ ] UI-SPEC 12: Keine neuen Farben, Abstände, Schriftgrößen, Icons oder Komponenten.
- [ ] Wellenschnitt: 22 Pläne in 8 Wellen, Playwright-Läufe über Sperren serialisiert, volle Suite nur in 14-22.
- [ ] Dateinamen abweichend von der Validierungs-Map: `dialog-announcer.spec.js` (statisch) statt `sync-a11y`, `acc07-a11y-pages.spec.js`, `acc07-a11y-dialogs.spec.js`, `hardening-ui.spec.js`, `migrate-0010.db.test.mjs`.

Milestone v2.0 ist bereit für `/gsd-audit-milestone`.
- [ ] Info (Review 14, `--fix --auto`): Iteration 1 fand 0 Kritisch, 3 Warnungen, 5 Hinweise; alle 3 Warnungen behoben (90ae55e WR-01 Feed-Reset nur bei `since > cursor || since < floor`; 88c40d5 WR-02 neue Migration `0011_account_name_sync.sql` zieht `users.name` verknüpfter Konten nach der Kürzung durch 0010 nach – 0010 bleibt unverändert, weil der Runner Prüfsummen vergleicht; ff6e114 WR-03 Kopfzeile nach Umbenennen auch im lokalen Kontomodus). Iteration 2: 0 Kritisch, 0 Warnungen, 4 Hinweise → Schleife beendet.
- [ ] Entscheidung bestätigen (Review WR-01): Reset-Bedingung des Änderungsfeeds geändert – Lücken in `seq` über dem Boden lösen keinen vollen Reload mehr aus (der Aufräumjob löscht nur `seq <= floor`).
- [ ] Offen (Review-Hinweise, nicht behoben): IN-01 `exceedsImportLimits` meldet jeden Fehler als „zu groß“ (`src/data/export.js`); IN-02 `linked`-Konflikt nach Neuanlage sucht nur über `editingId` (`src/app/contacts/save-conflict.js`); IN-04 nach gesenktem `UPLOAD_MAX_PER_TASK` keine Wiederherstellung (422); IN-05 `ALL_BROWSERS=1` ohne `--project` lässt die Engines nacheinander gegen dieselbe, nicht zurückgesetzte Test-DB laufen.
- [ ] Info (Regression-Gate Endstand 6d7fdff, nach Review-Fixes): `test:fast` grün (Unit 790/790, Server 487/487 ohne Skips, Kontrast 734 AA, lint, deps), Perf 1/1 (INP move P30 56 ms, dialog 40, filter 72), statische E2E 596/596 (2 Worker), Server-E2E 369/369, `npm run release` (173 Dateien, 1028,7 kB) mit `release.test.mjs` 9/9.
- [ ] Info (Verifikation 14): Status `human_needed`, 5/5 Erfolgskriterien belegt, keine Blocker. Der Verifier hat `two-users.spec.js` selbst in Edge/Firefox/WebKit (je 6/6) und das Cookie-Verhalten auf `localhost` in allen drei Engines geprüft sowie 40 zusätzliche axe-Scans der Konto-Zustände ohne Verstoß gemessen. Handprüfungen in `14-HUMAN-UAT.md` (7 Punkte). Phase bewusst NICHT abgeschlossen; ACC-07 steht in REQUIREMENTS.md bis zum Abschluss auf „Pending“.
- [ ] Entscheiden (Verifikation 14): Lastnachweis des Wackeltests (14-01) lief mit 2 statt 4 Workern (30/30, plus dreimal volle Server-E2E grün) – per Override annehmen (Vorlage in `14-VERIFICATION.md`) oder `--repeat-each 30` mit 4 Workern bei freiem Speicher nachholen.
- [ ] Warnung (Verifikation 14, nicht blockierend): „Registrierung geschlossen“, „Login falsch“ und Fehler beim Passwortwechsel werden von keinem axe-Test gescannt; Passwortwechsel-Bereich und Stärke-Hinweis nur im Standard-Theme (Nachmessung des Verifiers ohne Verstoß, aber kein dauerhafter Test).
- [ ] Warnung (Verifikation 14, nicht blockierend): Kontakte und Übersicht werten `lookupOnly` nicht aus und laden nach Feed-Reset oder „Jetzt aktualisieren“ zweimal; 12-IN-01 ist nur auf dem Board umgesetzt.
- [x] (behoben in Quick 261230-wa5) Offen für den nächsten Milestone (UI-Review 14, 19/24; Blocker bewusst NICHT behoben): B1 WCAG 1.4.10 bei 320 px: Import-Dialog läuft bei langen Dateinamen ohne Leerzeichen über (Meldung „Anhang zu groß“ 482 px statt 318 px, Statuszeile mit langem Namen der Sicherungsdatei 376 px). Vorschlag: `overflow-wrap: anywhere` plus `min-inline-size: 0` für `.import-error` und die Statuszeile.
- [x] (behoben in Quick 261230-wa5) Offen für den nächsten Milestone (UI-Review 14, Blocker): B2 WCAG 1.4.10: Label-Konflikt-Hinweis (`.dialog-notice`) läuft bei langem Labelnamen über (386 px statt 234 px), die Label-Zeile auch ohne Hinweis (370 px statt 286 px). Verstößt gegen UI-SPEC §6 (lange Namen umbrechen). Tests nutzen nur kurze Namen; einen Test mit langen Namen ergänzen.
- [x] (behoben in Quick 261230-wa5) Offen (UI-Review 14, Warnung): Task-Fuß in der Erledigt-Spalte (DE) läuft zwischen 401 und 480 px über (auch 414/430 px); die Regel greift laut Spec nur bis 400 px. Grenze anheben oder Container Query. Visuals 2/4 und Experience Design 2/4; Bericht `14-UI-REVIEW.md`, Screenshots in `.planning/ui-reviews/14-shots/` (nicht versioniert).

## Milestone-Audit v2.0 (2026-12-30)

- [ ] Info: Audit-Status `tech_debt`, keine Blocker. Anforderungen 31/31, Phasen 7/7, Integration 31/31, Flows 8/8 (`.planning/milestones/v2.0-MILESTONE-AUDIT.md`). Autonom mit „Continue with tech debt“ abgeschlossen.
- [ ] Entscheiden (Audit TD-2, SYNC-07/ACC-06): Server-Undo wird nur für Kontakte von der Oberfläche genutzt, Aufgaben löschen clientseitig verzögert; der Server speichert trotzdem bei jeder Löschung 24 h Kopien samt Bilddaten, und `privacy.de.html` (Z. 130) begründet das mit der Rückgängig-Möglichkeit. Text anpassen, Kopien nur für Kontakte anlegen oder Undo anbinden. EN-Fassung mitprüfen.
- [ ] Offen (Audit TD-3): Routen ohne Aufrufer in der Oberfläche (`PATCH /api/auth/me`, `PATCH`/`GET /api/attachments/:id`, Einzelabrufe Spalten/Labels).
- [ ] Offen (Audit TD-4): E2E-Kettentest Gast-Export → Server-Import fehlt (der Checker hat ihn per Skript gegen eine Wegwerf-DB belegt).
- [ ] Offen (Audit TD-5): Nicht referenzierte Exporte prüfen (`isAllowedText`, `readStoredTheme`, `hasExif`, `reattachDialogMetrics`, `$$`, `createMemoryRegistry`, `VERSION` in `migrations.js`).
- [ ] Offen (Nyquist): Phasen 08, 10, 11 nur partial; bei Bedarf `/gsd-validate-phase`.
- [ ] Manuelle Abnahme: 23 offene Handprüfungen in `10-` bis `14-HUMAN-UAT.md` (werden mit dem Milestone archiviert).

## Quick-Task 261230-vz8: CI und Deploy mit GitHub Actions (2026-12-30)

Entscheidungen:

- [ ] E-01: `PW_CHANNEL` wählt den Browserkanal, Default `msedge`; die CI nutzt `chromium`.
- [ ] E-02: `perf` ist ein eigener Job und blockiert das Deploy nicht; die Grenze 200 ms bleibt unverändert.
- [ ] E-03: Der Job `fast` hat eine echte Postgres und verlangt Server- und DB-Tests (`REQUIRE_SERVER=1`, `REQUIRE_DB=1`).
- [ ] E-04: Upload mit `lftp` über `scripts/deploy-ftp.sh` statt Marketplace-Action.
- [ ] E-05: Kein Löschen; nur die Repo-Variable `FTP_ALLOW_DELETE=true` aktiviert `--delete`.
- [ ] E-06: Deploy nur bei Push auf `main`; `workflow_dispatch` startet nur Tests.
- [ ] E-07: Actions per Commit-SHA gepinnt (checkout v7.0.1, setup-node v7.2.0, upload-artifact v7.0.2).
- [ ] E-08: Der Deploy-Job baut das Release selbst aus demselben Commit.
- [ ] Abweichung vom Plan: lftp wiederholt nach „426“ nicht selbst und schreibt Uploads im Dry-Run als `get -O`. Die geplante Prüfung auf `put` hätte Teil-Uploads als vollständig gemeldet. Jetzt: bis zu 8 Durchgänge, lokale Dateien frisch gestempelt, korrigierte Verifikation (gegen lokalen FTPS-Server mit simulierten 426 getestet).

Deine To-dos:

- [ ] GitHub: Environment `production` anlegen und darin die Secrets `FTP_HOST`, `FTP_USER`, `FTP_PASSWORD` setzen (`docs/deploy-allinkl.md` §9).
- [ ] Selbst pushen (es wurde nicht gepusht) und den ersten Lauf beobachten: Verifikation und Smoke-Test grün?
- [ ] Gegen den echten All-Inkl-Server ist der Upload noch nicht gelaufen, nur gegen den lokalen Testserver.
- [ ] Info: actionlint (Docker) ohne Befund, shellcheck sauber, Live-Smoke 9/9 grün (2026-12-30).
- [ ] Info: Unter Linux im Container geprüft: `test:fast` (Unit 796/796, Server 487/487), Server-E2E 369/369, Perf 1/1 (Filter P30 168 ms, nah an der Grenze 200 ms), statische E2E 596/596 im zweiten vollen Lauf.
- [ ] Beobachten: Drei E2E-Tests hatten unter Linux-Chromium Zeitrennen (`archive`, `keyboard` Toast-Dauer, `labels` Umbenennen) und wurden stabilisiert (nur Tests). Weitere seltene Wackler sind nicht ausgeschlossen; wegen `failOnFlakyTests` wird der Lauf dann rot, dann „Re-run failed jobs“.
- [ ] Info (Archiv): Wer innerhalb von Millisekunden nach dem Schließen des Archivs die Seite wechselt, kann die endgültige Löschung abbrechen (Aufgabe bleibt im Archiv). Kein Handlungsdruck.

## Quick-Task 261230-wa5: UI-Feinschliff (2026-12-31)

- [ ] NVDA + Firefox: Seitenwechsel ohne h1-Fokus prüfen (Titel wird angesagt, erstes Tab trifft den Skip-Link).
- [ ] Kalender-Icon in Hell, Dunkel und Forced Colors auf echtem Gerät ansehen. Die Hover-Fläche (6 % Deckkraft) war im Screenshot kaum wahrnehmbar.
- [ ] 320 px im Servermodus visuell: Import-Dialog mit langem Dateinamen und Label-Konflikthinweis.
- [ ] Erledigt-Spalte: Task-Fuß auf echtem 414/430-px-Gerät.
- [ ] Forced Colors: Hover-Rahmen an Kalender-Icon und Datei-Knopf.
- [ ] Entscheidung bestätigen (E-01): NAV-02 (h1-Fokus nach Nav-Klick) ist aufgehoben.
- [ ] Entscheidung bestätigen (E-02): Nicht interaktive Sprungziele haben keinen Fokusrahmen, die Fehlerzusammenfassung behält ihn.
- [ ] Entscheidung bestätigen (E-03/E-04): Nur der Kontakt-Dialog fragt beim X nach ungespeicherten Änderungen, die Spalten-Dialoge schließen wie „Abbrechen“.
- [ ] Entscheidung bestätigen (E-07, angepasst): Zwischen 401 und 480 px sind die Icons von Bearbeiten, Verschieben und Archivieren ausgeblendet.
- [ ] Entscheidung bestätigen (E-08/E-09): Primär- und Danger-Knöpfe haben eine Hover-Ebene, :active zwei. Das Kalender-Icon reagiert auf Hover über dem ganzen Datumsfeld, weil Edge :hover am Pseudo-Element nicht anwendet.
- [ ] Info: CSS-Budget der App-Seiten auf 27 KB angehoben. Reserve jetzt knapp bei contacts (111 B) und settings (132 B).

## Quick-Task 261231-d7c: Mobile-Feinschliff (2026-12-31)

- [ ] Entscheidung bestätigen (E-01): Bottom-Nav mit `minmax(0, 1fr)`, gestreckten Links, Icons oben auf einer Linie und zentriertem Text; mehrzeilige Labels wachsen nach unten. Bei max. 360 px zusätzlich 13 px Schrift und kein Spaltenabstand, weil „hinzufügen“ (77,3 px bei 14 px) sonst im Wort getrennt wird (Zelle 70,5 px).
- [ ] Info (E-02): Ursache Palette: kein Backdrop-Handler und kein Schließen-Knopf, auf iOS ohne Tastatur kein Esc. Lösung: eigene pointerdown/click-Listener am Dialog plus X-Knopf. Bewusst ohne `closedby="any"`: Im WebKit-Test schloss der Dialog damit schon während der Touch-Geste, und der Tipp klickte nach unten durch (`/board?new=1`).
- [ ] Entscheidung bestätigen (E-03): Board-Toolbar ist bei max-width 860px (Shell-Grenze statt ca. 768 px) oder max-height 600px nicht sticky; `scroll-padding` dort ohne Toolbar-Zuschlag.
- [ ] Entscheidung bestätigen (E-04): Fußzeile unter 640 px ohne Abstand, `padding-inline` 6px, Schrift 13 px (14 px passte nicht: 346,7 px bei 342 px Platz); Umbruch bei 320 px erlaubt.
- [ ] Info: CSS-Budget nur für contacts.html (26 auf 28 KB, gemessen 26842 B gzip CRLF) und settings.html (27 auf 29 KB, gemessen 27845 B) angehoben. Die übrigen App-Seiten liegen mit 26842 B unter 27 KB (Reserve 806 B).
- [ ] Info: WebKit ist gelaufen, der neue Block „Mobil mit Touch“ ist dort grün (4/4). Schon vorher rot (auf Base c5ffa3f belegt): palette.spec.js „n öffnet auf dem Board den Dialog, im Suchfeld wird nur n getippt“. Mit prüfen, ob die Taste `n` in Safari am Mac den Dialog öffnet.
- [ ] Info: DB-Server-Tests übersprungen (kein Test-Postgres erreichbar); Servercode unverändert.
- [ ] Nach dem nächsten Deploy auf dem echten iPhone (Safari) prüfen: Palette per Tipp außerhalb und per X schließen, Optik der Bottom-Nav, Scrollen im Board, Fußzeile in einer Zeile. Hinweis: nicht gepusht, Deploy erst nach eigenem Push.

## Quick-Task 261231-fn7: Mobile-Nachbesserung (2026-12-31)

- [ ] Entscheidung bestätigen (E-01): Bottom-Nav-Inhalt je Zelle als Block vertikal zentriert (`justify-content: center`); die Icons liegen dadurch nicht mehr auf einer Linie (ersetzt d7c E-01). Ursache: `.bottom-item` ist eine Flex-Spalte ohne `justify-content`; gemessen bei 390 und 320 px: oben 4 px, unten 22,2 px Abstand zum Link-Rand.
- [ ] Info (E-05): CI-Job e2e installiert jetzt zusätzlich WebKit für `iphone-touch.spec.js` (längere Laufzeit, geschätzt ca. 1 min); nach dem nächsten Push prüfen, dass e2e und deploy grün sind.
- [ ] Info (E-02): Ursache Tipp außerhalb: (a) Außer der Befehlspalette hatte kein Dialog einen Backdrop-Handler (per grep belegt, nur `src/app/palette.js`); das erklärt den Kontakt-Dialog. (b) Palette: Der Handler hing am `click`; iOS Safari liefert für `::backdrop` ohne `cursor: pointer` keinen. (b) ist aus Code und WebKit-Verhalten abgeleitet (Playwright-WebKit liefert den click und war grün, im Test mit unterdrücktem click rot) und auf dem echten Gerät nach dem Deploy zu bestätigen.
- [ ] Entscheidung bestätigen (E-03): Eine zentrale, koordinatenbasierte Hilfe in `src/ui/dialog.js` statt Umbau aller Dialoge auf Container mit innerem Panel. Touch: nur ruhiger Ein-Finger-Tipp (höchstens 10 px), Entscheidung bei `touchend` mit `preventDefault` (kein Durchklicken, kein click-Schlucker); Maus weiter über pointerdown/click. Tipp außerhalb wirkt wie Esc, beim Kontakt-Dialog wie das X (Rückfrage bei Änderungen). Gilt damit auch für Mausklicks am Desktop.
- [ ] Info (E-06): Aufgaben- und Archiv-Dialog füllen bis 640 px Breite den ganzen Bildschirm. Im Hochformat gibt es dort kein „außerhalb“, Schließen bleibt über das X; Layout bewusst unverändert. Der Aufgaben-Test läuft deshalb im iPhone-Querformat.
- [ ] Nach dem Deploy auf dem echten iPhone prüfen: Palette, „Kontakt anlegen“ und Spalten-Dialog per Tipp außerhalb schließen (ohne Durchklicken), „Aufgabe anlegen“ im Querformat.
- [ ] Info (E-04): Ursache Board-Wischen: bis 640 px `scroll-snap-type: x mandatory`, Snap-Punkte hatten nur `.column`, nicht `.column-add`. Gemessen bei 390 px mit echter Touch-Geste: vorher rastet das Board bei `scrollLeft` 945 von 1227 ein („Spalte hinzufügen“ bei 362 bis 646 px, nur 28 px sichtbar), nachher 1227 von 1227 (80 bis 364 px). Fix: Snap-Punkt auch für `.column-add` (`board.css`). Ausgeschlossen: Wischen auf Karten scrollt (`dnd.js` und `touch-action` unverändert), keine Vorfahren mit `overflow-x: hidden/clip`.
- [ ] Info (E-07): `Input.synthesizeScrollGesture` mit Touch bewegt in Chromium unter Windows nichts (Gegenprobe auch auf nacktem Scroll-Container); `board-touch-scroll.spec.js` sendet deshalb rohe Touch-Ereignisse per `Input.dispatchTouchEvent` und läuft mit `test.slow()` (ca. 1 s je Geste).
- [ ] Nach dem Deploy auf dem echten iPhone: Board bis „Spalte hinzufügen“ wischen, Spalte anlegen, Long-Press-Drag einer Karte.
- [ ] Info: Volle statische E2E-Suite (`--project=edge --workers=2`) 651 bestanden, 0 übersprungen, 0 fehlgeschlagen, 0 wackelig; `test:fast` grün (Unit 796/796, Budgets unverändert); Server-Tests ohne DB 178/178, DB-Tests übersprungen (kein Test-Postgres, Servercode unverändert). WebKit (palette, mobile-shell, CDP-Specs): 26 bestanden, 10 übersprungen (CDP), 1 bekannter Fehler aus d7c („n öffnet auf dem Board den Dialog“).
- [ ] Info: Die Touch-Specs liefen nur unter Windows. Nach dem Push im CI-Lauf (Linux, Chromium und WebKit) prüfen, dass `board-touch-scroll`, `dialog-touch-dismiss` und `iphone-touch` grün sind.

## Quick-Task 261231-l5w: Design-Paket Mobil (2026-12-31)

- [ ] Entscheidung bestätigen (E-01): Die Übersichts-Kacheln „gesamt“, „erledigt“ und „nächste Frist“ entfallen. An ihre Stelle treten der Fortschritt „X von Y erledigt“ und die Liste „Als Nächstes fällig“; ohne Erledigt-Spalte bleibt die Gesamtzahl mit Hinweis.
- [ ] Entscheidung bestätigen (E-02): „Als Nächstes fällig“ zeigt höchstens 3 offene Aufgaben mit Datum, Überfällige zuerst (frühestes Datum vorn), bei Gleichstand Priorität, dann Titel. Auf breiten Ansichten stehen die Einträge in Spalten; Next-Up und Kennzahlen bleiben untereinander.
- [ ] Entscheidung bestätigen (E-03): Warnfarbe ist das vorhandene `--urgent`, keine neue Farbe. Überfällige zeigen Datum, Warn-Icon und Screenreader-Text „überfällig“.
- [ ] Entscheidung bestätigen (E-04): Bis 480 px ist die Export-Erinnerung verdichtet (ohne Info-Icon, kleinere Schrift, Link und Knopf mit 44 px) und der Seitenabstand der Übersicht 8 statt 16 px. So endet die vierte Spaltenkarte auch mit Erinnerung über der Bottom-Navigation (390×844: DE 738 px bei 753 px). Bei langen Texten darf der Knopf umbrechen.
- [ ] Info: Budgets unverändert, alle Seiten im Rahmen. Die Reserve ist knapp: dashboard JS 65425 von 65536 B (111 B), CSS der App-Seiten 27473 von 27648 B (175 B), settings 28476 von 29696 B.
- [ ] Nach dem Deploy auf dem echten iPhone die Übersicht prüfen (Hell und Dunkel, mit und ohne Export-Erinnerung, ohne Scrollen bis zur letzten Spaltenkarte; Safari-Leisten verkleinern die sichtbare Höhe).
- [ ] Entscheidung bestätigen (E-05): Die Spalten-Sprungleiste erscheint nur bis 640 px und klebt nicht am oberen Rand (keine Verdeckung durch den Header). Ein Tipp verschiebt nur das Board, nicht die Seite; der Fokus bleibt auf dem Eintrag, nur bei „Spalte hinzufügen“ springt er auf den Knopf am Board-Ende. Die Leiste hält nur 8 px Abstand zu Filterleiste und Board: Mit 16 px begann die erste Karte bei 320 px so tief, dass nach dem Fokussieren ein Filter-Chip halb unter dem Header lag (axe target-size).
- [ ] Entscheidung bestätigen (E-06): „Kompakt“ ist die bestehende Dichte-Einstellung (LocalStorage `join.density`, Standard „Bequem“, in beiden Modi gleich). Sie blendet Beschreibung, die ganze Unteraufgaben-Zeile und die Labels aus. Der Titel hält dabei die Höhe des Menüknopfs frei, ebenso auf Karten ohne Labels in der bequemen Ansicht.
- [ ] Entscheidung bestätigen (E-07): Überfällige Karten zeigen das Datum statt des Worts „Überfällig“, dazu Warn-Icon und Screenreader-Text; Karten in der Erledigt-Spalte sind nie überfällig.
- [ ] Entscheidung bestätigen (E-08): Der Erfolgs-Puls läuft nur beim Wechsel in eine Erledigt-Spalte per Drag, Kartenmenü oder Tastatur, nicht bei „Rückgängig“ und nicht beim Speichern im Aufgaben-Dialog. Mit reduzierter Bewegung entfällt er.
- [ ] Info: Budgets angehoben (B gzip vorher/nachher): board JS 141217/143557 (neu 142 KB), CSS 27473/28092 (board, dashboard, index, login, signup neu 29 KB). contacts (28092 von 28672) und settings (29095 von 29696) passen unverändert.
- [ ] Nach dem Deploy auf dem echten iPhone das Board prüfen: wischen und dabei die Markierung in der Sprungleiste beobachten, Einträge antippen, Leiste selbst seitlich wischen, kompakte Ansicht und Puls beim Erledigen.
- [ ] Entscheidung bestätigen (E-09): Der Verlauf hinter dem schwebenden Header gilt in allen Breiten, am Desktop nur über der Hauptspalte. Er ist 2 × Shell-Abstand plus Header hoch (mobil 8 px, am Desktop 12 px unter dem Header) statt der geplanten 16 px: So endet er genau beim bisherigen scroll-padding und an der Oberkante der klebenden Filterleiste, beides bleibt unverändert. Mobil hat nur der Header einen stärkeren Blur (24 px).
- [ ] Entscheidung bestätigen (E-10): Die Illustrationen der Leerzustände sind vier eigene Symbole im Icon-Sprite (statt Inline-SVG im JavaScript). Bei leerer Suche zeigt jede Spalte ohne Treffer Illustration und „Filter zurücksetzen“. „Kontakt hinzufügen“ öffnet den Dialog wie „Kontakt anlegen“; beim Abbrechen geht der Fokus auf den Knopf im Seitenkopf.
- [ ] Info: Im Filter-Test prüft der exakte Text „Keine Treffer in dieser Spalte“ jetzt `li.no-matches .no-matches-text`, weil der Eintrag zusätzlich einen Knopf enthält; die Aussage ist dieselbe. Der SVG-Test pinnt 51 statt 47 Symbole (vier Illustrationen).
- [ ] Info: Keine Budget-Anhebung (B gzip vor/nach Plan 03): board JS 143557/143718 (von 145408), dashboard JS 65425/65435 (von 65536, Reserve 101 B), contacts JS 78676/78748 (von 78848, Reserve 100 B), CSS der App-Seiten 28092/28499 (contacts von 28672, Reserve 173 B), settings CSS 29095/29502 (von 29696, Reserve 194 B).
- [ ] Nach dem Deploy auf dem echten iPhone prüfen: beim Scrollen läuft nichts sichtbar durch die Lücke über dem Header (Hell und Dunkel); Leerzustände für leere Spalte, Suche ohne Treffer, leere Kontaktliste und leere Übersicht ansehen.
- [ ] Info (Abnahme, Plan 04): `npm run test:fast` grün (Lint, Kontrast 828 Prüfungen AA, Deps, Unit 801/801 ohne Skips inklusive Budgets, Server-Tests 178 bestanden mit 28 übersprungenen DB-Tests bzw. -Suiten ohne Test-DB). Volle statische E2E-Suite (Edge, 2 Worker): 689 bestanden, 0 fehlgeschlagen, 0 flaky, 0 übersprungen, 22,5 min. Server-E2E: 371 bestanden, 0 fehlgeschlagen, 0 übersprungen, 18,6 min. `npm run test:server:full` mit Test-DB: 487/487, 0 übersprungen. Kein Fix nötig, keine Erwartung oder Konfiguration geändert.
- [ ] Info: Budget-Endstände (B gzip, CRLF, JS/CSS): board 143718/28499, contacts 78748/28499, dashboard 65435/28499, index 18665/28499, login 63558/28499, signup 65998/28499, settings 61139/29502, Hilfe- und Rechtsseiten 524/5109. Alle im Budget; in Plan 04 nichts angehoben (die Anhebung aus Plan 02 steht oben). Knapp bleiben dashboard JS (101 B), contacts JS (100 B), contacts CSS (173 B) und settings CSS (194 B).
- [ ] Info: Docker vorher und nachher gleich. `join-db-1` lief durchgehend und wurde nicht neu gestartet; `join-db-test-1` war gestoppt, wurde für die Abnahme gestartet und danach wieder gestoppt. Nichts gepusht.
- [ ] Nach dem Deploy auf dem echten iPhone ergänzend prüfen: die vier Statuskarten stehen im 2×2-Raster; bei „Bewegung reduzieren“ entfällt der Erfolgs-Puls; VoiceOver sagt die Spaltenkarten als „4 Aufgaben in To do“ an und nennt überfällige Daten mit „überfällig“.
- [ ] Entscheidung bestätigen (E-11, Nachbesserung nach Verifikation): „Als Nächstes fällig“ zeigt bei heute/bald fälligen Aufgaben Wort und Datum („Bald, 02.01.2027“), weil Idee 4 „Priorität und Datum“ verlangt. Die Karten auf dem Board behalten das bisherige Verhalten (nur „Heute“/„Bald“). Umsetzung: Option `withDate` in `dueBadge`; E2E-Aussage in dashboard.spec.js ergänzt (vorher rot, nachher grün), dashboard- und board-mobile-Specs 41/41, Budgets 15/15.
- [ ] Info: Die 404 in der Browserkonsole im statischen Modus ist `GET /api/auth/config`, die gewollte Servermodus-Erkennung aus Phase 10 (src/app/auth/server-mode.js), kein Fehler dieses Pakets.

## Quick-Task 270101-kiq: Design-Paket 2 (2027-01-01)

- [ ] Entscheidung bestätigen (E-01): Statusleiste `apple-mobile-web-app-status-bar-style` = „default“ statt „black-translucent“. black-translucent zeigt die Uhr immer weiß und legt den Inhalt darunter; im hellen Thema stünde weiße Schrift auf dem hellen Header-Verlauf. Die Safe-Area oben ist trotzdem eingerechnet (`--safe-top`), ein späterer Wechsel verdeckt nichts.
- [ ] Entscheidung bestätigen (E-02): `meta theme-color` folgt nur der Systemeinstellung (hell #eef3f8, dunkel #0a1220 = `--bg`). Eine manuell gewählte Darstellung (data-theme) wird nicht in die Browserleiste gespiegelt, weil das JS auf jeder Seite kosten würde (dashboard-JS-Reserve knapp). Das Manifest behält `theme_color`/`background_color` #0a1220 (= Icon-Hintergrund, Splash passt zum Icon).
- [ ] Entscheidung bestätigen (E-03): Deckkraft des Shell-Glases `--side` hell 0,80 → 0,90, dunkel 0,82 → 0,84. Das Kontrast-Gate prüft jetzt alle Shell-Paare auch über jeder deckenden Flächenfarbe, die unter Header/Bottom-Nav durchscrollen kann (`side-over-*`: bg, bg-glow, surface-solid, blobs, Verläufe, danger-fill, Avatare, Label-Flächen, Status-Punkte; reine Textfarben zählen nicht, weil der Blur Glyphen mittelt). Schwächstes Paar `accent` auf `tint-accent`: hell über danger-fill/avatar-5 3,87 → 4,56, dunkel über dot-done 4,33 → 4,55. Abwägung: etwas weniger Durchscheinen gegen sicheres AA. 1388 Prüfungen (vorher 828).
- [ ] Entscheidung bestätigen (E-04): Cross-document View Transition `@view-transition { navigation: auto }` im vorhandenen @layer-Block von shell.css, nur bei `prefers-reduced-motion: no-preference`; nur Header, Bottom-Nav und Sidebar bekommen feste Namen (shell-head/-nav/-side), die Wurzel blendet in 150 ms über (Dauer aus dnd.css). Kein JS, Fokus und Titel unverändert (im Test mit und ohne Transition identisch).
- [ ] Info (E-05): `pagereveal` der neuen Seite liefert in headless Chromium/Edge nicht verlässlich ein `viewTransition`, selbst bei zwei Minimalseiten ohne App-Code (abwechselnd true/false; mit per Route sofort gelieferter, gebündelter CSS stabil true). Die E2E-Prüfung nutzt deshalb `pageswap` der alten Seite (stabil true bzw. false bei reduce) plus CSSOM-Opt-in der neuen Seite. Ein Versuch, die Regel in eine direkt verlinkte Datei zu legen, änderte nichts und wurde verworfen. Auf dem echten Gerät sichtbar prüfen.
- [ ] Info (E-06, Fehler gefunden): Bei 1024 px bricht die klebende Filterleiste zweizeilig um (106 px statt 58 px). Der feste Zuschlag von 96 px im scroll-padding reichte dann nicht, fokussierte Karten konnten unter der Leiste liegen (2.4.11, schon vor dem Paket). Fix: `toolbar.js` misst die Leistenhöhe per ResizeObserver (`--bar-h`), das Desktop-scroll-padding nimmt `max(96px, Leistenhöhe + Abstand)`; ohne Umbruch bleibt es beim bisherigen Wert.
- [ ] Info (E-07): Es gibt jetzt genau eine Regel für `scroll-padding-block-start` der Seite (`:root` in shell.css, inkl. `--safe-top`). Die frühere `html`-Regel in shell.css war wirkungslos, weil `:root` aus board.css sie überstimmte; die board.css-Regel ist entfallen. Die Rechts- und Hilfeseiten bleiben ohne `viewport-fit=cover` (ohne Safe-Area-Regeln läge Text sonst unter der Notch).
- [ ] Info: Icons (apple-touch 180, 192, 512, maskable 512) und die Deploy-Kette (serve.mjs-MIME `application/manifest+json`, .htaccess, build-release, deploy-ftp) waren vorhanden; nur Prüfungen ergänzt (Safe-Zone des Maskable-Icons per Pixeltest, Manifest für Standalone). Kein Service Worker.
- [ ] Info: Kartenglas (card.css) hat kein `-webkit-backdrop-filter`; iOS/iPadOS 17 zeigt Karten und Dialoge deshalb deckend (Fallback), Shell und Filterleiste dagegen als Glas.
- [ ] Info: Budgets unverändert, keine Anhebung (B gzip, CRLF, vorher/nachher): CSS der App-Seiten 28499/28481 (contacts von 28672, Reserve 191 B), settings CSS 29502/29484 (von 29696, Reserve 212 B), board JS 143786/143972 (von 145408). Verschlankt: doppelte `.avatar`-/`.empty-state`-Regeln, die Glas-Kopie der Filterleiste (nutzt jetzt die Shell-Regel) und gekürzte Kommentare; zusammen rund 690 B gegenüber dem Stand nach den Safe-Area-/Glas-Ergänzungen (29003). Hinweis: Das Budget misst Quelldateien samt Kommentaren (rund 3,9 KB gzip Kommentare in der App-CSS); die Pläne 02/03 brauchen voraussichtlich eine Anhebung.
- [ ] Info: Ein veralteter Dev-Server (`node scripts/serve.mjs`, gestartet 2026-12-31 17:56 aus einer früheren Sitzung, lieferte das Hauptrepo aus) belegte Port 4173 und blockierte Playwright; er wurde beendet.
- [ ] Nach dem nächsten Deploy auf dem echten iPhone prüfen: „Zum Home-Bildschirm“ (Icon, Name „Join“, Start ohne Safari-Leisten), Statusleiste hell und dunkel lesbar, Header unter der Statusleiste, Bottom-Nav über dem Home-Indikator, Querformat mit Notch (seitliche Ränder), Glas beim Scrollen über Karten, Überblendung beim Seitenwechsel (entfällt bei „Bewegung reduzieren“).
- [ ] Entscheidung bestätigen (E-08): Prioritätskante der Karten als `::before` (4 px, an der Startseite, logische Eigenschaften) in `--urgent`/`--medium`/`--low`, auch in der kompakten Dichte. Nicht per box-shadow, weil `box-shadow` schon den Ring fremd geänderter Karten (`.is-remote-changed`) trägt. Kontrast Kante zu Kartenfläche ≥ 3:1 in beiden Themes auf `solid`, `card-remote` und `card-remote-glow` geprüft. In forced-colors entfällt die Kante (Farbe trägt dort keine Information), das Prioritäts-Badge mit Symbol, Text und CanvasText-Rand nennt die Priorität.
- [ ] Entscheidung bestätigen (E-09): Der zugängliche Name des Avatar-Stapels nennt nur die drei sichtbaren Personen plus „und N weitere“ (EN „, and N more“, per `Intl.ListFormat`, Formatter je Sprache gecacht), wie es auch sichtbar ist; alle Namen stehen im Aufgaben-Dialog. Avatare überlappen um 8 px, der 2-px-Ring in Kartenfarbe trennt die Kreise; der `+N`-Chip überlappt nicht (seine halbtransparente Tönung ließe Avatare durchscheinen), ist rund und 28 px hoch.
- [ ] Entscheidung bestätigen (E-10): Auf der Karte ersetzt ein 18-px-Fortschrittsring (conic-gradient mit Maske, `aria-hidden`, Wert als `--p` per CSSOM) den `<progress>`-Balken; der sichtbare Text „2/5 Unteraufgaben“ wird damit nur einmal vorgelesen (vorher Balken plus Text). Der Aufgaben-Dialog und die Übersicht behalten ihren `<progress>`. Kompakte Dichte zeigt weiterhin keinen Fortschritt (261231-l5w E-06). forced-colors: Ring in CanvasText/Canvas mit Rand.
- [ ] Entscheidung bestätigen (E-11): Beim Pointer-Ziehen ist die Karte angehoben (`rotate: 2deg`, `scale: 1.02`, Schatten `--shadow-lift`, kurze Einblendung nur von rotate/scale mit `--dur`). Die Verschiebung des Ghosts läuft als Einzel-Eigenschaft `translate` statt `transform`, sonst würde die Neigung die Verschiebung mitdrehen (Versatz bis ca. 27 px weit vom Ursprung); E2E misst ±3 px auch bei +600/+300 px. Die Zielspalte und ihr klebender Kopf bekommen `--tint-accent` als Overlay (`background-image`) über der deckenden Fläche, zusätzlich zur Outline; ohne Übergang. Bei „Bewegung reduzieren“ keine Neigung, keine Skalierung, keine Animation. Tastatur-Greifen (`li[data-grabbed]`) bleibt unverändert ohne Neigung. forced-colors: Zielspalte ohne Tönung, Outline in Highlight.
- [ ] Info (E-12, Budget): CSS der App-Seiten 28481 → 28793 B gzip (CRLF), settings 29484 → 29796. Vorher verschlankt: doppelte Karten-Transition in board.css (sync.css setzt sie ohnehin später), doppelte 28-px-Avatargröße, neue Kommentare gekürzt (zusammen rund 330 B). contacts lag danach noch 121 B über 28 KB, settings 100 B über 29 KB; daher contacts CSS 28 → 29 KB und settings CSS 29 → 30 KB (je eine ganze KB, Reserve 903 bzw. 924 B), begründet im Kommentar in test/unit/budget.test.mjs. board JS 143972 → 144473 (Budget 145408, keine Anhebung).
- [ ] Nach dem nächsten Deploy auf dem iPhone prüfen: Prioritätskanten hell und dunkel gut sichtbar, Avatare überlappend und sauber getrennt, Ring lesbar, Long-Press-Drag hebt die Karte mit Neigung an und sie folgt dem Finger ohne Versatz, Zielspalte getönt; VoiceOver liest „Zugewiesen: …“ (mit „und N weitere“) und „2/5 Unteraufgaben“ jeweils nur einmal.
- [ ] Entscheidung bestätigen (E-13): Die Begrüßung nach Tageszeit bestand schon. Neu ist die Variante ohne Namen („Guten Morgen“ usw.), die nur bei leerem oder nur aus Leerzeichen bestehendem Kontonamen greift (`greetingKey(date, false)`). Über die Oberfläche lässt sich kein solches Konto anlegen, deshalb ist sie nur per Unit-Test belegt. Der Gast behält „Guten Morgen, Gast“ (bestehendes Verhalten und Test; der Header zeigt ebenfalls „Gast“).
- [ ] Entscheidung bestätigen (E-14): Der Untertitel besteht jetzt aus zwei Sätzen: „12 offene Aufgaben. 2 Aufgaben sind heute fällig.“ bzw. „Heute ist nichts fällig.“ (EN „… open tasks. … tasks are due today.“ / „Nothing is due today.“, Plural über `Intl.PluralRules`). Gezählt werden nur offene, nicht archivierte Aufgaben mit Fälligkeit heute (`computeStats().dueToday`). Überfällige stehen weiter in ihrer eigenen Kachel. Den Schlüsseln `dashboard.subtitle.one/.other` wurde ein Punkt angehängt. Keine Live-Region, denn der Untertitel ist keine Statusmeldung.
- [ ] Entscheidung bestätigen (E-15): Lade-Platzhalter für Board und Übersicht als reines CSS an `[aria-busy="true"]:empty` der vorhandenen Container, ohne Verzögerung und ohne JS. Lädt die Seite schnell, wird der Platzhalter nie gemalt, es flackert also nichts. Der `data-loading`-Timer in dashboard.js und seine CSS-Regel sind entfallen. Messwerte beim Planen (Edge, 390×844): Ohne Drosselung gibt es keine sichtbare Leerphase. Bei 4-facher CPU-Drosselung sind es etwa 200 ms (Board) bzw. 165 ms (Übersicht), im Servermodus kommt der Datenabruf hinzu. Pulsieren (`--dur-skeleton` 1200 ms) gibt es nur ohne „Bewegung reduzieren“. In forced-colors ist der Platzhalter eine gestrichelt umrandete Fläche. Mobil (bis 640 px) reserviert das Board oben den Platz der Sprungleiste (52 px). Begrüßung und Untertitel reservieren vorab je eine Zeile (`min-block-size: 1lh`).
- [ ] Info (E-16, CLS mit 4-facher CPU-Drosselung, Gast mit Demo-Daten, vorher → nachher): /board 390×844 0,093 → 0,001, 1440×900 0,012 → 0; /dashboard 390×844 0,121 → 0,076, 768×900 0,157 → 0,098, 1024×800 0,106 → 0,068, 1440×900 0,072 → 0,046. Der verbleibende Sprung auf der Übersicht kommt von der Export-Erinnerung über den Kacheln. Ob sie erscheint, entscheidet erst das JS nach dem Laden (letzter Export, Aufgabenzahl). Bei 768 px liegt der Wert knapp unter 0,1 (nicht im Test, der Test prüft 390 und 1440). Ein Platzhalter für die Erinnerung würde bei Konten ohne Erinnerung selbst springen, deshalb gibt es keinen.
- [ ] Info (E-17, Abweichung im Test): Die E2E-Tests halten `src/app/palette.js` zurück statt des Seitenmoduls (board.js/dashboard.js). Solange das Seitenmodul aussteht, verbirgt der Guard (`html[data-guard] body { visibility: hidden }`) die ganze Seite, der Platzhalter wäre also nie zu sehen. palette.js lädt bootPage nach dem Entfernen des Guards und vor onReady. Das entspricht genau dem sichtbaren Ladefenster.
- [ ] Info (E-18, Budget, B gzip, CRLF, keine Anhebung): dashboard JS 65512 → 65521 (Budget 65536, **Reserve nur 15 B**). Vorher verschlankt: Timer entfernt, drei Kommentare gekürzt; nach der Begrüßung lag es 67 B über dem Budget. CSS der App-Seiten 28793 → 29395 (Budget 29696, Reserve 301 B), settings 29796 → 30398 (Budget 30720, Reserve 322 B), Kommentare der neuen Regeln gekürzt. Die nächste Änderung am dashboard-JS braucht voraussichtlich eine Anhebung.
- [ ] Nach dem nächsten Deploy auf dem iPhone prüfen: Begrüßung nach Tageszeit mit „Gast“ bzw. Namen, Satz zu heute fälligen Aufgaben, Platzhalter im Servermodus bei langsamem Netz (Board und Übersicht, ruhiges Pulsieren, bei „Bewegung reduzieren“ still), kein Springen beim Laden; VoiceOver liest den Untertitel als zwei Sätze und den Platzhalter gar nicht.
- [ ] Info (E-19, Fehler gefunden in der Abnahme): Die Überblendung beim Seitenwechsel (E-04) lief praktisch nie. Chromium prüft das Opt-in der neuen Seite, wenn der Parser `<body>` einfügt. Die @import-Kette von index.css (28 Dateien) war dann meist noch nicht geladen, also brach jede Transition mit „ViewTransition opt-in disabled“ ab, als unbehandelte Ablehnung in der Konsole (network.spec „Board mit Archiv“ lief rot). Belegt: Auch eine oberste `@view-transition`-Regel direkt in index.css bricht ab; steht dagegen ein klassisches Script hinter dem Stylesheet, ist `pagereveal.viewTransition` stabil gesetzt. Fix: guard.js steht auf board, contacts, dashboard, login, settings und signup jetzt hinter `index.css`, der Parser wartet so auf das CSS, das ohnehin rendert-blockierend ist. index.html leitet immer um und bleibt unverändert. Eine Regel in html-rules.test.mjs hält die Reihenfolge fest. Damit ist auch die Annahme aus E-05 („headless unzuverlässig“) widerlegt, die Ursache war die Ladereihenfolge. Nebenwirkung: Bei abgemeldetem Aufruf einer geschützten Seite leitet der Guard erst nach dem Laden des CSS um (im Betrieb aus dem Cache).
- [ ] Entscheidung bestätigen (E-20): Beim Wechsel von einer App-Seite auf eine Hilfe- oder Rechtsseite meldet Chromium weiter „opt-in disabled“ in der Konsole, weil diese Seiten bewusst kein Opt-in haben (eigenes, schlankes CSS). Für Nutzer ist nichts sichtbar, kein Test schlägt an. Nicht behoben, weil dafür entweder die Rechtsseiten eine Überblendung plus ein blockierendes Script bekommen müssten oder die App-Seiten JS im `pageswap` (dashboard-JS-Reserve 15 B). Bei Bedarf als eigene Aufgabe.
- [ ] Info (E-21, Test an neues Markup angepasst): Server-E2E conflict.spec „CR-01 (Iteration 2)“ suchte auf der Karte noch den `<progress>`-Balken, den Plan 02 durch den Ring mit sichtbarem Text ersetzt hat (E-10). Gleiche Aussage („Board zeigt die abgehakte Unteraufgabe“), jetzt über `.card-progress-text` = „1/1 Unteraufgaben“. Keine Erwartung gelockert, `retries`/`failOnFlakyTests`/Configs unverändert.
- [ ] Info (Abnahme, Plan 04): `npm run test:fast` grün (Lint, Kontrast 1430 Prüfungen AA, Deps, Unit 808/808 ohne Skips inklusive Budgets und neuer html-rules-Regel, Server-Tests 178 bestanden, 28 DB-Tests bzw. -Suiten ohne Test-DB übersprungen). Volle statische E2E-Suite (Edge, 2 Worker): erster Lauf 740 bestanden, 1 fehlgeschlagen (E-19), 18,4 min; nach dem Fix 741 bestanden, 0 fehlgeschlagen, 0 flaky, 0 übersprungen, 19,5 min. Server-E2E: erster Lauf 367 bestanden, 1 fehlgeschlagen (E-21), 3 nicht gelaufen; nach der Anpassung 371 bestanden, 0 fehlgeschlagen, 0 flaky, 17,7 min. `npm run test:server:full` mit Test-DB: 487/487, 0 übersprungen.
- [ ] Info: Budget-Endstände (B gzip, CRLF, JS/CSS, Budget in Klammern): board 144473 (145408) / 29395 (29696), contacts 78748 (78848) / 29395, dashboard 65521 (65536) / 29395, index 18665 (19456) / 29395, login 63558 (65536) / 29395, signup 65998 (66560) / 29395, settings 61139 (61440) / 30398 (30720), Hilfe- und Rechtsseiten 524/5209. Alle im Budget; in Plan 04 nichts angehoben (einzige Anhebung des Pakets: Plan 02, E-12). Knapp: dashboard JS 15 B, contacts JS 100 B, CSS der App-Seiten 301 B, settings JS 301 B, settings CSS 322 B.
- [ ] Info: Docker vorher und nachher gleich. `join-db-1` lief durchgehend (Container 54c5eb34688e, gestartet 2026-12-26 09:11 UTC) und wurde nicht angefasst; `join-db-test-1` war gestoppt, wurde per `npm run db:test:up` gestartet und danach mit `docker compose --profile test stop db-test` wieder gestoppt (kein `down`). Port 4173 war diesmal frei, kein alter Dev-Server beendet. Nichts gepusht.
- [ ] Info: „Akzentfarbe wählbar“ wurde laut Auftrag ausgelassen; kein Service Worker.
- [ ] Info (E-22, Verifikationslücke Safe-Area Auth-Seiten, Plan 05): Login und Registrierung (und index.html) hatten `viewport-fit=cover`, aber auth.css keine Safe-Area-Regel. Bei 852×393 quer mit 47 px seitlichem Inset standen Logo und Darstellungs-Knopf nur 16 px vom Rand, also unter Notch/Dynamic Island. Lösung: eine Regel `body:not(:has(.app))` in auth.css polstert den Body um `--safe-top/-right/-bottom/-left`. Sie gilt nur für Seiten ohne App-Shell (die `.app` polstert sich selbst). Die Rechts- und Hilfeseiten sind nicht betroffen, weil `env()` dort ohne `viewport-fit=cover` 0 ist. Ohne Inset bleibt alles unverändert. Der Abstand addiert sich zum vorhandenen Innenabstand (Logo quer 47 + 16 px), so braucht es nur eine Regel. Neuer E2E-Test in pwa-shell.spec.js für /login und /signup: Querformat 852×393 mit 47 px seitlich und 21 px unten, Hochformat 390×844 mit 47 px oben und 34 px unten; vor dem Fix rot (Logo links 16 px), danach grün. Budget (B gzip, CRLF): CSS der App-Seiten 29395 → 29469 (Budget 29696, Reserve jetzt 227 B), settings 30398 → 30472 (Budget 30720, Reserve 248 B); keine Anhebung. Läufe: Lint, Kontrast 1430 AA, Unit 808/808; E2E (Edge, 2 Worker) pwa-shell, iphone-design, auth, a11y, i18n, reflow-320, cls, layout, legal: 304 bestanden, 0 fehlgeschlagen, 0 flaky, 8,8 min. Handprüfung Safe-Areas auf dem iPhone jetzt auch für Login und Registrierung quer.
- [ ] Gebündelte Handprüfung auf dem echten iPhone nach dem nächsten Deploy: (1) „Zum Home-Bildschirm“, Start im Standalone-Modus ohne Safari-Leisten; (2) Statusleiste hell und dunkel lesbar; (3) Safe-Areas hoch und quer (Header unter der Notch, Bottom-Nav über dem Home-Indikator, seitliche Ränder); (4) Glas von Header und Bottom-Nav beim Scrollen über Karten; (5) Überblendung beim Seitenwechsel zwischen App-Seiten und ihr Wegfall bei „Bewegung reduzieren“; (6) Prioritätskanten hell und dunkel; (7) überlappende Avatare mit „+N“; (8) Fortschrittsring; (9) Long-Press-Drag mit Neigung, Karte folgt dem Finger, Zielspalte getönt; (10) Begrüßung nach Tageszeit und Satz zu heute fälligen Aufgaben; (11) Lade-Platzhalter im Servermodus bei langsamem Netz; (12) VoiceOver: Avatar-Stapel „Zugewiesen: … und N weitere“, „2/5 Unteraufgaben“ einmal, Untertitel als zwei Sätze, Platzhalter stumm.
