# WG-006 — Expertdossier

Na expliciete bevestiging van de fictieve contactgegevens en toestemming bewaart de lokale server één versleuteld dossier met referentie, tijdstip, rapportrevisie, situatie, gestructureerde offertegegevens, beoordelingen, consentversie en opvolgstatus. Originele bestanden en volledige OCR-tekst worden niet meegestuurd.

De aanvraag gebruikt een willekeurige idempotentiesleutel. Herhaling met dezelfde inhoud geeft dezelfde ontvangst terug. Een afwijkende inhoud onder dezelfde sleutel wordt geweigerd. Na een verloren antwoord kan dezelfde aanvraag opnieuw worden geprobeerd. Een bevestigde rapportcorrectie werkt het bestaande dossier bij. Eerdere versies blijven versleuteld bewaard. Een verloren antwoord wordt uitsluitend via een sessiegebonden opzoekactie hersteld. Een mockontvangst verwijst naar de oorspronkelijke revisie. De adviseur opent via de referentie de actuele opgeslagen versie. Intrekking registreert de intrekking en verhindert verdere statuswijzigingen.

Statussen zijn Nieuw, In beoordeling, Contact gepland, Contactpoging uitgevoerd, Contact gehad, Gekwalificeerd, Niet gekwalificeerd, Afgesloten en Verkocht. Alleen toegestane overgangen worden geaccepteerd. Een analyse of aanvraag kwalificeert geen verkoopkans automatisch.

Het opvolgdoel is dezelfde lokale kloktijd op de eerstvolgende werkdag in Europe/Amsterdam. Zaterdag en zondag tellen niet mee. Feestdagen en bereikbaarheidsvensters vereisen een eigenaarbesluit. Dit is een lokaal doel, geen garantie van werkelijk telefonisch contact.

De ontvangst bevestigt duurzame lokale opslag. De mock-outboxstatus is afzonderlijk zichtbaar en bewijst geen e-mailaflevering. Er worden geen echte leads, mails of CRM-records aangemaakt.
