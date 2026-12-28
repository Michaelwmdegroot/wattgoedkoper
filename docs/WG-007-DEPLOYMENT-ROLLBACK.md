# WG-007 — deployment en rollback (plan, niet uitgevoerd)

## Vooraf
1. Eigenaar kiest profiel, bevestigt G2 indien Full Intelligence, toestemmingsteksten, bewaartermijn en bevoegdheden. Controleer actuele Hostinger-configuratie, PHP-extensies, Apache modules, opslagruimte en beschikbare back-up. Historisch geaccepteerde hostingbackups zijn geen bewezen hersteltest.
2. Bouw lokaal met `npm ci --prefix engine --ignore-scripts` en `node scripts/wg007/build.mjs`. Controleer checksums en test op een afgeschermde omgeving. Lever uitsluitend `dist-wg007/` als documentroot. Private configuratie, migraties en reviewtools blijven buiten de webroot.
3. Maak een gecontroleerde databaseback-up en bewaar de huidige release. Toets herstel en de terugvalroute in een geïsoleerde omgeving. Gebruik bestaande Hostinger-route en beheerde secrets. Geen productiehandeling in WG-007.
4. Pas uitsluitend na eigenaar-goedkeuring de additieve migratie `release/migrations/007-offer-dossiers.sql` toe. Controleer bestaande tabeldefinities en foreign keys. Voor Full Intelligence zijn ook de bestaande intelligence-migraties, echte gecontroleerde data en een goedgekeurde release nodig. Geen automatische import of migratie bij een HTTP-request.

## Gecontroleerde activatie
Houd advies, analytics en Full Intelligence uit totdat hun afzonderlijke besluiten zijn vastgelegd. De bestaande ontvangers en cron blijven ongewijzigd. Controleer HTTP-status, beveiligingsheaders, OCR-assets, directe routes, rapportprint, autorisatie, outbox en bestaande energieplanner. Echte aflevering vergt een afzonderlijk eigenaar-goedgekeurd protocol. Controleer na toestemming de bestaande incident- en monitoringroute.

## Terugval
Schakel nieuwe aanvraagroutes en marktvrijgave uit. Zet het vorige artefact terug met behoud van de database. Verwijder geen nieuwe dossiers of revisies als rollback. Controleer open outboxitems en behandel ze handmatig volgens toestemming en bestaande incidentprocedure. Een reeds verzonden mail blijft verzonden. Gebruik alleen een databaseherstel na afzonderlijke beoordeling van sinds de back-up ontstane dossiers.
