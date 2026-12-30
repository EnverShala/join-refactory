# Hosting: Betriebsarten, CSP und Sicherheits-Header (D-09)

Join lässt sich auf zwei Arten betreiben. Beide sind hier getrennt beschrieben:

1. **Statischer Release (heute):** nur das Frontend auf einem Apache-Webspace, die Daten liegen im Browser.
2. **Servermodus (später, VPS):** Node-Server mit PostgreSQL hinter einem eigenen Reverse-Proxy in der EU/DE.

Der Platzhalter `[DOMAIN]` ist durch die echte Domain zu ersetzen. Dieses Dokument enthält keine Betreiberdaten und keine Zugangsdaten. Angaben mit dem Vermerk „[vor Einsatz prüfen]“ sind Annahmen, die auf dem Zielsystem gegen die Dokumentation der jeweiligen Software zu bestätigen sind.

## Gemeinsame Grundlage: Content-Security-Policy

Die CSP wird in `tools/csp.mjs` gepflegt. Ein Test (`test/unit/csp.test.mjs`) vergleicht die folgende Zeile mit dieser Quelle:

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob:; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
```

Alles ist same-origin, es gibt keine Inline-Skripte oder -Styles und kein `unsafe-*`. Export und Import brauchen keine Lockerung: Der Download läuft über einen `blob:`-Link, Anhänge werden per `atob` statt `fetch('data:...')` dekodiert, `img-src blob:` bleibt bestehen. SRI ist nicht nötig, da alle Ressourcen same-origin sind.

Der Dev-Server (`scripts/serve.mjs`) setzt auf jede Antwort die CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` und `Cache-Control: no-store`. Er ist nicht für den Produktionsbetrieb gedacht.

## Statischer Release (heute)

`npm run release` erzeugt den Ordner `release/`: eine Kopie der ungebündelten Quellen nach Allowlist (HTML, `src/`, `styles/`, `public/`, `legal/`, Manifest, Favicon) plus eine `.htaccess` aus `scripts/htaccess.template`, in die die CSP aus `tools/csp.mjs` eingesetzt wird. Ablauf, Upload und Prüfliste stehen in [deploy-allinkl.md](deploy-allinkl.md). Ziel ist `[DOMAIN]`.

### Header und Cache-Regeln

Die Tabelle entspricht Zeile für Zeile den `Header`-Anweisungen der `.htaccess`. Ein Test vergleicht beide Richtungen. „alle“ heißt: ohne Einschränkung auf Dateinamen, die übrigen Muster sind die regulären Ausdrücke aus `<FilesMatch>`.

| Datei-Muster | Header | Wert |
|---|---|---|
| alle | `Content-Security-Policy` | siehe CSP-Zeile |
| alle | `X-Content-Type-Options` | `nosniff` |
| alle | `Referrer-Policy` | `no-referrer` |
| alle | `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=(), usb=()` |
| alle | `Cross-Origin-Opener-Policy` | `same-origin` |
| alle | `Cross-Origin-Resource-Policy` | `same-origin` |
| alle | `X-Frame-Options` | `DENY` |
| alle | `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` |
| alle | `X-Powered-By` | (entfernt) |
| `\.de\.html$` | `Content-Language` | `de` |
| `\.en\.html$` | `Content-Language` | `en` |
| `^(imprint\|privacy\|accessibility\|help)\.(de\|en)\.html$` | `Vary` | `Accept-Language` |
| `\.(html\|js\|mjs\|css\|svg\|webmanifest)$` | `Cache-Control` | `no-cache` |
| `\.(woff2\|png\|ico)$` | `Cache-Control` | `public, max-age=2592000` |

- `Strict-Transport-Security` wird nur bei HTTPS gesendet. Kein `preload` ohne bewusste Entscheidung.
- Die Dateinamen tragen keinen Hash. Deshalb werden HTML, JS, CSS, SVG und Manifest bei jedem Aufruf revalidiert, Schrift und Rasterbilder 30 Tage gecacht. Wer eine Schrift oder ein Rasterbild ändert, ändert auch den Dateinamen.

### Sprachaushandlung

Die Seiten `/imprint`, `/privacy`, `/accessibility` und `/help` wählen die Fassung anhand von `Accept-Language` (Näherung ohne q-Werte): Beginnt der Header mit `en` oder nennt er `en`, aber kein `de`, wird Englisch ausgeliefert, sonst Deutsch. Die ausgelieferte Datei trägt `Content-Language` und `Vary: Accept-Language`. Die App verlinkt ohnehin direkt auf die Fassungen `.de` und `.en`.

## Servermodus (später, VPS)

### Architektur

```
Browser --HTTPS--> nginx --- liefert die Dateien aus /srv/join/release
                         \-- /api/ --> Node (server/main.mjs) auf 127.0.0.1:4174 --> PostgreSQL auf localhost
```

nginx liefert die Release-Dateien selbst und reicht nur `/api/` an den Node-Server weiter. Der Node-Server könnte auch die Statik ausliefern, setzt dabei aber `Cache-Control: no-store` und ist deshalb nur für die Entwicklung sinnvoll. TLS endet am Reverse-Proxy. Node bindet ausschließlich an `127.0.0.1`, der Port ist von außen durch die Firewall gesperrt.

### Cookie und Proxy-Vertrauen

- `COOKIE_SECURE=true` setzen. Das Sitzungs-Cookie trägt dann `Secure` und das Präfix `__Host-` (`__Host-join_session`).
- `TRUST_PROXY=true` nur setzen, wenn der Node-Server ausschließlich über den eigenen Proxy erreichbar ist. Der Proxy muss dann diese drei Zeilen setzen:

```nginx
proxy_set_header Host $host;
proxy_set_header X-Forwarded-Host $host;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
```

Begründung: Das Rate-Limit nimmt mit `TRUST_PROXY=true` den **letzten** Eintrag von `X-Forwarded-For`, also den vom eigenen Proxy angehängten. Ohne diese Zeile teilen sich alle Clients ein Limit, und ohne eigenen Proxy davor könnte ein Client den Wert frei wählen. Der CSRF-Schutz akzeptiert für Browser ohne `Sec-Fetch-Site` zusätzlich `X-Forwarded-Host` als erwarteten Ursprung, deshalb muss der Proxy auch diesen Header überschreiben. Die IP dient nur flüchtig als Limiter-Schlüssel und landet weder in der Datenbank noch im Log der App.

### Logs ohne Personenbezug

Access-Log ohne IP, Referrer und User-Agent. Die Anweisung `log_format` gehört in den `http`-Kontext, zum Beispiel nach `/etc/nginx/conf.d/join-log.conf`:

```nginx
log_format join_noip '$time_iso8601 "$request_method $uri" $status $body_bytes_sent';
map $http_accept_language $join_lang { default de; ~^en en; }
```

`$uri` enthält keine Query-Parameter. Wer kein Access-Log braucht, setzt stattdessen `access_log off;`.

Das `error_log` von nginx hat kein eigenes Format und nennt bei Fehlern die Client-IP („client: …“). Deshalb steht es auf der Stufe `crit`. [vor Einsatz prüfen] Auch die Grundeinstellung in `/etc/nginx/nginx.conf` und alle weiteren `server`-Blöcke dürfen nicht in das Standardformat `combined` schreiben.

### nginx

Wichtig: nginx erbt `add_header` aus der Ebene darüber nur, wenn ein `location`-Block selbst **kein** `add_header` setzt. Deshalb stehen die Sicherheits-Header in einem Snippet, das auf Server-Ebene **und** in jedem `location` mit eigenem `add_header` eingebunden wird. Ein Test (`test/unit/csp.test.mjs`) prüft das.

```nginx
# /etc/nginx/snippets/join-security.conf
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob:; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" always;
add_header X-Content-Type-Options nosniff always;
add_header Referrer-Policy no-referrer always;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;
add_header Cross-Origin-Opener-Policy same-origin always;
add_header Cross-Origin-Resource-Policy same-origin always;
add_header X-Frame-Options DENY always;
```

```nginx
# /etc/nginx/snippets/join-proxy.conf
proxy_pass http://127.0.0.1:4174;
proxy_http_version 1.1;
proxy_set_header Host $host;
proxy_set_header X-Forwarded-Host $host;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_read_timeout 300s;
```

```nginx
server {
  listen 443 ssl;
  http2 on;
  server_name [DOMAIN];
  ssl_certificate     /etc/letsencrypt/live/[DOMAIN]/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/[DOMAIN]/privkey.pem;

  # Nur das Release-Verzeichnis ausliefern (Ergebnis von `npm run release`), nie das Repo.
  root /srv/join/release;
  charset utf-8;
  server_tokens off;
  autoindex off;
  client_max_body_size 1m;
  access_log /var/log/nginx/join.access.log join_noip;
  error_log  /var/log/nginx/join.error.log crit;

  include snippets/join-security.conf;

  # Absicherung, falls doch mehr als das Release auf dem Server liegt (WR-07). Sperrt auch .htaccess.
  location ~ /\. { deny all; }
  location ~ ^/(tools|test|docs|scripts|server|node_modules|\.planning)/ { return 404; }
  location ~ ^/(package(-lock)?\.json|.*\.(md|mjs|map))$ { return 404; }

  # API: "^~" verhindert, dass die Regex-Regeln dazwischengreifen. Cache-Control: no-store setzt Node selbst.
  location ^~ /api/ {
    include snippets/join-proxy.conf;
  }
  location ^~ /api/attachments {
    client_max_body_size 6m;
    include snippets/join-proxy.conf;
  }
  location = /api/import {
    client_max_body_size 51m;
    proxy_request_buffering off;
    include snippets/join-proxy.conf;
  }

  # Named Captures, weil die Regex im map-Block sonst $1 überschreiben kann.
  location ~ ^/(?<page>imprint|privacy|accessibility|help)$ {
    include snippets/join-security.conf;
    add_header Vary Accept-Language always;
    add_header Content-Language $join_lang always;
    add_header Cache-Control "no-cache" always;
    try_files /$page.$join_lang.html =404;
  }
  location ~ ^/(?<page>imprint|privacy|accessibility|help)\.(?<lang>de|en)$ {
    include snippets/join-security.conf;
    add_header Vary Accept-Language always;
    add_header Content-Language $lang always;
    add_header Cache-Control "no-cache" always;
    try_files /$page.$lang.html =404;
  }
  location ~* \.(woff2|png|ico)$ {
    include snippets/join-security.conf;
    add_header Cache-Control "public, max-age=2592000" always;
  }
  location = / {
    include snippets/join-security.conf;
    add_header Cache-Control "no-cache" always;
    try_files /index.html =404;
  }
  location / {
    include snippets/join-security.conf;
    add_header Cache-Control "no-cache" always;
    try_files $uri $uri.html =404;
  }
}
```

Umleitung von HTTP auf HTTPS, ebenfalls ohne IP im Log:

```nginx
server {
  listen 80;
  server_name [DOMAIN];
  server_tokens off;
  access_log off;
  error_log /var/log/nginx/join.error.log crit;
  location ^~ /.well-known/acme-challenge/ { root /var/www/certbot; }
  location / { return 301 https://$host$request_uri; }
}
```

Hinweise:

- Wer weitere `location`-Blöcke mit eigenem `add_header` ergänzt, muss dort ebenfalls `include snippets/join-security.conf;` setzen, sonst fehlen CSP und Sicherheits-Header.
- API-Antworten tragen CSP, `X-Content-Type-Options` und `Referrer-Policy` doppelt (Node und nginx). Das ist unschädlich: Bei mehreren Richtlinien gilt die strengste Kombination.
- `Strict-Transport-Security` erst aktivieren, wenn HTTPS vollständig geprüft ist.
- Prüfen, dass `mime.types` `.webmanifest` als `application/manifest+json` kennt, und Kompression (`gzip_types`) für CSS, JS, SVG und Manifest einschalten. `http2 on;` setzt nginx 1.25.1 oder neuer voraus. [vor Einsatz prüfen]

### Body-Größen und Timeouts

| Location | `client_max_body_size` | Grenze in der App |
|---|---|---|
| global | `1m` | Anmeldung 16 KiB, Aufgaben, Spalten, Labels, Kontakte 256 KiB |
| `/api/attachments` | `6m` | `UPLOAD_MAX_BYTES` (Standard 5 MiB) plus 1 KiB |
| `/api/import` | `51m` | 50 MiB plus 1 KiB |

Wird `UPLOAD_MAX_BYTES` erhöht, muss die nginx-Grenze für `/api/attachments` mitwachsen. Die App liest einen Import-Body höchstens 240 s lang, der Client wartet 300 s. Deshalb steht `proxy_read_timeout` auf `300s`. `proxy_request_buffering off` für den Import sorgt dafür, dass die Grenzen und das Zeitlimit der App direkt am Upload wirken. [vor Einsatz prüfen]

### Caddy (kurz)

Caddy holt die Zertifikate selbst, schreibt ohne `log`-Anweisung kein Access-Log und setzt die `X-Forwarded-*`-Header beim Weiterreichen selbst. Fehlermeldungen können trotzdem Client-Adressen enthalten. [vor Einsatz prüfen]

```caddy
[DOMAIN] {
  # Nur das Release ausliefern (WR-07)
  root * /srv/join/release
  encode zstd gzip
  @hidden path /.* /tools/* /test/* /docs/* /scripts/* /server/* /node_modules/* /package.json /package-lock.json *.md *.mjs *.map
  respond @hidden 404
  header {
    Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob:; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
    X-Content-Type-Options nosniff
    Referrer-Policy no-referrer
    Strict-Transport-Security "max-age=31536000; includeSubDomains"
    Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()"
    Cross-Origin-Opener-Policy same-origin
    Cross-Origin-Resource-Policy same-origin
    X-Frame-Options DENY
    -Server
  }
  @revalidate not path /api/* *.woff2 *.png *.ico
  header @revalidate Cache-Control "no-cache"
  @longcache {
    path *.woff2 *.png *.ico
    not path /api/*
  }
  header @longcache Cache-Control "public, max-age=2592000"

  @upload path /api/attachments*
  request_body @upload {
    max_size 6MiB
  }
  @import path /api/import
  request_body @import {
    max_size 51MiB
  }
  @small not path /api/attachments* /api/import
  request_body @small {
    max_size 1MiB
  }
  handle /api/* {
    reverse_proxy 127.0.0.1:4174 {
      transport http {
        read_timeout 300s
      }
    }
  }

  @legalen {
    path_regexp legal ^/(imprint|privacy|accessibility|help)$
    header Accept-Language en*
  }
  @legalde path_regexp legal ^/(imprint|privacy|accessibility|help)$
  header @legalde Vary Accept-Language
  rewrite @legalen /{re.legal.1}.en.html
  rewrite @legalde /{re.legal.1}.de.html
  try_files {path} {path}.html
  file_server
}
```

### systemd

Der Dienst läuft unter einem eigenen Benutzer ohne Login (`join`). Der Code liegt in `/srv/join`, die Konfiguration in `/srv/join/.env` (Rechte `600`, Eigentümer `join`).

```ini
# /etc/systemd/system/join.service
[Unit]
Description=Join Server
After=network.target postgresql.service
Requires=postgresql.service

[Service]
User=join
Group=join
WorkingDirectory=/srv/join
EnvironmentFile=/srv/join/.env
ExecStart=/usr/bin/node server/main.mjs
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true

[Install]
WantedBy=multi-user.target
```

### Deploy

Voraussetzung ist Node 24.7 oder neuer. Reihenfolge bei jedem Update, als Benutzer `join` in `/srv/join`:

1. Vorher eine Sicherung erstellen (siehe Backup).
2. Neuen Stand holen.
3. `npm ci --omit=dev` im Projektordner und `npm ci --omit=dev --prefix server`.
4. `npm run release` (erzeugt `release/` neu; bricht bei offenen Platzhaltern ab).
5. `npm run migrate` (liest `.env`; der Server migriert beim Start zusätzlich selbst).
6. Dienst neu starten: `sudo systemctl restart join`.

### PostgreSQL

PostgreSQL lauscht nur lokal und bekommt für Join eine eigene Datenbank und einen eigenen Benutzer ohne Superuser-Rechte. In `postgresql.conf`:

```ini
listen_addresses = 'localhost'
log_error_verbosity = terse
log_min_error_statement = panic
log_connections = off
log_disconnections = off
log_parameter_max_length_on_error = 0
```

Begründung: In der Standardeinstellung protokolliert PostgreSQL bei einer doppelten Registrierung die E-Mail-Adresse (`DETAIL: Key (email_norm)=(…) already exists.`) samt der Anweisung. `terse` unterdrückt die `DETAIL`-Zeile, `panic` die fehlerhafte Anweisung, die übrigen Werte Verbindungsdaten und Parameter. `log_statement` und `log_min_duration_statement` bleiben auf ihren Standardwerten (`none` und `-1`). [vor Einsatz prüfen]

### Umgebungsvariablen

Vorlage mit Wertebereichen: `.env.example` im Projektordner. Die Datei `.env` wird nie committet.

| Variable | Produktion | Zweck |
|---|---|---|
| `DATABASE_URL` | Pflicht | Verbindung zu PostgreSQL auf localhost |
| `PORT` | `4174` | Port des Node-Servers, muss zum Proxy passen |
| `HOST` | `127.0.0.1` | Bind-Adresse, nur Loopback |
| `DB_POOL_MAX` | `10` | Verbindungen im Pool |
| `REGISTRATION` | `code` oder `closed` | Wer ein Konto anlegen darf |
| `REGISTRATION_CODE` | bei `code` Pflicht | Team-Code, mindestens 12 Zeichen |
| `SESSION_TTL_HOURS` | `12` | Sitzungsdauer |
| `SESSION_REMEMBER_DAYS` | `30` | Dauer bei „angemeldet bleiben“ |
| `COOKIE_SECURE` | `true` | Cookie nur über HTTPS |
| `TRUST_PROXY` | `true` | Nur hinter dem eigenen Proxy |
| `UPLOAD_MAX_BYTES` | `5242880` | Größe pro Anhang |
| `UPLOAD_MAX_PER_TASK` | `10` | Anhänge pro Aufgabe |
| `CHANGE_LOG_RETENTION_DAYS` | `7` | Löschfrist des Änderungsprotokolls |

### Aufräumfristen (D-16)

Der Server räumt beim Start und danach stündlich auf. Ein eigener Cronjob ist dafür nicht nötig.

| Daten | Wird gelöscht |
|---|---|
| Sitzungen | nach Ablauf (`SESSION_TTL_HOURS` bzw. `SESSION_REMEMBER_DAYS`) |
| Undo-Sicherungen gelöschter Einträge samt Anhängen | nach 24 Stunden |
| Merker für Import-Wiederholungen | nach 24 Stunden |
| Änderungsprotokoll für die Synchronisation | nach 7 Tagen (`CHANGE_LOG_RETENTION_DAYS`) |

Die Datenschutzerklärung nennt diese Fristen. Wer sie ändert, passt den Text an.

### Backup

Die Datenbank enthält alle Daten einschließlich der Anhänge. Ein täglicher Lauf (cron oder systemd-Timer) erstellt eine Sicherung im Custom-Format mit `pg_dump -Fc` und verschlüsselt sie, bevor sie den Server verlässt:

```bash
#!/bin/sh
# Als Benutzer postgres ausführen. Der private Schlüssel zum Entschlüsseln liegt NICHT auf diesem Server.
set -eu
umask 077
DIR=/var/backups/join
FILE="$DIR/join-$(date +%F).dump"
pg_dump -Fc --file="$FILE" join
age --recipients-file /etc/join/backup.pub --output "$FILE.age" "$FILE"
rm "$FILE"
find "$DIR" -name 'join-*.dump.age' -mtime +14 -delete
```

- **Rotation:** Sicherungen nach einer festen Frist löschen (im Beispiel 14 Tage), auch an jedem Zweitablageort.
- **Ablage:** Die verschlüsselte Datei zusätzlich außerhalb des Servers speichern, in der EU/DE.
- **Wiederherstellung testen:** Regelmäßig, mindestens monatlich, eine Sicherung entschlüsseln und in eine Wegwerf-Datenbank einspielen, danach die Datenbank und die Klartextdatei löschen:

```bash
createdb join_restore_test
pg_restore --exit-on-error --no-owner -d join_restore_test join-JJJJ-MM-TT.dump
psql -d join_restore_test -c "select count(*) from users;"
dropdb join_restore_test
```

- **Gelöschte Konten** und Inhalte bleiben in Sicherungen enthalten, bis diese durch die Rotation entfernt sind. Das entspricht der Aussage in der Datenschutzerklärung. Nach einer Wiederherstellung sind zwischenzeitliche Löschungen erneut auszuführen.
