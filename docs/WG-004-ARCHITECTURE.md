# WG-004 architectuur

De lokale module intelligence/ gebruikt PHP/PDO en additieve MySQL/MariaDB-tabellen. De bestaande PHP-authenticatie en CSRF-functies worden in de geïsoleerde loopback-router hergebruikt. Er is geen productiebootstrap, migratie of scheduler geactiveerd.

Producten, configuraties, bronnen, bewijs, prijzen en reviews hebben afzonderlijke IDs. Platform.php bouwt een deterministisch gesorteerde snapshot met SHA-256. Alleen goedgekeurde identiteiten, feiten en prijswaarnemingen met toegestane finale bronnen komen erin. Historische releases blijven onveranderd. De lokale actieve pointer kan naar een eerdere intacte release terug.

De consumentenapp blijft prototype/journey.mjs. De browser laadt eenmaal een gecontroleerde snapshot per paginabezoek. PDF/OCR blijft lokaal. Kandidaten en correcties staan naast de documentwaarden. Een nieuwe release wordt pas bij herladen ingelezen. De reviewserver gebruikt uitsluitend synthetische gegevens.

Roadmap eigenaar: WG-003 documentanalyse, WG-004 product- en prijsdata, WG-005 intelligente vergelijking, WG-006 dossiers/rapportage/commerciële integratie, WG-007 integrale productieacceptatie, WG-008 gecontroleerde lancering. Het oorspronkelijke masterplan blijft behouden.

## WG-004.1

Zie [herstelpunten](WG-004.1-PRODUCTLEAD-REMEDIATION.md), [brondekking](WG-004.1-REAL-DATA-COVERAGE.md), [importacceptatie](WG-004.1-IMPORT-ACCEPTANCE.md), [QA](WG-004.1-QA-REPORT.md) en [G2](WG-004.1-G2-CLOSURE.md). De lokale bronreview staat los van de synthetische vrijgave. De momentopname wordt pas na expliciete beoordeling een marktpublicatie.

## WG-005 vervolg

Het eigenaarbesluit accepteert de technische basis voor lokale vergelijking. G2 commerciële datavrijgave blijft open. Zie [actuele ontwikkelvolgorde](WG-005-ROADMAP.md) en [vergelijkingsregels](WG-005-COMPARISON-RULES.md).
