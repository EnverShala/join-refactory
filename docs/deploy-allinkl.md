# Deploy auf All-Inkl: join.enver-shala.de

Diese Anleitung bringt die reine Frontend-Version (lokaler Modus, Daten im Browser) auf den All-Inkl-Webspace. Es gibt keinen Server, keine Datenbank und kein PHP. Die Apache-Konfiguration liegt in `scripts/htaccess.template` und wird beim Release als `.htaccess` erzeugt. Der spätere Betrieb mit Node-Server und Datenbank steht im Abschnitt [Servermodus](hosting-headers.md#servermodus-später-vps) der Hosting-Doku.

## 1. Voraussetzungen

1. Node 24 oder neuer.
2. Abhängigkeiten installieren: `npm ci`
3. Tests müssen grün sein: `npm run test:fast` und `npm run test:e2e`

## 2. Subdomain im KAS anlegen

1. Im KAS anmelden.
2. Domain → Subdomain hinzufügen → `join` unter `enver-shala.de`.
3. Ein eigenes Zielverzeichnis wählen, zum Beispiel `/join.enver-shala.de/`. Nicht das Verzeichnis der Hauptseite verwenden.
4. PHP wird nicht benötigt.

## 3. SSL aktivieren

1. In den Einstellungen der Subdomain Let's Encrypt aktivieren.
2. Warten, bis das Zertifikat aktiv ist.
3. Erst danach hochladen. Die `.htaccess` leitet sofort auf HTTPS um und setzt HSTS.

## 4. Release erzeugen

```bash
npm run release
```

1. Die Ausgabe prüfen: Dateiliste, Anzahl und Gesamtgröße.
2. Der Ordner `release/` wird bei jedem Lauf neu aufgebaut.
3. Das Release bricht ab, wenn noch Platzhalter in den HTML-Seiten stehen, ein Inline-Style oder Event-Handler vorkommt oder eine lokale Referenz fehlt.

## 5. Hochladen per FTP

1. FileZilla öffnen. Die Zugangsdaten stehen im KAS unter FTP. Verschlüsselt verbinden (FTP über TLS oder SFTP).
2. Den **Inhalt** von `release/` ins Zielverzeichnis laden, nicht den Ordner selbst.
3. `.htaccess` ist eine versteckte Datei. In FileZilla „Server → Anzeigen versteckter Dateien erzwingen“ aktivieren und prüfen, dass sie auf dem Server liegt. Falls sie lokal nicht sichtbar ist, im Dateimanager versteckte Dateien einblenden.
4. Übertragungsmodus: Auto oder Binär.
5. Nichts außer dem Inhalt von `release/` hochladen.

## 6. Prüfliste nach dem Upload

| Aufruf | Erwartung |
|---|---|
| `curl -I http://join.enver-shala.de/` | 301 auf `https://` |
| `curl -I https://join.enver-shala.de/board` | 200 mit `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, `X-Frame-Options`, `Cache-Control: no-cache` |
| `curl -I https://join.enver-shala.de/api/auth/config` | 404 |
| `curl -I https://join.enver-shala.de/board.html` | 301 auf `/board` |
| `curl -I -H "Accept-Language: en" https://join.enver-shala.de/privacy` | 200, `Content-Language: en` |
| `curl -I https://join.enver-shala.de/package.json` | 404 |
| `curl -I https://join.enver-shala.de/src/main.js` | `Content-Type: text/javascript` |
| `curl -I https://join.enver-shala.de/public/fonts/manrope-latin-wght.woff2` | `Content-Type: font/woff2` |
| `curl -I https://join.enver-shala.de/manifest.webmanifest` | `Content-Type: application/manifest+json` |

Danach:

1. Auf [securityheaders.com](https://securityheaders.com) prüfen (Ziel A oder A+).
2. Im Browser als Gast fortfahren, eine Aufgabe anlegen, mit Maus und Tastatur verschieben, neu laden. Die Daten bleiben erhalten.
3. Impressum öffnen. Der Link führt zu `enver-shala.de/legalnotice`.
4. DevTools-Konsole: keine Fehler außer der erwarteten 404 von `/api/auth/config`.
5. Netzwerk-Tab: keine fremden Domains.

## 7. Update

1. Code ändern, Tests laufen lassen.
2. `npm run release`
3. Den Inhalt von `release/` erneut hochladen und überschreiben, `.htaccess` mit.
4. Im Code gelöschte Dateien auch auf dem Server löschen, oder das Zielverzeichnis vorher leeren. Der FTP-Benutzer hat kein Löschrecht, Löschen geht nur im KAS-Dateimanager.

Im Normalfall übernimmt das der Workflow aus [§9](#9-automatisches-deployment-github-actions).

HTML, JS, CSS und SVG werden mit `no-cache` bei jedem Aufruf revalidiert. Schrift, PNG und ICO werden 30 Tage gecacht. Bei einer geänderten Schrift oder einem geänderten Rasterbild deshalb den Dateinamen ändern.

## 8. Fehlerbilder

| Symptom | Ursache und Abhilfe |
|---|---|
| Fehler 500 nach dem Upload | Eine Direktive der `.htaccess` ist beim Hoster nicht erlaubt oder ein Modul fehlt. Das Fehlerprotokoll im KAS ansehen und die betroffene Zeile in `scripts/htaccess.template` prüfen. |
| Seiten ohne Styles oder Skripte | MIME-Typen fehlen, meist wurde die `.htaccess` nicht hochgeladen. |
| `/board` liefert 404, `/board.html` geht | `.htaccess` fehlt oder `mod_rewrite` ist nicht aktiv. |
| Sicherheits-Header fehlen | `mod_headers` ist nicht aktiv. |
| Anmeldeseite meldet ein Problem mit dem Server | `/api/auth/config` liefert nicht 404. Nur eine echte 404 wird als „kein Server“ erkannt. |
| Endlose Weiterleitung auf HTTPS | SSL ist noch nicht aktiv, oder ein vorgeschalteter Proxy verändert `%{HTTPS}`. |

## 9. Automatisches Deployment (GitHub Actions)

Der Workflow `.github/workflows/ci-deploy.yml` ersetzt den manuellen Upload aus §5.

### Ablauf

1. Push auf `main`: Die Jobs `fast` (Lint, Kontrast, Deps, Unit und Server-Tests mit Postgres), `e2e` und `e2e-server` blockieren das Deploy. Der Job `perf` liefert nur einen Bericht: Die INP-Grenze von 200 ms bleibt, geteilte Runner haben aber schwankende CPU. Verbindlich ist der lokale `npm test`.
2. Sind die blockierenden Jobs grün, baut `deploy` das Release, lädt es per FTPS hoch, verifiziert den Stand und führt den Smoke-Test (`tools/smoke-live.mjs`) aus.
3. Pull Requests und der manuelle Start (`workflow_dispatch`) führen nur die Tests aus.
4. Erneut deployen: beim Push-Lauf „Re-run jobs“ wählen.

In der CI läuft Playwright mit Chromium (`PW_CHANNEL=chromium`), lokal weiterhin mit Edge.

### Secrets anlegen (einmalig, vor dem ersten Push)

1. GitHub → Settings → Environments → Environment `production` anlegen (URL `https://join.enver-shala.de`, optional „Required reviewers“).
2. Dort drei Environment-Secrets mit genau diesen Namen anlegen:

| Secret | Inhalt |
|---|---|
| `FTP_HOST` | `w020189a.kasserver.com` (nur der Hostname, ohne `ftp://`) |
| `FTP_USER` | FTP-Benutzer, dessen Wurzelverzeichnis der Webroot der Subdomain ist |
| `FTP_PASSWORD` | dessen Passwort |

Alternativ per CLI, der Wert wird dabei abgefragt und landet nicht in der Shell-Historie: `gh secret set FTP_PASSWORD --env production`.

Die Repo-Variable `FTP_ALLOW_DELETE=true` nur setzen, wenn der FTP-Benutzer ein Löschrecht bekommt. Dann entfernt der Upload alles auf dem Server, was nicht im Release liegt.

### Upload-Details

`scripts/deploy-ftp.sh` nutzt `lftp` mit explizitem TLS und Zertifikatsprüfung, lädt im ersten Durchgang mit zwei parallelen Übertragungen und überschreibt vorhandene Dateien. Der Server bricht einzelne Übertragungen mit „426“ ab. Deshalb wiederholt das Skript den Abgleich (höchstens 8 Durchgänge, danach einzeln), bis ein Durchgang fehlerfrei endet. Zum Schluss prüft ein Dry-Run, dass keine Datei fehlt oder in der Größe abweicht. Ohne `FTP_ALLOW_DELETE` wird nichts gelöscht.

### Fehlerfälle

| Was ist rot? | Folge und Abhilfe |
|---|---|
| Ein Test-Job | Es wird nichts hochgeladen. Report-Artefakt des Laufs ansehen. |
| Upload oder Verifikation | Der Server kann teilweise den neuen Stand haben. „Re-run failed jobs“ wählen. |
| Zertifikatsfehler | `ssl:verify-certificate` nicht abschalten. Den Hostnamen in `FTP_HOST` prüfen. |
| Smoke-Test | §6 und §8 durchgehen. |
| `perf` | Lokal `npm test` laufen lassen. Blockiert das Deploy nicht. |

### Manueller Notfall-Upload

Mit installiertem `lftp` (unter Windows zum Beispiel in WSL):

```bash
npm run release
read -r FTP_HOST
read -r FTP_USER
read -rs FTP_PASSWORD
export FTP_HOST FTP_USER FTP_PASSWORD
bash scripts/deploy-ftp.sh
node tools/smoke-live.mjs
```

Ohne `lftp` geht es wie in §5 mit FileZilla, danach ebenfalls `node tools/smoke-live.mjs`.

## Hinweise

- Die Sprachaushandlung bei `/imprint`, `/privacy`, `/accessibility` und `/help` ist eine Näherung: Apache wertet keine q-Werte aus. Englisch gibt es, wenn der Header mit `en` beginnt oder `en`, aber kein `de` nennt, sonst Deutsch. Die App verlinkt ohnehin direkt auf die Fassungen `.de` und `.en`.
- Eine eigene 404-Seite gibt es nicht. Ein `ErrorDocument` auf `index.html` darf nicht gesetzt werden, sonst wird die Server-Erkennung uneindeutig.
