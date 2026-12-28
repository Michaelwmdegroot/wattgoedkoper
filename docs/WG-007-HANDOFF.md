# WG-007 — overdracht

Branch `codex/wg-007-production-readiness`, gestapeld op `5ca3212` van WG-006.1. Controleer de actuele commit met `git rev-parse HEAD`. De eerdere PR's blijven intact.

## Lokale review
```sh
npm ci --prefix engine --ignore-scripts
sh scripts/wg007/start-review.sh
```
Open http://127.0.0.1:18707/ . Beheer: http://127.0.0.1:18707/admin/ met de uitsluitend lokale testlogin uit de launcher. De review gebruikt een tijdelijke database buiten de webroot, accepteert alleen de aangegeven fictieve contactgegevens en blokkeert aflevering. Stop met Ctrl-C. De tijdelijke database wordt verwijderd. Gebruik geen echte documenten of persoonsgegevens.

## Controles
```sh
npm test
npm run check
npm run test:wg006
sh scripts/wg007/test-db.sh
sh scripts/wg007/test-mariadb.sh
PLAYWRIGHT_MODULE=/absoluut/pad/naar/playwright/index.mjs sh scripts/wg007/test-browser.sh
PLAYWRIGHT_MODULE=/absoluut/pad/naar/playwright/index.mjs sh scripts/wg007/test-load.sh
PLAYWRIGHT_MODULE=/absoluut/pad/naar/playwright/index.mjs sh scripts/wg007/test-regression-browsers.sh
```
De browserproeven gebruiken geïnstalleerde Playwright Chromium en WebKit. MariaDB vereist lokale binaries en PHP PDO MySQL. Zie [QA](WG-007-FINAL-QA.md), [acceptatie](WG-007-PRODUCTION-ACCEPTANCE.md) en [visuele review](visual-review/wg-007/README.md).

## Volgorde
WG-007 sluit de lokale integratie af. G2, toestemming, daadwerkelijke aflevering, productiebeveiliging en fysieke tests blijven afzonderlijke eigenaarbesluiten. Geen merge, deployment, productiemigratie of start van WG-008 uitgevoerd.
