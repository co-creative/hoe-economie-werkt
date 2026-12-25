// Maakt het boek uit inhoud/*.md: boek/hoe-economie-werkt.epub, boek/hoe-economie-werkt.pdf en boek/cover.png.
// Gebruik: node tools/boek.mjs [pagina]
//          node tools/boek.mjs --pdf: alleen de pdf opnieuw, uit boek/werk/boek.md van de vorige keer
// Nodig: Node.js 22 of nieuwer, Microsoft Edge (of Chrome: zet dan BROWSER=pad/naar/chrome.exe) en netpdf voor de pdf.
// Het script bouwt elke pagina zoals voor de site, maar met de tekst voor het boek ({{ site: … | boek: … }}, :::if boek
// en de bijschriften van de rekentools). Het opent die pagina's in een onzichtbaar browservenster, haalt de tekst eruit,
// maakt een afbeelding van elke grafiek en een eigen tekening (SVG) van elke rekentool, en zet alles samen. De site verandert niet.
// De epub neemt die SVG's op in de tekst. De pdf ook, zodra netpdf tekst in SVG tekent; tot dan fotografeert de browser ze.

import { createServer } from 'node:http';
import { readFile, readdir, mkdir, rm, writeFile } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { deflateRawSync, crc32 } from 'node:zlib';
import { TEKENINGEN, staven, verdeling, cirkel, schaal, taart, vanSite, kringloop } from './boek-figuren.mjs';
import { metDeHand } from './met-de-hand.mjs';
import { breekAf } from './afbreken.mjs';
import { verdeel, legMythes } from './boek-paginas.mjs';
import { bouwPagina, BOEK as HOOFDSTUKKEN } from './bouw.mjs';
import { lees, html } from './md.mjs';
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';

const BOEKDATA = { medium: 'boek', site: false, boek: true };

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BOEK = join(ROOT, 'boek');
const WERK = join(BOEK, 'werk');            // tussenbestanden: afbeeldingen en de pagina voor de cover
const BEELD = join(WERK, 'images');
const SITE = 'https://www.hoe-economie-werkt.be/';
const TEKSTBREEDTE = 11.14; // cm: de breedte van een pagina in de pdf min de marges
const TITEL = 'Hoe economie werkt';
const ONDERTITEL = 'De basis van economie, toegepast op België';
const AUTEUR = 'Jeroen Haegebaert';
// de lettertypes van de pdf, ook voor de test of netpdf tekst in SVG tekent
const LETTERS = `fonts:
  Source Serif:
    regular: ${join(ROOT, 'tools', 'fonts', 'source-serif-4-latin-400-normal.woff2').replace(/\\/g, '/')}
    bold: ${join(ROOT, 'tools', 'fonts', 'source-serif-4-latin-600-normal.woff2').replace(/\\/g, '/')}
    italic: ${join(ROOT, 'tools', 'fonts', 'source-serif-4-latin-400-italic.woff2').replace(/\\/g, '/')}
    boldItalic: ${join(ROOT, 'tools', 'fonts', 'source-serif-4-latin-600-italic.woff2').replace(/\\/g, '/')}
  Inter:
    regular: ${join(ROOT, 'fonts', 'inter-latin-400-normal.woff2').replace(/\\/g, '/')}
    bold: ${join(ROOT, 'fonts', 'inter-latin-600-normal.woff2').replace(/\\/g, '/')}
  Patrick Hand:
    regular: ${join(ROOT, 'tools', 'fonts', 'patrick-hand-regular.ttf').replace(/\\/g, '/')}
  Inter Tight:
    regular: ${join(ROOT, 'fonts', 'inter-tight-latin-500-normal.woff2').replace(/\\/g, '/')}
    bold: ${join(ROOT, 'fonts', 'inter-tight-latin-700-normal.woff2').replace(/\\/g, '/')}
`;
// delen die op één pagina moeten passen: de titel en alles tot de volgende titel
const EEN_PAGINA = ['Woord vooraf'];
// leest het lay-outverslag van netpdf en meldt een deel uit EEN_PAGINA dat over meer dan één pagina loopt
function controleerPaginas(verslag, uit) {
  const r = JSON.parse(readFileSync(verslag, 'utf8').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' '));
  const blokken = r.pages.flatMap(p => p.blocks.filter(b => b.kind !== 'header' && b.kind !== 'footer').map(b => ({ ...b, pagina: p.number })));
  let goed = true;
  for (const titel of EEN_PAGINA) {
    const i = blokken.findIndex(b => b.kind === 'heading' && b.text.trim() === titel);
    if (i < 0) continue; // niet in deze pdf
    let j = i + 1; while (j < blokken.length && blokken[j].kind !== 'heading') j++;
    const paginas = [...new Set(blokken.slice(i, j).map(b => b.pagina))];
    if (paginas.length > 1) {
      goed = false;
      const over = blokken.slice(i, j).filter(b => b.pagina !== paginas[0]).map(b => b.text.trim().slice(0, 60)).join(' | ');
      console.error(`FOUT in ${uit}: "${titel}" past niet op één pagina (pagina's ${paginas.join(', ')}). Op de volgende pagina: ${over}`);
    }
  }
  return goed;
}
async function maakPdf(bron = 'boek.md', uit = 'hoe-economie-werkt.pdf') {
  const pdf = join(BOEK, uit), druk = bron.replace(/\.md$/, '.druk.md'), verslag = join(WERK, uit.replace(/\.pdf$/, '.layout.json'));
  const render = async tekst => { // het sjabloon met de verbeterde pagina's staat apart (boek.druk.md), zodat --pdf altijd van boek.md vertrekt
    writeFileSync(join(WERK, druk), tekst);
    await new Promise((ok, nok) => {
      const netpdf = spawn('netpdf', ['template', 'render', '--template', join(WERK, druk), '--data', join(WERK, 'data.json'), '--output', pdf, '--force', '--report', verslag], { shell: true });
      let uitvoer = ''; netpdf.stdout.on('data', d => { uitvoer += d; }); netpdf.stderr.on('data', d => { uitvoer += d; });
      netpdf.on('error', nok); netpdf.on('close', code => code === 0 ? ok() : nok(new Error(uitvoer)));
    });
    return JSON.parse(readFileSync(verslag, 'utf8').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' '));
  };
  try {
    await verdeel(await legMythes(readFileSync(join(WERK, bron), 'utf8'), render, (naam, svg) => writeFileSync(join(BEELD, naam), svg)), render);
    if (!controleerPaginas(verslag, uit)) process.exitCode = 1;
    console.error(`Klaar: ${pdf}`);
  } catch (e) { console.error(`De pdf is niet gelukt:\n${e.message}`); process.exitCode = 1; }
}
if (process.argv[2] === '--pdf') { await maakPdf(); process.exit(process.exitCode ?? 0); }
// Tekent netpdf tekst in een SVG (netdocs #4, punt 11)? Dan gaan de eigen tekeningen als SVG in de pdf, zonder browser.
// Zo niet, dan fotografeert de browser ze, zoals de grafieken van de site.
function svgTekstInPdf() {
  const map = join(tmpdir(), 'boek-svgtest-' + process.pid); mkdirSync(map, { recursive: true });
  try {
    writeFileSync(join(map, 't.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="40" viewBox="0 0 200 40" font-family="Inter, sans-serif"><text x="100" y="25" font-size="16" font-weight="600" fill="#24152b" text-anchor="middle">Test</text></svg>');
    writeFileSync(join(map, 't.md'), `---\n${LETTERS}markdown:\n---\n![t](t.svg)\n`); writeFileSync(join(map, 'd.json'), '[{}]');
    return spawnSync('netpdf', ['template', 'render', '--template', join(map, 't.md'), '--data', join(map, 'd.json'), '--output', join(map, 't.pdf'), '--force'], { encoding: 'utf8', shell: true }).status === 0;
  } catch { return false; } finally { rmSync(map, { recursive: true, force: true }); }
}
const SVG_PDF = svgTekstInPdf();
console.error(SVG_PDF ? 'netpdf tekent tekst in SVG: de eigen tekeningen gaan als SVG in de pdf' : 'netpdf tekent nog geen tekst in SVG: de eigen tekeningen worden voor de pdf gefotografeerd');
const BROWSER = process.env.BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

// leesvolgorde: [pagina, deel waarmee ze begint]
const PAGINAS = HOOFDSTUKKEN.map(h => [h.naam, h.deel].filter(Boolean));

// 1. de site lokaal serveren
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = createServer(async (req, res) => {
  const pad = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
  let inhoud;
  try { inhoud = /^[\w-]+\.html$/.test(pad) ? bouwPagina(pad.replace('.html', ''), { data: BOEKDATA, boek: true }) : await readFile(join(ROOT, pad)); }
  catch (e) { if (/^[\w-]+\.html$/.test(pad)) console.error(e.message); res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(pad)] || 'application/octet-stream' }); res.end(inhoud);
}).listen(0);
const BASIS = `http://127.0.0.1:${server.address().port}/`;

// 2. een onzichtbare browser starten en besturen via het DevTools-protocol
const profiel = join(tmpdir(), 'boek-browser-' + process.pid);
const browser = spawn(BROWSER, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profiel}`, '--hide-scrollbars', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', // anders vertraagt Edge de timers van een pagina die het als verborgen ziet
   'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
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
// een stap die na 60 seconden niet klaar is, stopt het script met een melding, in plaats van te blijven wachten
const opTijd = (belofte, wat) => { let t; return Promise.race([belofte, new Promise((_, nok) => { t = setTimeout(() => nok(new Error(`${wat} duurt langer dan 60 seconden`)), 60000); })]).finally(() => clearTimeout(t)); };
const cdp = (method, params = {}, sessionId) => opTijd(new Promise((ok, nok) => { const id = ++volg; wacht.set(id, [ok, nok]); ws.send(JSON.stringify({ id, method, params, sessionId })); }), method);
const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
const pagina = (m, p) => cdp(m, p, sessionId);
await pagina('Page.enable');
const venster = (width, height) => pagina('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false });
const geladen = () => new Promise(ok => { const f = m => { if (m.method === 'Page.loadEventFired' && m.sessionId === sessionId) { luister.splice(luister.indexOf(f), 1); ok(); } }; luister.push(f); });
const open = async url => { const klaar = geladen(); await pagina('Page.navigate', { url }); await opTijd(klaar, 'Laden van ' + url); };
const evalueer = async expr => { const r = await pagina('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };


// 3. de omzetting naar eenvoudige XHTML, uitgevoerd in de pagina zelf.
//    Bronnen, interne links en afbeeldingen worden merktekens die stap 5 invult.
const OMZET = String.raw`(async () => {
  await document.fonts.ready;
  const PAGINA = location.pathname.split('/').pop().replace('.html', '') || 'index';
  const FIGUUR = '.toneel, .lus, .spec, .kring, svg.laf, .taartblok, svg.schijven, .bake, .pov, .cartoon';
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
  // een SVG van de site als losse SVG: vaste kleuren in plaats van css; tekst: de lettergrootte in eenheden van de tekening
  const losseSvg = (svg, tekst) => {
    const [, , breed, hoog] = svg.getAttribute('viewBox').split(/\s+/).map(Number);
    const maak = n => {
      if (n.nodeType !== 1 || /^(title|desc)$/.test(n.tagName)) return '';
      const s = getComputedStyle(n), t = n.tagName === 'text';
      const eigen = [...n.attributes].filter(a => !/^(style|class|fill|stroke|stroke-width|stroke-dasharray|font-size|font-weight)$/.test(a.name)).map(a => ' ' + a.name + '="' + attr(a.value) + '"').join('');
      const stijl = n.tagName === 'g' ? '' : ' fill="' + s.fill + '"' + (s.stroke === 'none' ? '' : ' stroke="' + s.stroke + '" stroke-width="' + parseFloat(s.strokeWidth) + '"' + (s.strokeDasharray === 'none' ? '' : ' stroke-dasharray="' + s.strokeDasharray.replace(/px/g, '') + '"')) + (t ? ' font-size="' + tekst + '"' : '');
      return '<' + n.tagName + eigen + stijl + '>' + (t ? esc(n.textContent) : [...n.children].map(maak).join('')) + '</' + n.tagName + '>';
    };
    return { breed, hoog, inhoud: [...svg.children].map(maak).join('') };
  };
  const schoon = el => el.textContent.replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim();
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
        const fig = { nr, tool: tool ? k.id : '', kring: k.matches('.kring'), cartoon: k.dataset.cartoon || '' };
        if (k.matches('.pov')) fig.staven = [...k.children].map(d => ({ label: d.querySelector('span').textContent.trim(), tekst: d.querySelector('b').textContent.trim() }));
        if (k.matches('.bake')) fig.delen = [...k.querySelectorAll('.keys span')].map(e => e.textContent.trim());
        if (k.matches('.lus')) fig.cirkel = [...k.querySelectorAll(':scope > div')].map(d => ({ kop: schoon(d.querySelector('b')), tekst: schoon(d.querySelector('p')) }));
        if (k.matches('.spec')) { const ends = k.querySelectorAll('.ends span'); fig.schaal = { punten: [...k.querySelectorAll('.dots > div')].map(d => ({ naam: schoon(d), plek: parseFloat(d.style.left), rij: d.matches('.top') ? 2 : d.matches('.hi') ? 1 : 0 })), pijl: schoon(k.querySelector('.move')), zone: schoon(k.querySelector('.zone')), links: schoon(ends[0]), rechts: schoon(ends[1]) }; }
        if (k.matches('.taartblok')) { const rijen = [...k.querySelectorAll('.taartlegende li')]; fig.taart = { getal: schoon(k.querySelector('.taartgetal')), eenheid: schoon(k.querySelector('.taartlabel')), delen: [...k.querySelectorAll('.taart path')].map((e, i) => ({ d: e.getAttribute('d'), kleur: e.getAttribute('fill'), naam: schoon(rijen[i]).replace(schoon(rijen[i].querySelector('b')), '').trim(), tekst: schoon(rijen[i].querySelector('b')) })) }; }
        if (k.matches('svg')) fig.svg = losseSvg(k, k.matches('.schijven') ? 15 : 12);
        if (k.matches('svg') && k.nextElementSibling?.matches('.yout.leg')) fig.legende = [...k.nextElementSibling.children].map(d => ({ naam: schoon(d.querySelector('span')), tekst: schoon(d.querySelector('b')), kleur: getComputedStyle(d).borderTopColor, streep: getComputedStyle(d).borderTopStyle === 'dashed' }));
        if (k.nextElementSibling?.matches('.yout.leg')) { kids[i + 1].setAttribute('data-boekfig', nr); i++; } // de legende hoort bij de grafiek
        figuren.push(fig);
        const id = k.id || (tool ? k.closest('section')?.id : '');
        if (k.id) ids.push(k.id);
        const titel = tool ? (k.dataset.boekTitel || kop(k)) : (k.getAttribute('aria-label') || k.querySelector('h3')?.textContent || k.querySelector('[aria-label]')?.getAttribute('aria-label') || kop(k)).trim();
        uit.push('<figure' + (k.id ? ' id="' + k.id + '"' : '') + (tool ? ' class="tool"' : '') + '>⟦IMG|' + nr + '|' + attr(titel) + '⟧' +
          (tool || fig.cartoon ? '' : k.matches('.bake') ? '<figcaption><b>' + esc(titel) + '</b> ' + [...k.querySelectorAll('p.small')].map(alinea).join(' ') + '</figcaption>' : onderschrift(uit)) + // de titel en de toelichting staan in het blok zelf
           (tool ? '<figcaption><b>' + esc(titel) + (/[.?!]$/.test(titel) ? '' : '.') + '</b> ' + (k.dataset.boekBijschrift || '').replace(/&(?!(amp|lt|gt|quot|#\d+);)/g, '&amp;') + '' + [...k.querySelectorAll('a.bron')].map(inl).join('') + '</figcaption>' : '') + '</figure>');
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
        const s = k.querySelector('summary');
        if (k.matches('.mythe')) { uit.push('<section class="mythe"><h3>' + alinea(s) + '</h3>' + [...k.children].filter(c => c !== s).flatMap(c => blokken({ children: [c] }, vak)).join('') + '</section>'); continue; }
        uit.push('<h3>' + alinea(s) + '</h3>');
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
  const r = rijen.map(x => ({ ...x, tekst: x.tekst.replace(/≈\s*/g, '± '), waarde: getal(x.tekst) })); // ≈ staat niet in Inter, en de tekst van het boek schrijft ook ±
  if (r.some(x => isNaN(x.waarde))) r.forEach(x => { x.waarde = x.breedte; x.tekst ||= ''; }); // geen getallen: de lengtes van de site
  const alle = re => r.every(x => re.test(x.tekst)), lang = Math.max(...r.map(x => Math.max(x.label.length * (x.nadruk ? 1.06 : 1), x.sub?.length * .8 || 0)));
  return staven(r, { prefix: alle(/^€/) ? '€ ' : '', suffix: alle(/mld/) ? ' mld' : alle(/mln/) ? ' mln' : '', labelBreedte: Math.min(460, Math.max(170, lang * 14 + 30)) });
};

// 4. elke pagina omzetten en afbeeldingen maken
await rm(WERK, { recursive: true, force: true });
await rm(join(BOEK, 'manuscript'), { recursive: true, force: true }); // van een vroegere versie van dit script
await mkdir(BEELD, { recursive: true });
await venster(1280, 900);
let kringBeeld = '';
const cartoons = new Map(); // bestand -> naam van de cartoon
const pngInPdf = new Set(); // eigen tekeningen die toch als foto in de pdf gaan
const INTER = /^[\x20-\x7e\xa0-\xff\u2009\u200b\u2013\u2014\u2018-\u201a\u201c-\u201e\u2022\u2026\u20ac\u2191\u2193\u2212\s]*$/u; // de tekens van inter-latin
const hoofdstukken = [], doelen = new Map(), beelden = new Map(); // doelen: id -> naam van het hoofdstuk; beelden: figuur -> afbeeldingen
const ALLEEN = process.argv[2]; // node tools/boek.mjs basis: alleen die pagina, om snel na te kijken
for (const [naam, deel] of PAGINAS) {
  if (ALLEEN && naam !== ALLEEN) continue;
  await open(BASIS + naam + '.html');
  // geen animaties en overgangen: elke grafiek staat meteen in haar eindstand, zodat er niets te wachten valt
  await evalueer(`(async () => { const st = document.createElement('style'); st.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}'; document.head.append(st);
    await document.fonts.ready; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); })()`);
  const r = await evalueer(OMZET);
  r.ids.forEach(i => doelen.has(i) || doelen.set(i, naam));
  r.gemist.forEach(g => console.error(`  let op: ${naam}: grafiek die geen afbeelding werd: ${g}`));
  for (const fig of r.figuren) {
    const { nr, tool } = fig;
    let teken = tool ? TEKENINGEN[tool] && TEKENINGEN[tool]() : '';
    if (tool && !teken) console.error(`  let op: geen tekening voor ${tool}`);
    if (fig.staven) teken = tekenStaven(fig.staven);
    if (fig.delen) teken = verdeling(fig.delen.map(d => { const m = d.match(/^(.*):\s*€\s*([\d,.]+)/); return [m[1], getal(m[2])]; }));
    if (fig.cirkel) teken = cirkel(fig.cirkel);
    if (fig.schaal) teken = schaal(fig.schaal.punten, fig.schaal);
    if (fig.taart) teken = taart(fig.taart.delen, fig.taart.getal, fig.taart.eenheid);
    if (fig.svg) teken = vanSite(fig.svg, fig.legende);
    if (fig.kring) teken = kringloop();
    const getekend = join(ROOT, 'inhoud', 'cartoons', `${fig.cartoon || tool}.svg`), klaar = (fig.cartoon || tool) && existsSync(getekend);
    if (klaar) teken = readFileSync(getekend, 'utf8').trim(); // een cartoon, of een grafiek met een grap erbij, is al getekend
    else if (teken) teken = metDeHand(teken); // alle figuren in dezelfde getekende stijl als de cartoons
    if (teken) await writeFile(join(BEELD, `${naam}-${nr}.svg`), teken);
    const bestand = `${naam}-${nr}.` + (teken ? 'svg' : 'png'); // de epub neemt een SVG op in de tekst; de pdf neemt de SVG of de foto
    beelden.set(`${naam}-${nr}`, [{ bestand, label: '' }]);
    if (fig.cartoon) cartoons.set(`images/${bestand}`, fig.cartoon);
    if (fig.kring) kringBeeld ||= bestand; // de kringloop komt ook op de cover
    // Inter (latin) heeft niet elk teken, zoals ≈: zo'n tekening gaat als foto in de pdf, tot er een terugvallettertype is
    if (teken && SVG_PDF && INTER.test(teken.replace(/<[^>]+>/g, ''))) continue;
    if (teken) pngInPdf.add(`${naam}-${nr}.svg`);
    let b;
    if (teken) // een eigen tekening: bovenaan de pagina zetten en fotograferen
      b = await evalueer(`(async () => { document.getElementById('boekteken')?.remove(); const d = document.createElement('div'); d.id = 'boekteken';
        d.style.cssText = 'position:absolute;left:0;top:0;z-index:2147483647;background:#fff;padding:24px;width:1000px;box-sizing:content-box;line-height:0;visibility:visible'; d.innerHTML = ${JSON.stringify(teken)};
        document.body.append(d); await document.fonts.ready; scrollTo(0, 0); await new Promise(r => setTimeout(r, 100)); const r = d.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; })()`);
    else // een grafiek van de site, met witte marge rondom
      b = await evalueer(`(async () => { document.getElementById('boekteken')?.remove();
        const els = [...document.querySelectorAll('[data-boekfig="${nr}"]')]; els[0].scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const rs = els.map(e => e.getBoundingClientRect()), m = 17, // de donkere rand rond de kringloop is 18 breed
           x = Math.min(...rs.map(r => r.left)) - m, y = Math.min(...rs.map(r => r.top)) - m;
        document.documentElement.style.background = document.body.style.background = '#fff'; document.body.style.visibility = 'hidden'; document.querySelectorAll('[data-boekfig]').forEach(e => e.style.visibility = ''); els.forEach(e => { e.style.visibility = 'visible';
          // een grafiek op een donkere achtergrond houdt die achtergrond, met wat ruimte rond de tekening
          for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const bg = getComputedStyle(a).backgroundColor; if (bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(bg)) { if (!/255, 255, 255|247|248|249|250/.test(bg)) { e.style.background = bg; e.style.outline = '18px solid ' + bg; } break; } } }); // alleen de grafiek, op wit
        return { x: x + scrollX, y: y + scrollY, w: Math.max(...rs.map(r => r.right)) + m - x, h: Math.max(...rs.map(r => r.bottom)) + m - y }; })()`);
    const { data } = await pagina('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!teken, clip: { x: Math.floor(b.x), y: Math.floor(b.y), width: Math.ceil(b.w), height: Math.ceil(b.h), scale: teken ? 1.5 : 1 } });
    await writeFile(join(BEELD, `${naam}-${nr}.png`), Buffer.from(data, 'base64'));
  }
  hoofdstukken.push({ naam, deel, html: r.html, titel: r.html.match(/<h1[^>]*>(.*?)<\/h1>/)[1] });
  console.error(`${naam}: ${r.html.replace(/<[^>]+>/g, ' ').split(/\s+/).length} woorden, ${r.figuren.length} afbeeldingen`);
}

// 5. bronnen, links en afbeeldingen invullen. Elk hoofdstuk is een apart bestand;
//    de bronnen komen samen in één genummerde lijst achteraan. Een bron die meermaals dient, houdt haar nummer.
const bestandVan = naam => naam + '.xhtml';
const host = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
const ampersand = s => s.replace(/&(?!(amp|lt|gt|quot|#\d+);)/g, '&amp;');
const bronnen = new Map(); // adres -> { n, eerste, regel }
const adres = url => ampersand(url).replace(/\/$/, ''); // de browser zet soms zelf een / achter een adres
const bronRegel = (t, url) => `${t.trim()}${/[?!.]$/.test(t.trim()) ? '' : '.'} <a href="${ampersand(url)}">${host(url)}</a>`;
const invullen = h => {
  let keer = 0;
  let html = h.html
    .replace(/⟦F\|([^|]*)\|([^⟧]*)⟧/g, (_, t, url) => {
      const id = `r-${h.naam}-${++keer}`, s = adres(url);
      if (!bronnen.has(s)) bronnen.set(s, { n: bronnen.size + 1, eerste: `${bestandVan(h.naam)}#${id}`, regel: bronRegel(t, url) });
      const { n } = bronnen.get(s);
      return `<sup class="noot"><a href="bronnen.xhtml#n${n}" id="${id}" epub:type="noteref">${n}</a></sup>`;
    })
    .replace(/⟦L\|([^|]*)\|([^⟧]*)⟧/g, (_, href, t) => {
      const [p, id] = href.split('#'), pagina = p && 'h-' + p.replace('.html', '');
      const doel = id && doelen.has(id) ? id : pagina && doelen.has(pagina) ? pagina : '';
      return doel ? `<a href="${bestandVan(doelen.get(doel))}#${doel}">${t}</a>` : t;
    })
    .replace(/⟦IMG\|(\d+)\|([^⟧]*)⟧/g, (_, nr, t) => beelden.get(`${h.naam}-${nr}`).map(({ bestand, label }) =>
      `<img src="images/${bestand}" alt="${t}${label ? ': ' + label : ''}"/>` + (label ? `<p class="stand">${label}</p>` : '')).join(''))
;
  html = html.replace(/<\/sup><sup class="noot">/g, ',</sup><sup class="noot">'); // twee noten na elkaar: 19,20 en niet 1920
  html = html.replace(/((?:<h[1-4][^>]*>[^<]*(?:<(?!\/h[1-4])[^<]*)*<\/h[1-4]>\s*)+)(<(p|ul|ol)\b[^>]*>[^<]*(?:<(?!\/\3>)[^<]*)*<\/\3>)/g, '<div class="samen">$1$2</div>');
  return html;
};
// de lijst op de site (inhoud/woordenlijst.md) wordt in het boek het laatste deel: alle bronnen met een nummer, en daarna wat nergens geciteerd wordt
let losseBronnen = [];
{
  const w = hoofdstukken.find(h => h.naam === 'woordenlijst'), m = w?.html.match(/<h2 id="bronnen">[\s\S]*?<\/h2>\s*<ul>([\s\S]*?)<\/ul>/);
  if (w && !m) throw new Error('de lijst met bronnen in inhoud/woordenlijst.md is niet gevonden');
  if (m) { w.html = w.html.replace(m[0], ''); losseBronnen = [...m[1].matchAll(/<a href="([^"]+)">([\s\S]*?)<\/a>/g)].map(a => ({ url: adres(a[1]), titel: a[2] })); }
  if (hoofdstukken.length) { doelen.set('bronnen', 'bronnen'); doelen.set('h-bronnen', 'bronnen'); hoofdstukken.push({ naam: 'bronnen', titel: 'Bronnen', html: '' }); }
}
const bronnenlijst = () => {
  const los = losseBronnen.filter(b => !bronnen.has(b.url));
  return `<h1 id="bronnen">Bronnen</h1><p>De nummers in de tekst verwijzen naar deze lijst.</p>
<section class="noten" epub:type="endnotes"><ol>${[...bronnen.values()].map(b => `<li id="n${b.n}"><a href="${b.eerste}">↑</a> ${b.regel}</li>`).join('')}</ol></section>` +
    (los.length ? `<h2>Ook geraadpleegd</h2><ul>${los.map(b => `<li>${bronRegel(b.titel, b.url)}</li>`).join('')}</ul>` : '');
};
const vandaag = new Date().toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' });
// het woord vooraf en "Over dit boek" staan alleen in het boek: inhoud/boek/*.md
const voorwerk = naam => {
  const { meta, boom, noten } = lees(readFileSync(join(ROOT, 'inhoud', 'boek', naam + '.md'), 'utf8'), `inhoud/boek/${naam}.md`);
  return `<h1 id="${naam}">${meta.titel}</h1>
` + html(boom, { data: { ...BOEKDATA, datum: vandaag }, noten, top: false });
};
const VOORAF = voorwerk('woord-vooraf'), OVER = voorwerk('over');

// 6. de cover. Eén ontwerp, 700 punten breed; de hoogte volgt de verhouding. Drie afbeeldingen:
//    boek/cover.png         1800 x 2700 (6 x 9 inch, 300 ppi): in de epub en als eerste blad van de pdf
//    boek/leanpub-cover.png 2100 x 3000 (7 x 10 inch, wat Leanpub vraagt): op te laden bij Leanpub
//    img/cover.png           800 x 1200: voor de startpagina van de site
const fonts = (await readFile(join(ROOT, 'css', 'site.css'), 'utf8')).match(/@font-face\{[^}]*\}/g).join('\n').replace(/\.\.\/fonts\//g, '/fonts/');
const kring = (await readFile(join(ROOT, 'inhoud', 'html', 'index-1.html'), 'utf8')).trim();
async function maakCover(breed, hoog) {
  const B = 700, H = Math.round(B * hoog / breed);
  await venster(B, H);
  await writeFile(join(WERK, 'cover.html'), `<!DOCTYPE html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/css/site.css"><style>${fonts}
html,body{margin:0;width:${B}px;height:${H}px;overflow:hidden}
body.cover{background:radial-gradient(ellipse 85% 42% at 50% 72%,#40224a 0%,#1a0f1f 72%);color:#fff;font-family:Inter,sans-serif;display:flex;flex-direction:column;padding:${Math.round(H * .08)}px 64px ${Math.round(H * .06)}px;box-sizing:border-box}
.cover h1{font:300 112px/.93 "Inter Tight",Inter,sans-serif;letter-spacing:-.04em;margin:0;color:#fff}
.cover .streep{display:block;width:72px;height:5px;background:#ff8fa3;border-radius:3px;margin:40px 0 24px}
.cover .onder{font-size:26px;line-height:1.4;color:#d9cfe0;margin:0;padding:0;max-width:520px}
.cover .beeld{flex:1;display:flex;align-items:center;justify-content:center;margin:24px 0}
.cover .beeld .kring{width:92%;margin:0;padding:0;background:none}
.cover .beeld svg{width:100%;height:auto;display:block}
.cover .auteur{font:600 26px Inter,sans-serif;letter-spacing:.01em;color:#ff8fa3;margin:0}</style></head><body class="donker cover">
<h1>Hoe<br>economie<br>werkt</h1><span class="streep"></span><p class="onder">${ONDERTITEL}</p>
<div class="beeld">${kring}</div><div class="auteur">${AUTEUR}</div></body></html>`);
  await open(BASIS + 'boek/werk/cover.html');
  await evalueer('Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 5000))]).then(() => 1)');
  return Buffer.from((await pagina('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: B, height: H, scale: breed / B / 2 } })).data, 'base64');
}
const cover = await maakCover(1800, 2700);
await writeFile(join(BOEK, 'cover.png'), cover);
await writeFile(join(BOEK, 'leanpub-cover.png'), await maakCover(2100, 3000));
await writeFile(join(ROOT, 'img', 'cover.png'), await maakCover(800, 1200)); // de site toont de cover ook
// 7. de epub (EPUB 3, met een toc.ncx voor oudere lezers)
const xhtml = (titel, body) => `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="nl" xml:lang="nl"><head><meta charset="utf-8"/><title>${titel}</title><link rel="stylesheet" href="stijl.css"/></head><body>\n${body}\n</body></html>`;
// een eigen tekening staat als SVG in de tekst, zodat ze de lettertypes van de epub gebruikt (een <img> kan dat niet)
const metSvg = x => x.replace(/<img src="images\/([\w-]+\.svg)" alt="([^"]*)"\/>/g, (_, f, alt) =>
  readFileSync(join(BEELD, f), 'utf8').replace(/^<svg ([^>]*?) width="[\d.]+" height="[\d.]+"/, `<svg class="tekening" role="img" aria-label="${alt}" $1`));
const LETTERS_EPUB = [['inter-400.woff2', join(ROOT, 'fonts', 'inter-latin-400-normal.woff2')], ['inter-600.woff2', join(ROOT, 'fonts', 'inter-latin-600-normal.woff2')], ['patrick-hand.ttf', join(ROOT, 'tools', 'fonts', 'patrick-hand-regular.ttf')]];
const STIJL = `@font-face{font-family:Inter;font-weight:400;src:url(fonts/inter-400.woff2)}@font-face{font-family:Inter;font-weight:600 700;src:url(fonts/inter-600.woff2)}@font-face{font-family:"Patrick Hand";src:url(fonts/patrick-hand.ttf)}
svg.tekening{display:block;width:100%;height:auto;margin:0 auto}
body{line-height:1.5;font-family:serif}p,li,figcaption{text-align:justify;-webkit-hyphens:auto;hyphens:auto}
h1,h2,h3,h4{font-family:sans-serif;line-height:1.2;page-break-after:avoid;break-after:avoid;-webkit-column-break-after:avoid;page-break-inside:avoid;break-inside:avoid;-webkit-column-break-inside:avoid}
.samen,figure,.vak,.kader,.term{page-break-inside:avoid;break-inside:avoid;-webkit-column-break-inside:avoid}figure img{display:block;max-height:92vh;margin:0 auto}.stand{font:600 .85em sans-serif;margin:.3em 0 1em;text-align:center;page-break-before:avoid;break-before:avoid}figcaption{page-break-before:avoid;break-before:avoid}.klein{font-size:.85em}
.vak{border-top:1px solid #cdb9d4;margin:.9em 0;padding-top:0}.vak:before{content:"";display:block;width:2.6em;height:3px;margin:0 0 .5em;background:#b3264a}.vak h4:first-child{margin-top:0}.vak p:last-child,.kader p:last-child{margin-bottom:.2em}h1{font-size:1.8em;margin:0 0 1em}h2{font-size:1.35em;margin-top:1.6em}h3{font-size:1.1em;margin-top:1.3em}h4{font-size:1em;margin:1em 0 .2em}
.lead{font-size:1.08em}.kader{border:1px solid #e3cfe6;border-left:4px solid #b3264a;border-radius:4px;padding:.5em .9em;margin:1.2em 0;background:#f6eff7}.kader h4:first-child{margin-top:0}
.botst{font-style:italic}figure{margin:1.2em 0}figure img{max-width:100%}figcaption{font-size:.85em;color:#5b3f66;margin-top:.3em}
.noten{font-size:.9em}.noten li{margin-bottom:.3em}sup.noot{font-size:.7em;line-height:0}
.deel{text-align:center;margin-top:35%}.deel p{text-transform:uppercase;letter-spacing:.15em;margin:0}.deel h1{margin-top:.3em}a{color:#b3264a}`;
const bestanden = [];
const voeg = (pad, data, type, extra = {}) => bestanden.push({ pad, data: Buffer.isBuffer(data) ? data : Buffer.from(data), type, ...extra });
voeg('OEBPS/stijl.css', STIJL, 'text/css', { id: 'stijl' });
voeg('OEBPS/cover.xhtml', xhtml(TITEL, `<section epub:type="cover"><img src="images/cover.png" alt="${TITEL}" style="width:100%"/></section>`), 'application/xhtml+xml', { id: 'coverpagina', spine: true });
voeg('OEBPS/images/cover.png', cover, 'image/png', { id: 'cover', props: 'cover-image' });
voeg('OEBPS/woord-vooraf.xhtml', xhtml('Woord vooraf', VOORAF), 'application/xhtml+xml', { id: 'woord-vooraf', spine: true });
voeg('OEBPS/over.xhtml', xhtml('Over dit boek', OVER), 'application/xhtml+xml', { id: 'over', spine: true });
const nav = [];
for (const h of hoofdstukken) {
  if (h.deel) {
    voeg(`OEBPS/deel-${h.naam}.xhtml`, xhtml(h.deel, `<section class="deel" epub:type="part"><p>Deel</p><h1>${h.deel}</h1></section>`), 'application/xhtml+xml', { id: 'deel-' + h.naam, spine: true });
    nav.push({ titel: h.deel, href: `deel-${h.naam}.xhtml`, kids: [] });
  }
  const inhoud = metSvg(h.xhtml = h.naam === 'bronnen' ? bronnenlijst() : invullen(h)); // h.xhtml houdt <img>, voor de pdf
  voeg('OEBPS/' + bestandVan(h.naam), xhtml(h.titel, inhoud), 'application/xhtml+xml', { id: 'h-' + h.naam, spine: true, props: inhoud.includes('<svg') ? 'svg' : '' });
  const item = { titel: h.titel, href: bestandVan(h.naam) };
  if (nav.at(-1)?.kids) nav.at(-1).kids.push(item); else nav.push(item);
}
// alleen de afbeeldingen die een hoofdstuk gebruikt: een SVG staat al in de tekst
const gebruikt = bestanden.map(b => b.pad.endsWith('.xhtml') ? b.data.toString() : '').join('');
for (const f of (await readdir(BEELD)).sort()) if (gebruikt.includes(`images/${f}"`)) voeg('OEBPS/images/' + f, await readFile(join(BEELD, f)), f.endsWith('.svg') ? 'image/svg+xml' : 'image/png', { id: 'img-' + f.replace(/\W/g, '-') });
for (const [f, bron] of LETTERS_EPUB) voeg('OEBPS/fonts/' + f, readFileSync(bron), f.endsWith('.ttf') ? 'font/ttf' : 'font/woff2', { id: 'font-' + f.replace(/\W/g, '-') });
const navLijst = nav.map(n => `<li><a href="${n.href}">${n.titel}</a>${n.kids ? `<ol>${n.kids.map(k => `<li><a href="${k.href}">${k.titel}</a></li>`).join('')}</ol>` : ''}</li>`).join('');
voeg('OEBPS/nav.xhtml', xhtml('Inhoud', `<nav epub:type="toc" id="toc"><h1>Inhoud</h1><ol><li><a href="woord-vooraf.xhtml">Woord vooraf</a></li><li><a href="over.xhtml">Over dit boek</a></li>${navLijst}</ol></nav>`), 'application/xhtml+xml', { id: 'nav', props: 'nav' });
let p = 0;
const np = (n) => `<navPoint id="p${++p}" playOrder="${p}"><navLabel><text>${n.titel}</text></navLabel><content src="${n.href}"/>${(n.kids || []).map(np).join('')}</navPoint>`;
voeg('OEBPS/toc.ncx', `<?xml version="1.0" encoding="utf-8"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${'urn:uuid:5b1d6c2e-8f0a-4c43-9a57-2f3e1d7c9b10'}"/></head><docTitle><text>${TITEL}</text></docTitle><navMap>${np({ titel: 'Woord vooraf', href: 'woord-vooraf.xhtml' }, { titel: 'Over dit boek', href: 'over.xhtml' })}${nav.map(np).join('')}</navMap></ncx>`, 'application/x-dtbncx+xml', { id: 'ncx' });
const opf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="nl">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">urn:uuid:5b1d6c2e-8f0a-4c43-9a57-2f3e1d7c9b10</dc:identifier><dc:creator>${AUTEUR}</dc:creator><dc:title>${TITEL}</dc:title><dc:language>nl</dc:language><dc:description>${ONDERTITEL}</dc:description><dc:source>${SITE}</dc:source><meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</meta><meta name="cover" content="cover"/></metadata>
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
for (const [naam, rood] of [['lijn-punt', '<rect width="34" height="2.4" fill="#b3264a"/>'], ['lijn-slot', '']]) await writeFile(join(BEELD, naam + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="316" height="2.4" viewBox="0 0 316 2.4"><rect width="316" height="0.6" fill="#cdb9d4"/>${rood}</svg>`);
await writeFile(join(WERK, 'data.json'), '[{}]'); // netpdf vraagt records; een boek heeft er één, leeg
const pdfs = [maakPdf()];
// het gratis voorbeeld voor Leanpub: het begin van het boek, tot en met Basis
if (!ALLEEN) {
  const leanpub = lees(readFileSync(join(ROOT, 'inhoud', 'site', 'index.md'), 'utf8')).meta.leanpub;
  await writeFile(join(WERK, 'voorbeeld.md'), naarMarkdown(['woord-vooraf', 'over', 'inleiding', 'basis', 'bronnen'],
    ['### Verder lezen', '', `Dit was het begin van het boek. Het volledige boek, met de hoofdstukken over geld, welvaart, groei, de vrije markt, de overheid, beleid en België, staat op [Leanpub](${leanpub}).`, '']));
  pdfs.push(maakPdf('voorbeeld.md', 'voorbeeld.pdf')); // de twee pdf's tegelijk
}
await Promise.all(pdfs);

// eenvoudige omzetting van de XHTML van een hoofdstuk naar Markdown voor netdocs
function naarMarkdown(alleen, slot = []) { // alleen: de namen van de delen die erin komen; slot: regels aan het einde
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
    .replace(/[\\*_\[\]<>`{}]/g, c => '\\' + c).replace(/[ \t\r\n]+/g, ' ')
    .replace(/₂/g, '2').replace(/≈/g, '±').replace(/↑/g, '');
  // rechte aanhalingstekens worden gekrulde; vorige is het teken ervoor, ook als dat in een ander stuk van de alinea staat
  let vorige = '';
  const krul = t => t.replace(/["']/g, (c, i) => {
    const voor = i ? t[i - 1] : vorige, open = !voor || /[\s(\[\u2018\u201c"'\u2013/]/.test(voor);
    return c === '"' ? (open ? '\u201c' : '\u201d') : open && !/^'(s|t|n|k|m)\b/.test(t.slice(i)) ? '\u2018' : '\u2019';
  });
  const koppen = new Set(), geplaatst = new Set(); // ids van titels in het sjabloon; ids die al gebruikt zijn
  let hoofdstuk = '';
  const tekstVan = k => typeof k === 'string' ? k : k.kids.map(tekstVan).join('');
  const inline = k => {
    if (typeof k === 'string') { const t = k.replace(/&quot;/g, '"'), x = krul(t); if (t) vorige = t.at(-1); return ontsnap(breekAf(x.replace(/€ (?=\d)/g, '€\u00a0'))); }
    const binnen = () => k.kids.map(inline).join('');
    if (k.tag === 'b') { const x = binnen().trim(); return x ? `**${x}**` : ''; }
    if (k.tag === 'i') { const x = binnen().trim(); return x ? `*${x}*` : ''; }
    if (k.tag === 'br') return '\\\n';
    if (k.tag === 'sup' && k.attr.class === 'noot') return `[^${k.kids[0].attr.href.split('#')[1]}]`;
    if (k.tag === 'a') {
      const h = k.attr.href || '';
      if (/^(https?|mailto):/.test(h)) return `[${binnen()}](${h.replace(/&amp;/g, '&').replace(/[()]/g, c => encodeURIComponent(c))})`;
      const [bestand, id] = h.split('#'), doel = id && koppen.has(id) ? id : bestand ? 'h-' + bestand.replace('.xhtml', '') : '';
      return doel && koppen.has(doel) ? `[${binnen()}](#${doel})` : binnen();
    }
    return binnen();
  };
  const alinea = k => (vorige = '', k.kids).map(inline).join('').replace(/ +/g, ' ').replace(/^ | $/g, '').replace(/ ?\\\n ?/g, '\\\n');
  const kaal = x => x.replace(/\u00ad/g, ''); // een titel wordt niet afgebroken, en komt ook in de inhoudsopgave
  const ruimte = cm => [`:::spacer spacingCm=${cm}`, ':::', ''];
  const klein = x => [':::paragraph fontSize=8.5 alignment=left', x, ':::', '']; // bijschriften en bronnen
  const figuur = (k, bron) => { // de tekening, met het bijschrift en de bron eronder in één blok
    const onder = [...k.kids.filter(c => c.tag === 'figcaption').map(alinea), bron].filter(Boolean).reduce((a, x) => a + (/([.?!]\**|\])$/.test(a) ? ' ' : '. ') + x, '').replace(/^\. /, '');
    return [...ruimte(0.3), ...k.kids.filter(c => c.tag && c.tag !== 'figcaption').flatMap(c => blok(c, false)), ...(onder ? klein(onder) : []), ...ruimte(0.4)];
  };
  // een reeks vakjes op de site is in het boek een lijst: boven elk punt een fijne lijn met een kort rood begin, en een dunne lijn als slot.
  // Zijn alle punten kort en zonder noten, dan staat de titel links en de tekst rechts; anders staat de titel erboven. Het gekleurde kader is er alleen voor een inzet
  const lijn = naam => [`:::image path="images/${naam}.svg" width=${TEKSTBREEDTE}`, ':::', ''];
  const lijst = punten => {
    const delen = punten.map(p => { const [kop, ...rest] = p.kids.flatMap(c => c.attr?.class === 'samen' ? c.kids : [c]).filter(c => c.tag || c.trim()); return { p, kop, rest }; });
    const kort = delen.every(d => d.kop?.tag === 'h4' && d.rest.length === 1 && d.rest[0].tag === 'p' && tekstVan(d.rest[0]).length <= 330 && !alinea(d.rest[0]).includes('[^')); // netpdf laat een noot in een tabel stil vallen
    const cel = x => x.replace(/\|/g, '\\|').replace(/\\\n/g, '<br>');
    return [...delen.flatMap((d, i) => [...ruimte(kort && i ? 0.01 : 0.25), ...lijn('lijn-punt'), ...(kort
      ? [':::table header=false borders=none widths="3.2 *"', '|  |  |', '|:--|:--|', `| **${cel(kaal(alinea(d.kop)))}** | ${cel(alinea(d.rest[0]))} |`, ':::', '']
      : [...ruimte(0.1), ...d.p.kids.flatMap(c => blok(c, true))])]), ...ruimte(kort ? 0.01 : 0.25), ...lijn('lijn-slot'), ...ruimte(0.3)];
  };
  // blokken na elkaar; een korte bron na een figuur hoort bij het bijschrift
  const reeks = (kids, vak) => {
    const uit = [], k = kids.filter(c => c.tag || c.trim());
    for (let i = 0; i < k.length; i++) {
      if (k[i].attr?.class === 'vak') { let z = i; while (k[z + 1]?.attr?.class === 'vak') z++; uit.push(...lijst(k.slice(i, z + 1))); i = z; continue; }
      if (k[i].tag !== 'figure') { uit.push(...blok(k[i], vak)); continue; }
      const na = k[i + 1], hoort = na?.tag === 'p' && na.attr.class === 'klein' && tekstVan(na).length < 320;
      uit.push(...figuur(k[i], hoort ? alinea(na) : '')); if (hoort) i++;
    }
    return uit;
  };
  const blok = (k, vak) => { // geeft een lijst regels terug, blokken gescheiden door een lege regel
    if (typeof k === 'string') return k.trim() ? [ontsnap(k).trim(), ''] : [];
    const kop = n => { const id = k.attr.id && !geplaatst.has(k.attr.id) ? k.attr.id : ''; if (id) geplaatst.add(id); return [`${'#'.repeat(n)} ${kaal(alinea(k))}${id ? ` {#${id}}` : ''}`, '']; };
    switch (k.tag) {
      case 'h1': return [':::pageBreak side=right', ':::', '', ':::page header=false', ':::', '', `:::spacer spacingCm=${hoofdstuk === 'woord-vooraf' ? 1 : 2.5}`, ':::', '', ...kop(2)]; // een hoofdstuk begint rechts, zonder kop; het woord vooraf iets hoger, zodat het op één pagina past
      case 'h2': return kop(3);
      // een tussenkop in een kader is ook een kop (niveau 5), zodat de alinea erna niet inspringt
      case 'h3': return vak ? [`##### ${kaal(alinea(k))}`, ''] : kop(4);
      case 'h4': return vak ? [`##### ${kaal(alinea(k))}`, ''] : [...ruimte(0.3), ...kop(5)];
      case 'p': { const x = alinea(k); if (/^\*\*[^*]+\*\*$/.test(x)) return [...(vak ? [] : ruimte(0.3)), `##### ${kaal(x.slice(2, -2))}`, '']; // een vette regel alleen is een tussenkop
        const v = x.match(/^\*\*([^*]+)\*\*\\\n([\s\S]+)$/); if (v) return [...(vak ? [] : ruimte(0.3)), `##### ${kaal(v[1])}`, '', v[2], '']; // een vette eerste regel ook
        if (!x) return [];
        if (k.attr.class === 'term') return [...ruimte(0.1), x, ''];
        if (k.attr.class === 'botst' && !x.includes('*')) return [`*${x}*`, ''];
        if (/^(stand|klein)$/.test(k.attr.class || '')) return vak ? [`*${x}*`, ''] : [...ruimte(0.1), ...klein(x), ...ruimte(0.25)];
        return [x, '']; }
      case 'ul': case 'ol': return [...k.kids.filter(l => l.tag === 'li').map((l, i) => (k.tag === 'ul' ? '- ' : `${i + 1}. `) + alinea(l)), '', ...(vak ? [] : ruimte(0.2))];
      case 'img': if (kringBeeld && k.attr.src.endsWith(kringBeeld.replace(/^.*\//, ''))) return [`:::image path="${k.attr.src}" width=10.4 alignment=center alt="${k.attr.alt || ''}"`, ':::', '']; // de donkere kringloop iets smaller, zodat ze onder haar uitleg past
        if (cartoons.has(k.attr.src) && !/^(laffer|china)$/.test(cartoons.get(k.attr.src))) return [`:::image path="${k.attr.src}" width=8.4 alignment=center alt="${k.attr.alt}"`, ':::', '']; // een cartoon in het midden; een grafiek met een grap over de volle breedte
        if (cartoons.has(k.attr.src)) return [`:::image path="${k.attr.src}" width=${TEKSTBREEDTE} alt="${k.attr.alt}"`, ':::', ''];
        return [`![${ontsnap(k.attr.alt || '')}](${SVG_PDF && !pngInPdf.has(k.attr.src.replace('images/', '')) ? k.attr.src : k.attr.src.replace(/\.svg$/, '.png')})`, ''];
      case 'figure': return figuur(k, '');
      case 'aside': case 'div':
        if (k.attr.class === 'kader') { const r = k.kids.flatMap(c => blok(c, true)); while (r.at(-1) === '') r.pop(); return [...ruimte(0.3), ...r.map(l => l ? '> ' + l : '>'), '', ...ruimte(0.3)]; }
        return reeks(k.kids, vak);
      case 'section':
        if (k.attr.class === 'mythe') { // de plaats op de pagina kiest legMythes in boek-paginas.mjs
          const img = k.kids.find(c => c.tag === 'figure').kids.find(c => c.tag === 'img'), p = k.kids.filter(c => c.tag === 'p').map(alinea).map(x => x.replace(/^(\*\*[^*]+)\*\*\\\n/, '$1.** '));
          if (p.length !== 2) throw new Error('een mythe heeft twee alinea\'s nodig');
          return [`<!--mythe ${JSON.stringify({ titel: krul(tekstVan(k.kids.find(c => c.tag === 'h3')).replace(/&quot;/g, '"').trim()), beeld: img.attr.src, alt: img.attr.alt, fout: p[0], wel: p[1] })}-->`, ''];
        }
        if (k.attr.class === 'noten') return [...k.kids.find(c => c.tag === 'ol').kids.filter(l => l.tag === 'li').map(l =>
          `[^${l.attr.id}]: ${alinea({ kids: l.kids.slice(1) })}`), '', ':::footnotes', ':::', ''];
        return reeks(k.kids, vak);
      default: return reeks(k.kids, vak);
    }
  };
  // eerst alle titels kennen, zodat links vooruit ook werken
  const delen = [['woord-vooraf', VOORAF], ['over', OVER], ...hoofdstukken.map(h => [h.naam, h.xhtml])].filter(([naam]) => !alleen || alleen.includes(naam));
  for (const [, x] of delen) for (const m of x.matchAll(/<h[1-4][^>]*id="([^"]+)"/g)) koppen.add(m[1]);
  const regels = [];
  for (const [naam, x] of delen) {
    hoofdstuk = naam;
    const h = hoofdstukken.find(c => c.naam === naam);
    if (naam === 'bronnen') regels.push(...slot); // in het voorbeeld: verder lezen, en dan pas de bronnen
    if (h?.deel) regels.push(':::pageBreak side=right', ':::', '', ':::page header=false footer=false', ':::', '', ':::spacer spacingCm=6', ':::', '', `# ${h.deel}`, '');
    if (naam === 'woord-vooraf') regels.push(':::pageBreak side=right', ':::', '', ':::page header=false', ':::', '', '# Inhoud', '', ':::toc levels=2', ':::', '');
    const boom = ontleed(x);
    regels.push(...reeks(boom.kids, false));
  }
  const kop = `---
documentTitle: "${TITEL}"
culture: nl-BE
outline: 3
page:
  widthCm: 15.24
  heightCm: 22.86
  marginsCm: [2.0, 2.3, 2.3, 1.8]
  facingPages: true
${LETTERS}theme:
  fontName: "Source Serif"
  fontSize: 10
  accentColor: "#b3264a"
  textColor: "#1f1a22"
  headerText: "{h2}"
  lineHeight: 1.4
  footerText: ""
  pageNumberText: "{page}"
  firstPageFooterText: ""
styles:
  heading: { fontName: "Inter Tight", bold: true, color: "#24152b" }
  h1: { fontSize: 26, spaceAfter: 0.8 }
  h2: { fontSize: 20, spaceBefore: 2.2, spaceAfter: 0.7 }
  h3: { fontSize: 13, spaceBefore: 0.55, spaceAfter: 0.2 }
  h4: { fontSize: 10.5, spaceBefore: 0.4, spaceAfter: 0.12 }
  h5: { fontSize: 10, spaceBefore: 0, spaceAfter: 0.1 }
  paragraph: { alignment: justify, spaceAfter: 0, firstLineIndent: 0.5 }
  list: { alignment: left, spaceAfter: 0.08 }
  table:
    body: { fontSize: 9.5 }
  quote: { fontSize: 9.5, color: "#2f2136", alignment: justify, background: "#f7f2f8", padding: 0.28 }
markdown:
  breaks: false
  blankLines: collapse
---
${existsSync(join(BOEK, 'cover.png')) ? `
:::page header=false footer=false pageNumber=false
:::

:::image path="../cover.png" left=0 top=0 width=15.24 height=22.86 keepAspectRatio=false alt="Cover: ${TITEL}"
:::

:::pageBreak side=right
:::
` : ''}
:::page header=false footer=false
:::

:::spacer spacingCm=6
:::

:::paragraph left=2 top=5.5 width=11.2 fontSize=34 bold=true alignment=left
${TITEL}
:::

:::paragraph left=2 top=9.2 width=11.2 fontSize=13 italic=true alignment=left
${ONDERTITEL}
:::

:::paragraph left=2 top=19.5 width=11.2 fontSize=11 alignment=left
${AUTEUR}
:::


`;
  // een titel en een nieuwe pagina brengen hun eigen witruimte mee, en twee keer wit na elkaar is te veel
  const wit = ':::spacer spacingCm=0\\.\\d+\n:::\n+', tekst = regels.join('\n')
    .replace(new RegExp(wit + '(?=#{1,4} |:::pageBreak|:::spacer|:::footnotes)', 'g'), '').replace(new RegExp('(^#+ .*\n+)' + wit + '(?=(> |:::image path="images/lijn)?)', 'gm'), (_, titel, vak) => titel + (vak ? ':::spacer spacingCm=0.12\n:::\n\n' : ''));
  if (/^\|.*\[\^/m.test(tekst)) throw new Error('een noot in een tabel: netpdf laat die weg');
  return kop + tekst.replace(/\n{3,}/g, '\n\n').replace(/\](?=\[\^)/g, '],') + '\n'; // twee noten na elkaar: 19,20
}
process.exit(process.exitCode ?? 0);
