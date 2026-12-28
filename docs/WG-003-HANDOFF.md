# WG-003 overdracht

Installeer lokaal met `npm ci --prefix engine --ignore-scripts`. Start met `node engine/serve.mjs` en open http://127.0.0.1:8081/engine/. Selecteer uitsluitend synthetische bestanden uit `engine/fixtures/`.

Voer `node --test engine/model.test.mjs` uit. Voor `node engine/browser-test.mjs` is Playwright en lokale Chrome nodig. `PLAYWRIGHT_MODULE` en `CHROME_PATH` ondersteunen alternatieve lokale locaties.

De originele productiecode, database, mail, consent, SEO en hosting zijn ongewijzigd. De nieuwe route is uitsluitend bedoeld voor lokale beoordeling. Rollback kan via een revert van de WG-003-commits op de ontwikkelbranch.

Voor een volgende fase zijn beveiligingsreview, aanvullende documentfixtures, mobiele/WebKit-metingen en een afzonderlijk besluit over eventuele productie-integratie nodig. Geen productie-uitrol is uitgevoerd.
