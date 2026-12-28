# Gegevensschema

Zie `engine/offer.schema.json` en `engine/model.mjs`. Elke offerte heeft een UUID, schemaversie en velden. Een veld bewaart waarde, oorspronkelijke tekst, eenheid, status, methode, pagina, kandidaten, versie, bevestiging en correctie.

Statussen zijn literal, derived, corrected, manual, unknown, conflict en uncertain. Een correctie bewaart de oorspronkelijke waarde. Geld staat in eurocenten en technische waarden in kWh of kW. OCR-betrouwbaarheid is een afzonderlijk gegeven in de kandidaatmetadata.

De runtime valideert versie, ID, aanwezigheid van velden en status. Volledige JSON Schema-validatie is nog niet aangesloten.
