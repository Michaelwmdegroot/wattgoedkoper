# WG-001 / WG-002 — preflight en prototype

## Status

- Branch: `codex/wg-001-002-visual-prototype`
- Prototype: `prototype/index.html`
- Lokale start: `cd /Users/michael/Documents/ChatGPT/wattgoedkoper && php -S 127.0.0.1:8081 -t .`
- URL: `http://127.0.0.1:8081/prototype/`

## Bevindingen

**BEWEZEN** — de checkout bevat statische HTML/native ES-modules, lokaal gehoste fonts/assets, PHP/MySQL-backend, beheeromgeving, consent-/NIVO-mailroute, cron- en SEO-documentatie en regressietests. Bestaande productiefunctionaliteit is niet aangepast.

**BEWEZEN** — de designbasis gebruikt lokaal Manrope en DM Serif Display met licentiebestanden in `assets/fonts/`. Het prototype gebruikt dezelfde fonts en WattGoedkoper-tokens.

**OPEN** — `WattGoedkoper_2.0_Masterplan_v1.0.pdf` en visuele bijlagen A–E waren niet aanwezig in de GitHub-checkout. Prototypekeuzes zijn gebaseerd op de opdrachttekst en `docs/PREMIUM-DESIGN.md`; opdrachtgeverreview is vereist.

**OPEN** — Poppler/Tesseract, tijdelijke opslag, resource-limieten en automatische verwijdering zijn toekomstige geïsoleerde worker-capabilities; bewust niet geïmplementeerd.

**BLOCKER voor productie** — hosting, DNS, echte uploads, rapportverwerking, lead/mail/CRM/Odoo, consentflows en databases zijn niet gewijzigd of geactiveerd.

## WG-002 scope

De geïsoleerde demo bevat homepage, zevenstaps-offertecheck, terug/vooruit, synthetische bestanden, limietfeedback, situatievragen, opt-in/opt-out, analyse-, controle-, dashboard- en rapportstatus, catalogus met zoeken/merkfilter/lege resultaten, beheerpreview, print/opslaan-als-PDF, responsive CSS en native keyboard-controls.

Niet gebouwd en expliciet OPEN: echte PDF-download, OCR, zelfstandige vergelijkingstabel-/keuzehulp-/detailroutes en echte drag/drop-verwerking.

## Veiligheidsgrens

Alle data is in-memory synthetisch. De demo maakt geen netwerkcalls, schrijft geen bestanden, verstuurt geen mail en roept geen bestaande API aan. SEO-URL’s, sitemap, PHP/MySQL, beheer, cron en NIVO-route zijn ongewijzigd.
