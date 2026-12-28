# Data governance

Concepten worden append-only toegevoegd. Beoordelaars leggen besluiten met identiteit, datum en reden vast. Een release vereist goedgekeurde identiteit, feiten, aliassen en prijswaarnemingen, met bronreferenties en checksum. Een conflict of onbekende waarde wordt niet automatisch een positief feit.

De lokale rolpolicy onderscheidt reader, reviewer en admin. De bestaande authenticatie levert de sessie en CSRF-controle. De lokale reviewconfiguratie wijst uitsluitend de demo-admin toe. Een toekomstige productie-account/rollenadministratie vereist afzonderlijke toestemming. Vierogencontrole is nog niet afgedwongen.

De reviewserver is loopback-only en noindex. De bestaande privacy-, lead-, mail- en SEO-configuratie blijft ongewijzigd. Externe prijsrechten en actuele bronvalidatie blijven OPEN. Geen ruwe offertes, persoonsgegevens, interne kosten of marges in snapshots.
