---
phase: quick-270101-kiq
verified: 2027-01-01T00:00:00Z
status: human_needed
score: 21/21 must-haves verified (nach Nachbesserung 270101-kiq-05)
overrides_applied: 0
re_verification: "Lücke geschlossen durch ca28265 (auth.css: body:not(:has(.app)) mit --safe-*), Test dc8174f in pwa-shell.spec.js (Login/Registrierung quer und hoch), Merge c958608; siehe 270101-kiq-05-SUMMARY.md und E-22. Ursprünglicher Befund bleibt unten dokumentiert."
gaps:
  - truth: "Mit Safe-Area-Werten (oben 47, unten 34, seitlich 47) liegen Inhalte nicht unter Notch/Home-Indikator (Plan 01, Truth 3; TASK Punkt 1)"
    status: closed (vorher partial)
    reason: "index, login und signup haben viewport-fit=cover bekommen, aber keine Safe-Area-Regel. Auf den vier App-Seiten ist die Anforderung erfüllt, auf Login und Registrierung nicht. Im Querformat liegen Logo und Darstellungs-Knopf im seitlichen Inset."
    artifacts:
      - path: "styles/components/auth.css"
        issue: ".auth-head hat nur padding var(--space-md) (16 px), .auth-foot nur var(--space-lg) var(--space-md); keine --safe-* Tokens"
    missing:
      - "auth.css: .auth-head und .auth-foot (ggf. .auth-main) mit max(var(--space-*), var(--safe-left/right/top/bottom)) polstern (CSS-Budgetreserve 301 B beachten)"
      - "E2E in pwa-shell.spec.js: Safe-Area-Geometrie auch für /login und /signup im Querformat"
human_verification:
  - test: "Zum Home-Bildschirm auf dem iPhone, Start im Standalone-Modus"
    expected: "Icon und Name Join, keine Safari-Leisten, Statusleiste hell und dunkel lesbar"
    why_human: "iOS-Verhalten, nicht emulierbar"
  - test: "Safe-Areas hoch und quer (nach Behebung der Lücke auch Login/Registrierung), Vollbild-Dialoge eingeschlossen"
    expected: "Nichts unter Notch oder Home-Indikator"
    why_human: "env(safe-area-inset-*) nur auf dem Gerät real"
  - test: "Glas von Header und Bottom-Nav beim Scrollen über Karten"
    expected: "Durchscheinend, Texte gut lesbar"
    why_human: "Optik"
  - test: "Seitenwechsel zwischen App-Seiten, mit und ohne 'Bewegung reduzieren'"
    expected: "Kurze Überblendung bzw. keine; Header und Nav bleiben stehen"
    why_human: "WebKit-Verhalten der Cross-document View Transition"
  - test: "Karten: Prioritätskante, Avatare mit +N, Ring, Long-Press-Drag"
    expected: "Sichtbar hell und dunkel; Karte mit Neigung folgt dem Finger, Zielspalte getönt"
    why_human: "Optik und Touch"
  - test: "Begrüßung, Fälligkeitssatz, Lade-Platzhalter im Servermodus bei langsamem Netz"
    expected: "Passende Tageszeit, ruhiges Pulsieren, kein Springen"
    why_human: "Echtes Netz und Gerät"
  - test: "VoiceOver auf Board und Übersicht"
    expected: "'Zugewiesen: … und N weitere' und '2/5 Unteraufgaben' je einmal, Platzhalter stumm"
    why_human: "Screenreader"
---

# Quick 270101-kiq: Verifikationsbericht Design-Paket 2

**Ziel:** Mobil/iPhone-Feeling und lebendigere Karten, TASK.md Punkte (1)-(7), (9), (10).
**Stand:** main 790c65c (31 Commits seit f8f68fe)
**Status:** gaps_found (eine kleine Lücke), Erstprüfung

## Die Lücke

`index.html`, `login.html` und `signup.html` haben jetzt `viewport-fit=cover`. `styles/components/auth.css` nutzt aber keine `--safe-*` Tokens. Vorher hat iOS die Seite selbst in den sicheren Bereich gerückt.

Messung in Edge bei 852×393 mit gesetzten Insets (47 px seitlich, 34 px unten), `/login` und `/signup`:

- Logo links: 16 px vom Rand (Inset 47 px).
- Darstellungs-Knopf rechts: 16 px vom Rand (Inset 47 px).
- Fußzeilen-Links: 24 px vom unteren Rand (gesetzter Wert 34 px; der reale Wert im Querformat ist kleiner, daher nur nachrangig).

Im Hochformat bei 390×844 sind die Fußzeilen-Links frei. E-07 in MORNING-CHECKS nennt genau dieses Risiko als Grund, die Rechtsseiten ohne `viewport-fit=cover` zu lassen. Für die Anmeldeseiten wurde es übersehen. Die E2E-Tests prüfen die Safe-Area-Geometrie nur auf App-Seiten.

## Must-haves

| Nr. | Plan / Truth | Status | Beleg |
|---|---|---|---|
| 1 | 01 Manifest standalone, relative URLs, 3 Icons | VERIFIED | manifest.webmanifest; PNGs 180/192/512/512; MIME in serve.mjs und htaccess.template |
| 2 | 01 Head-Tags auf acht Seiten | VERIFIED | Diff, pwa-shell.spec grün |
| 3 | 01 Maskable Safe-Zone | VERIFIED | icons.spec grün |
| 4 | 01 Safe-Areas, Inhalte nicht unter Notch | PARTIAL (FAILED) | App-Seiten ok, Login/Signup nicht (siehe oben) |
| 5 | 01 Milchglas mit Fallbacks, Kontrast | VERIFIED | shell.css (@supports, reduced-transparency, forced-colors), side-over-*, contrast 1430 AA |
| 6 | 01 View Transition, stabile Shell, reduced motion aus | VERIFIED | shell.css; guard.js hinter index.css; pwa-shell.spec grün |
| 7 | 02 Prioritätskante, auch kompakt | VERIFIED | board.css `::before`, Badge bleibt; board-cards.spec grün |
| 8 | 02 Avatar-Stapel, ListFormat | VERIFIED | `assigneeNames` importiert und aufgerufen in render.js |
| 9 | 02 Fortschrittsring plus Text | VERIFIED | render.js, Ring aria-hidden |
| 10 | 02 Drag-Anheben, Zielspalte, reduced motion | VERIFIED | dnd.css `translate/rotate/scale`, Overlay; Spec grün |
| 11 | 02 axe Board | VERIFIED | board-cards.spec grün |
| 12 | 03 Begrüßung mit/ohne Namen | VERIFIED | `greetingKey(date, named)`, Aufruf in dashboard.js |
| 13 | 03 Satz zu heute Fälligen | VERIFIED | `dueToday` fließt aus computeStats in den Untertitel |
| 14 | 03 Skeletons mit aria-busy | VERIFIED | `[aria-busy="true"]:empty`; Fehlerpfade entfernen aria-busy bzw. blenden per `[hidden]` aus |
| 15 | 03 CLS unter 0,1 | VERIFIED | skeleton.spec grün |
| 16 | 03 axe Übersicht und Ladezustand | VERIFIED | skeleton.spec, dashboard.spec grün |
| 17 | 04 test:fast grün | VERIFIED | selbst gelaufen: Unit 808/808, Server 178/178, Lint, Kontrast, Deps |
| 18 | 04 volle statische E2E ohne Wackler | VERIFIED (übernommen) | 04-SUMMARY: 741/741, 0 flaky |
| 19 | 04 Server-E2E grün | VERIFIED (übernommen) | 04-SUMMARY: 371/371 |
| 20 | 04 Docker-Zustand wie vorher | VERIFIED (übernommen) | 04-SUMMARY |
| 21 | 04 MORNING-CHECKS vollständig | VERIFIED | E-01 bis E-21, Testzahlen, Budgets, Handprüfungen |

Eigener gezielter Lauf (edge, 2 Worker): pwa-shell, skeleton, board-cards, iphone-design, icons, dashboard mit 83/83 bestanden.

Artefakte und Key-Links der vier Pläne sind vorhanden und verdrahtet.

## Zusatzprüfungen

| Prüfung | Ergebnis |
|---|---|
| Deploy | build-release.mjs kopiert `public/` und das Manifest; deploy-ftp.sh spiegelt den ganzen Release-Ordner |
| Kein Service Worker, keine Akzentfarbe | bestätigt |
| i18n DE/EN | je 690 Keys, keine fehlenden |
| Budgets | contacts CSS 28→29 KB, settings CSS 29→30 KB; im Kommentar von budget.test.mjs und in E-12 begründet |
| Trailer | 31/31 Commits mit genau den zwei verlangten Zeilen, "Sonnet" kommt nicht vor |
| Zeilenenden | alle geänderten Code-Dateien i/lf, w/crlf; numstat zeigt nur kleine Änderungen, keine Komplettumstellung |
| Debt-Marker | keine neuen in den Diffs |

## Hinweise (nicht blockierend)

- E-20: Wechsel auf Hilfe-/Rechtsseiten meldet "opt-in disabled" in der Konsole (bewusst offen).
- Budgetreserven knapp: dashboard JS 15 B, contacts JS 100 B, CSS der App-Seiten 301 B.
- Die MORNING-CHECKS-Zeile "Budgets unverändert" (Stand Plan 01) ist durch E-12 überholt.

## Handprüfungen

Siehe `human_verification` im Frontmatter (7 Punkte auf dem echten iPhone).

---

_Verifier: Claude (gsd-verifier). Nichts committet, kein Code geändert._
