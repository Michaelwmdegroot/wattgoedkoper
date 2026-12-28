# WG-007 — visueel reviewpakket

De PNG's zijn echte lokale browseropnamen met synthetische gegevens. Chromium en WebKit, 390 en 1440 px. De dashboard- en rapportpagina gebruiken dezelfde rapportbron. De beheeropnamen gebruiken uitsluitend lokale testdossiers.

- `*-home.png` — homepage
- `*-situation.png` — situatievragen
- `*-advice.png` — vrijwillige advieskeuze
- `*-review.png` — gegevenscontrole
- `*-dashboard.png` — resultaten
- `*-report.png` — online rapport
- `*-admin.png` — beveiligde dossierweergave
- `results.json` — browserresultaten
- `load-result.json` — begrensde batchmeting

Start interactieve review met `sh scripts/wg007/start-review.sh` en open http://127.0.0.1:18707/ . De browseremulatie vervangt geen fysieke mobiele acceptatie.
