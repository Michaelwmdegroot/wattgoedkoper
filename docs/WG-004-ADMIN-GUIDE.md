# Lokale beheerreview

Start vanuit de repository met:

sh intelligence/bin/start-review.sh

Open http://127.0.0.1:8082/admin/intelligence of http://127.0.0.1:8082/admin/. De launcher maakt een tijdelijke private testmap, genereert een demo-wachtwoord en toont het pad naar login.txt. Gebruiker is demo. Er wordt geen productieconfiguratie gelezen. Stop met Ctrl-C.

Het registeroverzicht toont merken, modellen, configuraties, componenten, bronnen, aanbieders, prijzen, imports en besluiten. Voeg een nieuw concept toe via het entiteitsformulier. Gebruik JSON voor *_json-velden. Bestaande records worden niet overschreven. Selecteer een record, bekijk de oorspronkelijke waarde en leg een besluit met reden vast.

Vrijgave maakt een nieuwe snapshot voor de lokale testselectie. Terugzetten controleert de checksum van een historische release. Herlaad de consumentenpagina om een nieuwe release te gebruiken. De beheer-API controleert sessie, rol en CSRF. Het scherm is uitsluitend een lokale review van de bestaande beheerstijl en authenticatie.

Importdry-run staat in WG-004-TBT-PRICE-INTEGRATION.md. Geen productiecron is ingesteld. Toekomstig beheer vereist een gecontroleerde externe bronlijst, planning, foutmonitoring, review en herstel van de vorige release.
