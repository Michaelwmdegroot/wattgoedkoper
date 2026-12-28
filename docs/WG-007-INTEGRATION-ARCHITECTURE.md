# WG-007 — integratiearchitectuur

Basis is de geaccepteerde WG-006.1-commit `5ca321264115c1c1aabb6f56ce44c6e34006c731`. De releasekandidaat is een afzonderlijk, controleerbaar artefact. Er is niets gepubliceerd.

## Runtime
- De kandidaat-homepage gebruikt de bestaande Smart Offer Engine en vergelijkingsregels. De bestaande energieplanner blijft beschikbaar op `/energieplanner/`. De offerte-entry staat ook op `/offertecheck/`. Navigatie en gebeurtenissen hebben één centrale handler per gebeurtenistype.
- PDF.js en Tesseract draaien lokaal. Documentbytes blijven in browsergeheugen. Workers, canvassen en tijdelijke referenties worden bij afronding, annulering en reset vrijgegeven waar mogelijk. Na 24 uur wordt de analyse gewist. Vernieuwen beëindigt de analyse. Fysieke verwijdering uit browser- of OS-geheugen kan niet worden gegarandeerd.
- Dashboard, rapport en dossier gebruiken hetzelfde versiegebonden rapportobject. Het rapport bevat uitsluitend gecontroleerde velden. Een vrijwillige aanvraag verstuurt het gestructureerde rapport en noodzakelijke contactgegevens naar de eigen PHP-adapter. Originele bestanden en volledige OCR-tekst worden niet verstuurd.
- De adapter hergebruikt de bestaande validatie, sessie, CSRF, rate limiting, versleuteling, leads en delivery-outbox. De bestaande cron en NIVO-ontvanger blijven behouden. Een aanvraag krijgt pas na databasecommit een ontvangstbevestiging. Intrekking is afzonderlijk en idempotent. De delivery-check blokkeert nog niet afgeleverde ingetrokken aanvragen. Een reeds afgeleverd bericht kan niet worden teruggehaald.
- Het bestaande beheerdersaccount beschermt dossierinzage en statuswijzigingen. Rapportrevisies en statusgeschiedenis worden afzonderlijk opgeslagen. Een nieuwe analyse trekt een eerder dossier niet automatisch in.
- De kandidaat heeft geen automatische rapportmail. De bestaande `report_email`-route hoort bij het energieplan. Hergebruik voor een nieuw rapport vereist een afzonderlijke goedgekeurde inhouds- en toestemmingsmapping. Een rapport kan direct worden afgedrukt of als PDF opgeslagen.

## Artefact
`scripts/wg007/build.mjs` kopieert expliciet toegestane runtimebestanden naar `dist-wg007/`. Het bouwt geen tweede backend. De checksums staan in het afgeschermde manifest. Tests, bronoffertes, reviewtools, conceptcatalogi, migrations en private configuratie horen niet in de publieke documentroot. De SQL-migratie wordt uitsluitend afzonderlijk en na eigenaarbesluit uitgevoerd.
