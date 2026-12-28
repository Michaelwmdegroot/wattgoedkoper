# WG-007 — releaseprofielen

Eén artefact en één applicatie. Standaard `second-opinion`.

| Profiel | Gedrag | Activering |
|---|---|---|
| Offer Second Opinion | Lokale extractie, technische controle, onderlinge vergelijking, rapport en vrijwillig advies wanneer toegestaan | Standaard, zonder marktclaims |
| Full Intelligence | Daarbovenop vrijgegeven catalogus en maximaal drie aantoonbaar vergelijkbare aanbiedingen | Uitsluitend `offer_profile=full-intelligence`, expliciet `offer_g2_approved=true`, gepind privaat manifest en actuele actieve database-release |

De server controleert de actieve release opnieuw via de bestaande ReleasePolicy, inclusief ingetrokken bewijzen. Bij ontbrekende of afwijkende gegevens volgt Second Opinion. Een bevestigde productkeuze en passende prijs-/scope-/garantiegegevens zijn noodzakelijk voor een alternatief. Een prijswaarneming met andere basis blijft onvergelijkbaar. De referentietijd wordt per analyse vastgezet. Positieve claims worden bij dossieropslag opnieuw getoetst aan actuele bewijzen. De eigenaar kiest het profiel en geeft G2 afzonderlijk vrij.

Advies vereist afzonderlijk `offer_advice_approved_version` gelijk aan de bestaande consentversie, na beoordeling van de toepasselijkheid van die tekst voor offerteadvies. Zonder die beslissing is advies uitgeschakeld. Analytics vereist afzonderlijk `offer_analytics_approved=true` en een expliciete keuze in de sessie. Geen externe tracker.
