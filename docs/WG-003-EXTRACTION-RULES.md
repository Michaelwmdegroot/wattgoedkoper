# Extractieregels

De deterministische regels in engine/model.mjs herkennen Nederlandse en Engelse veldlabels. PDF-tekst wordt per pagina en waar mogelijk per regel gegroepeerd. Een label kan een waarde op de volgende regel krijgen. Complexe tabellen en vrije tekst kunnen handmatige controle vereisen.

Capaciteit staat in kWh en vermogen in kW. W en Wh worden omgerekend. Geld staat in gehele eurocenten. Meerdere verschillende waarden voor hetzelfde veld geven een conflict. Lage OCR-betrouwbaarheid maakt een kandidaat onzeker. Capaciteit per module maal het aantal modules bepaalt zonder aantoonbare capaciteitsbasis geen nominale capaciteit.

Merkaliassen leveren kandidaten en geen definitieve productidentificatie. Geen markt- of prijsoordeel wordt afgeleid. Raadpleeg de QA-rapportage voor fixturedekking.

## WG-003.1 betrouwbaarheid

Geldnotatie accepteert alleen geldige groepering en maximaal twee decimalen. Eén decimaal wordt tot centen aangevuld. Extractie en correctie gebruiken dezelfde parser. Vrije tekst wordt beperkt tot herkenbare technische waarden. Bronfragmenten en kandidaten bevatten uitsluitend toegestane waarden. Onbekende vrije tekst vereist handmatige controle buiten de extractie.

Een expliciete correctie, inclusief wissen, wordt met `edited` geregistreerd. De effectieve waarde gebruikt na een correctie uitsluitend de correctiewaarde. De oorspronkelijke waarde blijft beschikbaar als herkomst.
