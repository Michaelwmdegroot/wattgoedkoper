# WG-006 — Architectuur

De lokale geïntegreerde route gebruikt de bestaande consumentenreis, documentextractie en vergelijkingsregels. Start met `./wg006/start.sh` (PHP met PDO SQLite en OpenSSL, Node ≥22 voor tests). Open http://127.0.0.1:8083/prototype/?expert=1&comparison-test=1#offer . De vergelijkingstest gebruikt expliciete synthetische vrijgaven. Zonder `comparison-test=1` blijft de marktstatus fail-closed. De technische routes blijven bestaan.

`wg006/report.mjs` bouwt één versiegebonden `wg-report/2`-bron uit de actuele offertes en vergelijking. Dashboard en print gebruiken dezelfde bron en referentietijd. Correcties veranderen de revisie. De korte revisiehash wordt server-side gecontroleerd en vormt geen beveiligingstoken. Historische rapporten zijn versleuteld beschikbaar in het lokale beheer.

De uitsluitend lokale PHP-router `wg006/dev-router.php` koppelt de app aan `wg006/api.php`. De dossieropslag hergebruikt de bestaande validatie, versleuteling, databasehelpers en delivery-outbox. De aanvullende tabellen worden uitsluitend in de afgeschermde lokale database aangemaakt. De mocktransportfunctie levert niets extern af. De bestaande adminlogin beschermt de lokale dossierweergave.

Beheer: http://127.0.0.1:8083/wg006/admin . Gebruiker `demo`, wachtwoord in het door het startscript genoemde tijdelijke bestand. Het script maakt een privémap met willekeurige sleutels en ruimt deze bij normale afsluiting op. Gebruik Ctrl-C om te stoppen. De bestaande productie-entrypoints worden niet door dit startscript bediend.

G2 blijft OPEN. Conceptdata worden niet vrijgegeven als commerciële aanbevelingen. De lokale route is geen productie-integratie.
