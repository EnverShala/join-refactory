
## Aus Plan 10-06: flaky Tests in der statischen E2E-Suite

Bei `failOnFlakyTests: true` lassen diese Tests `npm run test:e2e` fehlschlagen, obwohl der Retry besteht. Ursache nicht untersucht.

- Voller Lauf (532 bestanden, 2 flaky): `a11y.spec.js:262` (Palette mit aktiver Option), `data.spec.js:60` (Export)
- Teillauf settings/a11y/data (215 bestanden, 2 flaky): `a11y.spec.js:253` (Filter-Popover), `a11y.spec.js:320` (Export-Erinnerung)
