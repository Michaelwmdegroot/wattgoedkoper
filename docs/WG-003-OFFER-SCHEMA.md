# Gegevensschema

Zie engine/offer.schema.json en engine/model.mjs. Iedere offerte heeft een interne ID, schemaversie en velden. Een veld bewaart waarde, oorspronkelijke tekst, eenheid, status, methode, pagina, kandidaten, versie, bevestiging en correctie.

Statussen zijn literal, derived, corrected, manual, unknown, conflict en uncertain. Correcties worden veldspecifiek genormaliseerd en behouden de oorspronkelijke extractiewaarde en kandidaten. Geld staat in gehele eurocenten en technische waarden in kWh of kW. OCR-betrouwbaarheid staat afzonderlijk van inhoudelijke zekerheid in de kandidaatmetadata.

De runtime controleert de structuur en veldwaarden. Het JSON-schema beschrijft het uitwisselingsformaat. Volledige onafhankelijke JSON Schema-validatorintegratie is nog niet aangetoond.

Het veld `edited` onderscheidt een expliciet gewiste waarde van een ongewijzigde bronwaarde. Gebruik `effectiveValue` voor presentatie en rapportage. Vrije tekstcorrecties worden beperkt tot toegestane technische waarden.
