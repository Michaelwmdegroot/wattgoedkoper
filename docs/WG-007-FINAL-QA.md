# WG-007 — eindcontrole

**Status: lokale releasecandidate voor beoordeling. Geen productie-GO.** Uitvoering op macOS met uitsluitend synthetische gegevens en geïsoleerde databases. De releasebesluiten staan in [acceptatie](WG-007-PRODUCTION-ACCEPTANCE.md).

## Uitgevoerde controles

| Controle | Resultaat | Bewijs / opdracht |
|---|---|---|
| Bestaande Node en projectchecks | PASS | `npm test`, `npm run check`, `npm run test:wg006`, `npm run check:wg006` |
| PHP en backendregressies | PASS | PHP lint, bestaande backendtests en modelcontracten |
| MariaDB | PASS | `sh scripts/wg007/test-mariadb.sh` met tijdelijk socket-only exemplaar; bestaande tests en nieuwe dossier-/marktcontracten |
| Nieuwe dossier- en marktcontracten | PASS | `sh scripts/wg007/test-db.sh`; versleuteling, vijf offertes, eigenaarschap, idempotentie, intrekking en fail-closed marktpoort |
| Geïntegreerde browser | PASS | `sh scripts/wg007/test-browser.sh`; Chromium en WebKit, 320/375/390/768/1024/1440 px, lokale PDF en PNG-OCR, handmatige invoer, correctie, rapport, advies en intrekking, beheer, geen externe requests of paginaoverflow |
| Positieve marktvergelijking | PASS | Afzonderlijke synthetische browserfixtures, Chromium en WebKit; geen commerciële marktgoedkeuring |
| Bestaande browserregressies | PASS | `sh scripts/wg007/test-regression-browsers.sh`; WG-003 t/m WG-006 en publieke intelligence-review in Chromium en WebKit |
| Apache en headers | PASS | Lokale Apache-test van releasebestanden, afgeschermde paden en PDF/PNG-verwerking in Chromium/WebKit |
| Release-inventaris | PASS | `node scripts/wg007/build.mjs && node scripts/wg007/audit.mjs`; SHA-256 per bestand, uitgesloten test- en private bestanden |
| Afhankelijkheden | PASS | npm audit op gebruikte engine-lockfile meldde 0 bekende kwetsbaarheden op controlemoment |
| Bestaande publieke URL's | PASS | 15 URL's uit bestaande sitemap read-only opgevraagd, alle HTTP 200; dit bewijst geen zoekindexatie |
| Begrensde belasting | PASS | `sh scripts/wg007/test-load.sh`; 5 PDF's / 50 pagina's op geëmuleerde 390 px, één gemeten run 209 ms voor de gemeten keten. Zie [meetbestand](visual-review/wg-007/load-result.json) |

De browserresultaten staan in [results.json](visual-review/wg-007/results.json). Screenshots zijn lokaal gemaakt met synthetische gegevens. Browsertools worden expliciet via `PLAYWRIGHT_MODULE` aangewezen. Geen echte mail, leads, CRM of productie-DB gebruikt.

## Open en geblokkeerd

- **OPEN** Fysieke mobiele Safari/Android en langdurige maximale belasting. Emulatie en één begrensde batch leveren hiervoor geen bewijs.
- **BLOCKED** Twee private TBT-browserproeven zonder geautoriseerde afgeschermde testomgeving. Geen omzeiling.
- **OPEN** G2 commerciële vrijgave. De historische tellingen zijn geen actuele marktprijzen. Positieve vergelijking is uitsluitend met synthetisch testbewijs gecontroleerd.
- **OWNER DECISION REQUIRED** Profiel, consentmapping, privacy/retentie, beheerrechten, SEO-wijzigingen en afzonderlijk afleverprotocol.
- **OPEN** Productiehosting, secrets, operationele security en migratie-/rollbackoefening in de echte omgeving. Er zijn geen productiehandelingen verricht.

## Lokale review

Zie [handoff](WG-007-HANDOFF.md) voor de startcommando's en [reviewpakket](visual-review/wg-007/README.md). De lokale testadapter gebruikt uitsluitend tijdelijke testopslag en blokkeert verzending. Er is geen release-GO of start van WG-008.
