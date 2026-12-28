# Datamodel

Zie intelligence/migrations/001_intelligence.sql en intelligence/data-dictionary.json. De tabellen bevatten categorie, merk, familie, model, alias, component, configuratie, componentaantal, compatibiliteit, garantie, aanbieder, listing, installatiescope, prijs, bron, bewijs, feit, review, import, release, actieve pointer en audit.

Feiten gebruiken verified, derived, unknown, conflict of not_applicable. Onbekend blijft null. Afleiding vereist derivation_json. Velden worden getypeerd via Fields.php. Nieuwe feiten en prijzen verwijzen waar nodig via supersedes_id naar eerdere records. Er is geen automatische overerving tussen modellen of regio's.

Prijsbedragen zijn gehele eurocenten. Price.php valideert de afzonderlijke btw-basis, prijssoort, datums, regio, installatiescope en begrensde metadata. Prijsbron en documentversie blijven traceerbaar. Een prijs inclusief btw wordt niet opnieuw vermenigvuldigd.

De migratie is lokaal getest op SQLite en een geïsoleerde MariaDB-socket. Geen productiedatabase is benaderd.
