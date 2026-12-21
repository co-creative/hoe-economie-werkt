# Hoe economie werkt

De basis van economie in gewone taal, toegepast op België. Eén statische pagina (`index.html`) met lokaal gehoste lettertypes (Inter en Inter Tight, SIL Open Font License), zonder externe scripts of trackers.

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
