// Maakt van de site een e-boek: boek/hoe-economie-werkt.epub, met een cover in boek/cover.png.
// Gebruik: node tools/boek.mjs
// Nodig: Node.js 22 of nieuwer en Microsoft Edge (of Chrome: zet dan BROWSER=pad/naar/chrome.exe).
// Het script opent elke pagina in een onzichtbaar browservenster, haalt de tekst eruit, maakt een
// afbeelding van elke rekentool en grafiek, en zet alles samen in een epub. De site zelf verandert niet.
// De pdf volgt later met netdocs (zie https://github.com/co-creative/netdocs/issues/3).

import { createServer } from 'node:http';
import { readFile, readdir, mkdir, rm, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { deflateRawSync, crc32 } from 'node:zlib';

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

// 3. de omzetting naar eenvoudige XHTML, uitgevoerd in de pagina zelf.
//    Bronnen, interne links en afbeeldingen worden merktekens die stap 5 invult.
const OMZET = String.raw`(async () => {
  await document.fonts.ready;
  const PAGINA = location.pathname.split('/').pop().replace('.html', '') || 'index';
  const FIGUUR = '.toneel, .lus, .spec, .kring, svg.laf, .taartblok, svg.schijven';
  const SLA_OVER = 'nav, script, style, footer, button, input, select, label, form, .volgend, .tabs, .balk, .knop, #delen, #rekenen';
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
    return binnen();
  };
  const alinea = el => inl(el).replace(/\s+⟦F/g, '⟦F').replace(/ +/g, ' ').trim();

  const blokken = (el, vak) => {
    const uit = [], kids = [...el.children];
    for (let i = 0; i < kids.length; i++) {
      const k = kids[i], t = k.tagName;
      if (!zichtbaar(k) || k.matches(SLA_OVER)) continue;
      if (k.matches(FIGUUR)) {
        const nr = figuren.length + 1; k.setAttribute('data-boekfig', nr); figuren.push(nr);
        const tool = k.matches('.toneel');
        const id = k.id || (tool ? k.closest('section')?.id : '');
        if (k.id) ids.push(k.id);
        const titel = tool ? 'Rekentool: ' + kop(k) : (k.getAttribute('aria-label') || k.querySelector('[aria-label]')?.getAttribute('aria-label') || kop(k)).trim();
        let onder = tool ? [...k.querySelectorAll(':scope > p.small, :scope > .paneel > p.small')].map(alinea).join(' ') : '';
        if (tool) onder += (onder ? ' ' : '') + 'Probeer het zelf op <a href="' + '${SITE}' + PAGINA + '.html' + (id ? '#' + id : '') + '">hoe-economie-werkt.be</a>.';
        uit.push('<figure' + (k.id ? ' id="' + k.id + '"' : '') + (tool ? ' class="tool"' : '') + '>⟦IMG|' + nr + '|' + attr(titel) + '⟧' +
          (tool ? '<figcaption><b>' + esc(titel) + (/[.?!]$/.test(titel) ? '' : '.') + '</b> ' + onder + '</figcaption>' : '') + '</figure>');
        continue;
      }
      if (k.matches('.hb, .yout.leg > div')) { // staafjes worden een lijst
        const lijst = [];
        while (i < kids.length && kids[i].matches('.hb, .yout.leg > div')) {
          const h = kids[i++], sp = h.querySelector('span'), sub = sp?.querySelector('small');
          const naam = sp ? [...sp.childNodes].filter(c => c !== sub).map(c => c.textContent).join('').trim() : '';
          lijst.push('<li>' + esc(naam) + (sub ? ' (' + esc(sub.textContent.trim()) + ')' : '') + ': <b>' + esc(h.querySelector('b')?.textContent.trim() || '') + '</b></li>');
        }
        i--; uit.push('<ul class="staven">' + lijst.join('') + '</ul>'); continue;
      }
      if (t === 'H1') { // de titel van het tabblad is preciezer: de drie Belgische pagina's heten allemaal 'België'
        const naam = PAGINA === 'index' ? 'Inleiding' : document.title.split(' – ')[0].replace(/^België: (.)/, (_, c) => c.toUpperCase());
        uit.push('<h1 id="h-' + PAGINA + '">' + esc(naam) + '</h1>'); ids.push('h-' + PAGINA); continue;
      }
      if (t === 'H2') { uit.push('<h2' + idVan(k) + '>' + alinea(k) + '</h2>'); continue; }
      if (t === 'H3' || t === 'H4') { uit.push(vak ? '<h4>' + alinea(k) + '</h4>' : '<h3' + idVan(k) + '>' + alinea(k) + '</h3>'); continue; }
      if (t === 'P') { const x = alinea(k); if (x) uit.push('<p' + (k.matches('.botst') ? ' class="botst"' : k.matches('.lead') ? ' class="lead"' : '') + '>' + x + '</p>'); continue; }
      if (t === 'UL' || t === 'OL') { const l = t.toLowerCase(); uit.push('<' + l + '>' + [...k.children].filter(zichtbaar).map(li => '<li>' + alinea(li) + '</li>').join('') + '</' + l + '>'); continue; }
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
      if (/^(B|STRONG)$/.test(t)) { uit.push('<h4>' + alinea(k) + '</h4>'); continue; }
      if (k.children.length === 0 && k.textContent.trim() && /^(DIV|SPAN|SMALL)$/.test(t)) { uit.push('<p>' + alinea(k) + '</p>'); continue; }
      uit.push(...blokken(k, vak));
    }
    return uit.filter(Boolean);
  };
  return { html: blokken(document.body).join('\n'), figuren, ids };
})()`;

// 4. elke pagina omzetten en afbeeldingen maken
await rm(WERK, { recursive: true, force: true });
await rm(join(BOEK, 'manuscript'), { recursive: true, force: true }); // van een vroegere versie van dit script
await mkdir(BEELD, { recursive: true });
await venster(1280, 900);
const hoofdstukken = [], doelen = new Map(); // id -> naam van het hoofdstuk
for (const [naam, deel] of PAGINAS) {
  await open(BASIS + naam + '.html');
  await evalueer('new Promise(r => setTimeout(r, 400))');
  const r = await evalueer(OMZET);
  r.ids.forEach(i => doelen.has(i) || doelen.set(i, naam));
  for (const nr of r.figuren) {
    // in beeld brengen, zodat bewegende tools spelen, en wachten tot ze stilstaan
    const b = await evalueer(`(async () => { const el = document.querySelector('[data-boekfig="${nr}"]'); el.scrollIntoView({ block: 'center', behavior: 'instant' });
      await new Promise(r => setTimeout(r, 2500)); const b = el.getBoundingClientRect(); return { x: b.left + scrollX, y: b.top + scrollY, w: b.width, h: b.height }; })()`);
    const { data } = await pagina('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: Math.floor(b.x), y: Math.floor(b.y), width: Math.ceil(b.w), height: Math.ceil(b.h), scale: 1 } });
    await writeFile(join(BEELD, `${naam}-${nr}.png`), Buffer.from(data, 'base64'));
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
    .replace(/⟦IMG\|(\d+)\|([^⟧]*)⟧/g, (_, nr, t) => `<img src="images/${h.naam}-${nr}.png" alt="${t}"/>`);
  html = html.replace(/<\/sup><sup class="noot">/g, ',</sup><sup class="noot">'); // twee noten na elkaar: 19,20 en niet 1920
  if (noten.length) html += `\n<section class="noten" epub:type="endnotes"><h2>Noten</h2><ol>${noten.join('')}</ol></section>`;
  return html;
};
const vandaag = new Date().toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' });
const OVER = `<h1 id="over">Over dit boek</h1>
<p>Dit boek is de tekst van de website <a href="${SITE}">hoe-economie-werkt.be</a>. Het legt de basis van economie uit in gewone taal en past die toe op België.</p>
<p>Op de site staan rekentools: kleine simulaties waarin je zelf iets verandert en ziet wat er dan gebeurt. In dit boek staat van elke tool een afbeelding, met een link naar de tool op de site.</p>
<p>De cijfers en bronnen zijn die van de site op ${vandaag}. De bronnen staan als genummerde noten aan het einde van elk hoofdstuk.</p>`;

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
const STIJL = `body{line-height:1.5}
h1,h2,h3,h4{font-family:sans-serif;line-height:1.2}h1{font-size:1.8em;margin:0 0 1em}h2{font-size:1.35em;margin-top:1.6em}h3{font-size:1.1em;margin-top:1.3em}h4{font-size:1em;margin:1em 0 .2em}
.lead{font-size:1.08em}.kader{border-left:3px solid #b3264a;padding:.4em .8em;margin:1em 0;background:#f3ecf5}.kader h4:first-child{margin-top:0}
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
  voeg('OEBPS/' + bestandVan(h.naam), xhtml(h.titel, invullen(h)), 'application/xhtml+xml', { id: 'h-' + h.naam, spine: true });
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
process.exit(0);
