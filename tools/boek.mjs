// Maakt van de site een e-boek: boek/hoe-economie-werkt.epub, met een cover in boek/cover.png.
// Gebruik: node tools/boek.mjs
// Nodig: Node.js 22 of nieuwer en Microsoft Edge (of Chrome: zet dan BROWSER=pad/naar/chrome.exe).
// Het script opent elke pagina in een onzichtbaar browservenster, haalt de tekst eruit, maakt een
// afbeelding van elke rekentool en grafiek, en zet alles samen in een epub. De site zelf verandert niet.
// De pdf volgt later met netdocs (zie https://github.com/co-creative/netdocs/issues/3).

import { createServer } from 'node:http';
import { readFile, readdir, mkdir, rm, writeFile } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { deflateRawSync, crc32 } from 'node:zlib';
import { TEKENINGEN, staven, verdeling } from './boek-figuren.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BOEK = join(ROOT, 'boek');
const WERK = join(BOEK, 'werk');            // tussenbestanden: afbeeldingen en de pagina voor de cover
const BEELD = join(WERK, 'images');
const SITE = 'https://www.hoe-economie-werkt.be/';
const TITEL = 'Hoe economie werkt';
const ONDERTITEL = 'De basis van economie in gewone taal, toegepast op België';
const BROWSER = process.env.BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

// leesvolgorde: [pagina, deel waarmee ze begint]
const PAGINAS = [['index'], ['basis', 'Hoe economie werkt'], ['geld'], ['welvaart'], ['groei'], ['systemen'], ['overheid'], ['beleid'],
  ['belgie', 'België'], ['belgie-begroting'], ['belgie-beleid'], ['woordenlijst', 'Bijlage']];

// 1. de site lokaal serveren
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = createServer(async (req, res) => {
  const pad = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
  let inhoud;
  try { inhoud = await readFile(join(ROOT, pad)); } catch { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(pad)] || 'application/octet-stream' }); res.end(inhoud);
}).listen(0);
const BASIS = `http://127.0.0.1:${server.address().port}/`;

// 2. een onzichtbare browser starten en besturen via het DevTools-protocol
const profiel = join(tmpdir(), 'boek-browser-' + process.pid);
const browser = spawn(BROWSER, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profiel}`, '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsAdres = await new Promise((ok, nok) => {
  let buf = '';
  browser.stderr.on('data', d => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) ok(m[1]); });
  browser.on('exit', c => nok(new Error('browser gestopt: ' + c)));
});
const ws = new WebSocket(wsAdres);
await new Promise(ok => ws.addEventListener('open', ok));
let volg = 0; const wacht = new Map(), luister = [];
ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id && wacht.has(m.id)) { const [ok, nok] = wacht.get(m.id); wacht.delete(m.id); m.error ? nok(new Error(m.error.message)) : ok(m.result); }
  else luister.forEach(f => f(m));
});
const cdp = (method, params = {}, sessionId) => new Promise((ok, nok) => { const id = ++volg; wacht.set(id, [ok, nok]); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
const pagina = (m, p) => cdp(m, p, sessionId);
await pagina('Page.enable');
const venster = (width, height) => pagina('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false });
const geladen = () => new Promise(ok => { const f = m => { if (m.method === 'Page.loadEventFired' && m.sessionId === sessionId) { luister.splice(luister.indexOf(f), 1); ok(); } }; luister.push(f); });
const open = async url => { const klaar = geladen(); await pagina('Page.navigate', { url }); await klaar; };
const evalueer = async expr => { const r = await pagina('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };

// De rekentools staan in het boek als één tekening die het idee uitlegt (zie boek-figuren.mjs),
// met een bijschrift dat zegt wat je ziet, en een link naar de tool op de site.
const TOOLS = {
  'reken-ruil': { titel: 'Waarom drijven landen handel?', bijschrift: 'Zonder handel maakt elk land alles zelf en besteedt het de helft van zijn werk aan wijn en de helft aan stof. Samen hebben ze dan 7 miljoen flessen wijn en 4,5 miljoen meter stof. Als Portugal zich vooral op wijn toelegt en Engeland helemaal op stof, en ze daarna ruilen, dan hebben ze met hetzelfde werk 8 miljoen flessen en 5 miljoen meter.' },
  'reken-prijs': { titel: 'Wat doet een maximumprijs?', bijschrift: 'Zonder ingreep ligt de prijs op € 50, waar evenveel ventilatoren gemaakt als gevraagd worden. Bij een maximumprijs van € 30 willen mensen er 70 kopen, maar maken bedrijven er maar 30: een tekort van 40. Bij een minimumprijs van € 80 willen bedrijven er 80 verkopen, maar kopen mensen er maar 20: een overschot van 60.' },
  'reken-co2': { titel: 'Wie moet eerst minder CO2 uitstoten?', bijschrift: 'Wat het kost om de uitstoot van een elektriciteitscentrale, een cementfabriek en een luchtvaartmaatschappij samen tot 45.000 ton te verlagen. Elke aanpak haalt dat doel. Met een prijs van € 200 per ton schakelen stroom en cement vanzelf om, omdat dat voor hen goedkoper is dan betalen, en betaalt de luchtvaart. Dat kost even weinig als een overheid die precies weet waar het goedkoopst is, en de overheid krijgt er € 9 miljoen bij.' },
  'reken-lening': { titel: 'Hoe maakt een bank geld?', bijschrift: 'Je hebt € 2.000 gespaard en leent € 10.000. De bank zet dat bedrag op je rekening en noteert een even grote schuld: er is € 10.000 geld bij, gemaakt met één boeking. Dat geld gaat rond, naar de aannemer en via je loon terug naar jou. Als je de lening aflost, dan schrapt de bank je schuld en het geld dat ze bij de lening maakte. Er is weer € 2.000, net als bij het begin.' },
  'reken-sparen': { titel: 'Wat is je spaargeld later waard?', bijschrift: 'Als je 30 jaar lang € 100 per maand opzijzet tegen 5% rendement per jaar, dan heb je op het einde € 83.226, terwijl je zelf € 36.000 inlegde. Het grootste deel is rente op rente, en dat deel groeit vooral in de laatste jaren. Door 2% inflatie per jaar koop je met dat bedrag wel maar evenveel als met € 45.947 vandaag.' },
  'reken-groei': { titel: '1% of 2% groei, maakt dat uit?', bijschrift: 'Twee landen beginnen met hetzelfde inkomen van € 100, na inflatie. Na 50 jaar is het inkomen bij 1% groei per jaar € 164 en bij 2% groei € 269: het land dat 2% groeit, is dan 64% rijker. Na 100 jaar is het verschil € 270 tegen € 724.' },
  'reken-bakkers': { titel: 'Hoeveel bakkers telt het dorp?', bijschrift: 'Een brood bakken kost € 2. Eén bakker met een monopolie vraagt € 5 en verkoopt 300 broden per dag. Met vijf bakkers die concurreren, zakt de prijs naar € 3 en worden er 500 broden verkocht. Spreken die vijf bakkers de prijs af, dan zijn we terug bij € 5 en 300 broden, alsof er maar één bakker was. Dat is een kartel.' },
  'reken-vermogen': { titel: 'Vermogensbelasting of meerwaardebelasting?', bijschrift: 'Een vermogen van € 100 brengt 4% op, maar 2% inflatie neemt de helft van die opbrengst weg. Een vermogensbelasting van 1% neemt € 1, de helft van de echte opbrengst. Een meerwaardebelasting van 10% neemt € 0,40, wat 20% van de echte opbrengst is, omdat ook de winst die alleen de inflatie goedmaakt belast wordt.' },
  'reken-netto': { titel: 'Wie draagt netto bij?', bijschrift: 'Alles wat een gezin aan de overheid betaalt, min alles wat het terugkrijgt in geld en in diensten, gemiddeld per jaar en per vijfde van de gezinnen, van het laagste inkomen links naar het hoogste rechts. De laagste drie groepen ontvangen netto, de hoogste twee dragen netto bij. Cijfers voor 2022.' },
  'reken-vergrijzing': { titel: 'Hoeveel werkenden per gepensioneerde?', bijschrift: 'Als 73% van de mensen tussen 20 en 64 jaar werkt, zoals vandaag, dan dragen in 2025 26 werkenden samen 10 gepensioneerden. In 2070 zijn dat er nog 17, omdat er meer ouderen zijn.' },
  'reken-schuld': { titel: 'Waar staat de Belgische schuld in 2040?', bijschrift: 'Als de overheid elk jaar een primair tekort van 3% van het bbp heeft (het tekort zonder de rente), de rente op de schuld gemiddeld 2,1% is en de economie met inflatie 3% per jaar groeit, dan stijgt de schuld van 108% van het bbp in 2025 tot 137% in 2040.' },
};
// zinnen die over de site of over knoppen gaan: [pagina, wat er staat, wat er in het boek staat]
const TEKST = [
  ['index', 'Op deze site staat die basis, in acht delen en in gewone taal. Je kunt bij elk deel beginnen.', 'Dit boek legt die basis uit, in gewone taal. Je kunt bij elk hoofdstuk beginnen.'],
  ['index', 'Acht principes vormen de basis van deze site.', 'Acht principes vormen de basis van dit boek.'],
  ['index', 'De makers van deze site:', 'De makers van dit boek:'],
  ['basis', '<p>Kies een groep en volg het geld.</p>', ''],
  ['woordenlijst', 'de bronnen van deze site', 'de bronnen van dit boek'],
  ['basis', 'Verschuif het werk, en zoek een verdeling waarbij er samen meer wijn én meer stof is.', 'De figuur toont wat er gebeurt als elk land zich toelegt op wat het relatief het best kan.'],
  ['basis', '<p>In de winkel hieronder kun je beide zelf uitproberen.</p>', '<p>De winkel in de figuur toont beide.</p>'],
  ['basis', 'zoals je in het rekenvoorbeeld hieronder ziet.', 'zoals het rekenvoorbeeld verderop toont.'],
  ['basis', 'Hieronder staan vier regels die politici vaak voorstellen, en een prijs per ton. Ze kunnen allemaal het doel halen. Welke is het goedkoopst?', 'Politici stellen vaak regels voor, zoals iedereen de helft minder laten uitstoten. Een andere manier is een prijs per ton. Ze kunnen allemaal het doel halen, maar de kost verschilt sterk.'],
  ['systemen', 'Kijk wat er gebeurt als er concurrenten bijkomen, en wat er gebeurt als ze samen de prijs afspreken.', 'De figuur toont wat er gebeurt als er concurrenten bijkomen, en wat er gebeurt als ze samen de prijs afspreken.'],
  ['belgie-begroting', ' Zet hieronder zelf aan of uit wat je wilt meetellen.', ''],
  ['belgie-begroting', '<p>Kies hieronder een jaar en kijk wat er verandert als meer mensen werken.</p>', ''],
  ['belgie-begroting', 'zoals hieronder uitgelegd', 'zoals verderop uitgelegd'],
  ['belgie-beleid', 'Hieronder staan bij elk thema twee gangbare standpunten.', 'Bij elk thema staan eerst twee gangbare standpunten.'],
];

// 3. de omzetting naar eenvoudige XHTML, uitgevoerd in de pagina zelf.
//    Bronnen, interne links en afbeeldingen worden merktekens die stap 5 invult.
const OMZET = String.raw`(async () => {
  await document.fonts.ready;
  const PAGINA = location.pathname.split('/').pop().replace('.html', '') || 'index';
  const FIGUUR = '.toneel, .lus, .spec, .kring, svg.laf, .taartblok, svg.schijven, .bake, .pov';
  const STAAF = '.hb';
  const SLA_OVER = 'nav, script, style, footer, button, input, select, label, form, .volgend, .tabs, .balk, .knop, #delen, #rekenen, .hero .kring, .hero #kringuit, .hero .kringnoot';
  const figuren = [], ids = [];
  const zichtbaar = el => { const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden'; };
  const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const attr = t => esc(t).replace(/"/g, '&quot;');
  const kop = el => { // de dichtstbijzijnde titel boven een element
    for (let n = el; n && n !== document.body; n = n.parentElement)
      for (let p = n.previousElementSibling; p; p = p.previousElementSibling) {
        if (/^H[1-3]$/.test(p.tagName)) return p.textContent.trim();
        const h = [...p.querySelectorAll('h2,h3')].pop(); if (h) return h.textContent.trim();
      }
    return document.querySelector('h1').textContent.trim();
  };
  const idVan = el => { const id = el.id || (el.parentElement?.tagName === 'SECTION' && el === el.parentElement.querySelector('h2') ? el.parentElement.id : ''); if (id) ids.push(id); return id ? ' id="' + id + '"' : ''; };

  const inl = n => {
    if (n.nodeType === 3) return esc(n.textContent.replace(/\u00ad/g, '').replace(/\s+/g, ' '));
    if (n.nodeType !== 1 || !zichtbaar(n) || n.matches('button, input, select, label, script, svg')) return '';
    const binnen = () => [...n.childNodes].map(inl).join('');
    const t = n.tagName;
    if (t === 'A' && n.classList.contains('bron')) return '⟦F|' + esc(n.title || n.href).replace(/[|⟧]/g, ' ') + '|' + n.href + '⟧';
    if (t === 'A') { const h = n.getAttribute('href') || ''; return h.startsWith('http') ? '<a href="' + attr(h) + '">' + binnen() + '</a>' : '⟦L|' + h + '|' + binnen() + '⟧'; }
    if (t === 'B' || t === 'STRONG') { const x = binnen().trim(); return x ? '<b>' + x + '</b>' : ''; }
    if (t === 'EM' || t === 'I') { const x = binnen().trim(); return x ? '<i>' + x + '</i>' : ''; }
    if (t === 'SUP') return '<sup>' + binnen().trim() + '</sup>';
    if (t === 'BR') return ' ';
    if (t === 'SMALL' && n.closest('.opt')) return '<b>' + binnen().trim() + ':</b> ';
    // een label vooraan een alinea, zoals 'Waarom het niet klopt' of 'Sommigen zeggen': vet, op een eigen regel
    if (/^(SMALL|B|STRONG|SPAN)$/.test(t) && n.parentElement.tagName === 'P' && n === n.parentElement.firstChild && /^[A-Z]/.test(n.nextSibling?.textContent || '')) return '<b>' + binnen().trim() + '</b><br/>';
    return binnen();
  };
  const alinea = el => inl(el).replace(/\s+⟦F/g, '⟦F').replace(/ +/g, ' ').trim();

  // de titel net boven een grafiek (een kleine alinea of een titel) wordt het onderschrift
  const onderschrift = uit => {
    const m = uit.length && uit[uit.length - 1].match(/^<(p class="klein"|h3|h4)[^>]*>(.*)<\/(p|h3|h4)>$/s);
    if (!m || /⟦F|^Bron/.test(m[2])) return ''; // een bronvermelding hoort bij wat ervoor kwam
    uit.pop(); return '<figcaption>' + m[2] + '</figcaption>';
  };
  const INLINE = /^(A|B|STRONG|EM|I|SUP|SUB|SPAN|SMALL|BR|CODE|ABBR)$/;
  const blokken = (el, vak) => {
    // een kader met losse tekst, zoals <div class="note"><b>Titel</b> tekst <a>…</a></div>: titel en alinea's apart
    if (el.childNodes && [...el.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) {
      const uit = []; let run = [];
      const flush = () => { const x = run.map(inl).join('').replace(/\s+⟦F/g, '⟦F').replace(/ +/g, ' ').trim(); if (x) uit.push('<p>' + x + '</p>'); run = []; };
      for (const c of el.childNodes) {
        if (c.nodeType === 1 && !zichtbaar(c)) continue;
        if (c.nodeType === 1 && !INLINE.test(c.tagName)) { flush(); uit.push(...blokken({ children: [c] }, vak)); }
        else if (c.nodeType === 1 && /^(B|STRONG)$/.test(c.tagName) && !uit.length && !run.some(r => r.textContent.trim())) { run = []; uit.push('<h4>' + esc(c.textContent.trim()) + '</h4>'); }
        else run.push(c);
      }
      flush(); return uit;
    }
    const uit = [], kids = [...el.children];
    for (let i = 0; i < kids.length; i++) {
      const k = kids[i], t = k.tagName;
      if (!zichtbaar(k) || k.matches(SLA_OVER)) continue;
      if (k.matches(FIGUUR)) {
        const nr = figuren.length + 1; k.setAttribute('data-boekfig', nr);
        const tool = k.matches('.toneel');
        const fig = { nr, tool: tool ? k.id : '' };
        if (k.matches('.pov')) fig.staven = [...k.children].map(d => ({ label: d.querySelector('span').textContent.trim(), tekst: d.querySelector('b').textContent.trim() }));
        if (k.matches('.bake')) fig.delen = [...k.querySelectorAll('.keys span')].map(e => e.textContent.trim());
        if (k.nextElementSibling?.matches('.yout.leg')) { kids[i + 1].setAttribute('data-boekfig', nr); i++; } // de legende hoort bij de grafiek
        figuren.push(fig);
        const id = k.id || (tool ? k.closest('section')?.id : '');
        if (k.id) ids.push(k.id);
        const titel = tool ? 'Rekentool: ' + kop(k) : (k.getAttribute('aria-label') || k.querySelector('[aria-label]')?.getAttribute('aria-label') || kop(k)).trim();
        uit.push('<figure' + (k.id ? ' id="' + k.id + '"' : '') + (tool ? ' class="tool"' : '') + '>⟦IMG|' + nr + '|' + attr(titel) + '⟧' +
          (tool ? '' : onderschrift(uit)) + (tool ? '<figcaption><b>' + esc(titel) + (/[.?!]$/.test(titel) ? '' : '.') + '</b> ⟦CAP|' + k.id + '|' + (id || '') + '⟧' + [...k.querySelectorAll('a.bron')].map(inl).join('') + '</figcaption>' : '') + '</figure>');
        continue;
      }
      if (k.matches(STAAF)) { // een reeks staafjes wordt één afbeelding; de cijfers staan in de alt-tekst
        const nr = figuren.length + 1, lijst = [], rijen = [];
        figuren.push({ nr, tool: '', staven: rijen });
        while (i < kids.length && kids[i].matches(STAAF)) {
          const h = kids[i++], sp = h.querySelector('span'), sub = sp?.querySelector('small');
          h.setAttribute('data-boekfig', nr);
          const naam = sp ? [...sp.childNodes].filter(c => c !== sub).map(c => c.textContent).join('').trim() : '';
          lijst.push(naam + (sub ? ' (' + sub.textContent.trim() + ')' : '') + ': ' + (h.querySelector('b')?.textContent.trim() || ''));
          rijen.push({ label: naam, sub: sub?.textContent.trim() || '', tekst: h.querySelector('b')?.textContent.trim() || '', nadruk: h.matches('.be'), doel: h.matches('.goal'), breedte: parseFloat(h.querySelector('i')?.style.width) || 0 });
        }
        i--; const cap = onderschrift(uit); uit.push('<figure class="staven">⟦IMG|' + nr + '|' + attr(lijst.join('; ')) + '⟧' + cap + '</figure>'); continue;
      }
      if (t === 'H1') { // de titel van het tabblad is preciezer: de drie Belgische pagina's heten allemaal 'België'
        const naam = PAGINA === 'index' ? 'Inleiding' : document.title.split(' – ')[0].replace(/^België: (.)/, (_, c) => c.toUpperCase());
        uit.push('<h1 id="h-' + PAGINA + '">' + esc(naam) + '</h1>'); ids.push('h-' + PAGINA); continue;
      }
      if (t === 'H2') { uit.push('<h2' + idVan(k) + '>' + alinea(k) + '</h2>'); continue; }
      if (t === 'H3' || t === 'H4') { uit.push(vak ? '<h4>' + alinea(k) + '</h4>' : '<h3' + idVan(k) + '>' + alinea(k) + '</h3>'); continue; }
      if (t === 'P') { const x = alinea(k); if (x) uit.push('<p' + (k.matches('.botst') ? ' class="botst"' : k.matches('.lead') ? ' class="lead"' : k.matches('.small') ? ' class="klein"' : '') + '>' + x + '</p>'); continue; }
      if (t === 'UL' || t === 'OL') {
        const l = t.toLowerCase(), item = li => {
          const a = li.children.length === 1 && li.firstElementChild.matches('a') ? li.firstElementChild : null, kop = a?.querySelector('strong, b');
          if (!kop) return alinea(li);
          const rest = [...a.childNodes].filter(c => c !== kop).map(inl).join('').trim(), h = a.getAttribute('href');
          return '<b>' + (h.startsWith('http') ? '<a href="' + attr(h) + '">' + esc(kop.textContent.trim()) + '</a>' : '⟦L|' + h + '|' + esc(kop.textContent.trim()) + '⟧') + '.</b> ' + rest;
        };
        uit.push('<' + l + '>' + [...k.children].filter(zichtbaar).map(li => '<li>' + item(li) + '</li>').join('') + '</' + l + '>'); continue;
      }
      if (t === 'DL') {
        let term = '', tid = '';
        for (const d of k.querySelectorAll('dt, dd')) {
          if (d.tagName === 'DT') { term = alinea(d); tid = d.id; if (tid) ids.push(tid); }
          else { uit.push('<p class="term"' + (tid ? ' id="' + tid + '"' : '') + '><b>' + term + '.</b> ' + alinea(d) + '</p>'); tid = ''; }
        }
        continue;
      }
      if (t === 'DETAILS') {
        const s = k.querySelector('summary'); uit.push('<h3>' + alinea(s) + '</h3>');
        [...k.children].filter(c => c !== s).forEach(c => uit.push(...(c.matches('p') ? ['<p>' + alinea(c) + '</p>'] : blokken(c, vak))));
        continue;
      }
      if (k.matches('.note')) { const b = blokken(k, true).join(''); if (b) uit.push('<aside class="kader">' + b + '</aside>'); continue; }
      if (k.matches('.box, .opt')) { const b = blokken(k, true).join(''); if (b) uit.push('<div class="vak">' + b + '</div>'); continue; }
      if (k.matches('.samen')) continue;
      if (/^(B|STRONG)$/.test(t)) { uit.push('<h4>' + esc(k.textContent.trim()) + '</h4>'); continue; }
      if (k.children.length === 0 && k.textContent.trim() && /^(DIV|SPAN|SMALL)$/.test(t)) { uit.push('<p>' + alinea(k) + '</p>'); continue; }
      uit.push(...blokken(k, vak));
    }
    return uit.filter(Boolean);
  };
  const html = blokken(document.body).join('\n');
  const gemist = [...document.querySelectorAll('main svg, main [style*="width:"], main [style*="height:"]')]
    .filter(e => zichtbaar(e) && !e.closest('[data-boekfig], ' + SLA_OVER) && e.getBoundingClientRect().height > 8)
    .map(e => e.tagName.toLowerCase() + '.' + [...e.classList].join('.') + ' in ' + (e.closest('[id]')?.id || '?'));
  return { html, figuren, ids, gemist: [...new Set(gemist)] };
})()`;

// een getal uit een tekst als '72,8%', '€ 2.814', '4 à 5%' of '< 2%'
const getal = t => { const m = t.replace(/(\d)\.(\d{3})/g, '$1$2').match(/(\d+(?:,\d+)?)(?:\s*à\s*(\d+(?:,\d+)?))?/); if (!m) return NaN; const a = parseFloat(m[1].replace(',', '.')); return m[2] ? (a + parseFloat(m[2].replace(',', '.'))) / 2 : a; };
const tekenStaven = rijen => {
  const r = rijen.map(x => ({ ...x, waarde: getal(x.tekst) }));
  if (r.some(x => isNaN(x.waarde))) r.forEach(x => { x.waarde = x.breedte; x.tekst ||= ''; }); // geen getallen: de lengtes van de site
  const alle = re => r.every(x => re.test(x.tekst)), lang = Math.max(...r.map(x => Math.max(x.label.length, x.sub?.length * .8 || 0)));
  return staven(r, { prefix: alle(/^€/) ? '€ ' : '', suffix: alle(/mld/) ? ' mld' : alle(/mln/) ? ' mln' : '', labelBreedte: Math.min(460, Math.max(170, lang * 14 + 20)) });
};

// 4. elke pagina omzetten en afbeeldingen maken
await rm(WERK, { recursive: true, force: true });
await rm(join(BOEK, 'manuscript'), { recursive: true, force: true }); // van een vroegere versie van dit script
await mkdir(BEELD, { recursive: true });
await venster(1280, 900);
const hoofdstukken = [], doelen = new Map(), beelden = new Map(); // doelen: id -> naam van het hoofdstuk; beelden: figuur -> afbeeldingen
const ALLEEN = process.argv[2]; // node tools/boek.mjs basis: alleen die pagina, om snel na te kijken
for (const [naam, deel] of PAGINAS) {
  if (ALLEEN && naam !== ALLEEN) continue;
  await open(BASIS + naam + '.html');
  await evalueer('new Promise(r => setTimeout(r, 400))');
  const r = await evalueer(OMZET);
  r.ids.forEach(i => doelen.has(i) || doelen.set(i, naam));
  r.gemist.forEach(g => console.error(`  let op: ${naam}: grafiek die geen afbeelding werd: ${g}`));
  for (const fig of r.figuren) {
    const { nr, tool } = fig, bestand = `${naam}-${nr}.png`;
    let teken = tool ? TEKENINGEN[tool] && TEKENINGEN[tool]() : '';
    if (tool && !teken) console.error(`  let op: geen tekening voor ${tool}`);
    if (fig.staven) teken = tekenStaven(fig.staven);
    if (fig.delen) teken = verdeling(fig.delen.map(d => { const m = d.match(/^(.*):\s*€\s*([\d,.]+)/); return [m[1], getal(m[2])]; }));
    let b;
    if (teken) // een eigen tekening: bovenaan de pagina zetten en fotograferen
      b = await evalueer(`(async () => { document.getElementById('boekteken')?.remove(); const d = document.createElement('div'); d.id = 'boekteken';
        d.style.cssText = 'position:absolute;left:0;top:0;z-index:2147483647;background:#fff;padding:24px;width:1000px;box-sizing:content-box;line-height:0;visibility:visible'; d.innerHTML = ${JSON.stringify(teken)};
        document.body.append(d); await document.fonts.ready; scrollTo(0, 0); await new Promise(r => setTimeout(r, 100)); const r = d.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; })()`);
    else // een grafiek van de site, met witte marge rondom
      b = await evalueer(`(async () => { document.getElementById('boekteken')?.remove();
        const els = [...document.querySelectorAll('[data-boekfig="${nr}"]')]; els[0].scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise(r => setTimeout(r, 2500));
        const rs = els.map(e => e.getBoundingClientRect()), m = 28, x = Math.min(...rs.map(r => r.left)) - m, y = Math.min(...rs.map(r => r.top)) - m;
        document.documentElement.style.background = document.body.style.background = '#fff'; document.body.style.visibility = 'hidden'; document.querySelectorAll('[data-boekfig]').forEach(e => e.style.visibility = ''); els.forEach(e => { e.style.visibility = 'visible';
          // een grafiek op een donkere achtergrond houdt die achtergrond, met wat ruimte rond de tekening
          for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const bg = getComputedStyle(a).backgroundColor; if (bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(bg)) { if (!/255, 255, 255|247|248|249|250/.test(bg)) { e.style.background = bg; e.style.outline = '18px solid ' + bg; } break; } } }); // alleen de grafiek, op wit
        return { x: x + scrollX, y: y + scrollY, w: Math.max(...rs.map(r => r.right)) + m - x, h: Math.max(...rs.map(r => r.bottom)) + m - y }; })()`);
    const { data } = await pagina('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: Math.floor(b.x), y: Math.floor(b.y), width: Math.ceil(b.w), height: Math.ceil(b.h), scale: teken ? 1.5 : 1 } });
    await writeFile(join(BEELD, bestand), Buffer.from(data, 'base64'));
    beelden.set(`${naam}-${nr}`, [{ bestand, label: '' }]);
  }
  hoofdstukken.push({ naam, deel, html: r.html, titel: r.html.match(/<h1[^>]*>(.*?)<\/h1>/)[1] });
  console.error(`${naam}: ${r.html.replace(/<[^>]+>/g, ' ').split(/\s+/).length} woorden, ${r.figuren.length} afbeeldingen`);
}

// 5. bronnen, links en afbeeldingen invullen. Elk hoofdstuk is een apart bestand;
//    de bronnen komen als genummerde noten aan het einde van het hoofdstuk.
const bestandVan = naam => naam + '.xhtml';
const host = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
const ampersand = s => s.replace(/&(?!(amp|lt|gt|quot|#\d+);)/g, '&amp;');
const invullen = h => {
  let n = 0; const noten = [];
  for (const [p, oud, nieuw] of TEKST.filter(t => t[0] === h.naam)) {
    if (h.html.split(oud).length !== 2) throw new Error(`${p}: deze tekst staat er niet precies één keer: ${oud}`);
    h.html = h.html.replace(oud, nieuw);
  }
  let html = h.html
    .replace(/⟦F\|([^|]*)\|([^⟧]*)⟧/g, (_, t, url) => {
      n++; noten.push(`<li id="n${n}"><a href="#r${n}">↑</a> ${t.trim()}. <a href="${ampersand(url)}">${host(url)}</a></li>`);
      return `<sup class="noot"><a href="#n${n}" id="r${n}" epub:type="noteref">${n}</a></sup>`;
    })
    .replace(/⟦L\|([^|]*)\|([^⟧]*)⟧/g, (_, href, t) => {
      const [p, id] = href.split('#'), pagina = p && 'h-' + p.replace('.html', '');
      const doel = id && doelen.has(id) ? id : pagina && doelen.has(pagina) ? pagina : '';
      return doel ? `<a href="${bestandVan(doelen.get(doel))}#${doel}">${t}</a>` : t;
    })
    .replace(/⟦IMG\|(\d+)\|([^⟧]*)⟧/g, (_, nr, t) => beelden.get(`${h.naam}-${nr}`).map(({ bestand, label }) =>
      `<img src="images/${bestand}" alt="${t}${label ? ': ' + label : ''}"/>` + (label ? `<p class="stand">${label}</p>` : '')).join(''))
    .replace(/<b>[^<]*<\/b> (⟦CAP\|([^|]*)\|)/g, (_, cap, tool) => `<b>Rekentool: ${TOOLS[tool]?.titel || ''}</b> ${cap}`)
    .replace(/⟦CAP\|([^|]*)\|([^⟧]*)⟧/g, (_, tool, id) => `${TOOLS[tool]?.bijschrift || ''} Op <a href="${SITE}${h.naam}.html${id ? '#' + id : ''}">hoe-economie-werkt.be</a> kun je er zelf mee rekenen.`.trim());
  html = html.replace(/<\/sup><sup class="noot">/g, ',</sup><sup class="noot">'); // twee noten na elkaar: 19,20 en niet 1920
  html = html.replace(/((?:<h[1-4][^>]*>[^<]*(?:<(?!\/h[1-4])[^<]*)*<\/h[1-4]>\s*)+)(<(p|ul|ol)\b[^>]*>[^<]*(?:<(?!\/\3>)[^<]*)*<\/\3>)/g, '<div class="samen">$1$2</div>');
  if (noten.length) html += `\n<section class="noten" epub:type="endnotes"><h2>Noten</h2><ol>${noten.join('')}</ol></section>`;
  return html;
};
const vandaag = new Date().toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' });
const OVER = `<h1 id="over">Over dit boek</h1>
<p>Dit boek is de tekst van de website <a href="${SITE}">hoe-economie-werkt.be</a>. Het legt de basis van economie uit in gewone taal en past die toe op België.</p>
<p>Op de website staan rekentools: kleine simulaties waarin je zelf iets verandert en ziet wat er dan gebeurt. In dit boek staat elke rekentool als figuur, in een of meer standen, met een bijschrift dat uitlegt wat je ziet. Onder elke figuur staat een link naar de tool, zodat je er zelf mee kunt rekenen.</p>
<p>De cijfers en bronnen zijn die van de website op ${vandaag}. De bronnen staan als genummerde noten aan het einde van elk hoofdstuk.</p>`;

// 6. de cover, als afbeelding van 1600 bij 2560 pixels
const fonts = (await readFile(join(ROOT, 'css', 'site.css'), 'utf8')).match(/@font-face\{[^}]*\}/g).join('\n').replace(/\.\.\/fonts\//g, '/fonts/');
await venster(800, 1280);
await writeFile(join(WERK, 'cover.html'), `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${fonts}
body{margin:0;width:800px;height:1280px;background:#1a0f1f;color:#fff;font-family:"Inter Tight",Inter,sans-serif;display:flex;flex-direction:column;justify-content:space-between;padding:110px 80px;box-sizing:border-box}
h1{font-weight:300;font-size:104px;line-height:1;margin:0;letter-spacing:-.02em}p{font:400 30px/1.4 Inter,sans-serif;color:#d9cfe0;margin:40px 0 0;max-width:600px}
img{width:100%}.site{font:600 24px Inter,sans-serif;color:#ff8fa3}</style></head><body>
<div><h1>${TITEL}</h1><p>${ONDERTITEL}</p></div><img src="images/index-1.png" alt=""/><div class="site">hoe-economie-werkt.be</div></body></html>`);
await open(BASIS + 'boek/werk/cover.html');
await evalueer('document.fonts.ready.then(() => Promise.all([...document.images].map(i => i.decode().catch(() => {})))).then(() => 1)');
const cover = Buffer.from((await pagina('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 800, height: 1280, scale: 1 } })).data, 'base64');
await writeFile(join(BOEK, 'cover.png'), cover);

// 7. de epub (EPUB 3, met een toc.ncx voor oudere lezers)
const xhtml = (titel, body) => `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="nl" xml:lang="nl"><head><meta charset="utf-8"/><title>${titel}</title><link rel="stylesheet" href="stijl.css"/></head><body>\n${body}\n</body></html>`;
const STIJL = `body{line-height:1.5;font-family:serif}p,li,figcaption{text-align:justify;-webkit-hyphens:auto;hyphens:auto}
h1,h2,h3,h4{font-family:sans-serif;line-height:1.2;page-break-after:avoid;break-after:avoid;-webkit-column-break-after:avoid;page-break-inside:avoid;break-inside:avoid;-webkit-column-break-inside:avoid}
.samen,figure,.vak,.kader,.term{page-break-inside:avoid;break-inside:avoid;-webkit-column-break-inside:avoid}figure img{display:block;max-height:92vh;margin:0 auto}.stand{font:600 .85em sans-serif;margin:.3em 0 1em;text-align:center;page-break-before:avoid;break-before:avoid}figcaption{page-break-before:avoid;break-before:avoid}.klein{font-size:.85em}
.vak{border:1px solid #cdb9d4;border-radius:6px;padding:.5em .9em;margin:1.2em 0}.vak h4:first-child{margin-top:.2em}.vak p:last-child,.kader p:last-child{margin-bottom:.2em}h1{font-size:1.8em;margin:0 0 1em}h2{font-size:1.35em;margin-top:1.6em}h3{font-size:1.1em;margin-top:1.3em}h4{font-size:1em;margin:1em 0 .2em}
.lead{font-size:1.08em}.kader{border:1px solid #e3cfe6;border-left:4px solid #b3264a;border-radius:4px;padding:.5em .9em;margin:1.2em 0;background:#f6eff7}.kader h4:first-child{margin-top:0}
.botst{font-style:italic}figure{margin:1.2em 0}figure img{max-width:100%}figcaption{font-size:.85em;color:#5b3f66;margin-top:.3em}
.noten{font-size:.85em;margin-top:2.5em;border-top:1px solid #cdb9d4}.noten li{margin-bottom:.3em}sup.noot{font-size:.7em;line-height:0}
.deel{text-align:center;margin-top:35%}.deel p{text-transform:uppercase;letter-spacing:.15em;margin:0}.deel h1{margin-top:.3em}a{color:#b3264a}`;
const bestanden = [];
const voeg = (pad, data, type, extra = {}) => bestanden.push({ pad, data: Buffer.isBuffer(data) ? data : Buffer.from(data), type, ...extra });
voeg('OEBPS/stijl.css', STIJL, 'text/css', { id: 'stijl' });
voeg('OEBPS/cover.xhtml', xhtml(TITEL, `<section epub:type="cover"><img src="images/cover.png" alt="${TITEL}" style="width:100%"/></section>`), 'application/xhtml+xml', { id: 'coverpagina', spine: true });
voeg('OEBPS/images/cover.png', cover, 'image/png', { id: 'cover', props: 'cover-image' });
voeg('OEBPS/over.xhtml', xhtml('Over dit boek', OVER), 'application/xhtml+xml', { id: 'over', spine: true });
const nav = [];
for (const h of hoofdstukken) {
  if (h.deel) {
    voeg(`OEBPS/deel-${h.naam}.xhtml`, xhtml(h.deel, `<section class="deel" epub:type="part"><p>Deel</p><h1>${h.deel}</h1></section>`), 'application/xhtml+xml', { id: 'deel-' + h.naam, spine: true });
    nav.push({ titel: h.deel, href: `deel-${h.naam}.xhtml`, kids: [] });
  }
  voeg('OEBPS/' + bestandVan(h.naam), xhtml(h.titel, h.xhtml = invullen(h)), 'application/xhtml+xml', { id: 'h-' + h.naam, spine: true });
  const item = { titel: h.titel, href: bestandVan(h.naam) };
  if (nav.at(-1)?.kids) nav.at(-1).kids.push(item); else nav.push(item);
}
for (const f of (await readdir(BEELD)).sort()) voeg('OEBPS/images/' + f, await readFile(join(BEELD, f)), 'image/png', { id: 'img-' + f.replace(/\W/g, '-') });
const navLijst = nav.map(n => `<li><a href="${n.href}">${n.titel}</a>${n.kids ? `<ol>${n.kids.map(k => `<li><a href="${k.href}">${k.titel}</a></li>`).join('')}</ol>` : ''}</li>`).join('');
voeg('OEBPS/nav.xhtml', xhtml('Inhoud', `<nav epub:type="toc" id="toc"><h1>Inhoud</h1><ol><li><a href="over.xhtml">Over dit boek</a></li>${navLijst}</ol></nav>`), 'application/xhtml+xml', { id: 'nav', props: 'nav' });
let p = 0;
const np = (n) => `<navPoint id="p${++p}" playOrder="${p}"><navLabel><text>${n.titel}</text></navLabel><content src="${n.href}"/>${(n.kids || []).map(np).join('')}</navPoint>`;
voeg('OEBPS/toc.ncx', `<?xml version="1.0" encoding="utf-8"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${'urn:uuid:5b1d6c2e-8f0a-4c43-9a57-2f3e1d7c9b10'}"/></head><docTitle><text>${TITEL}</text></docTitle><navMap>${np({ titel: 'Over dit boek', href: 'over.xhtml' })}${nav.map(np).join('')}</navMap></ncx>`, 'application/x-dtbncx+xml', { id: 'ncx' });
const opf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="nl">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">urn:uuid:5b1d6c2e-8f0a-4c43-9a57-2f3e1d7c9b10</dc:identifier><dc:title>${TITEL}</dc:title><dc:language>nl</dc:language><dc:description>${ONDERTITEL}</dc:description><dc:source>${SITE}</dc:source><meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</meta><meta name="cover" content="cover"/></metadata>
<manifest>${bestanden.filter(b => b.id).map(b => `<item id="${b.id}" href="${b.pad.replace('OEBPS/', '')}" media-type="${b.type}"${b.props ? ` properties="${b.props}"` : ''}/>`).join('')}</manifest>
<spine toc="ncx">${bestanden.filter(b => b.spine).map(b => `<itemref idref="${b.id}"/>`).join('')}</spine>
</package>`;
await writeFile(join(BOEK, 'hoe-economie-werkt.epub'), zip([
  { pad: 'mimetype', data: Buffer.from('application/epub+zip'), opslaan: true }, // moet eerst en ongecomprimeerd
  { pad: 'META-INF/container.xml', data: Buffer.from('<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>') },
  { pad: 'OEBPS/content.opf', data: Buffer.from(opf) },
  ...bestanden,
]));

// een eenvoudige zip-schrijver: genoeg voor een epub
function zip(items) {
  const delen = [], centraal = []; let plek = 0;
  for (const it of items) {
    const naam = Buffer.from(it.pad), data = it.opslaan ? it.data : deflateRawSync(it.data), methode = it.opslaan ? 0 : 8, crc = crc32(it.data);
    const kop = Buffer.alloc(30); kop.writeUInt32LE(0x04034b50, 0); kop.writeUInt16LE(20, 4); kop.writeUInt16LE(0x0800, 6); kop.writeUInt16LE(methode, 8);
    kop.writeUInt16LE(0, 10); kop.writeUInt16LE(0x21, 12); kop.writeUInt32LE(crc, 14); kop.writeUInt32LE(data.length, 18); kop.writeUInt32LE(it.data.length, 22); kop.writeUInt16LE(naam.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(methode, 10);
    c.writeUInt16LE(0, 12); c.writeUInt16LE(0x21, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(it.data.length, 24); c.writeUInt16LE(naam.length, 28); c.writeUInt32LE(plek, 42);
    delen.push(kop, naam, data); centraal.push(c, naam); plek += 30 + naam.length + data.length;
  }
  const cd = Buffer.concat(centraal), eind = Buffer.alloc(22);
  eind.writeUInt32LE(0x06054b50, 0); eind.writeUInt16LE(items.length, 8); eind.writeUInt16LE(items.length, 10); eind.writeUInt32LE(cd.length, 12); eind.writeUInt32LE(plek, 16);
  return Buffer.concat([...delen, cd, eind]);
}

await cdp('Browser.close').catch(() => {});
server.close();
await rm(profiel, { recursive: true, force: true }).catch(() => {});
console.error(`Klaar: ${join(BOEK, 'hoe-economie-werkt.epub')}`);

// 8. de pdf, met netdocs (netpdf): de hoofdstukken worden één Markdown-sjabloon, op 6 bij 9 inch.
//    Installeren: dotnet tool install --global Net.Code.Pdf.Cli --prerelease
const md = naarMarkdown();
await writeFile(join(WERK, 'boek.md'), md);
await writeFile(join(WERK, 'data.json'), '[{}]'); // netpdf vraagt records; een boek heeft er één, leeg
const pdf = join(BOEK, 'hoe-economie-werkt.pdf');
const netpdf = spawnSync('netpdf', ['template', 'render', '--template', join(WERK, 'boek.md'), '--data', join(WERK, 'data.json'), '--output', pdf, '--force'], { encoding: 'utf8', shell: true });
if (netpdf.status === 0) console.error(`Klaar: ${pdf}`);
else console.error(`De pdf is niet gelukt:\n${netpdf.stderr || netpdf.stdout || netpdf.error}`);

// eenvoudige omzetting van de XHTML van een hoofdstuk naar Markdown voor netdocs
function naarMarkdown() {
  const ontleed = html => { // een kleine boom: { tag, attr, kids } of tekst
    const wortel = { tag: '', kids: [] }, stapel = [wortel];
    for (const m of html.matchAll(/<(\/?)([a-z0-9]+)([^>]*?)(\/?)>|([^<]+)/gi)) {
      if (m[5] !== undefined) { stapel.at(-1).kids.push(m[5]); continue; }
      if (m[1]) { while (stapel.length > 1 && stapel.pop().tag !== m[2]) {} continue; }
      const knoop = { tag: m[2], attr: Object.fromEntries([...m[3].matchAll(/([\w:-]+)="([^"]*)"/g)].map(a => [a[1], a[2]])), kids: [] };
      stapel.at(-1).kids.push(knoop);
      if (!m[4] && !/^(img|br|meta|link)$/.test(m[2])) stapel.push(knoop);
    }
    return wortel;
  };
  const ontsnap = t => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    .replace(/[\\*_\[\]<>`{}]/g, c => '\\' + c).replace(/\s+/g, ' ')
    .replace(/₂/g, '2').replace(/≈/g, '±').replace(/↑/g, '');
  const koppen = new Set(), geplaatst = new Set(); // ids van titels in het sjabloon; ids die al gebruikt zijn
  let hoofdstuk = '';
  const tekstVan = k => typeof k === 'string' ? k : k.kids.map(tekstVan).join('');
  const inline = k => {
    if (typeof k === 'string') return ontsnap(k);
    const binnen = () => k.kids.map(inline).join('');
    if (k.tag === 'b') { const x = binnen().trim(); return x ? `**${x}**` : ''; }
    if (k.tag === 'i') { const x = binnen().trim(); return x ? `*${x}*` : ''; }
    if (k.tag === 'br') return '\\\n';
    if (k.tag === 'sup' && k.attr.class === 'noot') return `[^${hoofdstuk}-${k.kids[0].attr.href.slice(1)}]`;
    if (k.tag === 'a') {
      const h = k.attr.href || '';
      if (/^(https?|mailto):/.test(h)) return `[${binnen()}](${h.replace(/&amp;/g, '&').replace(/[()]/g, c => encodeURIComponent(c))})`;
      const [bestand, id] = h.split('#'), doel = id && koppen.has(id) ? id : bestand ? 'h-' + bestand.replace('.xhtml', '') : '';
      return doel && koppen.has(doel) ? `[${binnen()}](#${doel})` : binnen();
    }
    return binnen();
  };
  const alinea = k => k.kids.map(inline).join('').replace(/ +/g, ' ').replace(/^ | $/g, '').replace(/ ?\\\n ?/g, '\\\n');
  const blok = (k, vak) => { // geeft een lijst regels terug, blokken gescheiden door een lege regel
    if (typeof k === 'string') return k.trim() ? [ontsnap(k).trim(), ''] : [];
    const kop = n => { const id = k.attr.id && !geplaatst.has(k.attr.id) ? k.attr.id : ''; if (id) geplaatst.add(id); return [`${'#'.repeat(n)} ${alinea(k)}${id ? ` {#${id}}` : ''}`, '']; };
    switch (k.tag) {
      case 'h1': return [':::pageBreak', ':::', '', ':::spacer spacingCm=2.5', ':::', '', ...kop(2)];
      case 'h2': return kop(3);
      case 'h3': return vak ? [`**${alinea(k)}**`, ''] : kop(4);
      case 'h4': return vak ? [`**${alinea(k)}**`, ''] : kop(5);
      case 'p': { const x = alinea(k); return x ? [k.attr.class === 'stand' || k.attr.class === 'klein' ? `*${x}*` : x, ''] : []; }
      case 'ul': case 'ol': return [...k.kids.filter(l => l.tag === 'li').map((l, i) => (k.tag === 'ul' ? '- ' : `${i + 1}. `) + alinea(l)), ''];
      case 'img': return [`![${ontsnap(k.attr.alt || '')}](${k.attr.src})`, ''];
      case 'figcaption': { const x = alinea(k), m = x.match(/^(\*\*[^*]+\*\*)\s*(.*)$/s); return [m ? `${m[1]} *${m[2]}*` : `*${x}*`, '']; }
      case 'aside': case 'div':
        if (/kader|vak/.test(k.attr.class || '')) { const r = k.kids.flatMap(c => blok(c, true)); while (r.at(-1) === '') r.pop(); return [...r.map(l => l ? '> ' + l : '>'), '']; }
        return k.kids.flatMap(c => blok(c, vak));
      case 'section':
        if (k.attr.class === 'noten') return [...k.kids.find(c => c.tag === 'ol').kids.filter(l => l.tag === 'li').map(l =>
          `[^${hoofdstuk}-${l.attr.id}]: ${l.kids.slice(1).map(inline).join('').trim()}`), '', ':::footnotes', ':::', ''];
        return k.kids.flatMap(c => blok(c, vak));
      default: return k.kids.flatMap(c => blok(c, vak));
    }
  };
  // eerst alle titels kennen, zodat links vooruit ook werken
  const delen = [['over', OVER], ...hoofdstukken.map(h => [h.naam, h.xhtml])];
  for (const [, x] of delen) for (const m of x.matchAll(/<h[1-4][^>]*id="([^"]+)"/g)) koppen.add(m[1]);
  const regels = [];
  for (const [naam, x] of delen) {
    hoofdstuk = naam;
    const h = hoofdstukken.find(c => c.naam === naam);
    if (h?.deel) regels.push(':::pageBreak', ':::', '', `# ${h.deel}`, '');
    if (naam === 'over') regels.push(':::pageBreak', ':::', '', '# Inhoud', '', ':::toc levels=2', ':::', '');
    const boom = ontleed(x);
    for (const k of boom.kids) regels.push(...blok(k, false).map(l => l));
  }
  const kop = `---
documentTitle: "${TITEL}"
culture: nl-BE
outline: 3
page:
  widthCm: 15.24
  heightCm: 22.86
  marginsCm: [2.0, 2.0, 2.3, 2.0]
fonts:
  Source Serif:
    regular: ${join(ROOT, 'tools', 'fonts', 'source-serif-4-latin-400-normal.woff2').replace(/\\/g, '/')}
    bold: ${join(ROOT, 'tools', 'fonts', 'source-serif-4-latin-600-normal.woff2').replace(/\\/g, '/')}
    italic: ${join(ROOT, 'tools', 'fonts', 'source-serif-4-latin-400-italic.woff2').replace(/\\/g, '/')}
    boldItalic: ${join(ROOT, 'tools', 'fonts', 'source-serif-4-latin-600-italic.woff2').replace(/\\/g, '/')}
  Inter:
    regular: ${join(ROOT, 'fonts', 'inter-latin-400-normal.woff2').replace(/\\/g, '/')}
    bold: ${join(ROOT, 'fonts', 'inter-latin-600-normal.woff2').replace(/\\/g, '/')}
  Inter Tight:
    regular: ${join(ROOT, 'fonts', 'inter-tight-latin-500-normal.woff2').replace(/\\/g, '/')}
    bold: ${join(ROOT, 'fonts', 'inter-tight-latin-700-normal.woff2').replace(/\\/g, '/')}
theme:
  fontName: "Source Serif"
  fontSize: 10
  accentColor: "#b3264a"
  textColor: "#1f1a22"
  headerText: ""
  footerText: ""
  pageNumberText: "{page}"
  firstPageFooterText: ""
styles:
  heading: { fontName: "Inter Tight", bold: true, color: "#24152b" }
  h1: { fontSize: 26, spaceAfter: 0.8 }
  h2: { fontSize: 20, spaceBefore: 2.2, spaceAfter: 0.7 }
  h3: { fontSize: 13, spaceBefore: 0.55, spaceAfter: 0.2 }
  h4: { fontSize: 10.5, spaceBefore: 0.4, spaceAfter: 0.12 }
  h5: { fontSize: 10, spaceBefore: 0.3, spaceAfter: 0.1 }
  paragraph: { alignment: justify, spaceAfter: 0.16 }
  list: { alignment: left, spaceAfter: 0.08 }
  quote: { fontSize: 9.5, color: "#3a2843", alignment: justify }
markdown:
  breaks: false
  blankLines: collapse
---

:::spacer spacingCm=6
:::

:::paragraph left=2 top=5.5 width=11.2 fontSize=34 bold=true alignment=left
${TITEL}
:::

:::paragraph left=2 top=9.2 width=11.2 fontSize=13 italic=true alignment=left
${ONDERTITEL}
:::

:::paragraph left=2 top=19.5 width=11.2 fontSize=10 alignment=left
hoe-economie-werkt.be
:::

`;
  return kop + regels.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\](?=\[\^)/g, '],') + '\n'; // twee noten na elkaar: 19,20
}
process.exit(0);
