# WG-006 — Conversiemeting

Na afzonderlijke opt-in voor de analysestart registreert de lokale teller gestarte, geslaagde, gedeeltelijke en mislukte analyses, rapportweergaven, print/PDF-acties en geaccepteerde rapportmailmocks. Adviesaanvragen tellen pas na duurzame serveracceptatie. Kwalificatie en verkoop tellen uitsluitend bij een toegestane beheerstatusovergang. Een idempotente herhaling telt niet opnieuw.

De database bevat geaggregeerde dagtellers zonder contactgegevens of offerte-inhoud. Een onafhankelijke analysecode en sessietoestemming voorkomen dubbel tellen bij herweergave. De server weigert een tweede afwijkende uitkomst. Operationele advies-, kwalificatie- en verkoopcijfers komen uit dossierhistorie en vereisen geen analytische toestemming. Dit zijn operationele actietellers, geen unieke bezoekers of bewezen omzet. Een printactie bewijst niet dat een PDF is opgeslagen. Er worden geen productieanalytics, advertentietags of conversiedoelen gewijzigd.
