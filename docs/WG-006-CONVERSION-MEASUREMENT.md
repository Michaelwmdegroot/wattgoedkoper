# WG-006 — Conversiemeting

De lokale teller registreert gestarte, geslaagde, gedeeltelijke en mislukte analyses, rapportweergaven, print/PDF-acties en afzonderlijke rapportmailmockacties. Adviesaanvragen tellen pas na duurzame serveracceptatie. Kwalificatie en verkoop tellen uitsluitend bij een toegestane beheerstatusovergang. Een idempotente herhaling telt niet opnieuw.

De database bevat geaggregeerde dagtellers zonder contactgegevens of offerte-inhoud. Sessielokale actiecodes voorkomen dubbel tellen bij herweergave. Dit zijn operationele actietellers, geen unieke bezoekers of bewezen omzet. Een printactie bewijst niet dat een PDF is opgeslagen. Er worden geen productieanalytics, advertentietags of conversiedoelen gewijzigd.
