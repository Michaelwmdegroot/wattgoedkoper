# Extractieregels

De deterministische regels in `engine/model.mjs` herkennen Nederlandse en Engelse veldlabels. Vermogens en capaciteiten hebben afzonderlijke eenheden. W en Wh worden naar kW en kWh omgerekend. Geld wordt als geheel aantal centen opgeslagen.

Meerdere verschillende waarden voor hetzelfde veld geven een conflict. Modulecapaciteit maal een positief geheel aantal modules kan een afgeleide nominale capaciteit opleveren. Merkaliassen leveren kandidaten en geen definitieve productidentificatie.

De huidige parser verwacht doorgaans een label en waarde op dezelfde regel. Complexe tabellen, prijzen met meerdere bedragen op één regel, samengestelde productnamen en vrije tekst vereisen handmatige controle. Geen markt- of prijsoordeel wordt afgeleid.
