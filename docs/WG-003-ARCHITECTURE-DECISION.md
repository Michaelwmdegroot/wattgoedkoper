# WG-003 architectuurbesluit

De eigenaar keurde G1 goed op `73fb3478d9d6feb9e70e4df3cc3f61c56e90396c`. De actuele opdracht prioriteert documentverwerking als WG-003. Masterplan v1.0 plaatste dit oorspronkelijk onder WG-006. Het oorspronkelijke plan blijft ongewijzigd.

Gekozen is lokale browserverwerking met PDF.js 4.10.38 en Tesseract.js 6.0.1. De lockfile legt transitieve versies vast. OCR laadt Nederlandse en Engelse bestandsmodellen op aanvraag. PDF.js gebruikt een lokale worker. Tesseract gebruikt een lokale WASM-worker. Er draait maximaal één OCR-job tegelijk.

De prototypebranch stond zes commits voor op `origin/main` bij de start. De nieuwe branch is gebaseerd op de goedgekeurde prototypebaseline. De bestaande PHP/API/MySQL-architectuur en productieconfiguratie blijven ongewijzigd.

Lokaal zijn PHP 8.5.12 en Node 26.14.0 aangetroffen. De lokale Poppler-renderer is beschikbaar, `pdftotext` en Tesseract CLI ontbreken. Lokale PHP ondersteunt proc_open. Actuele Hostinger-versies, CPU-, geheugen-, opslag- en tijdslimieten zijn zonder actuele hostingtoegang onbevestigd. Historische proc_open-beperkingen zijn geen actuele hostingmeting. Serververwerking is niet gekozen.

De bestaande .htaccess-CSP staat geen WASM-uitvoering toe. De geïsoleerde loopback-server gebruikt een eigen CSP met wasm-unsafe-eval en lokale workers. Een productie-CSP-wijziging vereist afzonderlijke toestemming.

## WG-003.1

De consumentenreis en technische diagnose gebruiken dezelfde engine. OCR draait in een beëindigbare buitenste worker die de Tesseract-worker beheert. Annulering en reset maken actieve resultaten ongeldig. PDF.js en OCR-assets blijven lokaal. De geïsoleerde server is uitsluitend een ontwikkelvoorziening. Productie-CSP en serveruploads blijven buiten scope.

De nieuwe meerbladige fixtures en browsermetingen staan in WG-003.1-QA-REPORT.md. WebKit via Playwright bewijst geen werking op fysieke iPhones.
