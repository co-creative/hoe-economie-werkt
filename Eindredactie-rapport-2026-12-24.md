# Eindredactie: rapport van alle wijzigingen

24 december 2026. Vertrekpunt: commit `d35b72e` op main. Eindpunt: commit `da7ce59` op main (13 commits, 20 bestanden, 109 regels erbij en 205 eraf). Er is niets gepusht: main staat 14 commits voor op `origin/main`.

De wijzigingen komen uit twee bronnen:

- de branch `eindredactie-claude`, die de acht aanbevelingen uit `Leesrapport-tweede-lezing-2026-12-24.md` uitvoert;
- de branch `redactie/codex` (commit `1c76fe1`), waaruit een beperkt deel met de hand is overgenomen.

De branch van Codex is niet als geheel gemerged. Waarom niet, staat in deel 2.

Controles op het eindresultaat: `node tools/bouw.mjs --controle` slaagt, elke voetnoot heeft een definitie, elke interne link verwijst naar een bestaand anker, en `node tools/boek.mjs` bouwt de epub, de pdf en het voorbeeld.

## 1. De acht aanbevelingen

### 1.1 Alternatieven en "Onze mening" voluit (`belgie-beleid.md`)

De zeven alternatieven hebben een onderwerp gekregen ("De overheid kan …", "Werkgevers en vakbonden kunnen …"). Zes ervan kregen een nadeel; dienstencheques had er al een.

| Maatregel | Nieuw nadeel |
|---|---|
| Woonbonus | "Dichter bouwen stuit wel vaak op verzet van wie er al woont, en lagere registratierechten kosten de gewesten inkomsten." |
| Brugpensioen | "Daar staat tegenover dat lagere lasten de overheid inkomsten kosten, en dat er in een kleine onderneming niet altijd lichter werk is. Wie minder uren werkt, levert bovendien meestal loon in." |
| Anciënniteit | "Wie vandaag begint, krijgt later dan minder automatische verhogingen dan zijn oudere collega's kregen, en het duurt lang voor de verandering bij iedereen doorwerkt." |
| Bedrijfswagen | "Wie nu een bedrijfswagen heeft, verliest wel een deel van zijn nettoloon als de lagere lasten dat niet goedmaken." |
| Zonnepanelen | "Een prijs op CO₂ maakt de stroom wel duurder voor iedereen, en aan een premie uit de begroting betaalt ook de huurder mee die op zijn dak geen panelen mag leggen." |
| Ontslagbescherming | "Die uitkering en die begeleiding kosten veel geld, en wie nu een vaste job heeft, verliest een deel van zijn zekerheid." |

De vier blokken "Onze mening" beginnen met "We zouden …" en eindigen met wat het kost:

| Thema | Nieuw slot |
|---|---|
| Werk | "Het nadeel is dat lagere lasten de overheid inkomsten kosten, en dat een werkgever die het risico van ziekte zelf draagt, voorzichtiger kan worden om iemand met een zwakke gezondheid aan te werven." |
| Pensioenen | "Elke generatie moet dan wel langer werken dan de vorige. Bovendien moet iemand beoordelen wie echt niet langer kan, en dat geeft discussie." |
| Belastingen | "Dat is moeilijk, omdat elke aftrekpost en elke subsidie een groep heeft die er vandaag op rekent. Belastingen op consumptie wegen bovendien zwaarder op wie weinig verdient." Dit vervangt "Zo dalen de lasten op werk zonder dat het tekort groeit of kapitaal wegtrekt." |
| Zorg | "Het nadeel is dat resultaat en kwaliteit moeilijker te meten zijn dan prestaties, dat een ziekenhuis met minder zieke patiënten makkelijker goede cijfers haalt, en dat artsen en ziekenhuizen die vandaag per prestatie betaald worden, inkomsten verliezen." |

"Sommigen zeggen" en "Anderen zeggen" staan in volledige zinnen, zonder nieuwe inhoud. De zin "Je mag er gerust anders over denken" is vervangen door "Bij onze mening staat ook wat ze kost en wie erbij verliest."

### 1.2 Migratie (`belgie.md`)

De kop "Waar de meningen verschillen" heet nu "Wat daaruit volgt". De alinea met twee kampen is vervangen door wat uit de opgesomde oorzaken volgt:

> Elke oorzaak vraagt een eigen antwoord: snellere taaltrajecten, een vlottere erkenning van buitenlandse diploma's, discriminatie bij aanwerving aanpakken, en ervoor zorgen dat werken meer oplevert dan een uitkering. Die maatregelen sluiten elkaar niet uit, en ze helpen wie al in België woont. Daarnaast kan België gericht mensen aantrekken voor beroepen met tekorten, want wie komt om te werken, heeft meestal meteen een job. Of de voorwaarden voor gezinshereniging en asiel strenger moeten, volgt niet uit deze cijfers alleen, omdat daar ook andere overwegingen spelen dan werk.

### 1.3 Meningen zonder naam

| Plaats | Was | Is nu |
|---|---|---|
| `welvaart.md`, handelsoorlogen | "Economen zijn bijna unaniem tegen handelsoorlogen" zonder bron | Dezelfde zin, gevolgd door: "Toen de universiteit van Chicago in 2018 aan een panel van vooraanstaande economen vroeg of nieuwe Amerikaanse heffingen op staal en aluminium de Amerikanen welvarender zouden maken, antwoordde geen enkele van hen ja: 40 van de 43 waren het oneens, en de drie anderen antwoordden niet." |
| `groei.md`, conclusie ontgroei | "De meeste economen kiezen daarom voor een hogere prijs op vervuiling …" | "Economen staan breed achter zo'n prijs: een Amerikaanse oproep voor een belasting op CO2, in 2019 gelanceerd door onder meer 27 Nobelprijswinnaars, kreeg de handtekening van meer dan 3.500 economen. Volgens die oproep is een belasting op CO2 de goedkoopste manier om de uitstoot snel genoeg te verlagen, en gaat de opbrengst best in gelijke bedragen terug naar de burgers." |
| `welvaart.md`, kader bij bedrijven | "De meeste economen zien markt en overheid daarom als partners." | "Markt en overheid hebben elkaar dus nodig." (het boek zegt het zelf) |
| `welvaart.md`, gelijke kansen | "De meeste economen pleiten eerder voor gelijke kansen …" | "Dit boek vertrekt van gelijke kansen …", met verwijzing naar de principes |
| `belgie-begroting.md` | "volgens veel economen" | "In België houden de hoge lasten op werk net mensen aan de kant." Het woord "hoge" is nieuw. |

De laatste drie beweringen zijn van "economen" naar het boek zelf verhuisd. Dat is een inhoudelijke keuze die de auteur moet dragen.

### 1.4 Herhalingen tussen hoofdstukken

- `belgie-begroting.md`: "Op die schuld betaal je rente, en dat geld kan niet meer naar scholen of zorg" is vervangen door een verwijzing naar Overheid.
- `belgie-begroting.md`: "Wie moet besparen, schrapt vaak eerst de investeringen …" is vervangen door een verwijzing naar Investeren of consumeren.
- `beleid.md`: de alinea over zure regen is één zin geworden met verwijzing naar Groei. Het cijfer (ongeveer 80% sinds 1990) staat er nog.
- `overheid.md`: "wat de ene uitgeeft, is het inkomen van de andere" verwijst nu naar de kringloop.
- Bewust niet gedaan: de zin over het Amerikaanse tarief van 15% in `belgie.md` blijft, omdat hij de Belgische cijfers inleidt. De slotalinea van Vrije markt behoudt haar eerste zin.

### 1.5 "Vanzelf" en "echt"

| Plaats | Was | Is nu |
|---|---|---|
| `welvaart.md` | "verdwijnen slechte ideeën eigenlijk vanzelf" | "kunnen goede ideeën groot worden, en verdwijnen slechte ideeën weer" |
| `basis.md` | "gaat vanzelf zuiniger om" | "gaat daardoor zuiniger om" |
| `groei.md` | "dan krimpt vanzelf wat vervuilt" | "dan krimpt wat vervuilt" |
| `belgie-beleid.md` | "maakt zonnepanelen vanzelf aantrekkelijker" | "maakt zonnepanelen aantrekkelijker zonder subsidie" |
| `beleid.md` | "Het echte probleem is" | "Het probleem is" |
| `systemen.md` | "De echte verschillen gaan over" | "De verschillen gaan vandaag over" |
| `systemen.md` | kop "Het echte debat" | kop "Waar het debat vandaag over gaat" |

### 1.6 Negende principe (`inleiding.md`)

"Acht principes" is "Negen principes" geworden. Nieuw principe: "**Dezelfde regels voor iedereen**: wie in dezelfde situatie zit, wordt op dezelfde manier behandeld, bij belastingen en bij steun." Het verwijst naar `beleid.html#wonen`.

Bij "Macht is niet te koop" is de zin zonder werkwoord ("Eén stem per persoon, niet per euro.") vervangen door "Iedereen heeft één stem, hoe groot zijn vermogen ook is."

### 1.7 Wie is "wij" (`inleiding.md`)

> **Wie is "wij"?** Dit boek heeft één auteur, Jeroen Haegebaert. Ik vind dat iedereen de basis van economie moet kunnen begrijpen. Ik schrijf "we", en vaak bedoel ik daar ook jou als lezer mee. Waar "Onze mening" of "Onze conclusie" staat, is het mijn eigen oordeel, en dat staat er dan bij. Je mag het er vanzelfsprekend altijd mee oneens zijn.

Dit is de enige plaats buiten het woord vooraf waar "ik" staat.

### 1.8 Kaartjes

Acht groepen (31 kaartjes) zijn doorlopende tekst geworden. De zinnen zijn die van de kaartjes; de titel van elk kaartje is een verbindende openingszin geworden.

| Hoofdstuk | Kaartjes voor | Kaartjes na | Samengevoegd |
|---|---|---|---|
| Overheid | 29 | 18 | Overheidsbedrijven, Tekort en schuld, Wat je eraan kunt doen (recessie) |
| Welvaart | 19 | 7 | Bedrijven als motor, Werk en lonen, Is ongelijk vermogen een probleem |
| Vrije markt | 21 | 13 | Het recept van het communisme, De scheidsrechter |

"Vier taken van de overheid" en de drie kenmerken van een vrije markt zijn opsommingen en bleven kaartjes. Bedrijven als motor, Werk en lonen en Wat je eraan kunt doen zijn grensgevallen die tekst zijn geworden.

## 2. De branch van Codex

### 2.1 Oordeel

Codex heeft het boek herschreven in plaats van geredigeerd: 24 bestanden, 382 regels erbij en 581 eraf, in één commit. De herschrijving is niet overgenomen, om vier redenen.

1. **De stem verandert.** "Wij" wordt overal "ik", terwijl de beslissing was dat "wij" blijft. Het blokje "Wie is wij?" verdwijnt.
2. **De zinnen zijn niet meer die van de auteur.** Bijna elke alinea opent nu met een vraag of een verzonnen voorbeeld (het huis aan de rivier, de dakwerkers, de bus naar het dorp, de schoenwinkel in Gent). De zinnen zijn kort en los van elkaar, en "Als …, dan" is "Als …," zonder "dan" geworden. Dat is het omgekeerde van de schrijfstijl die vastligt.
3. **Oordelen zijn afgezwakt of weg.** Enkele voorbeelden:
   - "Ontgroei is geen serieuze piste" is vervangen door een voorbeeld met twee cementfabrieken.
   - Bij de donut is "het blijft een vaag concept dat weinig houvast biedt" vervangen door "Ik begrijp de aantrekkingskracht van de donut."
   - "Dat centrale planning als systeem faalde, aanvaarden ze van links tot rechts" is geschrapt.
   - "Onze conclusie" bij sociale woningbouw en bij de vermogensbelasting heet nu "Wat ik eerst zou doen" en "Mijn afweging".
   - Bij de mythes is "Gerichte steun werkt meestal beter dan de prijs vastzetten" weg.
   Dat botst met de afspraak dat slechte ideeën slecht mogen heten.
4. **De structuur verdwijnt.** De toets aan de principes bij sociale woningbouw en bij de vermogensbelasting is opgelost in vragen. De vier thema's met "Sommigen zeggen / Anderen zeggen / Onze mening" zijn doorlopende tekst geworden, met een zelfgekozen rekenvoorbeeld (een miljard, 600 miljoen, 400 miljoen) dat geen bron heeft. Het principe "Dezelfde regels voor iedereen" is in "Gelijke kansen" geschoven, terwijl de beslissing een negende principe was. In `boek/over.md` is de alinea "Dit is geen handboek, en het claimt geen academische volledigheid" geschrapt.

Wat Codex wel beter deed dan de eerste versie van deze eindredactie: het zocht primaire bronnen, het noemde onderzoekers bij naam, het corrigeerde een aantal onnauwkeurigheden, en sommige van zijn nadelen zijn concreter.

### 2.2 Overgenomen uit Codex

Alles is met de hand overgenomen en in de bestaande zinnen ingepast. De bronnen zijn eerst opgevraagd en nagelezen.

**Bronnen (nagekeken)**

| Bron | Waar | Wat ze onderbouwt |
|---|---|---|
| Universiteit van Chicago, Clark Center: Steel and Aluminum Tariffs (2018) | `welvaart.md` | De bevraging zelf: 28 sterk oneens, 12 oneens, 3 zonder antwoord. Vervangt het artikel van Chicago Booth Review. |
| Climate Leadership Council: Economists' Statement on Carbon Dividends (2019) | `groei.md` | De tekst van de oproep, naast het artikel van de Richmond Fed waaruit de aantallen komen. |
| Vlaamse overheid: tarieven dienstencheques vanaf 2027 | `belgie-beleid.md` | 12 euro voor de eerste 175 cheques, 13 euro voor de volgende 125. |
| Rijksoverheid: loondoorbetaling bij ziekte; regels bij ziekte | `belgie-beleid.md` | Twee jaar loondoorbetaling en gedeelde verantwoordelijkheid voor re-integratie (Wet verbetering poortwachter). |
| Deense overheid: The Danish labour market | `belgie-beleid.md` | Ontslaan is eenvoudig, begeleiding en opleiding, uitkering voor wie lid is van een werkloosheidskas. |

**Namen in plaats van naamloze onderzoekers**

- `groei.md`: "Twee milieueconomen" is "De milieueconomen Savin en van den Bergh" geworden; "Vier onderzoekers" is "MacKay, Cramton, Ockenfels en Stoft".
- `beleid.md`: "In een Amerikaanse studie van Sinai en Waldfogel …".
- `belgie-beleid.md`: "de bevoegde minister" is "minister Demir".
- `belgie.md`: "het bekendste scenario" is "het scenario van het Internationaal Energieagentschap".

**Feitelijke preciseringen**

| Plaats | Was | Is nu |
|---|---|---|
| `geld.md`, `rekentool-lening.md` | "ongeveer 80% van al het geld … Munten en biljetten zijn maar een paar procent" | "in het Verenigd Koninkrijk ongeveer 80% … maar ongeveer 3%" |
| `geld.md` | "De ECB mikt op ongeveer 2% inflatie per jaar." | "De ECB mikt op 2% inflatie per jaar op middellange termijn." |
| `overheid.md`, `rekentool-vermogen.md` | "een meerwaardebelasting van 10%" | "een meerwaardebelasting op financiële activa, zoals aandelen, met een standaardtarief van 10%" |
| `overheid.md`, Noorwegen | "Sommige studies vinden dat het vertrek toch beperkt bleef" | "Volgens cijfers die de krant Ara aanhaalt, bleef het vertrek toch beperkt" (de bron is een krant) |
| `systemen.md`, Standard Oil | "al gezakt tot ongeveer 64%" | "al gezakt van ongeveer 90% tot ongeveer 64%" |
| `belgie-beleid.md`, Denemarken | "krijgt een goede uitkering" | "krijgt … en, als hij zich verzekerd heeft, een goede uitkering" |
| `belgie-beleid.md`, Nederland | "moet hij actief werken aan re-integratie" | "moet hij samen met de werknemer werken aan re-integratie" |
| `beleid.md`, `belgie-beleid.md` | "Werken moet lonen" | "Werken en risico nemen moet lonen", zoals het principe in de inleiding heet |
| `woordenlijst.md`, sneeuwbaleffect | "De schuld groeit vanzelf omdat de rente hoger ligt dan de groei van de economie." | "De schuld groeit door de rente op eerder geleend geld. Als de rente hoger is dan de groei van de economie, dan kan de schuld ook als deel van het bbp blijven stijgen." |
| `rekentool-netto.md` | "geschat.Zet" | "geschat. Zet" |

**Aanvullingen**

- **Wie wint er bij handel** (`basis.md`, `rekentool-handel.md`). Na het rekenvoorbeeld met Portugal en Engeland staat nu hoe de winst verdeeld wordt: 3 miljoen flessen wijn tegen 2 miljoen meter stof, dus anderhalve fles per meter. Portugal houdt een half miljoen meter stof meer over, Engeland een miljoen flessen wijn. De cijfers zijn nagerekend met die van de rekentool.
- **Indexering** (`belgie.md`). Bij de tussenvormen staat een rekenvoorbeeld: bij 2% krijgt een loon van 2.500 euro er 50 euro bij en een loon van 5.000 euro 100 euro; met 75 euro voor allebei betaalt de werkgever evenveel, maar stijgt het ene loon met 3% en het andere met 1,5%. Ook nieuw: zonder energieprijzen in de index draagt de werknemer een groter deel van een energiecrisis.
- **Sociale woningbouw** (`beleid.md`): "zodat er per drie nieuwe woningen maar één bijkwam".
- **Nadelen** (`belgie-beleid.md`): de kleine onderneming zonder lichter werk en het loonverlies bij deeltijds werken (brugpensioen), de huurder die meebetaalt aan de premie (zonnepanelen), en het ziekenhuis met minder zieke patiënten dat makkelijker goede cijfers haalt (zorg).

### 2.3 Niet overgenomen uit Codex

- **De herschrijving zelf**, in alle hoofdstukken, om de redenen in 2.1.
- **Twee bronnen die niet na te kijken waren**: het akkoord van het Deense parlement uit 2006 (`ft.dk`) en "Tax Policy Reform and Economic Growth" van de OESO (2010). Beide sites weigeren automatische toegang. De beweringen waar ze bij horen ("Denemarken koppelt de pensioenleeftijd al sinds 2006 aan de levensverwachting" en "Volgens de OESO …") staan dus nog zonder voetnoot in `belgie-beleid.md`. Wie de pagina's zelf opent en ze bevestigt, kan ze toevoegen.
- **Twee preciseringen zonder bron**: "Vóór de oorlog lag de industriële productiviteit in het oosten nog vrij dicht bij die van het westen … In 1987" (Oost-Duitsland) en "een van de zwaarste hongersnoden" in plaats van "de dodelijkste" (Grote Sprong Voorwaarts). De eerste kan kloppen maar is niet nagekeken; de tweede zwakt een bewering af die standhoudt.
- **Beschrijvingen als vragen** in de koppen van de hoofdstukken en op `index.html`.
- **De kaartjes in `belgie.md`** (kartel, banken, kinderarbeid) die Codex tot tekst maakte. Dat hoofdstuk viel buiten de beslissing over de kaartjes.
- **De opsplitsing van de kleine lettertjes** bij de nettobijdrage. Dat is opmaak, geen redactie.

## 3. Wat nog openstaat

1. Drie beweringen draagt het boek nu zelf in plaats van "economen" (1.3). Kijk of je daarachter staat.
2. Twee beweringen in `belgie-beleid.md` wachten op een bron (2.3).
3. "In werkelijkheid" in `beleid.md` ("Markt of overheid?") staat er nog.
4. De paren "Critici … Voorstanders …" in `overheid.md`, `systemen.md`, `groei.md`, `basis.md` en `belgie.md` zijn gebleven, omdat ze daar een bestaand meningsverschil weergeven en geen conclusie dragen.
5. Drie groepen kaartjes zijn grensgevallen (1.8).
6. Main is niet gepusht. De branches `eindredactie-claude` en `redactie/codex` en de worktree van Codex bestaan nog.

## 4. Commits

```
da7ce59 Uit de redactie van Codex overgenomen: bronnen, preciseringen en drie aanvullingen
4653019 Nalezing: nadelen niet telkens met dezelfde aanloop, twee opsommingen terug als kaartjes, naden in de samengevoegde tekst
8bfe147 Nalezing: slotalinea van Vrije markt behoudt haar eerste zin
dcb2db0 Nalezing: jaartal en bronverwijzing terug op hun plaats, slagzin bij 'Macht is niet te koop' voluit
df4ad39 Overheid, Welvaart en Vrije markt: kaartjes die samen één redenering zijn, staan nu als doorlopende tekst
96daab1 Inleiding: wie 'wij' is, korter
d03f697 Inleiding: wie 'wij' is
5256860 Negende principe: dezelfde regels voor iedereen
3a84229 'Vanzelf' en 'echt' weg waar ze meer beloven dan de uitleg
fb6dceb Herhalingen tussen hoofdstukken: de verwijzing volstaat waar de alinea zonder de herhaalde zin blijft staan
c4b2d64 Meningen zonder naam: een bron waar een meerderheid van economen een conclusie draagt
fe85cd7 Migratie: wat uit de oorzaken volgt, in plaats van twee kampen
47f194a België, beleid en keuzes: alternatieven en meningen voluit, elk met het nadeel
```
