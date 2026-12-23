# Hoe economie werkt

De basis van economie in gewone taal, toegepast op België. Statische pagina's met lokaal gehoste lettertypes (Inter en Inter Tight, SIL Open Font License), zonder externe scripts, trackers of buildstap.

| Bestand | Inhoud |
|---|---|
| `index.html` | Startpagina: kringloop, overzicht van de acht delen, rekentools en mythes |
| `basis.html`, `geld.html`, `welvaart.html`, `groei.html`, `systemen.html` (Vrije markt), `overheid.html`, `beleid.html`, `belgie.html` | De acht delen, in leesvolgorde |
| `belgie-begroting.html`, `belgie-beleid.html` | Vervolg van het deel België. Wat specifiek over België gaat, hoort op een van de drie Belgische pagina's |
| `woordenlijst.html` | Woordenlijst en bronnen |
| `css/site.css` | Alle vormgeving; de kleuren staan bovenaan |
| `js/site.js` | De rekentools en grafieken |
| `tools/` | De lokale editor en `netto-bijdrage.mjs`, dat de cijfers voor de tool "Wie draagt netto bij?" bij de OESO ophaalt (`node tools/netto-bijdrage.mjs`); de site zelf gebruikt die niet |

De kop, het menu en de voettekst staan in elke pagina apart. Pas je ze aan, doe dat dan in alle bestanden. De tekening van de kringloop staat op `index.html` en, met de uitleg erbij, op `basis.html`: pas ze op beide plaatsen aan. In het boek staat ze alleen in het hoofdstuk Basis. Oude links zoals `/#geld` stuurt `index.html` door naar de juiste pagina.

Een bron citeer je in de tekst met `<a class="bron" href="https://..." title="Naam van de bron">[bron]</a>`. Zet ze ook in de lijst in `woordenlijst.html`.

## Het boek

```powershell
node tools/boek.mjs
```

Dat maakt van de site een e-boek, `boek/hoe-economie-werkt.epub`, een pdf op 6 bij 9 inch, `boek/hoe-economie-werkt.pdf`, en een cover in `boek/cover.png`. Nodig: Node.js 22 of nieuwer en Microsoft Edge (voor Chrome: zet `BROWSER` op het pad naar `chrome.exe`). Het script opent elke pagina in een onzichtbaar browservenster, haalt de tekst eruit en maakt een afbeelding van elke rekentool en grafiek, met een link naar de tool op de site. De bronnen worden genummerde noten aan het einde van elk hoofdstuk. De map `boek/` staat in `.gitignore`, zodat het boek niet op de site komt. Voor de pdf zet het script de hoofdstukken om naar één Markdown-sjabloon (`boek/werk/boek.md`) en maakt `netpdf` (netdocs) er de pdf van. Installeer het één keer met `dotnet tool install --global Net.Code.Pdf.Cli --prerelease`.

## Teksten bewerken en opmerkingen plaatsen

```powershell
node tools/bewerk.mjs
```

Open daarna http://localhost:4321. Je ziet de echte pagina's, met onderaan een balk. Nodig: Node.js, verder niets. De editor draait alleen op je eigen computer; de gepubliceerde site blijft gewone HTML.

- **Bewerken:** klik in een tekst en typ. Ctrl+S slaat op in het HTML-bestand. Enter maakt een nieuwe alinea of een nieuw punt, Shift+Enter een nieuwe regel.
- **Blokken:** kies in de balk het blok rond de cursor en verplaats, dupliceer of verwijder het. Dat wordt meteen opgeslagen. *Terugdraaien* maakt de laatste keer opslaan ongedaan, zolang de editor draait.
- **Titels:** pas je een titel aan, dan volgen het menu, de inhoudsopgave en 'Volgend deel' vanzelf.
- **Bekijken:** schakelt het bewerken uit, zodat links en rekentools gewoon werken.
- **Opmerking:** selecteer tekst, of klik op *Opmerking* en wijs iets aan. Handig voor wat je niet zelf wilt aanpassen.

Teksten die `js/site.js` maakt, zoals de uitkomsten van de rekentools, pas je in dat bestand aan. Een opmerking erbij plaatsen kan wel.

De opmerkingen staan in `tools/opmerkingen.json`. Dat bestand staat in `.gitignore` en komt dus niet op de site.

### Opmerkingen verwerken (voor Claude)

```powershell
node tools/opmerkingen.mjs
node tools/opmerkingen.mjs antwoord <id> "Vraag of uitleg"
node tools/opmerkingen.mjs klaar <id> "Wat er veranderd is"
```

De eerste regel toont de open opmerkingen met bestand en regelnummer. Pas de bestanden aan en sluit elke opmerking af met `klaar`. Is iets onduidelijk, stel dan een vraag met `antwoord`; de opmerking blijft dan open. Een open pagina in de editor ververst vanzelf.

## Publiceren met GitHub Pages

Repository: `co-creative/hoe-economie-werkt` · domein: `www.hoe-economie-werkt.be` (staat al in `CNAME`).

```powershell
cd D:\dev\co-creative\hoe-economie-werkt
git init -b main
git add .
git commit -m "Eerste versie"
gh repo create co-creative/hoe-economie-werkt --public --source . --push
gh api -X POST repos/co-creative/hoe-economie-werkt/pages -f "source[branch]=main" -f "source[path]=/"
gh api -X PUT repos/co-creative/hoe-economie-werkt/pages -f cname=www.hoe-economie-werkt.be
```

DNS bij de registrar van hoe-economie-werkt.be:

| Naam | Type | Waarde |
|---|---|---|
| www | CNAME | co-creative.github.io |
| @ | A | 185.199.108.153 |
| @ | A | 185.199.109.153 |
| @ | A | 185.199.110.153 |
| @ | A | 185.199.111.153 |

Zodra het certificaat klaar is (enkele minuten tot een uur):

```powershell
gh api -X PUT repos/co-creative/hoe-economie-werkt/pages -F https_enforced=true
```

Verifieer het domein ook voor de organisatie (Organization settings → Pages → Add a domain). GitHub geeft dan een TXT-record om toe te voegen, zodat niemand anders het domein aan een eigen repository kan koppelen.

Wijzig je `css/site.css` of `js/site.js`, pas dan in elke pagina het nummer achter `?v=` aan. Anders tonen browsers nog even de oude, bewaarde versie.
