---
phase: 13-konto-team-identitaet-und-datenhoheit
fixed_at: 2026-12-29T21:08:00Z
review_path: .planning/phases/13-konto-team-identit-t-und-datenhoheit/13-REVIEW.md
iteration: 3
findings_in_scope: 2
fixed: 2
skipped: 0
status: all_fixed
---

# Phase 13: Bericht zur Behebung der Review-Befunde (Iteration 3)

**Behoben am:** 2026-12-29T21:08:00Z
**Quelle:** .planning/phases/13-konto-team-identit-t-und-datenhoheit/13-REVIEW.md
**Iteration:** 3 (letzte Iteration, kein weiteres Re-Review)

**Zusammenfassung:**
- Befunde im Umfang (Critical und Warning): 2
- Behoben: 2
- Übersprungen: 0

## Rückblick

- **Iteration 1:** Alle 7 Befunde (CR-01, WR-01 bis WR-06) behoben, Commits 3be50d0 bis 9926b4d. Das Re-Review hat alle sieben bestätigt.
- **Iteration 2:** Beide Warnungen behoben. WR-01: Kontoname wird nur im lokalen Modus über `renameCurrent` nachgezogen (71aa3fd, Test 05a6d92). WR-02: Gate vor `bodyLimit` mit Lese-Slots je Konto und serverweit sowie Lese-Zeitlimit (0e782d0). Dazu kam die Anpassung des Server-E2E-Imports (47fd57e). Das Re-Review bestätigt beide Fixes. Die Beobachtung des Fixers zum eigenen Kontakt mit doppelter E-Mail wurde als CR-01 dieser Iteration übernommen. Die Folgen des harten 120-s-Limits für Nutzer wurden als WR-01 übernommen.

Die Info-Befunde IN-01 bis IN-13 liegen außerhalb des Umfangs `critical_warning` und sind weiter offen.

## Prüfung nach allen Fixes

- `npm run test:unit`: 765/765 bestanden (2 Tests neu)
- `npm run test:server:full`: 463/463 bestanden, Test-Postgres auf 55433, nichts übersprungen
- `npm run lint`: ohne Befund
- Playwright (edge), nur gezielte Specs:
  - Server `account.spec.js`: 7/7 (1 neu)
  - Server `data-server.spec.js`: 7/7
  - lokal `contacts.spec.js`: 11/11, darunter „Doppelte E-Mail wird abgewiesen, Bearbeiten ohne Änderung speichert“
- Gegenprobe CR-01: Mit dem alten `controller.js` schlägt der neue Server-E2E-Test fehl (Zeitüberschreitung, der Dialog bleibt mit `emailTaken` offen). Mit dem Fix ist er grün.

**JS-Budgets:** Es wurde nichts angehoben. Gemessen nach allen Fixes (B gzip, CRLF-Checkout):

| Seite | Messwert | Budget | Vorher | Reserve |
|---|---|---|---|---|
| contacts | 77777 | 77824 | 77710 | 47 B |
| settings | 61288 | 61440 | unverändert | 152 B |
| board | 140205 | 141312 | unverändert | |
| dashboard | 63711 | 65536 | unverändert | |

Die WR-01-Änderungen am Client liegen in dynamisch geladenen Modulen (`http-client.js`, `data-settings-server.js`, i18n). Sie zählen deshalb nicht zum statischen Budget.

## Behobene Befunde

### CR-01: Eigener bzw. verknüpfter Kontakt lässt sich nicht speichern, wenn seine E-Mail auch bei einem anderen Kontakt steht

**Geänderte Dateien:** `src/app/contacts/controller.js`, `test/e2e-server/account.spec.js`
**Commit:** c0f38ed
**Umsetzung:** In `runSave` läuft die Dublettenprüfung (`contacts.error.emailTaken`) nur noch, wenn beide Bedingungen gelten:
- Das E-Mail-Feld ist bearbeitbar (`!lock`, also weder eigener noch verknüpfter Kontakt).
- Die eingegebene Adresse weicht von der gespeicherten Adresse des bearbeiteten Kontakts ab (Vergleich ohne Groß- und Kleinschreibung, getrimmt).

Bei neuen Kontakten gibt es keinen gespeicherten Stand, die Prüfung läuft dort also unverändert. Damit sind alle Fälle aus dem Befund abgedeckt:
- Der eigene Kontakt und die verknüpften Kontakte anderer Teammitglieder lassen sich wieder speichern.
- Der ältere Kontakt mit derselben Adresse lässt sich ohne E-Mail-Änderung speichern. D-02 erlaubt die Dublette ausdrücklich.
- Wer eine Adresse neu einträgt, die schon vergeben ist, wird weiterhin gewarnt.

**Test:** Neuer Server-E2E-Test in `account.spec.js`. Konto C hat zusätzlich einen älteren Kontakt mit derselben E-Mail (aus dem ersten Test der Spec). C benennt den eigenen Kontakt im Dialog um. Erwartet werden „Kontakt gespeichert.“, der neue Kontoname in `GET /api/auth/me` und weiterhin zwei Kontakte mit dieser Adresse. Die Gegenprobe ohne Fix schlägt fehl.
**Budget:** contacts +67 B auf 77777 B gzip (Budget 77824 B). Es war keine Anhebung nötig, die Reserve beträgt noch 47 B.

### WR-01: Langsame Uploads scheitern nach 120 s hart, die Meldung ist irreführend

**Geänderte Dateien:** `server/routes/import.mjs`, `server/middleware/rate-limit.mjs`, `server/test/import.db.test.mjs`, `src/data/http-client.js`, `src/app/data-settings-server.js`, `src/i18n/de.js`, `src/i18n/en.js`, `test/unit/http-repository.test.mjs`, `test/unit/import-id.test.mjs`
**Commit:** c666783
**Umsetzung:**
1. **Eigener Code für die Zeitüberschreitung:** Läuft die Lesefrist ab, antwortet der Server mit `503 READ_TIMEOUT` ohne `Retry-After`. Bisher kam `503 BUSY` mit `Retry-After: 1`. Belegte Slots antworten weiter mit `503 BUSY` und `Retry-After: 1`.
2. **Frist an die Client-Wartezeit angeglichen:** `importReadMs` steigt von 120 s auf 240 s. Damit kommen 50 MiB noch über rund 1,8 Mbit/s Upstream an statt über 3,5 Mbit/s. Die Frist bleibt unter `IMPORT_TIMEOUT_MS` (300 s), sodass für die Verarbeitung noch 60 s bleiben und der Nutzer die passende Meldung des Servers sieht statt eines Client-Abbruchs.
3. **Server-Code im Client verfügbar:** `http-client.js` hängt den Wire-Code aus dem Fehler-Body als `wire` an den Fehler. `wireToError` bildet unbekannte Codes wie `BUSY` sonst auf `STORAGE_UNAVAILABLE` ab, und die Unterscheidung ginge verloren. Der Wert wird nur mit Konstanten verglichen.
4. **Eigene Meldungen (DE/EN):** `submitErrorKey` (jetzt exportiert und getestet) bildet die Codes so ab:
   - `wire === 'BUSY'` wird zu `data.server.import.error.busy`: „Der Server ist gerade ausgelastet. Es wurde nichts hinzugefügt. Versuche es in einem Moment noch einmal.“
   - `wire === 'READ_TIMEOUT'` wird zu `data.server.import.error.slow`: „Das Hochladen hat zu lange gedauert, es wurde nichts hinzugefügt. Nutze eine schnellere Verbindung oder eine kleinere Datei.“

   Alle anderen Fälle bleiben wie bisher.

**Begründung der Variante:**
- *Warum nicht 408:* 408 wäre semantisch passend. Chromium sendet bei 408 auf einer wiederverwendeten Keep-alive-Verbindung den Request aber selbst erneut, samt Upload. Ein zu langsamer 50-MiB-Upload würde so unbemerkt ein zweites Mal bis zur Frist laufen. Deshalb bleibt es bei 503, mit eigenem Code und ohne `Retry-After`.
- *Warum kein Limit an der Bytes-Rate (Idle-Timeout):* Das wäre die eleganteste Variante, braucht aber im Frist-Stream einen zweiten, je Chunk neu gestellten Timer. Mit der angehobenen Gesamtfrist und den eigenen Meldungen ist die Regression aus dem Befund behoben, und der Stream bleibt so einfach wie in Iteration 2 geprüft.
- *Folge für IN-12 (Insider-DoS):* Die längere Frist ändert an IN-12 nichts Wesentliches. Schon mit 120 s reichten 10 Versuche je 15 min (1200 s), um einen Lese-Slot dauerhaft zu halten. IN-12 bleibt als Info offen.
- *Sicherheit:* Bei beiden 503-Antworten wurde nichts geschrieben. Ein erneuter Versuch mit derselben `importId` ist sicher, das sagen beide Meldungen ausdrücklich („Es wurde nichts hinzugefügt“).

**Tests:**
- Der Server-Test zum hängenden Upload erwartet jetzt `READ_TIMEOUT` und keinen `Retry-After`-Header, mit und ohne Content-Length. Die BUSY-Tests für belegte Slots sind unverändert grün.
- Neuer Unit-Test in `http-repository.test.mjs`: Ein 503 mit Body trägt `wire: 'READ_TIMEOUT'`. Ein 503 ohne Body, etwa von einem Proxy, trägt kein `wire`.
- Neuer Unit-Test in `import-id.test.mjs`: Er prüft die Zuordnung in `submitErrorKey` für BUSY, READ_TIMEOUT, STORAGE_UNAVAILABLE (mit und ohne Status) und 429.
- Die i18n-Paritätsprüfung (gleiche Schlüssel in `de.js` und `en.js`) ist grün.

---

_Behoben: 2026-12-29T21:08:00Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 3_
