# Hosting: CSP und Sicherheits-Header (D-09)

Vorlage für das spätere Produktions-Hosting in der EU/DE. Platzhalter `[DOMAIN]` ist durch die echte Domain zu ersetzen. Keine Betreiberdaten in diesem Dokument.

## Ist-Stand (Dev-Server `scripts/serve.mjs`)

Jede Antwort (auch 301, 404, 405) trägt diese Header:

| Header | Wert | Begründung |
|---|---|---|
| `Content-Security-Policy` | siehe unten | Alles same-origin, keine Inline-Skripte oder -Styles, kein `unsafe-*` |
| `X-Content-Type-Options` | `nosniff` | Kein MIME-Sniffing |
| `Referrer-Policy` | `no-referrer` | Datensparsamkeit |
| `Cache-Control` | `no-store` | Nur Dev; Produktion siehe Caching |

Rechtsseiten (`/imprint` usw.) liefern zusätzlich `Content-Language` und `Vary: Accept-Language`.

Die CSP wird in `tools/csp.mjs` gepflegt. Ein Test vergleicht die folgende Zeile mit dieser Quelle:

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob:; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
```

## Review-Ergebnis

Keine Lockerung für Export und Import nötig: Der Download läuft über einen `blob:`-Link, Anhänge werden per `atob` statt `fetch('data:...')` dekodiert, `img-src blob:` bleibt bestehen. SRI ist nicht nötig, da alle Ressourcen same-origin sind.

## Produktionsergänzungen

- `Strict-Transport-Security: max-age=31536000; includeSubDomains`. Erst setzen, nachdem HTTPS vollständig geprüft ist. Kein `preload` ohne bewusste Entscheidung.
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`. Die App braucht keine dieser Schnittstellen.
- `Cross-Origin-Opener-Policy: same-origin`. Isoliert den Browsing-Kontext.
- `Cross-Origin-Resource-Policy: same-origin`. Verhindert fremdes Einbetten der Ressourcen.
- `X-Frame-Options: DENY` optional für Altbrowser (`frame-ancestors 'none'` deckt moderne ab).
- `Server`-Header unterdrücken, kein Directory-Listing, nur Allowlist als `location`-Whitelist ausliefern.

### Caching

- HTML: `Cache-Control: no-cache`
- `public/fonts`, `public/icons` und gehashte Chunks (`/src/chunks/` im Release-Build): `Cache-Control: public, max-age=31536000, immutable`
- Rechtsseiten: `Vary: Accept-Language` und `Content-Language` setzen.

## Apache / All-Inkl

Der statische Release für join.enver-shala.de bringt diese Header als `.htaccess` mit (Quelle: `scripts/htaccess.template`, CSP aus `tools/csp.mjs`). Ablauf und Prüfliste stehen in [deploy-allinkl.md](deploy-allinkl.md). Abweichend vom Abschnitt Caching werden dort ungehashte Dateien ohne `immutable` ausgeliefert.

## nginx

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
```

```nginx
map $http_accept_language $join_lang { default de; ~^en en; }

server {
  server_name [DOMAIN];
  # Nur das Release-Verzeichnis ausliefern (Inhalt von dist/ nach `npm run build`), nie das Repo.
  root /srv/join/dist;
  server_tokens off;
  autoindex off;

  include snippets/join-security.conf;

  # Allowlist-Absicherung, falls doch mehr als dist/ auf dem Server liegt (WR-07).
  location ~ /\. { deny all; }
  location ~ ^/(tools|test|docs|scripts|node_modules|\.planning)/ { return 404; }
  location ~ ^/(package(-lock)?\.json|.*\.(md|mjs|map))$ { return 404; }

  location ~ ^/(imprint|privacy|accessibility|help)$ {
    include snippets/join-security.conf;
    add_header Vary Accept-Language always;
    add_header Content-Language $join_lang always;
    try_files /$1.$join_lang.html =404;
  }
  location ~ ^/(imprint|privacy|accessibility|help)\.(de|en)$ { try_files /$1.$2.html =404; }
  location ~ ^/(public/(fonts|icons)|src/chunks)/ {
    include snippets/join-security.conf;
    add_header Cache-Control "public, max-age=31536000, immutable" always;
  }
  location /src/ { }
  location /styles/ { }
  location / {
    include snippets/join-security.conf;
    add_header Cache-Control "no-cache" always;
    try_files $uri $uri.html =404;
  }
}
```

Hinweis: Wer weitere `location`-Blöcke mit eigenem `add_header` ergänzt, muss dort ebenfalls `include snippets/join-security.conf;` setzen, sonst fehlen CSP und Sicherheits-Header.

## Caddy

```caddy
[DOMAIN] {
  # Nur dist/ ausliefern (WR-07)
  root * /srv/join/dist
  encode zstd gzip
  @hidden path /.* /tools/* /test/* /docs/* /scripts/* /node_modules/* /package.json /package-lock.json *.md *.mjs *.map
  respond @hidden 404
  header {
    Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob:; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
    X-Content-Type-Options nosniff
    Referrer-Policy no-referrer
    Strict-Transport-Security "max-age=31536000; includeSubDomains"
    Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()"
    Cross-Origin-Opener-Policy same-origin
    Cross-Origin-Resource-Policy same-origin
    -Server
  }
  @fonts path /public/fonts/* /public/icons/* /src/chunks/*
  header @fonts Cache-Control "public, max-age=31536000, immutable"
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
