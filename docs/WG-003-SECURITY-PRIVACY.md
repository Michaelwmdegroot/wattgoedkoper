# Veiligheid en privacy

Documenten worden in browsergeheugen verwerkt. De lokale server accepteert alleen GET en HEAD en bindt aan 127.0.0.1. De CSP beperkt scripts, workers en verbindingen tot dezelfde origin. De interface schrijft waarden met textContent naar de DOM.

Bestandslimieten zijn 10 MiB per bestand, 50 MiB totaal, 20 pagina’s per PDF en 50 pagina’s per analyse. Rasterisatie is begrensd tot 2,5 megapixel. Afbeeldingen boven 20 megapixel worden geweigerd. De tijdslimiet per bestand is 120 seconden. De interface wist de sessie uiterlijk na 24 uur en bij reset.

Workers en canvassen worden waar mogelijk vrijgegeven. Browser- en OS-geheugen kan niet gegarandeerd fysiek worden gewist. Een zelf opgeslagen rapport valt buiten cleanup. Geen documentopslag, mail, CRM of externe OCR is aangesloten.

Open blijven onder meer harde beëindiging tijdens workerinitialisatie en volledige bescherming tegen complexe kwaadaardige PDF’s. Gebruik uitsluitend synthetische documenten bij deze ontwikkelversie.
