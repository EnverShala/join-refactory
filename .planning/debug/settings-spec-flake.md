---
status: resolved
trigger: "settings.spec.js fails in a different test on each repeat since 07-02/07-04 (suspected click-before-hydration)"
created: 2026-12-23
updated: 2026-12-23
---

## Current Focus

hypothesis: settings.spec acts on static markup (#settings-shortcuts, radios) before bootPage()/init() attached listeners and synced state; init() then overwrites the user's change (density reset via setDensity(readDensity()), box.checked = readShortcutsEnabled()).
test: run spec at HEAD and with runtime files from d0e9627; then add data-ready marker after onReady and wait in test.
expecting: same flake at d0e9627 -> test robustness, not regression.
next_action: run settings.spec --repeat-each=5 with src/ + scripts/ checked out from d0e9627

## Symptoms

expected: settings.spec.js green on repeat
actual: different test fails per run (Dichte: "Clicking the checkbox did not change its state"; Einzeltasten aus: dialog[open] count 1)
errors: see above
reproduction: npx playwright test test/e2e/settings.spec.js --repeat-each=5
started: noticed after 07-02/07-04

## Eliminated

- hypothesis: phase-7 runtime change (serve.mjs, local-gateway, theme-init, data layer) introduced the flake
  evidence: with those 6 files checked out from d0e9627, settings.spec --repeat-each=5 still failed 2/30 (Dichte, Kuerzel)
  timestamp: 2026-12-23

## Evidence

- timestamp: 2026-12-23
  checked: HEAD run --repeat-each=5
  found: 3/30 failed (Dichte x2, Einzeltasten aus x1)
  implication: reproducible flake
- timestamp: 2026-12-23
  checked: settings.html, src/pages/settings.js, src/app/boot-page.js
  found: controls are static HTML; beforeEach waits only for toBeAttached on #settings-shortcuts; init() runs after i18n, gateway (IDB), shell, dynamic import of palette/shortcuts and resets control state from storage
  implication: any interaction before init() is lost or overwritten
- timestamp: 2026-12-23
  checked: git diff d0e9627..HEAD for settings.html, settings.js, boot-page.js, prefs.js, settings.spec.js
  found: no changes
  implication: race existed before phase 7; phase 7 only changed load/timing

## Resolution

root_cause: Test robustness, not a regression. settings.spec interacts with static markup before bootPage()/init() attached listeners; init() then resets control state from storage, so the change is lost.
fix: bootPage marks html[data-ready] after onReady (all guards); settings.spec waits for form[data-ready] on login and html[data-ready] on settings/board before interacting.
verification: settings.spec --repeat-each=5 green twice (60/60); full npm test run.
files_changed: [src/app/boot-page.js, test/e2e/settings.spec.js]
