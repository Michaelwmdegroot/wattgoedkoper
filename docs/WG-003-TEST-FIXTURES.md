# Synthetische fixtures

`engine/fixtures.mjs` bevat onafhankelijk vastgelegde verwachte waarden voor 24 scenario’s. `engine/generate-fixtures.mjs` genereert PDF’s en drie sets rasterbeelden en gescande PDF’s met lokale Chrome. De bestanden in `engine/fixtures/` bevatten fictieve data.

De browserproef gebruikt de daadwerkelijke bestanden en controleert de uitgevoerde extractie. Tests omvatten Nederlands, Engels, geldnotatie, korting, eenheden, ontbrekende waarden, conflicten en HTML-achtige tekst.

De set is klein en gecontroleerd. De resultaten geven geen nauwkeurigheid voor echte offertes. Complexe tabellen, wachtwoord-PDF’s en beschadigde afbeeldingen vereisen aanvullende acceptatiefixtures.
