# TBT read-only integratie

Referentie: thuisbatterijteam main 9394b6e98d8286e193ee02db9bbf6e997c15ba93. De feedplugin leest WooCommerce en levert item_id, prijs, actieprijs en beschikbaarheid. De prijsintegriteitsplugin documenteert expliciete dry-run en tax-aware controles. Het AURA v4-plan is een releaseplan. De oudere SKU-matrix bevat HOLD-items. Geen van deze documenten bewijst de huidige live vrijgave.

De publieke Ads-feed bevat geen betrouwbare exacte SKU/configuratie, installatiescope, btw-basis, technische/commerciële vrijgave en controledatum per rij. adaptPublicFeed vereist daarom een afzonderlijk goedgekeurde exacte mapping. Zonder mapping of met HOLD wordt de rij geblokkeerd. Geen prijs wordt uit een master overgenomen als live prijs.

node intelligence/bin/import.mjs --dry-run intelligence/fixtures/tbt-public.json

CSV gebruikt dezelfde kolommen als het versieerbare wi-tbt-public/1 contract, met prijs in gehele centen. --stage werkt uitsluitend in de tijdelijke lokale reviewcontext. Een stage schrijft een idempotent reviewrecord en wijzigt geen actieve release. Ontbrekende, dubbele en gewijzigde records worden gemeld. Historische importbesluiten blijven bewaard.

OPEN: geautoriseerde actuele gesanitiseerde export en per-SKU mapping met bewijs ontbreken. Er zijn geen TBT-, WooCommerce-, Odoo- of productiegegevens gewijzigd.

## WG-004.1

De gedocumenteerde publieke CSV was op 28 december 2026 bereikbaar. De gesanitiseerde momentopname bevat 111 relevante rijen. Exacte SKU, btw-basis, installatiescope en afzonderlijke vrijgave ontbreken. De gegevens zijn uitsluitend conceptwaarnemingen. Zie WG-004.1-IMPORT-ACCEPTANCE.md voor de vereiste geautoriseerde export en het mappingcontract. Geen bronwrites.
