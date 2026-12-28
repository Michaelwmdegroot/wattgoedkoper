# WG-006 — Consent en privacy

Rapport en print zijn zonder contactgegevens beschikbaar. Advies is vrijwillig, standaard uit en vereist een afzonderlijke bevestigingsactie. Alleen de expliciet toegestane fictieve contactwaarden worden lokaal geaccepteerd. Intrekken vóór bevestiging maakt geen dossier. Rapportmail heeft een afzonderlijke toestemming en mockroute. Marketingtoestemming wordt niet afgeleid.

Documentanalyse blijft in de browser. Alleen een begrensd, gestructureerd rapport zonder bestandsnamen of volledige bronfragmenten gaat bij de bevestigde demoaanvraag naar de lokale server. De server valideert de toegestane velden en versleutelt dossierpayloads. De lokale API gebruikt bestaande sessies, CSRF-controle, payloadlimieten, rate limiting en beheerautorisatie. Dossierupdates en intrekking zijn aan de aanvragende sessie gebonden.

Deze route gebruikt geen externe analytics, OCR-diensten of productieontvangers. Browserdocumenten blijven tijdelijk in geheugen. Vernieuwen kan de analyse beëindigen. Fysieke verwijdering uit browser- of OS-geheugen wordt niet gegarandeerd.

Productie vereist afzonderlijke goedkeuring van ontvangers, verwerkingsgrondslag, teksten, bewaartermijnen, autorisaties, sleutelbeheer en operationele opvolging. Bestaande productieconsentteksten zijn ongewijzigd.

Optionele gebruiksmeting heeft een eigen standaard uitgeschakelde keuze. De server controleert toestemming per analysecode. Adviesconsent geeft geen toestemming voor analytics.
