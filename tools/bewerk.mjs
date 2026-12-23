// Lokale editor: node tools/bewerk.mjs [--poort 4321] [--map <sitemap>]
// Toont de echte pagina's, maakt de tekst bewerkbaar en schrijft alleen de gewijzigde stukjes terug.
// In de HTML-bestanden zelf komt niets van de editor terecht.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { lijst, doe, zetBestand } from './opmerkingen.mjs';
import { isMd, mdBestand, eenheden, pasToeMd, deelMd } from './bewerk-md.mjs';
import { bouwSite, alleRekentools } from './bouw.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const INLINE = new Set(['b', 'strong', 'i', 'em', 'a', 'sup', 'sub', 'br', 'small', 'span']);
const LEEG = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const eol = s => (s.includes('\r\n') ? '\r\n' : '\n');
const hash = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const kaal = s => s.replace(/\s+/g, ' ').trim();
const attr = (n, naam) => (n.attrs.match(new RegExp(`(?:^|\\s)${naam}="([^"]*)"`)) || [])[1];
const klasse = (n, k) => (attr(n, 'class') || '').split(/\s+/).includes(k);

/* ---- HTML lezen, met de plaats van elk element in de bron ---- */
export function boom(src) {
  const wortel = { tag: '#', attrs: '', kids: [], teksten: [], ouder: null };
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(script|style)\b[\s\S]*?<\/\1>|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
  let nu = wortel, pos = 0, m;
  const tekst = (a, b) => { if (src.slice(a, b).trim()) nu.teksten.push([a, b]); };
  while ((m = re.exec(src))) {
    tekst(pos, m.index);
    pos = re.lastIndex;
    if (!m[3]) continue;
    const tag = m[3].toLowerCase();
    if (m[2]) {
      if (nu.tag !== tag) throw new Error(`</${tag}> sluit <${nu.tag}> (teken ${m.index})`);
      nu.closeStart = m.index; nu.end = pos; nu = nu.ouder;
      continue;
    }
    const n = { tag, attrs: m[4], start: m.index, openEnd: pos, closeStart: pos, end: pos, kids: [], teksten: [], ouder: nu };
    nu.kids.push(n);
    if (!LEEG.has(tag) && !m[4].endsWith('/')) nu = n;
  }
  if (nu !== wortel) throw new Error(`<${nu.tag}> wordt niet gesloten`);
  return wortel;
}
const voorouders = n => { const r = []; for (let o = n; o && o.tag !== '#'; o = o.ouder) r.push(o); return r; };
const nakomelingen = n => n.kids.flatMap(k => [k, ...nakomelingen(k)]);

/* ---- wat is bewerkbaar? ---- */
export function ontleed(src, dynamisch) {
  const teksten = [], blokken = [];
  const vast = n => !dynamisch.has(attr(n, 'id'));
  const isBlok = n => {
    if (nakomelingen(n).concat(n).some(x => attr(x, 'id') !== undefined)) return false;
    if (['p', 'li', 'h3', 'details'].includes(n.tag)) return true;
    if (n.tag !== 'div') return false;
    return ['box', 'opt', 'note', 'hb'].some(k => klasse(n, k)) || n.ouder.tag === 'dl' || ['circle', 'kpi', 'exp'].some(k => klasse(n.ouder, k));
  };
  const loop = (n, inSvg) => {
    if (!vast(n) || n.tag === 'head') return;
    const svg = inSvg || n.tag === 'svg';
    if (!svg && n.ouder.tag !== '#' && isBlok(n)) blokken.push(n);
    if (n.teksten.length) {
      const puur = nakomelingen(n).every(k => INLINE.has(k.tag) && vast(k));
      if (n.tag === 'text' && puur) { teksten.push({ n, van: n.openEnd, tot: n.closeStart, svg: true }); return; }
      if (puur && !svg && n.tag !== 'button' && n.tag !== 'summary') { teksten.push({ n, van: n.openEnd, tot: n.closeStart }); return; }
      if (!svg) for (const [a, b] of n.teksten) {
        const s = src.slice(a, b);
        teksten.push({ n, van: a + s.length - s.trimStart().length, tot: b - (s.length - s.trimEnd().length), omhul: true });
      }
    }
    n.kids.forEach(k => loop(k, svg));
  };
  boom(src).kids.forEach(k => loop(k, false));
  teksten.sort((a, b) => a.van - b.van);
  return { teksten, blokken };
}

const vervang = (src, stukken) => {
  stukken.sort((a, b) => b.van - a.van || b.tot - a.tot).forEach(s => { src = src.slice(0, s.van) + s.door + src.slice(s.tot); });
  return src;
};
export function toon(src, dynamisch, kop) {
  const { teksten, blokken } = ontleed(src, dynamisch), bij = [];
  const extra = new Map();
  const merk = (n, s) => extra.set(n, (extra.get(n) || '') + s);
  teksten.forEach((t, i) => (t.omhul
    ? bij.push({ van: t.van, tot: t.tot, door: `<span data-e="${i}">${src.slice(t.van, t.tot)}</span>` })
    : merk(t.n, ` data-e="${i}"`)));
  blokken.forEach((n, i) => merk(n, ` data-b="${i}"`));
  for (const [n, s] of extra) { const p = n.start + 1 + n.tag.length; bij.push({ van: p, tot: p, door: s }); }
  const h = src.indexOf('</head>');
  bij.push({ van: h, tot: h, door: kop });
  return vervang(src, bij);
}

/* ---- wat uit de browser komt, opschonen ---- */
export function schoon(html, oud) {
  const stapel = [];
  let uit = '', pos = 0, m;
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
  const tekst = s => { uit += s.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/&amp;(lt|gt|amp);/g, '&amp;$1;'); };
  while ((m = re.exec(html))) {
    tekst(html.slice(pos, m.index).replace(/&lt;/g, '\u0001').replace(/&gt;/g, '\u0002'));
    pos = re.lastIndex;
    if (!m[2]) continue;
    const tag = m[2].toLowerCase(), n = { attrs: m[3] };
    if (m[1]) { if (stapel.length) uit += stapel.pop(); continue; }
    if (tag === 'br') { uit += '<br>'; continue; }
    if (LEEG.has(tag)) continue;
    let a = '';
    let mag = INLINE.has(tag);
    const k = attr(n, 'class');
    if (tag === 'a') { const u = attr(n, 'href') || ''; mag = magLink(u); const t = attr(n, 'title'); a = ` href="${u}"` + (t ? ` title="${t}"` : ''); }
    if (tag === 'span' && !k) mag = false;
    if (mag && k && /^[\w -]+$/.test(k)) a = ` class="${k}"` + a;
    uit += mag ? `<${tag}${a}>` : ['div', 'p'].includes(tag) ? ' ' : '';
    stapel.push(mag ? `</${tag}>` : '');
  }
  tekst(html.slice(pos).replace(/&lt;/g, '\u0001').replace(/&gt;/g, '\u0002'));
  while (stapel.length) uit += stapel.pop();
  uit = uit.replace(/\u0001/g, '&lt;').replace(/\u0002/g, '&gt;').replace(/\u00ad/g, '&shy;');
  uit = /&nbsp;|\u00a0/.test(oud) ? uit.replace(/\u00a0/g, '&nbsp;') : uit.replace(/&nbsp;|\u00a0/g, ' ');
  return uit.replace(/<(b|strong|i|em|small|sup|sub)><\/\1>/g, '').replace(/(<br>\s*)+$/, '');
}
const magLink = u => /^(https?:\/\/|mailto:|#)/i.test(u) || /^[\w./-]+(#[\w-]*)?$/.test(u);

/* ---- wijzigingen toepassen op de bron ---- */
export function pasToe(src, dynamisch, edits, op) {
  const { teksten } = ontleed(src, dynamisch), paren = [], leeg = [];
  const nl = eol(src);
  let uit = vervang(src, edits.flatMap(({ i, html }) => {
    const t = teksten[i];
    if (!t) throw new Error('Onbekend tekststuk ' + i);
    const oud = src.slice(t.van, t.tot);
    let door = t.svg ? html.replace(/&(?!\w+;)/g, '&amp;').replace(/</g, '&lt;') : schoon(html, oud);
    door = door.replace(/\r?\n/g, nl);
    if (!kaal(door.replace(/<[^>]+>/g, ''))) { leeg.push(i); return []; }
    if (door === oud) return [];
    paren.push({ n: t.n, oud, nieuw: door });
    return [{ van: t.van, tot: t.tot, door }];
  }));
  if (op) uit = blokOp(uit, dynamisch, op);
  ontleed(uit, dynamisch); // gooit een fout als de HTML niet meer klopt
  return { uit, paren, leeg };
}
function blokOp(src, dynamisch, { soort, b }) {
  const { blokken } = ontleed(src, dynamisch), n = blokken[b];
  if (!n) throw new Error('Onbekend blok');
  const wit = src.slice(0, n.start).match(/\s*$/)[0], stuk = src.slice(n.start, n.end);
  if (soort === 'dupliceer') return src.slice(0, n.end) + wit + stuk + src.slice(n.end);
  if (soort === 'nieuw') return src.slice(0, n.end) + wit + `<${n.tag}>Nieuwe tekst</${n.tag}>` + src.slice(n.end);
  if (soort === 'verwijder') return src.slice(0, n.start - wit.length) + src.slice(n.end);
  const rij = n.ouder.kids, k = rij.indexOf(n) + (soort === 'omhoog' ? -1 : 1), z = rij[k];
  if (!['omhoog', 'omlaag'].includes(soort)) throw new Error('Onbekende actie');
  if (!z || !blokken.includes(z)) throw new Error('Dit blok kan niet verder schuiven.');
  const [x, y] = n.start < z.start ? [n, z] : [z, n];
  return src.slice(0, x.start) + src.slice(y.start, y.end) + src.slice(x.end, y.start) + src.slice(x.start, x.end) + src.slice(y.end);
}

/* Titels en inleidingen staan op meer plaatsen (menu, inhoudsopgave, 'Volgend deel'). Die lopen mee. */
export function deel(src, dynamisch, paren, zelfde) {
  const zone = n => voorouders(n).some(o => ['nav', 'footer'].includes(o.tag) || ['deelkop', 'volgend', 'delen'].some(k => klasse(o, k)));
  const na = s => (s.match(/^<b>[\s\S]*?<\/b>([\s\S]+)$/) || [])[1];
  const plat = s => s.replace(/<[^>]+>/g, '').replace(/"/g, '&quot;');
  for (const { n, oud, nieuw } of paren) {
    const h2 = n.tag === 'h2';
    if (!(h2 && zelfde) && !zone(n)) continue;
    const van = [[oud, nieuw]];
    if (na(oud) && na(nieuw)) van.push([na(oud), na(nieuw)]);
    const stukken = [];
    for (const t of ontleed(src, dynamisch).teksten) {
      if (!zone(t.n) || (h2 && !voorouders(t.n).some(o => klasse(o, 'inhoud')))) continue;
      const s = src.slice(t.van, t.tot);
      for (const [a, b] of van) {
        if (kaal(s) === kaal(a)) { stukken.push({ van: t.van, tot: t.tot, door: b }); break; }
        if (na(s) && kaal(na(s)) === kaal(a)) { stukken.push({ van: t.tot - na(s).length, tot: t.tot, door: b }); break; }
      }
    }
    src = vervang(src, stukken);
    if (h2) continue;
    const kop = src.indexOf('</head>');
    let head = src.slice(0, kop);
    for (const [a, b] of van) head = head.split(`content="${plat(a)}"`).join(`content="${plat(b)}"`);
    head = head.split(`${plat(oud)} – Hoe economie werkt`).join(`${plat(nieuw)} – Hoe economie werkt`);
    src = head + src.slice(kop);
  }
  return src;
}

/* ---- server ---- */
export function start({ map, poort }) {
  const token = crypto.randomBytes(16).toString('hex'), terug = [];
  const lees = f => fs.readFileSync(path.join(map, f), 'utf8');
  const paginas = () => fs.readdirSync(map).filter(f => /^[\w-]+\.html$/.test(f) && !f.startsWith('rekentool-')); // de pagina's van de rekentools worden gemaakt uit de hoofdstukken
  const dyn = () => new Set([...lees('js/site.js').matchAll(/\$\('([\w-]+)'\)/g)].map(m => m[1]));
  const SOORT = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };
  const schrijf = nieuw => {
    const voor = {};
    for (const f in nieuw) { voor[f] = lees(f); }
    const klaar = [];
    try { for (const f in nieuw) { zetBestand(path.join(map, f), nieuw[f]); klaar.push(f); } } catch (e) {
      klaar.forEach(f => zetBestand(path.join(map, f), voor[f])); // alles of niets
      throw new Error(`Opslaan is niet gelukt (${e.code || e.message}). Probeer opnieuw.`);
    }
    return voor;
  };
  // een pagina uit inhoud/*.md: de editor schrijft in de .md en bouwt de pagina opnieuw
  const relPad = f => path.relative(map, f).replace(/\\/g, '/');
  const bron = pagina => isMd(map, pagina) ? lees(relPad(mdBestand(map, pagina))) : lees(pagina);
  const opslaanMd = ({ pagina, hash: h, edits = [], op }) => {
    const mdf = relPad(mdBestand(map, pagina)), src = lees(mdf), d = dyn();
    if (hash(src) !== h) return { fout: 'Het bestand is intussen buiten de editor gewijzigd. Kopieer je tekst en herlaad de pagina.' };
    const { uit, leeg, paren } = pasToeMd(map, pagina, src, d, edits, op, schoon);
    const mds = Object.fromEntries(paginas().filter(f => isMd(map, f) && f !== pagina).map(f => [relPad(mdBestand(map, f)), lees(relPad(mdBestand(map, f)))]));
    const nieuw = { ...deelMd(mds, paren) };
    if (uit !== src) nieuw[mdf] = uit;
    let naHtml = [];
    // eerst de .md schrijven, dan de site opnieuw bouwen (een hoofdstuk staat ook op de startpagina en bij de rekentools); alles samen terug te draaien
    const allesNieuw = { ...nieuw };
    if (Object.keys(nieuw).length) {
      const voor = schrijf(nieuw);
      try { const site = Object.fromEntries(Object.entries(bouwSite(map)).filter(([f, h]) => !fs.existsSync(path.join(map, f)) || lees(f).replace(/\r\n/g, '\n') !== h)); naHtml = Object.keys(site); Object.assign(allesNieuw, site); Object.assign(voor, schrijf(site)); }
      catch (e) { schrijf(voor); throw e; }
      terug.push({ voor, na: allesNieuw }); if (terug.length > 100) terug.shift();
    }
    return { hash: hash(lees(mdf)), leeg, herlaad: !!op, ook: naHtml.filter(f => f !== pagina), terug: terug.length };
  };
  const opslaan = ({ pagina, hash: h, edits = [], op }) => {
    if (!paginas().includes(pagina)) throw new Error('Onbekende pagina');
    if (isMd(map, pagina)) return opslaanMd({ pagina, hash: h, edits, op });
    const src = lees(pagina), d = dyn();
    if (hash(src) !== h) return { fout: 'Het bestand is intussen buiten de editor gewijzigd. Kopieer je tekst en herlaad de pagina.' };
    const { uit, paren, leeg } = pasToe(src, d, edits, op), nieuw = {};
    for (const f of paginas()) {
      const oud = lees(f), n = deel(f === pagina ? uit : oud, d, paren, f === pagina);
      if (n !== oud) nieuw[f] = n;
    }
    if (Object.keys(nieuw).length) { terug.push({ voor: schrijf(nieuw), na: nieuw }); if (terug.length > 100) terug.shift(); }
    return { hash: hash(lees(pagina)), leeg, herlaad: !!op || (nieuw[pagina] ?? src) !== uit, ook: Object.keys(nieuw).filter(f => f !== pagina), terug: terug.length };
  };
  const ongedaan = () => {
    const s = terug.at(-1);
    if (!s) return { fout: 'Er is niets om terug te draaien.' };
    if (Object.keys(s.na).some(f => lees(f) !== s.na[f])) return { fout: 'Een bestand is intussen buiten de editor gewijzigd; terugdraaien kan niet veilig.' };
    schrijf(s.voor); terug.pop();
    return { herlaad: true };
  };
  const opmerking = v => {
    if (v.actie === 'nieuw' && !paginas().includes(v.pagina)) throw new Error('Onbekende pagina');
    return { opmerkingen: doe(map, v, 'jij') };
  };
  const server = http.createServer((req, res) => {
    const stuur = (code, type, data) => { res.writeHead(code, { 'Content-Type': type + (/text|json/.test(type) ? '; charset=utf-8' : ''), 'Cache-Control': 'no-store' }); res.end(data); };
    const p = server.address().port;
    // alleen deze computer, en geen andere websites die stiekem naar de editor sturen
    if (![`localhost:${p}`, `127.0.0.1:${p}`].includes(req.headers.host)) return stuur(403, 'text/plain', 'Geen toegang');
    let url;
    try { url = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return stuur(400, 'text/plain', 'Ongeldig adres'); }
    if (req.method === 'POST') {
      if (req.headers['x-bewerk'] !== token) return stuur(403, 'text/plain', 'Geen toegang');
      const delen = []; let lengte = 0;
      req.on('data', c => { lengte += c.length; if (lengte > 5e6) req.destroy(); else delen.push(c); });
      req.on('end', () => {
        let r;
        try {
          const data = JSON.parse(Buffer.concat(delen).toString('utf8') || '{}');
          const doen = { '/__bewerk/ongedaan': ongedaan, '/__bewerk/opslaan': opslaan, '/__bewerk/opmerking': opmerking }[url];
          r = doen ? doen(data) : { fout: 'Onbekend' };
        } catch (e) { r = { fout: e.message }; }
        stuur(200, 'application/json', JSON.stringify(r));
      });
      return;
    }
    if (url === '/__bewerk/client.js') return stuur(200, 'text/javascript', fs.readFileSync(path.join(HIER, 'bewerk-client.js')));
    if (url === '/__bewerk/staat') {
      const f = new URL(req.url, 'http://x').searchParams.get('pagina');
      if (!paginas().includes(f)) return stuur(404, 'text/plain', 'Niet gevonden');
      try { return stuur(200, 'application/json', JSON.stringify({ hash: hash(bron(f)), opmerkingen: lijst(map) })); } catch (e) { return stuur(500, 'text/plain', e.message); }
    }
    const rel = url === '/' ? 'index.html' : url.slice(1), vol = path.resolve(map, rel);
    if (!vol.startsWith(path.resolve(map) + path.sep) || rel.split(/[\\/]/).some(x => x.startsWith('.')) || !fs.existsSync(vol) || !fs.statSync(vol).isFile()) return stuur(404, 'text/plain', 'Niet gevonden');
    if (paginas().includes(rel)) {
      const src = bron(rel);
      const info = JSON.stringify({ pagina: rel, hash: hash(src), token, terug: terug.length, paginas: paginas() }).replace(/</g, '\\u003c');
      const kop = `<script>window.BEWERK=${info}</script><script src="/__bewerk/client.js" defer></script>`;
      try { return stuur(200, 'text/html', isMd(map, rel) ? eenheden(map, rel, src, dyn()).html.replace('</head>', kop + '</head>') : toon(src, dyn(), kop)); } catch (e) { return stuur(500, 'text/plain', `${rel} is niet bewerkbaar: ${e.message}`); }
    }
    // de pagina van een rekentool wordt gemaakt uit een hoofdstuk: een balk met een link naar die plek in het hoofdstuk
    if (rel.startsWith('rekentool-')) {
      const t = alleRekentools(map).find(x => x.pagina === rel);
      if (t) return stuur(200, 'text/html', fs.readFileSync(vol, 'utf8').replace('</body>',
        `<div style="position:fixed;left:0;right:0;bottom:0;z-index:9999;display:flex;gap:16px;align-items:center;justify-content:space-between;padding:10px 16px;background:#fff;border-top:2px solid #b0244a;font:15px Inter,sans-serif;color:#1a0f1f">` +
        `<span>Deze pagina wordt gemaakt uit het hoofdstuk <b>${t.hoofdstuk}</b>. Pas de tekst daar aan.</span>` +
        `<a href="/${t.naam}.html${t.anker ? '#' + t.anker : ''}" style="padding:8px 16px;border-radius:999px;background:#b0244a;color:#fff;text-decoration:none;font-weight:600">Bewerk in ${t.hoofdstuk}</a></div></body>`));
    }
    stuur(200, SOORT[path.extname(vol)] || 'application/octet-stream', fs.readFileSync(vol));
  });
  return new Promise((ok, nee) => server.on('error', nee).listen(poort, '127.0.0.1', () => ok(server)));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
  start({ map: path.resolve(arg('map', path.join(HIER, '..'))), poort: +arg('poort', 4321) })
    .then(s => console.log(`Bewerk de site op http://localhost:${s.address().port}\nStoppen: Ctrl+C`))
    .catch(e => { console.error(e.code === 'EADDRINUSE' ? 'De poort is al in gebruik. Staat de editor al open? Kies anders --poort 4322.' : e.message); process.exit(1); });
}
