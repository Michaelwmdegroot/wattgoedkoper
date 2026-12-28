# WG-003 QA

Chromium via Playwright met lokaal geïnstalleerde Chrome heeft 24 digitale PDF-scenario’s en drie OCR-bestanden verwerkt. De drie OCR-bestanden waren een gescande PDF, JPG en PNG. De test controleert verwachte velden, een conflict en correctie in het rapport. Een gemengde batch van vijf bestanden is via de interface verwerkt en gewist.

De netwerkcontrole zag 81 lokale GET-verzoeken, nul externe verzoeken en geen requestbody. De lokale server gebruikt no-store en een beperkte CSP. npm audit voor engine meldde nul bekende kwetsbaarheden op het testmoment.

Een lokale run mat circa 28–45 ms per digitale PDF en circa 200–260 ms per OCR-bestand na initialisatie. Dit zijn kleine synthetische bestanden op deze Mac. De eerste OCR omvat aanvullende lokale assetdownloads. Er is geen mobiele hardwaremeting of afzonderlijke geheugenmeting.

Open voor acceptatie zijn WebKit en mobiele hardware, volledige fout- en annuleringsdekking, onafhankelijke veldstatistiek per documenttype, complexe tabellen en volledige schema-validatie. De browserroute is aantoonbaar werkend voor de geteste voorbeelden. Algemene productiegeschiktheid is onbewezen.
