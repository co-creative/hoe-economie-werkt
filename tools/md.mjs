// De Markdown van de site lezen en er HTML van maken.
// Het is de Markdown van netdocs (Net.Code.Pdf.Templating), met een paar eigen blokken erbij. Zie README.md, "Teksten schrijven".
//
//   ---                         vlakke front matter: sleutel: waarde
//   ## Titel {#id kort="…"}     titel; op het hoogste niveau begint een ## een <section id="…">;
//                               kort= is de tekst in "In dit deel", inhoud=nee laat de titel daar weg
//   {.lead}                     attributen voor het blok dat volgt; {div .x} maakt er een <div class="x"> van, {-} geen element
//   :::naam .klasse #id a="b"   een blok, gesloten met ::: op een eigen regel; blokken mogen genest worden
//   :::kader kop="Titel"        een kader; kop= wordt de vette titel bovenaan
//   :::if boek / :::if site     alleen in het boek of alleen op de site (zoals :::if in netdocs)
//   {{ site: hieronder | boek: verderop }}   een stukje tekst dat verschilt tussen site en boek
//   [^naam]                     een bron; ergens op de pagina: [^naam]: [Titel van de bron](https://…)
//   **vet**, *cursief*, [link](adres), \ aan het einde van een regel: nieuwe regel. Gewone HTML in de tekst blijft staan.
import fs from 'node:fs';
import path from 'node:path';
import { dom, attrLijst } from './html.mjs';

// blokken die niet gesloten worden, en blokken waarvan de inhoud letterlijk blijft staan
export const BLAD = new Set(['toc', 'pageBreak', 'spacer', 'hoofdstukken', 'rekentools', 'cartoon']);
export const RUW = new Set(['html', 'staven']);
// korte namen voor wat vaak voorkomt
export const ALIAS = { vak: ['div', 'box'], raster: ['div', 'grid'], kader: ['div', 'note'], naast: ['div', 'demo'], dl: ['dl', ''] };
const TAGS = new Set(['div', 'section', 'header', 'main', 'details', 'nav', 'aside', 'figure', 'span', 'p', 'b', 'summary', 'ul', 'ol', 'li', 'dl', 'footer']);

export class MdFout extends Error {}

// {tag .a .b #id sleutel=waarde sleutel="met spaties"}
export function leesAttrs(s) {
  const a = { klassen: [] }, re = /\s*(?:(\.[\w-]+)|(#[\w-]+)|([\w-]+)=(?:"([^"]*)"|'([^']*)'|(\S+))|(-|[a-z][\w-]*))/gy;
  let m, eerste = true;
  s = s.trim();
  while (re.lastIndex < s.length && (m = re.exec(s))) {
    if (m[1]) a.klassen.push(m[1].slice(1));
    else if (m[2]) a.id = m[2].slice(1);
    else if (m[3]) a[m[3]] = m[4] ?? m[5] ?? m[6];
    else if (m[7] && eerste) a.tag = m[7];
    else throw new MdFout(`Onbekend attribuut: ${m[7]}`);
    eerste = false;
  }
  if (re.lastIndex < s.length) throw new MdFout(`Kan deze attributen niet lezen: {${s}}`);
  return a;
}
export function schrijfAttrs(a, metTag = true) {
  const d = [];
  if (metTag && a.tag) d.push(a.tag);
  for (const k of a.klassen || []) d.push('.' + k);
  if (a.id) d.push('#' + a.id);
  for (const [k, v] of Object.entries(a)) if (!['klassen', 'id', 'tag'].includes(k)) d.push(`${k}=${/^[^\s"'{}]+$/.test(v) ? v : v.includes('"') ? `'${v}'` : `"${v}"`}`);
  return d.join(' ');
}

const isStart = r => /^(:::|#{1,6}\s|\{(?!\{).*\}\s*$|- |\d+\. |\[\^[^\]]+\]:)/.test(r);

/* ---- lezen: een boom van blokken; elk blok weet op welke regels het staat ---- */
export function lees(src, bestand = '') {
  const regels = src.replace(/\r\n/g, '\n').split('\n');
  const fout = (i, t) => { throw new MdFout(`${bestand}:${i + 1}: ${t}`); };
  let i = 0; const meta = {};
  if (regels[0] === '---') {
    for (i = 1; regels[i] !== '---'; i++) {
      if (i >= regels.length) fout(0, 'de front matter wordt niet gesloten met ---');
      const m = regels[i].match(/^([\w-]+):\s?(.*)$/);
      if (!m) fout(i, 'front matter is sleutel: waarde');
      meta[m[1]] = m[2];
    }
    i++;
  }
  const noten = {}, wortel = { type: 'wortel', kids: [], van: i }, stapel = [wortel];
  let attrs = null, attrRegel;
  const voeg = n => { n.attrRegel = attrs ? attrRegel : undefined; if (attrs) { n.a = { ...attrs, ...n.a, klassen: [...attrs.klassen, ...(n.a?.klassen || [])] }; attrs = null; } n.a ||= { klassen: [] }; stapel.at(-1).kids.push(n); return n; };
  while (i < regels.length) {
    const r = regels[i], start = i;
    let m;
    if (!r.trim()) { i++; continue; }
    if (/^:::\s*$/.test(r)) { if (stapel.length === 1) fout(i, '::: sluit niets'); stapel.pop().tot = i; i++; continue; }
    if ((m = r.match(/^:::([A-Za-z][\w-]*)\s*(.*)$/))) {
      const naam = m[1], a = leesAttrs(m[2]);
      if (RUW.has(naam) && !(naam === 'html' && a.bestand)) {
        const body = [];
        for (i++; i < regels.length && !/^:::\s*$/.test(regels[i]); i++) body.push(regels[i]);
        if (i >= regels.length) fout(start, `:::${naam} wordt niet gesloten`);
        voeg({ type: naam, a, ruw: body.join('\n'), van: start, tot: i }); i++; continue;
      }
      if (naam === 'html') { voeg({ type: 'html', a, van: start, tot: start }); i++; continue; }
      const n = voeg({ type: 'blok', naam, a, kids: [], van: start, tot: start });
      if (!BLAD.has(naam) && naam !== 'html') stapel.push(n);
      i++; continue;
    }
    if ((m = r.match(/^\{(?!\{)(.*)\}\s*$/))) { attrs = leesAttrs(m[1]); attrRegel = i; i++; continue; }
    if ((m = r.match(/^(#{1,6})\s+(.*?)(?:\s+\{([^{}]*)\})?\s*$/))) { voeg({ type: 'kop', niveau: m[1].length, tekst: m[2], a: m[3] ? leesAttrs(m[3]) : undefined, van: start, tot: i }); i++; continue; }
    if ((m = r.match(/^\[\^([^\]]+)\]:\s*\[((?:\\.|[^\]\\])*)\]\((.*)\)\s*$/))) {
      if (noten[m[1]]) fout(i, `bron [^${m[1]}] staat er twee keer`);
      noten[m[1]] = { titel: m[2].replace(/\\(.)/g, '$1'), url: m[3] }; i++; continue;
    }
    if ((m = r.match(/^(- |\d+\. )/))) {
      const n = voeg({ type: 'lijst', geordend: m[1] !== '- ', items: [], itemRegels: [], van: start });
      while (i < regels.length && /^(- |\d+\. )/.test(regels[i]) === true && (/^- /.test(regels[i]) !== n.geordend)) {
        const it = [regels[i].replace(/^(- |\d+\. )/, '')], b = i;
        for (i++; i < regels.length && /^ {2,}\S/.test(regels[i]); i++) it.push(regels[i].trim());
        n.items.push(it.join('\n')); n.itemRegels.push([b, i - 1]);
      }
      n.tot = i - 1; continue;
    }
    const lijnen = [];
    while (i < regels.length && regels[i].trim() && (lijnen.length === 0 || !isStart(regels[i]) || /^: /.test(regels[i]))) lijnen.push(regels[i++]);
    voeg({ type: 'alinea', tekst: lijnen.join('\n'), van: start, tot: i - 1 });
  }
  if (stapel.length > 1) fout(stapel.at(-1).van, `:::${stapel.at(-1).naam} wordt niet gesloten`);
  return { meta, boom: wortel, noten, regels };
}

/* ---- tekst in een alinea ---- */
// ctx: { noten, data, bron(noot, plakt) }
export function inline(t, ctx) {
  let uit = '', i = 0;
  const open = [];
  const wissel = tag => { if (open.at(-1) === tag) { open.pop(); uit += `</${tag}>`; } else { open.push(tag); uit += `<${tag}>`; } };
  while (i < t.length) {
    const c = t[i];
    if (c === '\\') {
      if (t[i + 1] === '\n') { uit += '<br>\n'; i += 2; continue; }
      uit += t[i + 1] ?? ''; i += 2; continue;
    }
    if (t.startsWith('**', i)) { wissel('b'); i += 2; continue; }
    if (c === '*') { wissel('i'); i++; continue; }
    if (t.startsWith('{{', i)) {
      const e = t.indexOf('}}', i); if (e < 0) throw new MdFout(`{{ zonder }}: ${t.slice(i, i + 30)}`);
      const veld = t.slice(i + 2, e).trim();
      if (/^(site|boek):/.test(veld)) { // {{ site: hieronder | boek: verderop }}
        const keus = Object.fromEntries(veld.split('|').map(d => d.trim().match(/^(\w+):\s?([\s\S]*)$/).slice(1)));
        uit += inline(keus[ctx.data?.medium] ?? '', ctx); i = e + 2; continue;
      }
      if (!(veld in (ctx.data || {}))) throw new MdFout(`Onbekend veld {{ ${veld} }}`);
      uit += inline(String(ctx.data[veld]), ctx); i = e + 2; continue;
    }
    if (t.startsWith('[^', i)) {
      const e = t.indexOf(']', i), naam = t.slice(i + 2, e), noot = ctx.noten?.[naam];
      if (!noot) throw new MdFout(`Bron [^${naam}] heeft geen [^${naam}]: [titel](adres)`);
      const plakt = i > 0 && !/\s/.test(t[i - 1]);
      uit += ctx.bron(noot, plakt, naam); i = e + 1; continue;
    }
    if (c === '[') {
      let d = 0, j = i;
      for (; j < t.length; j++) { if (t[j] === '\\') { j++; continue; } if (t[j] === '[') d++; else if (t[j] === ']' && --d === 0) break; }
      if (t[j + 1] === '(') {
        let p = 0, k = j + 1;
        for (; k < t.length; k++) { if (t[k] === '(') p++; else if (t[k] === ')' && --p === 0) break; }
        const tekst = t.slice(i + 1, j), url = t.slice(j + 2, k);
        let extra = '', na = k + 1;
        if (t[na] === '{' && t[na + 1] !== '{') { const e = t.indexOf('}', na); extra = htmlAttrs(leesAttrs(t.slice(na + 1, e))); na = e + 1; }
        uit += `<a href="${url}"${extra}>${inline(tekst, ctx)}</a>`; i = na; continue;
      }
    }
    uit += c; i++;
  }
  if (open.length) throw new MdFout(`${open.map(o => o === 'b' ? '**' : '*').join(' ')} wordt niet gesloten in: ${t.slice(0, 60)}`);
  return uit;
}

export const htmlAttrs = a => {
  let s = '';
  if (a.klassen?.length) s += ` class="${a.klassen.join(' ')}"`;
  if (a.id) s += ` id="${a.id}"`;
  for (const [k, v] of Object.entries(a)) if (!['klassen', 'id', 'tag', 'kort', 'inhoud', 'bestand', 'kop'].includes(k)) s += v === '' ? ` ${k}` : ` ${k}="${v}"`;
  return s;
};

/* ---- HTML maken ---- */
// opties: { data, noten, map (voor :::html bestand=), boek (true: ook de tekst voor het boek, als data-attributen) }
export function html(boom, opties) {
  const ctx = {
    data: opties.data, noten: opties.noten,
    bron: (n, plakt) => `${plakt ? '&nbsp;' : ''}<a class="bron" href="${n.url}" title="${n.titel.replace(/"/g, '&quot;')}">[bron]</a>`,
  };
  const inl = t => inline(t, ctx);
  let inIf = 0;
  const M = (n, soort, info = {}) => opties.merk ? opties.merk(n, soort, { ...info, inIf: inIf > 0 }) : '';
  const tagVan = (n, standaard) => n.a.tag ?? standaard;
  const blokken = (kids, top) => {
    const uit = [];
    for (let k = 0; k < kids.length; k++) {
      const n = kids[k];
      if (top && n.type === 'kop' && n.niveau === 2) { // een ## op het hoogste niveau: een <section> tot de volgende ##
        let e = k + 1; while (e < kids.length && !(kids[e].type === 'kop' && kids[e].niveau === 2) && !(kids[e].type === 'blok' && kids[e].naam === 'section')) e++;
        uit.push(`<section${htmlAttrs(n.a)}>\n<h2${M(n, 'tekst')}>${inl(n.tekst)}</h2>\n${blokken(kids.slice(k + 1, e), false)}\n</section>`);
        k = e - 1; continue;
      }
      uit.push(blok(n));
    }
    return uit.filter(x => x !== '').join('\n');
  };
  const blok = n => {
    switch (n.type) {
      case 'kop': return `<h${n.niveau}${htmlAttrs(n.a)}${M(n, 'tekst')}${n.niveau > 2 ? M(n, 'blok') : ''}>${inl(n.tekst)}</h${n.niveau}>`;
      case 'alinea': {
        const t = tagVan(n, 'p');
        return t === '-' ? (opties.merk ? `<span${M(n, 'tekst')}>${inl(n.tekst)}</span>` : inl(n.tekst)) : `<${t}${htmlAttrs(n.a)}${M(n, 'tekst')}${M(n, 'blok')}>${inl(n.tekst)}</${t}>`;
      }
      case 'lijst': { const t = n.geordend ? 'ol' : 'ul'; return `<${t}${htmlAttrs(n.a)}>\n${n.items.map((x, i) => `<li${M(n, 'tekst', { item: i })}${M(n, 'blok', { item: i })}>${inl(x)}</li>`).join('\n')}\n</${t}>`; }
      case 'html': return n.a.bestand ? fs.readFileSync(path.join(opties.map, n.a.bestand), 'utf8').replace(/\r\n/g, '\n').replace(/\n$/, '') : n.ruw;
      case 'staven': return n.ruw.split('\n').filter(r => r.trim()).map(r => {
        const [label, tekst, breedte, ...soort] = r.replace(/^- /, '').split(/\s*\|\s*/);
        return `<div class="${['hb', ...soort].join(' ')}"><span>${inl(label)}</span><div class="t"><i style="width:${breedte}%"></i></div><b>${inl(tekst)}</b></div>`;
      }).join('\n');
      case 'blok': {
        if (n.naam === 'if') {
          const veld = n.a.tag;
          if (!opties.data?.[veld]) return '';
          inIf++; const h = blokken(n.kids, false); inIf--; return h;
        }
        if (opties.eigen?.[n.naam]) return opties.eigen[n.naam](n, inl); // blokken die de site zelf invult, zoals :::hoofdstukken
        if (n.naam === 'cartoon') { // een getekende grap in het boek: inhoud/cartoons/<id>.svg
          const f = path.join(opties.map || '', 'cartoons', `${n.a.id}.svg`);
          if (!fs.existsSync(f)) throw new MdFout(`Geen tekening ${n.a.id}.svg in inhoud/cartoons (regel ${n.van + 1})`);
          return `<div class="cartoon" data-cartoon="${n.a.id}" aria-label="${(n.a.alt || '').replace(/"/g, '&quot;')}"${M(n, 'blok')}>${fs.readFileSync(f, 'utf8').trim()}</div>`;
        }
        if (BLAD.has(n.naam)) return '';
        if (n.naam === 'figuur') { // een figuur in het boek: de rekentool, met titel en bijschrift voor tools/boek.mjs
          const h = fs.readFileSync(path.join(opties.map, n.a.bestand || `html/${n.a.id}.html`), 'utf8').replace(/\r\n/g, '\n').replace(/\n$/, '');
          if (!opties.boek) return h;
          const bij = blokken(n.kids, false).replace(/<\/?p>/g, '').trim();
          return h.replace(/^(<\w+)/, `$1 data-boek-titel="${(n.a.titel || '').replace(/"/g, '&quot;')}" data-boek-bijschrift="${bij.replace(/"/g, '&quot;')}"`);
        }
        if (n.naam === 'dl') return `<dl${htmlAttrs(n.a)}>\n${n.kids.map(d => {
          const [term, ...def] = d.tekst.split(/\n: /), m = term.match(/^(.*?)(?:\s+\{([^{}]*)\})?$/s);
          return `<div${M(d, 'blok')}><dt${m[2] ? htmlAttrs(leesAttrs(m[2])) : ''}${M(d, 'tekst', { deel: 'dt' })}>${inl(m[1])}</dt><dd${M(d, 'tekst', { deel: 'dd' })}>${inl(def.join('\n'))}</dd></div>`;
        }).join('\n')}\n</dl>`;
        const [tag, klasse] = ALIAS[n.naam] || [n.naam, ''];
        if (!TAGS.has(tag)) throw new MdFout(`Onbekend blok :::${n.naam} (regel ${n.van + 1})`);
        const a = { ...n.a, klassen: [...(klasse ? [klasse] : []), ...n.a.klassen] };
        const titel = n.a.kop !== undefined ? `<b>${inl(n.a.kop)}</b>` : '';
        return `<${tag}${htmlAttrs(a)}${['section', 'header', 'main'].includes(tag) ? '' : M(n, 'blok')}>${titel}\n${blokken(n.kids, false)}\n</${tag}>`;
      }
    }
    throw new MdFout('Onbekend soort blok: ' + n.type);
  };
  return blokken(opties.top === false ? boom.kids : boom.kids, opties.top !== false);
}

// de titels voor "In dit deel": de ## op het hoogste niveau, met hun id
export const inhoud = boom => {
  const uit = [], loop = n => { for (const k of n.kids || []) { if (k.type === 'kop' && k.niveau === 2 && k.a.id && k.a.inhoud !== 'nee') uit.push({ id: k.a.id, tekst: k.a.kort ?? k.tekst }); if (k.type === 'blok' && k.naam !== 'if') loop(k); } };
  loop(boom); return uit;
};

/* ---- terug van HTML naar Markdown (voor de editor) ---- */
export const escMd = t => t.replace(/[ \t\n\r]+/g, ' ').replace(/[\\*[\]]/g, '\\$&').replace(/\{\{/g, '\\{\\{').replace(/\|/g, '\\|');
export const attrsObj = n => {
  const a = { klassen: [] };
  for (const [k, v] of attrLijst(n.attrs)) { if (k === 'class') a.klassen = v.split(/\s+/).filter(Boolean); else if (k === 'id') a.id = v; else a[k] = v; }
  return a;
};
export const heeftAttrs = a => a.klassen.length || Object.keys(a).length > 1;
// kids: knopen uit dom(src); label(titel, url): de naam van de bron, of null (dan blijft de link HTML);
// Fout: zonder Fout blijft wat geen Markdown kan worden gewoon HTML
export function naarMd(kids, src, label, Fout) {
  let uit = '';
  const nee = t => { if (Fout) throw new Fout(t); return false; };
  const ruw = k => src.slice(k.start, k.openEnd) + naarMd(k.kids, src, label, Fout) + `</${k.tag}>`;
  for (const k of kids) {
    if (!k.tag) { uit += escMd(k.tekst); continue; }
    const a = attrsObj(k), i = src.slice(k.openEnd, k.closeStart);
    if (k.tag === 'a' && a.klassen.join(' ') === 'bron' && i === '[bron]' && a.href && a.title !== undefined && Object.keys(a).length === 3) {
      const l = label(a.title.replace(/&quot;/g, '"'), a.href);
      if (l && (uit.endsWith('&nbsp;') || uit.endsWith('\u00a0') || / $/.test(uit) || uit === '' || nee('bron zonder spatie ervoor'))) {
        uit = uit.replace(/(&nbsp;|\u00a0)$/, '');
        uit += `[^${l}]`; continue;
      }
    }
    if ((k.tag === 'b' || k.tag === 'i') && !heeftAttrs(a) && k.kids.length) {
      const t = naarMd(k.kids, src, label, Fout), m = k.tag === 'b' ? '**' : '*';
      if (!(!t.trim() || /^\s|\s$/.test(t) || (k.tag === 'i' && /^\*|\*$/.test(t))) || nee('vet of cursief met spaties aan de rand')) { uit += m + t + m; continue; }
    }
    if (k.tag === 'a' && attrLijst(k.attrs).length === 1 && a.href !== undefined && !/[()\s]/.test(a.href)) { uit += `[${naarMd(k.kids, src, label, Fout)}](${a.href})`; continue; }
    if (k.tag === 'br') { uit += src.slice(k.start, k.end); continue; }
    uit += ruw(k);
  }
  return uit;
}
// een stuk HTML uit de editor; noten: de bronnen van de pagina
export function htmlNaarMd(html, noten) {
  const terug = new Map(Object.entries(noten).map(([naam, n]) => [n.titel + '|' + n.url, naam]));
  return naarMd(dom(html).kids, html, (t, u) => terug.get(t + '|' + u) ?? null).trim().replace(/^(#{1,6}\s|- |\d+\. |:::|\{|: )/, m => '\\' + m);
}
