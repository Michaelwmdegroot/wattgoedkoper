# Review starten

Gebruik sh intelligence/bin/start-review.sh vanuit de repository. De launcher start beide loopbackservers op 8081 en 8082. Node 22+ en PHP met PDO SQLite zijn vereist. Installeer voor de bestaande OCR-route zo nodig npm ci --prefix engine --ignore-scripts.

- http://127.0.0.1:8081/prototype/wg-004-review.html
- http://127.0.0.1:8081/prototype/thuisbatterijen/
- http://127.0.0.1:8081/prototype/thuisbatterijen/merken/
- http://127.0.0.1:8081/prototype/thuisbatterijen/demo-1/demo-q1/
- http://127.0.0.1:8081/prototype/thuisbatterijen/vergelijken/
- http://127.0.0.1:8081/prototype/thuisbatterijen/keuzehulp/
- http://127.0.0.1:8081/prototype/offertecheck/
- http://127.0.0.1:8082/admin/intelligence

Gebruik engine/fixtures/demo-identification.pdf voor synthetische productherkenning. Screenshots staan in docs/visual-review/wg-004/. De reviewpagina toont de beelden naast de lokale routes.

## WG-004.1

Open http://127.0.0.1:8081/prototype/#market-review voor echte bronwaarnemingen, details, vergelijking en herkenning van een synthetische test-PDF. Deze reviewgegevens zijn onbevestigd en gescheiden van de synthetische catalogus. Start ongewijzigd met sh intelligence/bin/start-review.sh.
