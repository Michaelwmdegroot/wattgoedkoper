# WG-007 — privacy en beveiliging

- Lokale documentanalyse gebruikt bestandssignaturen, formaat-, pagina-, grootte-, pixel- en tijdslimieten. Geen upload van originele documenten, geen externe OCR, geen lokale browseropslag of serviceworker voor documenten. Tijdelijke analyse wordt bij reset en uiterlijk na 24 uur gewist waar de applicatie daarover controle heeft.
- Een adviesaanvraag vereist een expliciete bevestiging, naam en telefoon. E-mail is vrijwillig. De bestaande consenttekst wordt niet gewijzigd. De eigenaar moet de toepassing op deze nieuwe route afzonderlijk goedkeuren.
- Alleen een gevalideerd gestructureerd rapport wordt versleuteld opgeslagen. Een serverbevestiging volgt na commit. Sessiecookies zijn HttpOnly/SameSite Strict, Secure bij HTTPS. API vereist dezelfde origin en CSRF-token, begrenst payloads en gebruikt bestaande rate limiting. Rapportinhoud wordt als tekst geescaped.
- Beheer gebruikt bestaande autorisatie. Dossierbezit voor herstel, wijziging en intrekking is sessiegebonden. Een nieuwe analyse houdt uitsluitend eerdere referenties in het geheugen voor eventuele intrekking.
- Outbox gebruikt de bestaande infrastructuur. Intrekking blokkeert open aflevering. Bij een al gestarte externe SMTP-overdracht is er een onvermijdelijke race. Behandel een onzekere aflevering via het bestaande handmatige incidentproces.
- Analytics staat standaard uit, wordt afzonderlijk geautoriseerd en telt alleen toegestane gebeurtenissen. Geen documenttekst, contactgegevens of dossierinhoud in analytics. Een adviesacceptatie wordt pas na commit geteld.
- Bewaartermijnen en verwijdering van geaccepteerde dossiers volgen het bestaande beleid. Bevestig vóór productie of dit beleid ook rapportrevisies dekt. Er is geen nieuwe termijn aangenomen. Fysieke verwijdering uit mail, CRM of backups vereist afzonderlijke processen.

**Eigenaarbesluit nodig:** toepasselijkheid van bestaande toestemmings- en privacyteksten, toegestane bewaartermijn, rechten van adviseurs, en afzonderlijk afleverprotocol. Publiceer voorgestelde teksten pas na goedkeuring.
