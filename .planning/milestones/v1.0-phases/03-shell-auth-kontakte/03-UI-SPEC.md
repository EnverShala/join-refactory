---
phase: 3
slug: shell-auth-kontakte
status: approved
reviewed_at: 2026-12-22
shadcn_initialized: false
preset: none
created: 2026-12-22
---

# Phase 3 — UI Design Contract

> Visueller und Interaktions-Vertrag für Phase 3 (Shell, Auth & Kontakte). Erzeugt von gsd-ui-researcher, zu prüfen von gsd-ui-checker. Unbeaufsichtigter Lauf: Nutzerfragen entfallen, Entscheidungen ohne Vorgabe sind als **[Auto-Entscheidung]** markiert.

**Quellen:** `03-CONTEXT.md` (D-01 bis D-11, gesperrt), `01-UI-SPEC.md` (Tiefsee, freigegeben; gilt vollständig weiter), implementiertes Designsystem (`styles/10-tokens.css`, `styles/components/*`, `src/ui/*`, Icon-Sprite), `REQUIREMENTS.md` (NAV-01..04, AUTH-01..06, CON-01..04).

**Vererbungsregel:** Alle Tokens, Typografie (4 Größen 14/16/20/28, Gewichte 400/700), Spacing-Skala (4..64), Farbrollen, Accent-Reserved-for-Liste (7 Punkte), Bewegungstokens, Glas-Regeln, Zielgrößen (`--target` 40, `--target-touch` 44 ab <= 640px) und Fokusregeln aus `01-UI-SPEC.md` gelten unverändert. Diese Spec fügt nur Phase-3-spezifische Layouts, Komponenten-Varianten, Zustände und Texte hinzu. Neue Hex-Literale sind verboten; neue Farbpaare kommen ins Kontrast-Manifest `tools/contrast-pairs.mjs`.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (Vanilla HTML/CSS/JS, kein shadcn; Gate entfällt) |
| Preset | nicht anwendbar |
| Component library | none (native Elemente: `<dialog>`, `popover`, `<form>`, `<details>` nicht verwendet) |
| Icon library | Lucide (ISC), bestehendes Sprite `public/icons/icons.svg`; Phase 3 ergänzt Icons (siehe Icon-Liste) per Einzel-Kopie, gleiche Sicherheitsprüfung (`test/unit/svg-safety.test.mjs`) |
| Font | Manrope Variable (selbst gehostet), unverändert |

---

## Spacing Scale

Unverändert aus Phase 1 (4, 8, 16, 24, 32, 48, 64; Tokens `--space-xs..3xl`).

| Token | Value | Phase-3-Verwendung |
|-------|-------|--------------------|
| xs | 4px | Icon-Text-Abstand in Nav-Einträgen, Abstand Gruppenkopf zu erstem Eintrag |
| sm | 8px | Abstand Nav-Einträge, Abstand Avatar zu Name in Kontaktzeile |
| md | 16px | Feldabstand im Formular, Padding Kontaktzeile horizontal, Mobile-Seitenrand |
| lg | 24px | Padding Auth-Karte und Detailkarte, Dialog-Innenabstand |
| xl | 32px | Seitenrand Desktop, Lücke zwischen Liste und Detail |
| 2xl | 48px | Abstand Auth-Kopf (Logo) zur Karte |
| 3xl | 64px | Leerzustand vertikal |

Phase-3-Maße (feste Komponentenmaße, Vielfache von 4):
- Sidebar-Breite 256px (ab 861px), Header-Höhe 64px, Bottom-Nav-Höhe 64px plus `env(safe-area-inset-bottom)`.
- Kontaktliste-Spalte 360px (Desktop), Detail `minmax(0, 1fr)`; Auth-Karte max. 440px; Kontaktzeile Mindesthöhe 56px (>= `--target-touch`); Detail-Avatar 80px; Listen-Avatar 40px.
- Breakpoints unverändert: 640px (Touch-Ziele), 860px (Sidebar zu Bottom-Nav). Kontakte: Zweispalten-Layout ab 861px, darunter Liste oder Detail (D-09). Reflow bis 320px ohne horizontales Scrollen.
- Fokus-Verdeckung (2.4.11): `main` erhält `scroll-padding-block-end` = Bottom-Nav-Höhe + Toast-Stapel; sticky Header gibt `scroll-padding-block-start: 64px`.

Exceptions: 3px Aktivleiste und 3px `outline-offset` wie in Phase 1. Ansonsten keine.

---

## Typography

Unverändert (4 Größen, 2 Gewichte).

| Role | Size | Weight | Line Height | Phase-3-Zuordnung |
|------|------|--------|-------------|-------------------|
| Body | 16px | 400 | 1.5 | Eingaben, Kontakt-E-Mail/Telefon im Detail, Hinweistexte, Toast |
| Body (Betont) | 16px | 700 | 1.5 | Kontaktname in der Liste (Gewicht 700, Größe 16, gleich wie im Layout-Vertrag) |
| Label | 14px | 700 | 1.4 | Nav-Einträge, Feldlabels, Buttons, Gruppenbuchstaben (A, B, C), Gast-Hinweis. Ausnahme Gewicht 400 (gleiche Größe 14): Fehlertext je Feld, Kontakt-E-Mail in der Liste, Hilfetexte unter Feldern |
| Heading | 20px | 700 | 1.2 | Auth-Kartenüberschrift (`h2`), Dialogtitel, Wortmarke |
| Display | 28px | 700 | 1.2 | Seitentitel `h1` (Kontakte, Übersicht, Hilfe, Anmelden, Konto erstellen), Kontaktname im Detail |

Initialen im Avatar: 14/700 (40px), im 80px-Detail-Avatar 28/700 (Display-Größe, keine neue Größe).

---

## Color

Unverändert (Dominant 60 % `--bg`, Secondary 30 % Glas/`--side`, Accent 10 %, Destructive `--danger-fill`).

Phase-3-Anwendung:

| Fläche | Token |
|--------|-------|
| Sidebar | `--side`, Text `--side-text`, `color-scheme: dark` am Teilbaum |
| Header (sticky, Glas) | `--surface` + `--line` unten, `backdrop-filter` mit Opak-Fallback |
| Bottom-Nav | `--side` (wie Sidebar, dunkel in beiden Themes), obere Kante `--line` |
| Auth-Karte, Kontakt-Detailkarte, Kontaktliste-Container | Glas (`--surface`), Radius 20px (Auth, Detail), 16px (Liste) |
| Gruppenkopf (Buchstabe) | `--muted` Text auf Glas, sticky mit opakem Hintergrund-Token (kein Alpha, sonst Kontrastrisiko beim Scrollen) |
| Gast-Hinweis | Chip `data-tone="neutral"` mit `info`-Icon |
| Fehlerzusammenfassung | `--tint-urgent` Fläche, `--urgent` Rahmen 2px, Icon `triangle-alert`, Text `--text` |

Accent reserved for in Phase 3 (Teilmenge der 7 Punkte, keine Erweiterung):
1. Primärbutton-Verlauf: genau einer pro Ansicht: "Anmelden" (login), "Konto erstellen" (signup), "Kontakt anlegen" (contacts), im Dialog "Kontakt speichern". Dashboard und Hilfe haben in Phase 3 keinen Primärbutton (Header-CTA "Aufgabe anlegen" ist ab Phase 4, in Phase 3 nur auf Mobile als Bottom-Nav-Eintrag und im Header als `secondary`).
2. Fokusring.
3. Aktiver Navigationseintrag (Sidebar und Bottom-Nav): 3px Leiste (Sidebar links, Bottom-Nav oben) plus 14 % Cyan-Tint, `aria-current="page"`.
4. Checkbox "Angemeldet bleiben" und Datenschutz-Checkbox im Zustand "aktiviert". Der Passwort-Sichtbarkeits-Schalter ist kein Accent-Element (neutrale Icon-Button-Farbe, Wechsel nur über Icon `eye`/`eye-off` und Label).
5. Links im Fließtext (Datenschutz, "Konto erstellen", "Anmelden").
6. Logo-Kachel.

Nicht Accent: Kontaktzeilen (Hover nur `--border-control` plus Hintergrund-Token), ausgewählte Kontaktzeile (siehe unten: Tint neutral plus Rahmen `--border-control` 2px plus `aria-current="true"`), Gruppenbuchstaben, Avatare.

**Avatar-Palette (D-10):** die 6 vorhandenen `data-hue="1..6"`-Hintergründe (5,0 bis 6,0:1 mit Weiß, Kontrast-Gate Phase 1). Hue-Index = `hash(id) % 6 + 1`, deterministisch. Kein Inline-Style, kein neuer Farbwert. Kontaktgruppen-Fixierung: gleiches Konto bekommt in Liste, Detail und später Board dieselbe Farbe.

**[Auto-Entscheidung]** Auth-Seiten: Hintergrund zeigt den Seitenverlauf `--bg-glow` zentriert hinter der Karte; keine Illustration, kein Zusatzgrafik-Asset (Gewicht).

Destructive: nur "Kontakt löschen" (`data-variant="danger"`). Das Löschen-Ausführen ist per Undo-Toast abgesichert (kein Bestätigungsdialog).

---

## Layout-Vertrag

### App-Shell (alle geschützten Seiten: dashboard, board, contacts, help)

Gemeinsamer Aufbau, identisch auf allen Seiten, erzeugt per `renderShell()` oder statisch (Discretion, **[Auto-Entscheidung]**: statisches HTML-Gerüst pro Seite mit identischem Markup, `renderShell()` nur für Nutzername/Avatar im Menü und `aria-current`; vermeidet Layout-Sprung und JS-abhängiges Grundgerüst).

Reihenfolge im DOM (= Fokusreihenfolge): Skip-Link, Sidebar-`<nav aria-label="Hauptnavigation">` (Desktop), Header (`<header>`), `<main id="main" tabindex="-1">`, Bottom-Nav (Mobile), `#toasts`-Container.

**Desktop (>= 861px):**
- Sidebar 256px fix, dunkel: oben Logo (36px) plus Wortmarke "join", darunter Nav-Liste, unten Platz für Gast-/Kontohinweis (nicht interaktiv).
- Nav-Einträge (vertikal, `<ul>` in `<nav>`): Übersicht (layout-dashboard), Board (kanban), Kontakte (users), Hilfe (circle-help). Höhe 40px, Radius 12px, Icon 20px plus Label 14/700, Abstand `sm`. Aktiv: Tint plus 3px Leiste links plus `aria-current="page"`. "Aufgabe hinzufügen" erscheint in der Sidebar nicht (CTA im Header ab Phase 4).
- Header 64px, sticky: links Seitenkontext leer (Titel steht im `h1` der Seite, nicht im Header, damit es genau einen `h1` gibt); rechts Benutzermenü-Auslöser (Avatar 32px plus Name, `aria-label` "Benutzermenü"), Menüinhalt: Hilfe, Einstellungen (Link auf `/settings`, Platzhalter bis Phase 7), Farbschema- und Sprachschalter (bestehende Segmented Controls), Trennlinie, "Abmelden". Einstellungen führt bis Phase 7 auf eine Platzhalterseite mit Titel und Hinweis.
- Hauptbereich: `.page` mit 32px Rand, max. 1200px.

**Mobile (<= 860px):**
- Sidebar entfällt. Header 56px mit Logo (32px) links und Benutzermenü rechts. Hilfe, Einstellungen, Schalter, Abmelden liegen im Benutzermenü (D-03).
- Bottom-Nav (`<nav aria-label="Hauptnavigation">`, fest unten): 4 Ziele gleich breit: Übersicht, Board, Aufgabe hinzufügen (plus-Icon, Link auf `/board?new=1`; in Phase 3 funktional verlinkt, Dialog ab Phase 4), Kontakte. Ziel mind. 44px hoch, Icon 24px über Label 14/700. Aktiv wie oben (Leiste oben). "Aufgabe hinzufügen" trägt nie `aria-current` (Aktion, kein Ziel).
- Genau eine Hauptnavigation ist für Hilfstechnik sichtbar: das jeweils nicht angezeigte Pendant ist per CSS `display: none` (nicht nur visuell) ausgeblendet, damit keine doppelten Landmarks entstehen.

**Seitenwechsel (NAV-02):** MPA. Pro Seite ein eindeutiger `<title>` im Format `{Seitenname} · Join`. Beim Laden erhält `main` den Fokus nicht automatisch (Browser verwaltet); der `h1` trägt `tabindex="-1"` und wird bei Laden per `focus({preventScroll:true})` fokussiert, wenn die Navigation aus der App-Nav kam (Marker in `sessionStorage`, nicht bei Erstaufruf oder Reload). Fokusring auf `h1` wird bewusst nicht gezeichnet (programmatischer Fokus, `:focus-visible` greift nicht). Zusätzlich meldet die Live-Region den Seitennamen nicht doppelt (Titelansage des Browsers reicht).

**Skip-Link (NAV-03):** `<a class="skip" href="#main">` erstes fokussierbares Element jeder Seite inklusive Auth-Seiten. Text: "Zum Inhalt springen".

**Deep-Links (NAV-04):** `?contact=<id>` (Kontakte), `?next=<pfad>` (Login, nur gleiche Origin, nur Pfade beginnend mit `/` und nicht `//`, sonst `/dashboard`). Zustandswechsel per `history.pushState`, Zurück/Vor stellt Auswahl und Fokus wieder her.

### Auth-Seiten (login.html, signup.html)

Keine Shell. Zentrierte Spalte, Skip-Link, Kopf mit Logo (48px) und Wortmarke, darunter Auth-Karte (Glas, Radius 20px, Padding `lg`, max. 440px, auf Mobile volle Breite abzüglich 16px). Oben rechts im Seitenkopf: Sprachschalter (bestehendes Segmented Control, kompakt) und Farbschema-Schalter als Menü-Auslöser (**[Auto-Entscheidung]**: beide Schalter in einem Popover "Darstellung", damit der Kopf auf 320px nicht umbricht). Fußzeile: Links "Datenschutz" (`/privacy`) und "Impressum" (`/imprint`), dürfen auf Platzhalterseiten zeigen (Kontext).

Inhalt Login (Reihenfolge = Fokusreihenfolge): `h1` "Anmelden"; Fehlerzusammenfassung (nur bei Fehler); Feld E-Mail; Feld Passwort mit Sichtbarkeits-Schalter; Checkbox "Angemeldet bleiben"; Primärbutton "Anmelden"; Trennung (Text "oder"); Sekundärbutton "Als Gast fortfahren"; Absatz "Noch kein Konto? Konto erstellen" (Link auf `/signup`). Beim Gastbutton direkt darunter Hinweis (Label-Größe, muted): "Demo-Daten, nur lokal in diesem Browser gespeichert."

Inhalt Signup: `h1` "Konto erstellen"; Fehlerzusammenfassung; Felder Name, E-Mail, Passwort (mit Schalter, Hinweis zur Mindestlänge); Datenschutz-Checkbox mit Text und Link; Primärbutton "Konto erstellen"; Absatz "Schon ein Konto? Anmelden". Kein Gastbutton auf Signup (**[Auto-Entscheidung]**, vermeidet zwei Wege im selben Formular).

Zurück-Pfeil im Original-Join entfällt; stattdessen der Textlink unter dem Formular (kein Icon-only-Ziel).

### Kontakte (contacts.html)

**Desktop (>= 861px):** Zwei Spalten: Liste links (360px, Glas, scrollt in sich bei Überhöhe via `max-block-size: calc(100dvh - ...)`), Detail rechts. Kopfzeile über beiden: `h1` "Kontakte" links, Primärbutton "Kontakt anlegen" rechts (plus-Icon). Ohne Auswahl zeigt das Detail den Leerzustand "Kontakt auswählen" (nicht den ersten Kontakt automatisch öffnen, **[Auto-Entscheidung]**, vermeidet unerwarteten Fokus/Inhaltswechsel). Beim Laden mit `?contact=<id>` ist die Zeile ausgewählt und das Detail gefüllt.

**Mobile (<= 860px):** Liste volle Breite. Auswahl navigiert (pushState) zu `?contact=<id>`; dann nur Detail mit Button "Zurück zu Kontakte" (Textbutton `ghost` mit chevron-left-Icon plus Text, 44px) oberhalb des Kontaktnamens. Fokus wandert zum Detail-`h2` (Name, `tabindex="-1"`); beim Zurück kehrt der Fokus zur zuvor gewählten Zeile zurück. Mobil erscheint der Primärbutton "Kontakt anlegen" als im Seitenkopf rechts stehender Button (volle Breite nicht nötig); kein schwebender FAB (**[Auto-Entscheidung]**: FAB würde die Bottom-Nav und Toasts verdecken, 2.4.11).

**Liste (CON-01):**
- Gruppiert nach Anfangsbuchstabe (`Intl.Collator('de', {sensitivity:'base'})`, Umlaute zu Grundbuchstabe, Nicht-Buchstaben unter "#"). Jede Gruppe: `<section aria-labelledby>` mit `h2` (visuell Label 14/700, `--muted`; für Screenreader sinnvolle Überschriftenstruktur), darunter `<ul>`.
- Zeile: `<li>` mit einem `<a href="?contact=<id>">` (Link, ganze Zeile klickbar, Mindesthöhe 56px): Avatar 40px (aria-hidden), Name (16/700, Rolle "Body (Betont)"; im Detail Display 28/700), darunter E-Mail in Label-Größe 14/400 `--muted`, einzeilig mit `text-overflow: ellipsis`. Eigener Kontakt trägt hinter dem Namen "(Du)" bzw. "(You)" als Text (D-11).
- Ausgewählte Zeile: `aria-current="true"`, Rahmen 2px `--border-control`, Hintergrund Hover-Token verstärkt. Nicht Accent. Hover: Hintergrund-Token.
- Mobile: Zeile ist Navigationsziel; Desktop: Zeile aktualisiert Detail per pushState ohne Seitenneuladung, Fokus bleibt auf der Zeile, Detailbereich ist `aria-live="polite"`-frei (keine Auto-Ansage; stattdessen `aria-controls` am Link und `role="region" aria-label="Kontaktdetails"`).
- Leere Liste (nur das eigene Konto vorhanden zählt als nicht leer; Gast hat 6 Kontakte): siehe Leerzustand.

**Detail (CON-03):** Glas-Karte Radius 20px, Padding `lg`. Kopf: Avatar 80px, `h2` Name (Display 28/700), ggf. Chip "Du". Daten als `<dl>`: E-Mail (Link `mailto:`), Telefon (Link `tel:`), je Label 14/700 `--muted` und Wert Body. Fehlende Werte: Text "Nicht angegeben" (`--muted`), nicht leer lassen. Aktionen unten (Cluster): "Kontakt bearbeiten" (`secondary`, Stift-Icon), "Kontakt löschen" (`danger`, trash-2-Icon). Beim eigenen Konto ist "Kontakt löschen" nicht vorhanden; stattdessen Hinweis (`info`-Icon, Label-Größe): "Dein eigenes Konto kann nicht gelöscht werden." (kein deaktivierter Button, 1.4.3-Falle und Verwirrung).

**Anlegen/Bearbeiten (CON-02, D-09):** `<dialog aria-labelledby>` per `showModal()`, bestehende Dialog-Komponente. Titel "Kontakt anlegen" bzw. "Kontakt bearbeiten". Felder in Reihenfolge: Name (Pflicht, `autocomplete="name"`), E-Mail (Pflicht, `type=email`, `autocomplete="email"`), Telefon (optional, `type=tel`, `autocomplete="tel"`, Hinweis "Optional"). Unten: sekundär "Eingaben verwerfen" (anlegen) bzw. "Änderungen verwerfen" (bearbeiten), primär "Kontakt speichern" (bearbeiten: "Änderungen speichern"). Esc und Verwerfen schließen ohne Speichern. Enter im Feld sendet. Beim Speichern schließt der Dialog, Fokus geht auf die neu angelegte/bearbeitete Zeile, Toast "Kontakt gespeichert." Beim eigenen Konto: E-Mail-Feld schreibgeschützt (`readonly`, mit Hinweis "Die E-Mail-Adresse gehört zur Anmeldung."; **[Auto-Entscheidung]**), Name synchron zum Konto (D-11). Ungespeicherte Änderungen beim Abbrechen: kein Zusatzdialog (kleines Formular, **[Auto-Entscheidung]**).

**Löschen (CON-03/04):** Klick auf "Kontakt löschen" entfernt sofort, Toast mit Aktion: "Kontakt gelöscht. [Rückgängig]". Toast-Verhalten laut Phase 1 (>= 8 s, pausiert bei Hover/Fokus, mit Aktion kein Auto-Schließen). Fokus nach Löschen: nächster Kontakt in der Liste, sonst vorheriger, sonst "Kontakt anlegen"-Button; Desktop-Detail zeigt Leerzustand "Kontakt auswählen", Mobile zurück zur Liste. Rückgängig stellt Kontakt inklusive Task-Zuweisungen wieder her (CON-04, Datenebene) und setzt Fokus auf die wiederhergestellte Zeile.

### Dashboard-Platzhalter (dashboard.html), Hilfe (help.html), Einstellungen/Rechtliches (Platzhalter)

Shell plus `h1` und ein Leerzustand-Block (Glas-Karte, `info`-Icon, Text). Dashboard: "Übersicht" mit Text "Die Übersicht folgt in einer späteren Version. Öffne das Board, um loszulegen." plus `secondary`-Link "Zum Board". Hilfe: `h1` "Hilfe" mit kurzem Willkommens-Absatz (2 bis 3 Sätze zu Board, Kontakte, Tastatur-Verschieben als Ausblick) **[Auto-Entscheidung]**: Inhalt bleibt Platzhalter, finale Hilfe in Phase 7. Board: `board.html` als Shell mit `h1` "Board" und Leerzustand "Das Board kommt in Kürze." (Phase 4 ersetzt).

---

## Fokuspunkt und visuelle Hierarchie

- **Login/Signup:** Erster Blickpunkt ist der einzige Primärbutton (Verlauf) in der Auth-Karte, getragen vom `h1` und dem zentrierten Kartenlayout; Gastbutton und Wechsel-Link bleiben sichtbar untergeordnet (`secondary` bzw. Textlink).
- **Kontakte:** Erster Blickpunkt ist der Seitentitel `h1` mit dem Primärbutton "Kontakt anlegen" rechts daneben; danach führt die gruppierte Liste (Gruppenbuchstaben als ruhige Anker) zum Detail, dessen Name (Display 28/700) die Detailkarte dominiert.
- **Shell-Platzhalter (Dashboard, Board, Hilfe, Einstellungen):** Erster Blickpunkt ist der `h1`; die Leerzustand-Karte mit `info`-Icon und kurzem Text ist die einzige Fläche, ohne Primärbutton, damit die Navigation (aktiver Eintrag mit Leiste) das stärkste Akzentsignal bleibt.

---

## Komponentenvertrag (Phase 3)

Wiederverwendet ohne Änderung: Button, Feld, Chip, Avatar, Dialog, Toast, Menü, Segmented, Skip-Link, Logo. Neu oder erweitert:

| Komponente | Markup und Varianten | Verhalten und A11y-Kern |
|------------|----------------------|--------------------------|
| Nav-Eintrag (Sidebar) | `<a class="nav-item" href aria-current="page">` mit Icon 20px und Text | Ziel 40px (44px mobil), Hover-Token, aktiv wie oben. Fokusring `--focus-side` |
| Bottom-Nav-Eintrag | `<a class="bottom-item">` Icon 24px über Text 14/700 | Ziel mind. 44px hoch, gleiche Breite, Fokusring `--focus-side`, `env(safe-area-inset-bottom)` |
| Benutzermenü | bestehendes Menü (Disclosure, `popover`) mit Avatar-Auslöser | Einträge als `<a>` (Hilfe, Einstellungen) und `<button>` (Abmelden). Enthält Segmented Controls für Theme/Sprache (Fieldset im Popover). Esc schließt, Fokus zurück zum Auslöser. Name im Auslöser nicht nur im `aria-label`: sichtbarer Text ab 861px, mobil nur Avatar mit `aria-label="Benutzermenü, {Name}"` |
| Auth-Karte | `<main id="main"><form novalidate>` | `novalidate` für eigene Fehlerführung (D-08), native `required`/`type`/`minlength` bleiben für Semantik und Autofill |
| Passwortfeld | `.field` mit `<input type="password">` plus Schalter `<button type="button" aria-label="Passwort anzeigen">` im Feld (rechts, 40px) | Schalter wechselt `type`, Label wechselt "Passwort anzeigen"/"Passwort verbergen", kein `aria-pressed` (**[Auto-Entscheidung]**: konstantes Label mit `aria-pressed` wäre doppeldeutig, daher Label wechseln und `aria-pressed` weglassen). Paste und Passwort-Manager erlaubt, kein `autocomplete="off"`, `autocomplete="current-password"` bzw. `new-password`, kein Captcha, kein Zwang zur Neueingabe (3.3.8) |
| Checkbox | natives `<input type="checkbox">` mit sichtbarem Label, Ziel 24px Box plus Label-Fläche 40px | Zustand durch Haken-Icon plus Füllung (nicht nur Farbe) |
| Fehlerzusammenfassung | `<div class="error-summary" role="alert" tabindex="-1">` mit `h2` "Bitte korrigiere {n} Angaben" und Liste von Links auf die Felder | Erscheint nur nach fehlgeschlagenem Absenden, erhält Fokus (`focus()`), Links springen zum Feld. Zusätzlich je Feld `aria-invalid="true"`, `aria-describedby` auf Fehlertext, Fehler-Icon plus Text (1.4.1, 3.3.1, 3.3.3). `role="alert"` nicht zusätzlich mit Live-Region doppeln |
| Gruppenkopf | `<h2 class="group-title">` | sticky `top` unter Header, opakes Token, Label 14/700 `--muted` |
| Kontaktzeile | `<a class="contact-row">` | siehe Layout, `aria-current="true"` wenn ausgewählt |
| Detailliste | `<dl class="contact-details">` | Label/Wert-Paare, Links für E-Mail/Telefon |
| Leerzustand | Glas-Karte, Icon 24px, `h2`-freier Text (Überschrift als `<p class="empty-title">` Heading-Größe, damit keine Hierarchie-Sprünge), Aktion optional | Zentriert, vertikal `3xl` |

Neue Icons (Lucide, ergänzen zu den 13 aus Phase 1, jeweils kopiert und im Sicherheitstest abgedeckt): `layout-dashboard`, `kanban` (oder `columns-3`), `users`, `circle-help`, `log-out`, `eye`, `eye-off`, `pencil`, `chevron-left`, `settings`, `user`, `mail`, `phone`. Maximal 13 neue Symbole; Größen 16/20/24px.

---

## Interaktion und Bewegung

- Tokens und `prefers-reduced-motion` unverändert. Keine neuen Animationen; erlaubt sind Farbwechsel, Dialog/Popover/Toast Ein-/Ausblenden (`@starting-style`) und Hover-Anheben 2px nur auf Nicht-Navigation. Navigation und Kontaktzeilen heben nicht an. Kein View-Transition-Zwang (cross-document nur optionales Enhancement, abgeschaltet bei reduced motion).
- **Login-Fluss:** Absenden validiert clientseitig; bei Fehlern Fokus auf Fehlerzusammenfassung. Anmeldung prüft PBKDF2 (>= 210 000 Iterationen, Dauer ca. 100 bis 400 ms): Button erhält `aria-busy="true"`, Label bleibt, daneben kleiner Text "Wird geprüft…" in der Live-Region (`role="status"`), Button gegen Doppelklick gesperrt (`disabled` nur während der Prüfung, danach wieder aktiv). Bei falschen Daten **eine** allgemeine Meldung, die nicht verrät, ob die E-Mail existiert: "E-Mail oder Passwort stimmt nicht. Prüfe deine Eingabe und versuche es noch einmal." Fokus auf Fehlerzusammenfassung, Passwortfeld wird nicht geleert (Paste-/Manager-freundlich, 3.3.8).
- **Erfolg:** Weiterleitung nach `next` oder `/dashboard` (`location.replace`). Gast: Seed läuft in der Gast-DB, dann `/dashboard`. Während des Seeds Button `aria-busy`.
- **Signup:** Name 1 bis 60 Zeichen, E-Mail gültig und noch nicht vergeben (Fehler feldbezogen: "Mit dieser E-Mail gibt es schon ein Konto. Melde dich an oder nutze eine andere Adresse."), Passwort >= 8 Zeichen (Hinweis immer sichtbar, keine Kompositionsregeln), Datenschutz-Checkbox erforderlich. Nach Erfolg: automatisch angemeldet, Weiterleitung `/dashboard`, Toast entfällt.
- **Logout:** Menüeintrag "Abmelden" von jeder Shell-Ansicht. Löscht Session-Marker, leitet auf `/login`, dort Statusmeldung (Live-Region) "Du wurdest abgemeldet." Kein Bestätigungsdialog.
- **Route Guard:** Geschützte Seiten rendern keinen Inhalt vor der Session-Prüfung (Inhalt per `hidden` bis geprüft, kein Aufblitzen); Weiterleitung `location.replace('/login?next=…')`.
- **Tastatur:** Tab-Reihenfolge Skip-Link, Sidebar, Header-Menü, Hauptinhalt, Bottom-Nav. Kontaktliste: Tab pro Zeile (Links), Enter öffnet. Dialog laut Phase 1. Passwortschalter per Tab, Enter/Leertaste. Esc schließt Benutzermenü und Dialog.
- **Ankündigungen (Live-Region `announcer`):** "Kontakt gespeichert." "Kontakt gelöscht." "Du wurdest abgemeldet." Detailwechsel auf Desktop wird nicht angesagt (Fokus bleibt in der Liste, der Nutzer erreicht das Detail per Tab; **[Auto-Entscheidung]**: kein Auto-Fokus-Raub).
- **Zielgrößen:** alle >= 24px, Standard 40px, mobil 44px; Passwortschalter 40px; Checkbox-Labelfläche 40px.
- **Reflow/Zoom:** 320px ohne horizontales Scrollen; 200 % Zoom auf Auth und Kontakte ohne Verlust; Bottom-Nav bei 400 % Zoom bleibt benutzbar (Labels umbrechen, Höhe wächst, `min-block-size` statt fester Höhe).
- **Gast-Hinweis (D-07):** dezent und dauerhaft sichtbar, solange Gastkonto aktiv: Chip `neutral` mit `info`-Icon und Text "Gastmodus: Daten nur lokal in diesem Browser" im Header (Desktop, links) bzw. als Zeile unter dem Header (Mobile, nicht sticky). Nicht wegklickbar, kein Toast. Beim Gast zeigt das Benutzermenü statt Namen "Gast".
- **Forced colors / Kontrast:** Nav-Aktivzustand in forced-colors über `Highlight`-Rand (nicht nur Tint); Auth-Karte und Detailkarte `Canvas`/`CanvasText`.

---

## Copywriting Contract

Alle Texte in `src/i18n/de.js` und `en.js` (Key-Parität per Test). Du-Form, sachlich, `textContent` only. Keine Ausrufezeichen.

| Element | Copy DE | Copy EN |
|---------|---------|---------|
| Primary CTA (Login) | Anmelden | Log in |
| Primary CTA (Signup) | Konto erstellen | Create account |
| Primary CTA (Kontakte) | Kontakt anlegen | Add contact |
| Dialog-Primär (neu) | Kontakt speichern | Save contact |
| Dialog-Primär (Bearbeiten) | Änderungen speichern | Save changes |
| Dialog Verwerfen (Anlegen) | Eingaben verwerfen | Discard input |
| Dialog Verwerfen (Bearbeiten) | Änderungen verwerfen | Discard changes |
| Gast-Button | Als Gast fortfahren | Continue as guest |
| Gast-Hinweis (Button) | Demo-Daten, nur lokal in diesem Browser gespeichert. | Demo data, stored only locally in this browser. |
| Gast-Chip (Shell) | Gastmodus: Daten nur lokal in diesem Browser | Guest mode: data stays local in this browser |
| Login-Titel | Anmelden | Log in |
| Signup-Titel | Konto erstellen | Create account |
| Felder | Name, E-Mail, Passwort, Telefon (optional) | Name, Email, Password, Phone (optional) |
| Angemeldet bleiben | Angemeldet bleiben | Stay logged in |
| Passwort-Schalter | Passwort anzeigen / Passwort verbergen | Show password / Hide password |
| Passwort-Hinweis | Mindestens 8 Zeichen. | At least 8 characters. |
| Datenschutz-Checkbox | Ich habe die [Datenschutzerklärung] gelesen und stimme zu. | I have read the [privacy policy] and agree. |
| Wechsel-Links | Noch kein Konto? Konto erstellen / Schon ein Konto? Anmelden | No account yet? Create account / Already have an account? Log in |
| Abmelden | Abmelden | Log out |
| Abgemeldet (Status) | Du wurdest abgemeldet. | You have been logged out. |
| Prüfstatus | Wird geprüft… | Checking… |
| Fehlerzusammenfassung Titel | Bitte korrigiere {n} Angabe(n) | Please fix {n} item(s) (Plural via `Intl.PluralRules`: "Bitte korrigiere 1 Angabe" / "Bitte korrigiere {n} Angaben"; "Please fix 1 item" / "Please fix {n} items") |
| Fehler Pflichtfeld | Dieses Feld ist erforderlich. Trage einen Wert ein. | This field is required. Enter a value. |
| Fehler E-Mail | Gib eine gültige E-Mail-Adresse ein, zum Beispiel name@beispiel.de. | Enter a valid email address, for example name@example.com. |
| Fehler Passwort zu kurz | Das Passwort ist zu kurz. Nutze mindestens 8 Zeichen. | The password is too short. Use at least 8 characters. |
| Fehler Datenschutz | Stimme der Datenschutzerklärung zu, um ein Konto zu erstellen. | Agree to the privacy policy to create an account. |
| Fehler E-Mail vergeben | Mit dieser E-Mail gibt es schon ein Konto. Melde dich an oder nutze eine andere Adresse. | An account with this email already exists. Log in or use a different address. |
| Fehler Login | E-Mail oder Passwort stimmt nicht. Prüfe deine Eingabe und versuche es noch einmal. | Email or password is incorrect. Check your input and try again. |
| Fehler Speichern allgemein (Toast) | Das hat nicht geklappt. Versuche es noch einmal. | That didn't work. Please try again. |
| Fehler Speicher voll/gesperrt (Toast) | Die Daten konnten nicht gespeichert werden. Prüfe den freien Speicher deines Browsers und versuche es noch einmal. | The data could not be saved. Check your browser's free storage and try again. |
| Nav | Übersicht, Board, Aufgabe hinzufügen, Kontakte, Hilfe | Overview, Board, Add task, Contacts, Help |
| Nav aria-label | Hauptnavigation | Main navigation |
| Benutzermenü aria-label | Benutzermenü | User menu |
| Einstellungen | Einstellungen | Settings |
| Seitenlinks Footer | Datenschutz, Impressum | Privacy, Legal notice |
| Kontakte Titel | Kontakte | Contacts |
| Kontakte Zurück (Mobile) | Zurück zu Kontakte | Back to contacts |
| Eigener Kontakt | (Du) | (You) |
| Detail Detailregion aria-label | Kontaktdetails | Contact details |
| Detail Labels | E-Mail, Telefon | Email, Phone |
| Nicht angegeben | Nicht angegeben | Not provided |
| Bearbeiten | Kontakt bearbeiten | Edit contact |
| Löschen | Kontakt löschen | Delete contact |
| Eigenes Konto nicht löschbar | Dein eigenes Konto kann nicht gelöscht werden. | You can't delete your own account. |
| E-Mail schreibgeschützt | Die E-Mail-Adresse gehört zur Anmeldung. | The email address belongs to your login. |
| Dialog-Titel | Kontakt anlegen / Kontakt bearbeiten | Add contact / Edit contact |
| Toast gespeichert | Kontakt gespeichert. | Contact saved. |
| Toast gelöscht (Destructive-Bestätigung) | Kontakt gelöscht. [Rückgängig] (Löschen sofort, Undo-Toast statt Dialog, TSK-05-Muster) | Contact deleted. [Undo] |
| Toast wiederhergestellt | Kontakt wiederhergestellt. | Contact restored. |
| Empty state heading (Kontakte, keine Auswahl) | Kontakt auswählen | Select a contact |
| Empty state body (Detail) | Wähle links einen Kontakt aus, um die Details zu sehen. | Choose a contact on the left to see the details. |
| Empty state heading (Liste leer) | Noch keine Kontakte | No contacts yet |
| Empty state body (Liste leer) | Lege den ersten Kontakt an, um Aufgaben zuzuweisen. | Add your first contact to assign tasks. |
| Dashboard-Platzhalter | Die Übersicht folgt in einer späteren Version. Öffne das Board, um loszulegen. | The overview is coming in a later version. Open the board to get started. |
| Board-Platzhalter | Das Board kommt in Kürze. | The board is coming soon. |
| Seitentitel | `{Seite} · Join` | `{Page} · Join` |

Hinweise: Beim Gastkonto-Seed gibt es Kontakte und Demo-Inhalte in der aktuellen Sprache (D-07). Datenschutz-Link-Text steht als Teil des Satzes, der Link selbst ist nur "Datenschutzerklärung"/"privacy policy" (Linkzweck eindeutig, 2.4.4). Kein Fehler wird nur durch Farbe oder Placeholder vermittelt.

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | keine (shadcn nicht eingesetzt) | not applicable |
| Third-party Registries | keine | not applicable |
| Lucide Icons (Einzel-SVG, kopiert, ISC) | bis zu 13 neue Icons laut Liste oben | Ausführungs-Task: Ergänzung in `public/icons/icons.svg`, Prüfung per bestehendem `test/unit/svg-safety.test.mjs` (kein script/style/on*/externes href, nur erlaubte Elemente); Ergebnis wird bei der Ausführung mit Datum nachgetragen |

---

## Akzeptanzkriterien für Planer und Auditor

1. Alle Seiten bestehen `test/unit/html-rules.test.mjs` (Theme-Init extern im `<head>`, ein `h1`, Skip-Link, `lang`, eindeutiger `<title>`).
2. axe (WCAG 2.2 AA) ohne Verstöße auf login, signup, dashboard, board, contacts (Liste, Detail, Dialog offen), help; in Dunkel und Hell, DE und EN, bei 320px und 1280px.
3. Neue Farbpaare (Gruppenkopf sticky, Nav-Tint aktiv, Fehlerzusammenfassung, Auswahlzeile) stehen im Kontrast-Manifest und bestehen `tools/contrast.mjs`.
4. Tastaturtest: kompletter Ablauf Login, Kontakt anlegen, bearbeiten, löschen, Rückgängig, Logout ohne Maus; Fokus nie verdeckt (Bottom-Nav, Toast, Sticky-Header).
5. Genau ein Primärbutton (Verlauf) pro Ansicht; Accent nur an den oben gelisteten Stellen.
6. Keine Inline-Styles, keine Hex-Literale außerhalb der Tokens, keine Drittanbieter-Requests.

---

## Auto-Entscheidungen (Zusammenfassung)

1. Statisches Shell-Markup pro Seite, `renderShell()` nur für Nutzerdaten und `aria-current`.
2. Auth-Kopf: Darstellung (Theme/Sprache) in einem Popover "Darstellung".
3. Kein Gastbutton auf Signup; kein Auto-Öffnen des ersten Kontakts; kein FAB für "Kontakt anlegen".
4. Eigenes Konto: E-Mail schreibgeschützt, "Löschen" fehlt statt deaktiviert.
5. Passwortschalter wechselt das Label statt `aria-pressed`.
6. Gast-Hinweis dauerhaft als Chip im Header.
7. Kein Bestätigungsdialog beim Löschen (Undo-Toast, konsistent mit TSK-05).
8. Kontaktzeile: Name 16/700, E-Mail 14/400, keine neue Schriftgröße.
9. Icon-Zuwachs auf max. 13 neue Lucide-Symbole.
10. Hilfe, Einstellungen, Board, Dashboard sind Platzhalter mit minimalem Text.

---

## Checker Sign-Off

- [ ] Dimension 1 Copywriting: PASS
- [ ] Dimension 2 Visuals: PASS
- [ ] Dimension 3 Color: PASS
- [ ] Dimension 4 Typography: PASS
- [ ] Dimension 5 Spacing: PASS
- [ ] Dimension 6 Registry Safety: PASS

**Approval:** pending
