# WG-004 QA

| Controle | Resultaat |
|---|---|
| PHP schema en releasegates | PASS op SQLite en geïsoleerde MariaDB, inclusief bestaande tabel, herhaalde migratie, checksum en afwijzing |
| Rolbeleid | PASS voor reader/reviewer/admin en onbekende rol |
| Contracten | PASS voor alias, OCR-kandidaat, merkconflict, geld/BTW, versheid, scopes, HOLD, dubbele import, SSRF en CSV-injectie |
| Chromium / WebKit | PASS voor lokale catalogus, zoeken, filters, details, vergelijken, keuzehulp, 1/2/5 documenten, correcties, netwerk, login, review en rollback |
| Breedtes | PASS voor documentoverflow op 320, 375, 390, 768, 1024 en 1440 px |
| WG-003.1 | PASS voor engine/model.test.mjs en beide volledige browser/OCR-suites |
| Bestaande regressies | PASS voor npm test, npm run check en tests/wg-browser.mjs |
| Fysiek mobiel / langdurige belasting | OPEN |

Uitvoeren

    node --test intelligence/tests/contracts.test.mjs engine/model.test.mjs
    php intelligence/tests/platform.php
    php intelligence/tests/access.php
    npm test
    npm run check

Met de reviewlauncher actief en Playwright lokaal beschikbaar

    node intelligence/tests/browser.mjs
    WG_BROWSER=webkit node intelligence/tests/browser.mjs
    node engine/browser-test.mjs
    WG_BROWSER=webkit node engine/browser-test.mjs

Voor beheertests moet WG_PRIVATE_DIR naar de door de launcher aangemaakte tijdelijke map verwijzen. PLAYWRIGHT_MODULE en CHROME_PATH ondersteunen alternatieve installatiepaden. QA_SCREENSHOTS=1 schrijft reviewbeelden.

Prestatiemeting staat in WG-004-PERFORMANCE.json. Dit is één lokale Chromium-meting met synthetische data, geen algemene prestatiegarantie. Echte marktgegevens, live TBT-export en productie-CSP zijn niet getest.
