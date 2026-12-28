# WG-005 — vergelijkingsregels

De lokale engine staat in `comparison/engine.mjs`, contractversie `wg-comparison/1.1`. De invoer bestaat uit één tot vijf afzonderlijke offertes, een expliciete referentietijd, eventueel vrijgegeven alternatieven en beperkte situatiegegevens. De engine doet geen netwerkverzoeken en slaat niets op.

## Geschiktheid per doel

1. Productidentificatie blijft kandidaat zolang geen actuele identiteitsevidentie beschikbaar is.
2. Technische velden worden afzonderlijk vergeleken. Nominaal en bruikbaar zijn aparte grootheden. Ontbrekende waarden blijven onbekend. Bruikbaar groter dan nominaal of conflicterende waarden vragen technische controle.
3. Prijsvergelijkbaarheid vereist bevestigde EUR-consumentenprijzen inclusief btw, geldigheid, Nederland, gelijke inbegrepen en uitgesloten werkzaamheden en bekende terugkerende kosten. Een afwijkende scope geeft geen vergelijkbare installatieprijs.
4. Volledige gelijkwaardigheid vereist daarnaast actuele identiteit-, technische-, compatibiliteits- en commerciële onderbouwing en gelijke bekende technische velden, inclusief garantie.
5. Concreet alternatief vereist een actuele vrijgegeven prijs, beschikbare aanbieding, actuele bewijsstukken en afzonderlijke scopebeoordeling. Een ingetrokken bewijs blokkeert het alternatief. Voor TBT is bovendien een positieve controle op de specifieke prijs vereist. Conceptdata kunnen deze controle niet passeren.

De catalogusprojectie vereist een actuele, afzonderlijke G2-goedkeuring die bij de release hoort. Voor de huidige WG-004-baseline bestaat die niet. De consumentenroute ontvangt daarom geen marktadvies of commerciële alternatieven. De 66 concepten staan uitsluitend in de aparte private bronreview. Synthetische scenario's demonstreren de volledige beslisregels. Er is geen marktgemiddelde, score, besparings- of terugverdientijdmodel.

## Indicatie en grenzen

Het doel, de aansluiting, zonnepanelen en jaargegevens leiden tot gerichte vragen over tijdsprofielen en gebruik. Jaarverbruik levert geen definitieve capaciteit op. Bij onvoldoende informatie blijft het rapport beperkt. Een correctie wijzigt de offertewaarden in het bestaande tijdelijke browsermodel. Catalogusfeiten worden niet in offertevelden geschreven.

De actuele prijsintegriteitscontrole heeft acht afwijkingen op 144 producten. `python3 comparison/map-price-guard.py` maakt uit de bestaande private native guarduitvoer een private uitsluitingslijst. De lijst staat buiten Git in `~/.codex/private-wg0042/comparison-guard-exclusions.json`. Voor een toekomstige vrijgave zijn actuele, herleidbare prijsbesluiten nodig. De huidige acht blijven uitgesloten.

## WG-005.1

De actuele regels, bewijsbindingen en synthetische geïntegreerde review staan in [het hersteloverzicht](WG-005.1-PRODUCTLEAD-REMEDIATION.md). Afwijkende prijsgrondslagen zijn uitsluitend waarnemingen. Gelijke garantiejaren volstaan niet voor gelijkwaardigheid. G2 blijft OPEN.
