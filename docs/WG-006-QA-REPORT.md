# WG-006 — QA-rapport

## Uitgevoerd

| Controle | Resultaat |
| --- | --- |
| `npm test` | PASS, inclusief nieuwe rapportregressies |
| `npm run check` en `npm run check:wg006` | PASS |
| `npm run test:wg006` | PASS, rapport, encryptie, idempotentie, consent, mock-outbox en werkdag |
| Bestaande PHP-, backend-, mail-, privacy-, nieuwsbrief-, backup- en operationele tests | PASS met uitsluitend testtransporten |
| Bestaande intelligence-, extractie- en vergelijkingscontracten | PASS |
| Bestaande engine- en prototypebrowsertests | PASS |
| `./wg006/test-mariadb.sh` | PASS op tijdelijk MariaDB-socket zonder netwerk; bestaande backend-, nieuwsbrief-, intelligence- en dossierintegratie |
| Chromium geïntegreerde reis | PASS, inclusief beheerlogin en statusovergang |
| WebKit geïntegreerde reis | PASS, browseremulatie |
| PHP syntaxcontrole | PASS |

De geïntegreerde browserproef gebruikt Playwright en een lokale PHP-server. Getest op 320, 375, 390, 768, 1024, 1440 en 1920 px. Controle omvat documentverwerking, één/twee/vijf offertes, beschadigde PDF, correcties, rapportrevisie, print/PDF, opt-in, intrekking, opt-out, afzonderlijke mockrapportmail, herhaling na verloren antwoord, conflicten, CSRF en onbevoegde toegang. Browserrequests en paginafouten worden gecontroleerd. De beheerloginproef gebruikt het tijdelijke lokale wachtwoord.

## Reproduceren

Start `./wg006/start.sh` in een aparte terminal. Installeer Playwright en de gewenste browsers lokaal volgens de bestaande QA-werkwijze. Zet `PLAYWRIGHT_MODULE` op het absolute pad naar de Playwright-module indien deze niet in het project geïnstalleerd is. Voer `npm run test:wg006:browser` uit. Voor WebKit gebruikt u `WG_BROWSER=webkit npm run test:wg006:browser`. Voor beheercontrole wijst `WG006_TEST_LOGIN_FILE` naar het tijdelijke loginbestand dat het startscript vermeldt. Met `WG006_SHOTS=1` worden screenshots bijgewerkt.

De MariaDB-proef vereist lokale MariaDB-tools, PHP PDO MySQL en een Unix-socketomgeving. Het script maakt een tijdelijke server zonder netwerk en ruimt deze na afloop op. Het raakt geen productieomgeving.

## Grenzen

Screenshots staan in [het reviewpakket](visual-review/wg-006/README.md). De positieve vergelijking gebruikt uitsluitend expliciete synthetische vrijgaven. Echte commerciële marktgegevens blijven geblokkeerd. Fysieke mobiele hardware, langdurige maximale belasting, productiebeveiligingsacceptatie, echte aflevering en juridische/operationele vrijgave zijn OPEN. Browseremulatie bewijst geen werking op fysieke toestellen. Er is geen echte mail, lead of CRM-overdracht uitgevoerd.
