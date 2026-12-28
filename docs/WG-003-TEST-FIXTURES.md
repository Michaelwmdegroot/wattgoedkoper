# Synthetische fixtures

`engine/fixtures.mjs` bevat onafhankelijk vastgelegde verwachte waarden voor 24 scenario’s. `engine/generate-fixtures.mjs` genereert PDF’s en drie sets rasterbeelden en gescande PDF’s met lokale Chrome. De bestanden in `engine/fixtures/` bevatten fictieve data.

De browserproef gebruikt de daadwerkelijke bestanden en controleert de uitgevoerde extractie. Tests omvatten Nederlands, Engels, geldnotatie, korting, eenheden, ontbrekende waarden, conflicten en HTML-achtige tekst.

De set is klein en gecontroleerd. De resultaten geven geen nauwkeurigheid voor echte offertes. Complexe tabellen, wachtwoord-PDF’s en beschadigde afbeeldingen vereisen aanvullende acceptatiefixtures.

## WG-003.1 uitbreiding

engine/extended-fixtures.mjs bevat vooraf vastgelegde verwachtingen voor twaalf extra meerbladige fictieve offertes. De PDF's staan in engine/fixtures/offer-*.pdf. engine/generate-extended.mjs genereert de documenten opnieuw. De browsertests controleren gevonden én onverwachte velden. De JSON-rapporten in docs/WG-003.1-*-RESULTS.json bevatten de gemeten resultaten.
