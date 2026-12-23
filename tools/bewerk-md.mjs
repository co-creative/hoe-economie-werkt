// De editor op een pagina uit inhoud/*.md: welke stukken tekst en welke blokken bewerkbaar zijn,
// en hoe een wijziging in de pagina terugkomt in de Markdown. Gebruikt door tools/bewerk.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { lees, htmlNaarMd } from './md.mjs';
import { bouwPagina } from './bouw.mjs';

// een pagina van de site staat in inhoud/site/, een hoofdstuk van het boek in inhoud/
export const isSite = (map, pagina) => fs.existsSync(path.join(map, 'inhoud', 'site', pagina.replace(/\.html$/, '.md')));
export const mdBestand = (map, pagina) => path.join(map, 'inhoud', ...(isSite(map, pagina) ? ['site'] : []), pagina.replace(/\.html$/, '.md'));
export const isMd = (map, pagina) => fs.existsSync(mdBestand(map, pagina));

// bouwt de pagina met data-e (tekst) en data-b (blok), en geeft bij elk nummer de plaats in de .md
export function eenheden(map, pagina, src, dynamisch) {
  const { regels, boom } = lees(src), begin = [];
  for (let i = 0, p = 0; i < regels.length; i++) { begin.push(p); p += regels[i].length + 1; }
  const eind = i => begin[i] + regels[i].length;
  // de ouder van elk blok, om te kunnen schuiven
  // bouwPagina leest de .md zelf; via de regel vinden we het blok in onze eigen boom terug
  const ouder = new Map(), eigen = new Map(), loop = n => (n.kids || []).forEach(k => { ouder.set(k, n); eigen.set(k.van, k); loop(k); });
  loop(boom);
  const teksten = [], blokken = [];
  const merk = (n0, soort, info) => {
    const n = n0.type === 'meta' ? n0 : eigen.get(n0.van) || n0;
    if (soort === 'tekst') {
      let van, tot;
      if (n.type === 'meta') {
        const i = regels.findIndex((r, j) => j > 0 && r.startsWith(n.sleutel + ': '));
        if (i < 0) return '';
        van = begin[i] + n.sleutel.length + 2; tot = eind(i);
      } else if (info.inIf || (n.a?.id && dynamisch.has(n.a.id))) return '';
      else if (n.type === 'kop') { van = begin[n.van] + regels[n.van].indexOf(n.tekst, n.niveau + 1); tot = van + n.tekst.length; }
      else if (n.type === 'lijst') { const [b, e] = n.itemRegels[info.item]; van = begin[b] + regels[b].match(/^(- |\d+\. )/)[0].length; tot = eind(e); }
      else if (info.deel === 'dt') { const term = n.tekst.split('\n: ')[0].replace(/\s+\{[^{}]*\}$/, ''); van = begin[n.van]; tot = van + term.length; }
      else if (info.deel === 'dd') { van = begin[n.van] + n.tekst.indexOf('\n: ') + 3; tot = eind(n.tot); }
      else { van = begin[n.van]; tot = eind(n.tot); }
      if (src.slice(van, tot).includes('{{')) return ''; // tekst die verschilt tussen site en boek: in de .md aanpassen
      teksten.push({ van, tot, meta: n.type === 'meta' ? n.sleutel : '' });
      return ` data-e="${teksten.length - 1}"`;
    }
    if (info.inIf) return '';
    if (n.type === 'lijst') { const [b, e] = n.itemRegels[info.item]; blokken.push({ van: b, tot: e, item: info.item, n, soort: 'li' }); }
    else blokken.push({ van: n.attrRegel ?? n.van, tot: n.tot, n, ouder: ouder.get(n), soort: n.type === 'alinea' ? 'p' : n.type });
    return ` data-b="${blokken.length - 1}"`;
  };
  // een hoofdstuk staat alleen nog in het boek: de editor toont het zoals in het boek
  const site = isSite(map, pagina);
  const html = bouwPagina(pagina.replace(/\.html$/, ''), { merk, map, site, data: site ? undefined : { medium: 'boek', site: false, boek: true } });
  return { html, teksten, blokken, regels, begin };
}

const vervang = (src, stukken) => {
  stukken.sort((a, b) => b.van - a.van).forEach(s => { src = src.slice(0, s.van) + s.door + src.slice(s.tot); });
  return src;
};

// edits: [{ i, html }] uit de browser (al opgeschoond); op: { soort, b }
export function pasToeMd(map, pagina, src, dynamisch, edits, op, schoon) {
  const e = eenheden(map, pagina, src, dynamisch), { noten } = lees(src), leeg = [], paren = [];
  let uit = vervang(src, edits.flatMap(({ i, html }) => {
    const t = e.teksten[i];
    if (!t) throw new Error('Onbekend tekststuk ' + i);
    const oud = src.slice(t.van, t.tot), door = htmlNaarMd(schoon(html, oud.includes('[^') ? oud + '&nbsp;' : oud), noten); // een bron staat in de pagina na een &nbsp;
    if (!door.replace(/<[^>]+>/g, '').trim()) { leeg.push(i); return []; }
    if (door === oud) return [];
    if (t.meta) paren.push({ sleutel: t.meta, oud, nieuw: door });
    return [{ van: t.van, tot: t.tot, door }];
  }));
  if (op) uit = blokOp(uit, eenheden(map, pagina, uit, dynamisch), op);
  lees(uit); // gooit een fout als de Markdown niet meer klopt
  return { uit, leeg, paren };
}

function blokOp(src, e, { soort, b }) {
  const r = e.regels.slice(), x = e.blokken[b];
  if (!x) throw new Error('Onbekend blok');
  const stuk = r.slice(x.van, x.tot + 1), li = x.soort === 'li';
  const scheiding = li ? [] : [''];
  if (soort === 'dupliceer') r.splice(x.tot + 1, 0, ...scheiding, ...stuk);
  else if (soort === 'nieuw') r.splice(x.tot + 1, 0, ...scheiding, li ? (x.n.geordend ? '1. ' : '- ') + 'Nieuwe tekst' : 'Nieuwe tekst');
  else if (soort === 'verwijder') { r.splice(x.van, x.tot - x.van + 1); if (!li && r[x.van] === '' && r[x.van - 1] === '') r.splice(x.van, 1); }
  else if (soort === 'omhoog' || soort === 'omlaag') {
    const d = soort === 'omhoog' ? -1 : 1;
    let z;
    if (li) { const j = x.item + d; if (j < 0 || j >= x.n.itemRegels.length) throw new Error('Dit blok kan niet verder schuiven.'); z = { van: x.n.itemRegels[j][0], tot: x.n.itemRegels[j][1] }; }
    else {
      const rij = x.ouder.kids, k = rij.indexOf(x.n) + d, n = rij[k];
      z = n && e.blokken.find(y => y.n === n && y.soort !== 'li');
      if (!z) throw new Error('Dit blok kan niet verder schuiven.');
    }
    const [a, c] = x.van < z.van ? [x, z] : [z, x];
    const A = r.slice(a.van, a.tot + 1), tussen = r.slice(a.tot + 1, c.van), C = r.slice(c.van, c.tot + 1);
    r.splice(a.van, c.tot - a.van + 1, ...C, ...tussen, ...A);
  } else throw new Error('Onbekende actie');
  return r.join('\n');
}

// Is de titel of de inleiding van een deel gewijzigd? Dan volgt "Volgend deel" op de pagina ervoor.
export function deelMd(bronnen, paren) {
  const nieuw = {};
  for (const { sleutel, oud, nieuw: door } of paren) {
    const doel = { kop: 'volgend-titel', intro: 'volgend-tekst', beschrijving: 'volgend-tekst' }[sleutel];
    if (!doel) continue;
    for (const [f, src] of Object.entries({ ...bronnen, ...nieuw })) {
      const r = src.split('\n'), i = r.findIndex(x => x === `${doel}: ${oud}`);
      if (i > 0) { r[i] = `${doel}: ${door}`; nieuw[f] = r.join('\n'); }
    }
  }
  return nieuw;
}
