---
phase: 10
slug: authentifizierung-und-querschnitt-schutz
status: approved
shadcn_initialized: false
preset: none
created: 2026-12-25
---

# Phase 10 — UI Design Contract

> Visueller und Interaktions-Vertrag für die Servermodus-Auth-Oberflächen. Autonomer Lauf: keine Nutzerfragen; Entscheidungen ohne Vorgabe sind als **[Auto-Entscheidung]** markiert.

**Quellen:** `10-CONTEXT.md` (Frontend-Anbindung, gesperrt), `milestones/v1.0-phases/03-shell-auth-kontakte/03-UI-SPEC.md` (Auth-Karte, Fehlerzusammenfassung, Feldmuster), `01-UI-SPEC.md` (Tiefsee), vorhandene Dateien `login.html`, `signup.html`, `settings.html`, `styles/components/{auth,field,chip,error-summary,toast}.css`, `src/i18n/*`.

Aktualisiert 2026-12-26 (Phase 10 Gap-Closure, WR-03/IN-03/IN-04).

**Vererbungsregel:** Tokens, Typografie (14/16/20/28, Gewichte 400/700), Spacing (4..64), Farbrollen, Accent-Liste, Zielgrößen (`--target` 40, `--target-touch` 44), Fokusregeln aus Phase 1 und 3 gelten unverändert. Keine neuen Hex-Literale, keine neuen Farbpaare, keine neuen Komponenten außer den unten genannten Varianten. Alle Neuerungen sind Markup-Varianten bestehender Klassen (`.field`, `.field-hint`, `.field-error`, `.auth-card`, `.auth-hint`, `.chip`, Fehlerzusammenfassung, Toast).

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (Vanilla HTML/CSS/JS, kein shadcn; Gate entfällt) |
| Preset | nicht anwendbar |
| Component library | none (native Elemente) |
| Icon library | Lucide (ISC), bestehendes Sprite; wiederverwendet: `info`, `triangle-alert`, `eye`, `eye-off`, `check`, `lock` falls vorhanden, sonst `info` (kein neues Icon nötig) |
| Font | Manrope Variable, selbst gehostet, unverändert |

---

## Spacing Scale

Unverändert: 4, 8, 16, 24, 32, 48, 64 (`--space-xs..3xl`).

| Token | Verwendung in Phase 10 |
|-------|------------------------|
| xs 4px | Abstand Feld zu Hinweis/Stärketext, Icon zu Text im Hinweis |
| sm 8px | Abstand Chip-Hinweis zu Formular |
| md 16px | Feldabstand, Padding Hinweisbox |
| lg 24px | Auth-Karte Innenabstand, Abstand Abschnitt "Passwort ändern" zum vorherigen |
| xl 32px | Abstand Einstellungs-Abschnitte |

Maße: Auth-Karte max. 440px (unverändert), Einstellungs-Formular max. 440px. Exceptions: none.

---

## Typography

| Role | Size | Weight | Line Height | Phase-10-Zuordnung |
|------|------|--------|-------------|--------------------|
| Body | 16px | 400 | 1.5 | Eingaben, Hinweis "Alle Mitglieder sehen dasselbe Board", Geschlossen-Hinweis |
| Label | 14px | 700 | 1.4 | Feldlabels, Buttons. Gewicht 400 bei Fehlertext je Feld, Stärke-Hinweis, Feldhinweisen |
| Heading | 20px | 700 | 1.2 | Abschnittstitel "Passwort ändern" (`h2`), Titel Geschlossen-Hinweis |
| Display | 28px | 700 | 1.2 | `h1` (unverändert) |

---

## Color

Unverändert (60 % `--bg`, 30 % Glas `--surface`, 10 % Accent, Destructive `--danger-fill`).

| Element | Token |
|---------|-------|
| Hinweis "Alle Mitglieder sehen dasselbe Board" | Chip/Hinweisbox `data-tone="neutral"` mit `info`-Icon, Text `--text` |
| Geschlossen-Hinweis (Modus `closed`) | Hinweisbox neutral mit `info`-Icon, kein Formular |
| Stärke-Hinweis | Text `--muted` (neutral, nie rot, nie grün: Hinweis blockiert nicht); Symbol `info`; Zustand nur über Text, nicht über Farbe |
| Feldfehler, Fehlerzusammenfassung | wie Phase 3: `--tint-urgent`, `--urgent` Rahmen 2px, `triangle-alert` |
| Rate-Limit-Meldung (429) | Fehlerzusammenfassung-Variante (Rolle `alert`), gleiche Tokens |

Accent reserved for (Teilmenge der bestehenden 7 Punkte, keine Erweiterung): Primärbutton (genau einer pro Ansicht: "Anmelden", "Konto erstellen", im Einstellungs-Abschnitt "Passwort ändern"), Fokusring, Links im Fließtext. Nicht Accent: Hinweisboxen, Stärke-Text.

Destructive: keine Phase-10-Aktion ist destruktiv (Logout aller anderen Sitzungen nach Passwortwechsel wird als Information gemeldet, nicht bestätigt). **[Auto-Entscheidung]** Kein Bestätigungsdialog, da Passwortwechsel das alte Passwort verlangt.

---

## Interaktions- und Layout-Vertrag

### Modus-Erkennung
Beim Laden von login/signup/settings: `GET /api/auth/config`. Antwort 200 = Servermodus, sonst (Netzfehler, 404 im statischen Betrieb) = lokaler Modus, Seite bleibt unverändert. Servermodus-Elemente tragen `hidden` im HTML und werden per `hidden = false` freigegeben (kein Layoutsprung, kein Flash des Falschen: Code-Feld und Hinweise starten verborgen). **[Auto-Entscheidung]** Gast-Login bleibt sichtbar in beiden Modi.

### Signup je Modus (`registration`)

| Modus | Darstellung |
|-------|-------------|
| `open` | Formular wie bisher (Name, E-Mail, Passwort, Datenschutz). Kein Code-Feld. |
| `code` | Zusätzliches Feld "Team-Code" zwischen E-Mail und Passwort: `<input id="code" name="code" type="text" required autocomplete="off" spellcheck="false" autocapitalize="off" maxlength="128" aria-describedby="code-hint">`, Hinweis darunter. Kein Passwortfeld-Typ (der Code ist kein Geheimnis im Sinne des Nutzerpassworts, sichtbar bleibt Tippfehler-freundlich). |
| `closed` | Formular entfällt (`hidden`, nicht per CSS-only), stattdessen Hinweisbox im `.auth-card` mit `h2` "Registrierung geschlossen", Text und Link "Zur Anmeldung". Kein Primärbutton. Fokus bleibt auf `h1`. |

Immer sichtbar (bei `open` und `code`, vor dem Primärbutton, nach dem Datenschutz-Checkbox): Hinweisbox mit `info`-Icon: "Alle Mitglieder sehen dasselbe Board." **[Auto-Entscheidung]** Sie steht als statischer Absatz (kein `role`, keine Live-Region), damit sie vor dem Absenden gelesen wird und nicht doppelt angesagt wird; per `aria-describedby` am Primärbutton verknüpft.

### Stärke-Hinweis (Signup und Passwort ändern)
- Platz: unter dem Passwortfeld, ersetzt nicht `#password-hint` ("Mindestens 8 Zeichen."), sondern steht als zweiter Absatz `<p id="password-strength" class="field-hint">`; beide per `aria-describedby` am Feld.
- Live-Region: dauerhaft vorhandener Container `#password-strength` mit `role="status"` (`aria-live="polite"`, `aria-atomic="true"`), zunächst leer. Aktualisierung entprellt 600 ms nach der letzten Eingabe und nur bei geändertem Text (keine Ansage pro Tastendruck). Leeres Feld = leerer Text.
- Zustände (nur Text, kein Farbwechsel, kein Balken; Balken wären ohne Textalternative nutzlos und die Wertung ist nur Hinweis):
  1. kürzer als 8: "Noch {n} Zeichen bis zum Mindestmaß." (Pluralform über `Intl.PluralRules`)
  2. häufiges Passwort (lokale Liste): "Dieses Passwort ist weit verbreitet. Wähle besser ein anderes."
  3. ab 8 und nicht in Liste: "Das Passwort erfüllt die Mindestlänge." (länger als 12 zusätzlich: "Lange Passwörter sind besonders sicher.")
- Nie blockierend: Absenden mit Zustand 2 ist erlaubt; `aria-invalid` wird nur bei Länge < 8 oder > 128 gesetzt (Server-Regel).
- Passwort-Sichtbarkeits-Schalter wie Phase 3 (`data-pw-toggle`).

### Login-Fehlerzustände
Ein gemeinsamer Fehlerbereich (Fehlerzusammenfassung aus Phase 3, `role="alert"`, fokussiert beim Erscheinen wie bisher) oberhalb der Felder:

| Auslöser | Verhalten |
|----------|-----------|
| Client-Validierung (leer, ungültige E-Mail) | Feldfehler plus Zusammenfassung wie Phase 3 |
| 401 `INVALID_CREDENTIALS` | Eine einzige Meldung, nennt nie, ob E-Mail oder Passwort falsch; Passwortfeld wird geleert, Fokus auf Zusammenfassung |
| 429 `RATE_LIMITED` | Meldung mit Wartezeit aus `Retry-After`: aufgerundet auf Minuten, in Pluralform ("etwa 1 Minute" / "etwa {n} Minuten"); Primärbutton `aria-disabled="true"` (nicht `disabled`, bleibt fokussierbar) bis die Zeit abgelaufen ist, dann wird die Sperre ohne Ansage aufgehoben. Kein Sekunden-Countdown (vermeidet Dauer-Ansagen und Bewegung). Fehlt `Retry-After`: Text ohne Zeitangabe. |
| `NETWORK` (Fetch schlägt fehl, 502/503/504 ohne bekannten Code) | "Der Server ist nicht erreichbar. Bitte versuche es gleich noch einmal." (`auth.error.network`). Eingaben bleiben erhalten |
| 503 `BUSY` | "Der Server ist gerade ausgelastet. Bitte versuche es in einem Moment noch einmal." (`auth.error.busy`). Eingaben bleiben erhalten |
| `SERVER` (unbekannter Code, 500 `INTERNAL`, 403 `CSRF`, 413, 415, `RATE_LIMITED` ohne 429) | "Das hat nicht geklappt. Versuche es noch einmal." (`error.generic`). Eingaben bleiben erhalten |
| 401 `UNAUTHENTICATED` (Sitzung abgelaufen, Marker wird gelöscht) | "Deine Sitzung ist abgelaufen. Bitte melde dich erneut an." (`auth.error.sessionExpired`). Die Umleitung mit Entwurfserhalt (AUTH-14) folgt in Phase 11 |

Kein Fehlercode zeigt im Servermodus den Speicherfehler-Text (`error.storage`), außer `STORAGE` selbst.

Signup-spezifisch (Zusammenfassung plus Feldzuordnung): 409 `EMAIL_TAKEN` am E-Mail-Feld ("Diese E-Mail-Adresse ist bereits registriert."), 403 `REGISTRATION_CODE_INVALID` am Code-Feld ("Der Team-Code ist nicht gültig."), 403 `REGISTRATION_CLOSED` blendet das Formular auf den Geschlossen-Zustand um, 429 wie Login.

Absenden-Zustand: Primärbutton `aria-busy="true"` plus `aria-disabled`, Label unverändert (kein Spinner nötig, Reduced-Motion-neutral); Doppelklick ignoriert.

Erfolg: Weiterleitung wie bisher (`safeNext`, sonst Board/Übersicht); kein Erfolgs-Toast nötig, da Seitenwechsel.

### Einstellungen: Abschnitt "Passwort ändern" (nur Servermodus)
- Position: eigene `<section aria-labelledby="pw-title">` nach "Darstellung/Tastatur" und vor "Daten"; `hidden` im lokalen Modus und für Gastkonten. Titel `h2` 20/700.
- Formular (max. 440px, `.stack`): "Aktuelles Passwort" (`autocomplete="current-password"`), "Neues Passwort" (`autocomplete="new-password"`, Hinweis plus Stärke-Hinweis wie oben), "Neues Passwort wiederholen" (`autocomplete="new-password"`). Alle mit Sichtbarkeits-Schalter. Primärbutton "Passwort ändern".
- Validierung: Wiederholung muss übereinstimmen (Feldfehler); Länge 8..128.
- Serverfehler: 401 `INVALID_CREDENTIALS` am Feld "Aktuelles Passwort" ("Das aktuelle Passwort ist nicht korrekt."), 429, NETWORK, BUSY, SERVER und UNAUTHENTICATED wie Login.
- Erfolg: Felder leeren, Toast (`role="status"`) "Passwort geändert. Andere Geräte wurden abgemeldet." Fokus bleibt auf dem Primärbutton. Keine Weiterleitung.

### Barrierefreiheit (WCAG 2.2 AA)
- Zielgrößen >= `--target` (40px), Touch 44px; Fokus nie verdeckt; Kontrast über bestehende Tokens.
- Jede Meldung mit Text; Fehler nie nur über Farbe (Icon plus Text, `aria-invalid`, `aria-describedby` auf `.field-error`).
- 3.3.7 Redundant Entry: Eingaben bleiben nach Fehlern erhalten (außer Passwort bei 401). 3.3.8 Accessible Authentication: Passwortfelder erlauben Einfügen und Passwortmanager (`autocomplete`-Tokens oben, kein `onpaste`-Block, keine Kognitionstests).
- Keine Animation in Phase 10; `prefers-reduced-motion` daher unkritisch.
- Servertexte nie per `innerHTML`; Anzeige nur über i18n-Schlüssel je Fehlercode (`textContent`).

---

## Copywriting Contract

Neue i18n-Schlüssel (identische Schlüsselmenge DE/EN; Fehlercodes `AUTH_CODES` ergänzt um `RATE_LIMITED`, `REGISTRATION_CODE_INVALID`, `REGISTRATION_CLOSED`, `NETWORK`, `UNAUTHENTICATED`, `SERVER`, `BUSY`).

| Schlüssel | DE | EN |
|-----------|----|----|
| `field.code` | Team-Code | Team code |
| `auth.code.hint` | Den Code bekommst du von deinem Team. | You get the code from your team. |
| `auth.sharedBoard` | Alle Mitglieder sehen dasselbe Board. | All members see the same board. |
| `auth.closed.title` | Registrierung geschlossen | Sign-up is closed |
| `auth.closed.body` | Neue Konten können zurzeit nicht angelegt werden. Wende dich an dein Team. | New accounts cannot be created right now. Please contact your team. |
| `auth.closed.toLogin` | Zur Anmeldung | Go to sign in |
| `auth.strength.short` | Noch {n} Zeichen bis zum Mindestmaß. (`one`: Noch 1 Zeichen bis zum Mindestmaß.) | {n} more characters to reach the minimum. (`one`: 1 more character to reach the minimum.) |
| `auth.strength.common` | Dieses Passwort ist weit verbreitet. Wähle besser ein anderes. | This password is very common. Consider choosing another one. |
| `auth.strength.ok` | Das Passwort erfüllt die Mindestlänge. | The password meets the minimum length. |
| `auth.strength.long` | Lange Passwörter sind besonders sicher. | Long passwords are especially secure. |
| `auth.error.credentials` | E-Mail oder Passwort stimmen nicht. Prüfe deine Eingaben und versuche es erneut. | Email or password is incorrect. Check your entries and try again. |
| `auth.error.rateLimited` | Zu viele Versuche. Bitte warte etwa {n} Minuten und versuche es dann erneut. (`one`: Zu viele Versuche. Bitte warte etwa 1 Minute und versuche es dann erneut.) | Too many attempts. Please wait about {n} minutes and try again. (`one`: Too many attempts. Please wait about 1 minute and try again.) |
| `auth.error.rateLimitedNoTime` | Zu viele Versuche. Bitte warte einen Moment und versuche es dann erneut. | Too many attempts. Please wait a moment and try again. |
| `auth.error.network` | Der Server ist nicht erreichbar. Bitte versuche es gleich noch einmal. | The server cannot be reached. Please try again in a moment. |
| `auth.error.busy` | Der Server ist gerade ausgelastet. Bitte versuche es in einem Moment noch einmal. | The server is busy right now. Please try again in a moment. |
| `auth.error.sessionExpired` | Deine Sitzung ist abgelaufen. Bitte melde dich erneut an. | Your session has expired. Please log in again. |
| `auth.error.emailTaken` | Diese E-Mail-Adresse ist bereits registriert. | This email address is already registered. |
| `auth.error.codeInvalid` | Der Team-Code ist nicht gültig. | The team code is not valid. |
| `settings.password.title` | Passwort ändern | Change password |
| `field.passwordCurrent` | Aktuelles Passwort | Current password |
| `field.passwordNew` | Neues Passwort | New password |
| `field.passwordRepeat` | Neues Passwort wiederholen | Repeat new password |
| `settings.password.submit` | Passwort ändern | Change password |
| `settings.password.mismatch` | Die beiden Passwörter stimmen nicht überein. | The two passwords do not match. |
| `settings.password.wrongCurrent` | Das aktuelle Passwort ist nicht korrekt. | The current password is not correct. |
| `settings.password.done` | Passwort geändert. Andere Geräte wurden abgemeldet. | Password changed. Other devices have been signed out. |

Weitere Elemente:

| Element | Copy |
|---------|------|
| Primary CTA Signup | Konto erstellen (bestehend) |
| Primary CTA Login | Anmelden (bestehend) |
| Primary CTA Einstellungen | Passwort ändern |
| Empty state | nicht anwendbar (keine Listen in Phase 10); Geschlossen-Zustand siehe `auth.closed.*` |
| Error state | siehe Tabelle: je Fehler Problem plus nächster Schritt |
| Destructive confirmation | none (keine destruktive Aktion in Phase 10) |

Bestehende Fehlertexte für Validierung (Name/E-Mail/Passwort-Länge) werden unverändert wiederverwendet.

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

**Approval:** pending
