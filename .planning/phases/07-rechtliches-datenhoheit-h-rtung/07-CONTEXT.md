# Phase 7: Rechtliches, Datenhoheit & Härtung – Context

**Gathered:** 2026-12-22 (Smart Discuss, alle Empfehlungen angenommen)
**Status:** Ready for planning

<domain>
## Phase Boundary

Rechtsseiten (Impressum, Datenschutz, ggf. Barrierefreiheitserklärung) in DE und EN, Datenhoheit (Export, Import, Alles löschen bzw. Konto löschen) sowie Qualitäts- und Performance-Härtung (a11y-Audit, Lighthouse, INP).
Anforderungen: LEG-01 bis LEG-04, DAT-02 bis DAT-04, QLT-01, QLT-02.
</domain>

<decisions>
## Implementation Decisions

### Rechtstexte
- **D-01:** Eigene statische HTML-Seiten pro Sprache (z. B. `imprint.de.html`/`imprint.en.html`, `privacy.de.html`/`privacy.en.html`, ggf. `accessibility.*`), erreichbar über saubere URLs. Verlinkt aus Footer, Login und Registrierung.
- **D-02:** Betreiberdaten als klar markierte Platzhalter (`[NAME]`, `[ADRESSE]`, `[E-MAIL]` …). Ein sichtbarer Hinweis im Quelltext und in der Morgen-Checkliste: Daten ausfüllen und juristisch prüfen lassen.
- **D-03:** Die Datenschutzerklärung beschreibt die tatsächliche Verarbeitung: alles lokal (IndexedDB, localStorage für Prefs, sessionStorage für die Session), keine Cookies, keine Drittanbieter, selbst gehostete Fonts.

### Datenhoheit
- **D-04:** Export als eine JSON-Datei (`join-export-<datum>.json`) mit Schema-Version, allen Entitäten und Anhängen als Base64 (Data-URL) eingebettet. Download per Blob-URL.
- **D-05:** Import ersetzt nach Bestätigungsdialog die vorhandenen Daten des aktuellen Kontos. Geprüft werden Schema-Version (ältere migrieren, neuere ablehnen) und Struktur, mit verständlicher Fehlermeldung. Atomar: bei einem Fehler bleibt der alte Stand erhalten.
- **D-06:** „Alle Daten löschen“ (Inhalte leeren, Konto bleibt) und „Konto löschen“ (`deleteDatabase` plus Registry-Eintrag plus Session) in `/settings`, jeweils mit Bestätigung (Eingabe bzw. explizite Bestätigung).

### Härtung
- **D-07:** Automatisiert: axe (WCAG 2.2 AA-Tags) auf allen Seiten, beiden Themes, beiden Sprachen und bei offenen Dialogen; Lighthouse (lokal per Chrome, falls ohne neue Abhängigkeit möglich, sonst Messskript und Checkliste); INP- und Performance-Test mit 200 Tasks auf dem Board (Playwright, Zeitmessung der Interaktionen < 200 ms).
- **D-08:** Manuell, auf der Morgen-Checkliste: NVDA plus Firefox, VoiceOver plus Safari, 200 % Zoom und Reflow bei 320 px, Tastaturdurchlauf.
- **D-09:** CSP und Sicherheits-Header in `serve.mjs` prüfen und dokumentieren (Vorlage für Produktions-Hosting).

### Claude's Discretion
- Struktur des Export-JSON (Feldnamen, Versionierung), Formulierung der Rechtstexte als Vorlage, Lighthouse-Integration.
</decisions>

<code_context>
## Existing Code Insights
- Repository-`list` und Blobs aus Phase 2, `/settings` aus Phase 6, CSP-Tests aus Phase 1, axe-Setup in Playwright aus Phase 1.
</code_context>

<specifics>
## Specific Ideas
- Gilt besonders wegen der Safari-Eviction: Export als Sicherheitsnetz prominent in den Einstellungen platzieren, optional mit Erinnerung.
</specifics>

<deferred>
## Deferred Ideas
- ZIP-Export: nicht in v1.
- Import mit Zusammenführen: nicht in v1.
</deferred>
