# WG-004 preflight — werk in uitvoering

Baseline: `3b9da9c078277b87f1b5aa475119d20bd7a71ed8`, overeenkomend met de remote WG-003-branch. PR #52 is draft en de Productlead gaf GO voor de lokale ontwikkelbaseline. De nieuwe branch is gebaseerd op deze commit.

De volledige opdracht is uit de bijlage gelezen. De gewijzigde ontwikkelvolgorde is hieronder vastgelegd.

## Grenzen

De bestaande PHP/PDO-laag in lib/bootstrap.php beheert de bestaande lead-, event- en outboxtabellen. De bestaande admin-, mail-, privacy- en SEO-routes worden niet aangepast. De nieuwe SQL en PHP staan geïsoleerd onder intelligence/ en worden nergens in de productiebootstrap geladen. De browserengine blijft in engine/ en de lokale G1-interface in prototype/.

Het masterplan telt 21 pagina's. De actuele eigenaarvolgorde plaatst documentanalyse in WG-003, product- en prijsdata in WG-004, vergelijking in WG-005, dossiers/rapportage/commerciële integratie in WG-006, integrale productieacceptatie in WG-007 en lancering in WG-008. Het historische masterplan blijft ongewijzigd.

## TBT read-only

De referentierepository is op main gelezen op commit `9394b6e98d8286e193ee02db9bbf6e997c15ba93`. De feed leest WooCommerce en publiceert een beperkt consumentencontract. De prijsintegriteitsplugin documenteert expliciete dry-run en tax-aware controles. Het AURA v4-releaseplan en de masterbestanden zijn bronmateriaal met releasevoorwaarden, geen bewijs van actuele publicatie. Historische twaalf-SKU-matrices bevatten HOLD-statussen. Zonder geautoriseerde actuele export en bevestiging per SKU worden geen echte prijzen of technische waarden vrijgegeven. Geen WordPress, WooCommerce of upstream database is benaderd voor writes.

## Lokale controles

PHP 8.5 met PDO SQLite/MySQL is beschikbaar. De additieve SQL en releasegates zijn lokaal op een in-memory SQLite-testdatabase getest. De additieve migratie en releasegates zijn ook getest op een geïsoleerde lokale MariaDB-instantie; zie het QA-rapport. De eerste synthetische import- en aliascontracttests slagen. Deze controles vormen geen G2-go.

## Vervolg

De volledige opdracht is ontvangen en A–F zijn lokaal uitgewerkt. Zie WG-004-G2-ACCEPTANCE.md voor de resterende datagates, en WG-004-REVIEW.md voor de startinstructies. Geen productieactivering.
