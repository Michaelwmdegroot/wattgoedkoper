# WG-005 — technische acceptatie

**READY FOR COMPARISON ENGINE ACCEPTANCE** voor geïsoleerde lokale ontwikkeling. **G2 commerciële datavrijgave OPEN.** Geen goedkeuring van echte aanbiedingen of productie.

Baseline `7a59d0edda4f162f278546dd50c34d67227c2147`. De Productlead-review in [PR 53](https://github.com/Michaelwmdegroot/wattgoedkoper/pull/53#issuecomment-8149810074) is gelezen. Het eigenaarbesluit staat uitsluitend lokale WG-005-ontwikkeling toe.

| Controle | Resultaat |
|---|---|
| Engine en contracttests | PASS, 10 WG-005-tests |
| Bestaande npm-tests | PASS, 84 inclusief WG-005 |
| npm run check | PASS |
| Chromium en WebKit | PASS, vijf scenario's, 1–5 offertes, correctie, conceptselectie, documentroute, netwerk en overflow op 320/390/768/1024/1440 px |
| Bestaande browserregressies | PASS, WG-004, TBT-review, catalogus, markt en Smart Offer Engine in Chromium en WebKit; prototypebrowser PASS |
| Prijsgrenzen | PASS, onbekende btw, afwijkende scope, verlopen prijzen, onbekende beschikbaarheid, ingetrokken compatibiliteit en TBT-guard |
| Private brondata | 66 concepten, 0 vrijgegeven configuraties of prijzen |
| Fysieke mobiele hardware | OPEN, browseremulatie gebruikt |
| Productiebeveiliging en langdurige maximale belasting | OPEN, afzonderlijke productieacceptatie |
| G2 | OPEN, eigenaarbesluit vereist |

Er zijn geen echte klantoffertes gebruikt. De browsertests controleren requests op lokale oorsprong en melden onverwachte browserfouten. De tests bewijzen geen feitelijke beschikbaarheid van marktproducten.

## Start en herhaling

```sh
sh intelligence/bin/start-review.sh
# In een tweede terminal
npm test
npm run check
npm run test:comparison
# Met lokaal geïnstalleerde Playwright en browsers
npm run test:comparison:browser
WG_BROWSER=webkit npm run test:comparison:browser
```

Open [synthetische review](http://127.0.0.1:8081/comparison/review.html), [private conceptvergelijking](http://127.0.0.1:8081/comparison/concepts.html) of [consumentenapp](http://127.0.0.1:8081/prototype/). De private review vereist de bestaande lokale export buiten Git. `PLAYWRIGHT_MODULE` en `CHROME_PATH` kunnen naar een bestaande lokale installatie verwijzen.

Screenshots van de synthetische review staan in [visual-review/wg-005](visual-review/wg-005/). De afbeeldingen zijn met Chromium gemaakt op 390 en 1440 px. Werkelijke exports en prijslijsten zijn niet gecommit.
