# Hoe economie werkt

De basis van economie, toegepast op België. Het boek is de hoofdzaak: het staat op [Leanpub](https://leanpub.com/hoe-economie-werkt). De site is kort: een startpagina die het boek voorstelt, een pagina met de elf rekentools, en onder de oude adressen van de hoofdstukken een doorverwijzing naar de startpagina. De pagina's gebruiken lokaal gehoste lettertypes (Inter en Inter Tight, SIL Open Font License), zonder externe scripts of trackers.

| Bestand | Inhoud |
|---|---|
| `inhoud/*.md` | De hoofdstukken van het boek, in Markdown. De volgorde en de delen staan in `BOEK` in `tools/bouw.mjs` |
| `inhoud/boek/` | Wat alleen in het boek staat: het woord vooraf en "Over dit boek" |
| `inhoud/site/index.md`, `inhoud/site/rekentools.md` | De twee pagina's van de site. Het adres van het boek op Leanpub staat één keer, als `leanpub:` bovenaan `inhoud/site/index.md` |
| `inhoud/html/` | Stukken HTML die geen Markdown kunnen zijn: de rekentools, tekeningen en extra scripts in de kop |
| `index.html`, `rekentools.html` | De site, gemaakt uit `inhoud/site/` |
| `inhoud/site/rekentool-*.md`, `rekentool-*.html` | Een pagina per rekentool: korte uitleg en de tool (`:::html bestand=html/reken-….html`). Bovenaan staan de titel (`kop`), de korte zin (`beschrijving`), het hoofdstuk van het boek en de `volgorde` in het overzicht |
| `basis.html`, `geld.html`, …, `woordenlijst.html`, `inleiding.html` | Doorverwijzingen naar de startpagina, voor oude links |
| `img/cover.png` | De cover, voor de startpagina. `tools/boek.mjs` schrijft hem opnieuw |
| `css/site.css` | Alle vormgeving; de kleuren staan bovenaan |
| `js/site.js` | De rekentools en grafieken |
| `tools/` | `bouw.mjs` (de site), `boek.mjs` (het boek), de lokale editor en `netto-bijdrage.mjs`, dat de cijfers voor de tool "Wie draagt netto bij?" bij de OESO ophaalt (`node tools/netto-bijdrage.mjs`) |

`node tools/bouw.mjs` maakt de site: `index.html`, `rekentools.html`, de pagina's van de rekentools en de doorverwijzingen. Elk bestand begint met een regel die zegt waar het vandaan komt. Pas je een `.md` aan, draai dan `node tools/bouw.mjs` en zet de `.md` en de HTML samen in Git, want ook een hoofdstuk staat op de site: zijn titel, zijn `beschrijving` en de titels van zijn secties staan op de startpagina (het blok `:::hoofdstukken`). De rekentools staan los van de hoofdstukken: op de site als pagina in `inhoud/site/`, in het boek als figuur (`:::figuur id=reken-… titel="…"`, met het bijschrift erin; de tekening staat in `tools/boek-figuren.mjs`). Pas je de uitleg aan, doe dat dan op beide plaatsen als dat nodig is. `node tools/bouw.mjs --controle` meldt een bestand dat niet meer bij de bron past. Ook het nummer achter `?v=` zet `bouw.mjs` zelf. De tekening van de kringloop staat in `inhoud/html/index-1.html` (de startpagina) en, met de uitleg erbij, in `inhoud/html/basis-1.html` (het boek): pas ze op beide plaatsen aan.

De `{{ site: … | boek: … }}`-varianten en de `:::if site`-stukken in de hoofdstukken zijn alleen nog in de editor te zien; ze mogen later weg.

## Teksten schrijven

Elke pagina is een `.md`-bestand in de Markdown van netdocs, met een paar eigen blokken. Bovenaan staan de titel, de beschrijving, het menu en "Volgend deel", als `sleutel: waarde`.

| Schrijf | Wordt |
|---|---|
| `## Titel {#id}` | Een nieuwe sectie met dat id. "In dit deel" volgt vanzelf. Met `kort="…"` staat er een kortere titel in "In dit deel", met `inhoud=nee` geen |
| `### Titel` | Een tussentitel |
| `**vet**`, `*cursief*`, `[tekst](geld.html#rente)` | Vet, cursief, een link |
| `…waard.[^ecb-doel]` en ergens op de pagina `[^ecb-doel]: [ECB: de doelstelling van 2% inflatie](https://…)` | Een bron: `[bron]` op de site, een nummer in het boek dat verwijst naar de lijst achteraan. Zet ze ook in de lijst in `inhoud/woordenlijst.md` |
| `{.lead}` op de regel boven een alinea | Een klasse voor die alinea (hier: de inleiding van een sectie) |
| `:::kader kop="Onze conclusie"` … `:::` | Een kader met een vette titel |
| `:::raster .rijen` met daarin `:::vak` … `:::` | Vakken naast elkaar |
| `:::naast` met daarin twee keer `:::div` … `:::` | Tekst en een grafiek naast elkaar |
| `:::staven` met regels `- België \| 42,1% \| 95.7 \| be` | Staafjes: naam, getal, lengte in %, en `be` (België, in kleur) of `goal` (een doel) |
| `:::cartoon id=sofa alt="…"` | Een cartoon in het boek, de tekening `inhoud/cartoons/sofa.svg`; `alt` beschrijft ze voor wie ze niet ziet. Heeft een rekentool daar ook een tekening, zoals `reken-handel.svg`, dan komt die in het boek |
| `:::figuur id=reken-lening titel="…"`, met een bijschrift, `:::` | In een hoofdstuk: de figuur in het boek, de tekening uit `tools/boek-figuren.mjs`, met de titel en het bijschrift |
| `:::html` … `:::` of `:::html bestand=html/…` | HTML zoals ze is |
| `:::if site` … `:::` en `:::if boek` … `:::` | Alleen op de site, of alleen in het boek |
| `{{ site: hieronder \| boek: verderop }}` | Een stukje tekst dat verschilt tussen de site en het boek |

Blokken sluit je met `:::` op een eigen regel; ze mogen in elkaar staan. Laat een witregel tussen twee alinea's.

## Het boek

```powershell
node tools/boek.mjs
```

Dat maakt uit `inhoud/*.md` een e-boek, `boek/hoe-economie-werkt.epub`, een pdf op 6 bij 9 inch, `boek/hoe-economie-werkt.pdf`, het gratis voorbeeld `boek/voorbeeld.pdf` (het woord vooraf, Over dit boek, de inleiding en Basis) en de cover: `boek/cover.png` (1800 bij 2700, in de epub en als eerste blad van de pdf), `boek/leanpub-cover.png` (2100 bij 3000, de maat die Leanpub vraagt voor 7 bij 10 inch) en `img/cover.png` (voor de site). Het ontwerp staat in `maakCover` in `tools/boek.mjs`; de tekening is de kringloop uit `inhoud/html/index-1.html`. Nodig: Node.js 22 of nieuwer en Microsoft Edge (voor Chrome: zet `BROWSER` op het pad naar `chrome.exe`). Het script bouwt elke pagina met de tekst voor het boek (`:::if boek`, `{{ site: … | boek: … }}` en de bijschriften van de rekentools), opent ze in een onzichtbaar browservenster, haalt de tekst eruit en maakt een afbeelding van elke grafiek. Elke rekentool en elke staafgrafiek krijgt een eigen tekening als SVG (`tools/boek-figuren.mjs`), die in de epub rechtstreeks in de tekst staat. `tools/met-de-hand.mjs` hertekent elke figuur met wiebelige lijnen en handschrift (Patrick Hand, `tools/fonts/`), zonder de cijfers te verschuiven. In de pdf komt dezelfde SVG, als vectortekening met echte tekst; daarvoor is `netpdf` 0.1.0-preview.10 of nieuwer nodig (`dotnet tool update -g Net.Code.Pdf.Cli --prerelease`). Met een oudere versie, of voor een tekening met een teken dat niet in Inter staat (zoals ≈), maakt de browser er een PNG van. `node tools/boek.mjs geld` maakt alleen dat hoofdstuk, om snel na te kijken; `node tools/boek.mjs --pdf` maakt alleen de pdf opnieuw, uit `boek/werk/boek.md` van de vorige build. De bronnen komen in één genummerde lijst achteraan; een bron die meermaals dient, houdt haar nummer. De map `boek/` staat in `.gitignore`, zodat het boek niet op de site komt. Voor de pdf zet het script de hoofdstukken om naar één Markdown-sjabloon (`boek/werk/boek.md`) en maakt `netpdf` (netdocs) er de pdf van. Installeer het één keer met `dotnet tool install --global Net.Code.Pdf.Cli --prerelease`.

De opmaak van de pdf gebeurt in twee stappen. Eerst zet `tools/afbreken.mjs` zachte koppeltekens in de tekst, met de Nederlandse afbreekpatronen van TeX (`tools/afbreken-nl.txt`, MIT-licentie). Daarna leest `tools/boek-paginas.mjs` het verslag dat `netpdf` over de pagina's maakt, en past het de pagina-indeling aan tot die klopt: een figuur blijft bij haar bijschrift, een kort vak blijft heel, een titel staat niet alleen onderaan, en losse regels worden vermeden. Het resultaat staat in `boek/werk/boek.druk.md`; `boek/werk/boek.md` blijft de bron voor `--pdf`. Na een aanpassing van de tekst hoef je dus zelf geen pagina-einden te zetten.

### Een nieuwe versie op Leanpub

Leanpub krijgt de bestanden die wij maken ("Bring Your Own Book"); dat gebeurt met de hand.

1. `node tools/boek.mjs`.
2. Op Leanpub, bij het boek: upload `boek/hoe-economie-werkt.pdf` en `boek/hoe-economie-werkt.epub` als het boek, `boek/voorbeeld.pdf` als het gratis voorbeeld en `boek/leanpub-cover.png` als de cover voor de website van Leanpub. De cover die lezers in hun e-reader zien, zit al in de epub en de pdf.
3. Publiceer de nieuwe versie op Leanpub. Is de cover veranderd, zet dan ook `img/cover.png` in Git.

## Teksten bewerken en opmerkingen plaatsen

```powershell
node tools/bewerk.mjs
```

Open daarna http://localhost:4321. Je ziet de twee pagina's van de site, en onder de oude adressen (zoals `/geld.html`) elk hoofdstuk zoals het in het boek staat, met onderaan een balk. Nodig: Node.js, verder niets. De editor draait alleen op je eigen computer; de gepubliceerde site blijft gewone HTML.

- **Bewerken:** klik in een tekst en typ. Ctrl+S slaat op in het `.md`-bestand en bouwt de site opnieuw. Enter maakt een nieuwe alinea of een nieuw punt, Shift+Enter een nieuwe regel.
- **Blokken:** kies in de balk het blok rond de cursor en verplaats, dupliceer of verwijder het. Dat wordt meteen opgeslagen. *Terugdraaien* maakt de laatste keer opslaan ongedaan, zolang de editor draait.
- **Titels:** pas je een titel aan, dan volgen het menu, de inhoudsopgave en 'Volgend deel' vanzelf.
- **Bekijken:** schakelt het bewerken uit, zodat links en rekentools gewoon werken.
- **Opmerking:** selecteer tekst, of klik op *Opmerking* en wijs iets aan. Handig voor wat je niet zelf wilt aanpassen.

Teksten die `js/site.js` maakt, zoals de uitkomsten van de rekentools, pas je in dat bestand aan. De rekentools zelf staan in `inhoud/html/`. Tekst die verschilt tussen site en boek (`{{ … }}` of `:::if`) pas je in de `.md` aan. Een opmerking erbij plaatsen kan overal.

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

Wijzig je `css/site.css` of `js/site.js`, draai dan `node tools/bouw.mjs`: dat zet een nieuw nummer achter `?v=`, zodat browsers niet de oude, bewaarde versie tonen.
