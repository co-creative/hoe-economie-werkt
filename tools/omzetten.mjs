// Eenmalig: zet de HTML-pagina's om naar inhoud/*.md. Kan altijd opnieuw draaien; corrigeer hier, niet in de .md, tot de overstap.
//   node tools/omzetten.mjs [pagina ...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dom, INLINE, attrLijst, attr, klassen } from './html.mjs';
import { schrijfAttrs } from './md.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const INHOUD = path.join(ROOT, 'inhoud');
const VERBODEN = new Set(['svg', 'button', 'input', 'select', 'label', 'script', 'form', 'textarea', 'canvas', 'option', 'img', 'style']);
const ALIAS = { box: 'vak', grid: 'raster', note: 'kader', demo: 'naast' };
const CONTAINERS = new Set(['div', 'section', 'header', 'main', 'details', 'nav', 'aside', 'figure', 'footer']);

// de bijschriften van de rekentools voor het boek (kwamen uit tools/boek.mjs)
const TOOLS = {
  'reken-ruil': ['Waarom drijven landen handel?', 'Zonder handel maakt elk land alles zelf en besteedt het de helft van zijn werk aan wijn en de helft aan stof. Samen hebben ze dan 7 miljoen flessen wijn en 4,5 miljoen meter stof. Als Portugal zich vooral op wijn toelegt en Engeland helemaal op stof, en ze daarna ruilen, dan hebben ze met hetzelfde werk 8 miljoen flessen en 5 miljoen meter.'],
  'reken-prijs': ['Wat doet een maximumprijs?', 'Zonder ingreep ligt de prijs op € 50, waar evenveel ventilatoren gemaakt als gevraagd worden. Bij een maximumprijs van € 30 willen mensen er 70 kopen, maar maken bedrijven er maar 30: een tekort van 40. Bij een minimumprijs van € 80 willen bedrijven er 80 verkopen, maar kopen mensen er maar 20: een overschot van 60.'],
  'reken-co2': ['Wie moet eerst minder CO2 uitstoten?', 'Wat het kost om de uitstoot van een elektriciteitscentrale, een cementfabriek en een luchtvaartmaatschappij samen tot 45.000 ton te verlagen. Elke aanpak haalt dat doel. Met een prijs van € 200 per ton schakelen stroom en cement vanzelf om, omdat dat voor hen goedkoper is dan betalen, en betaalt de luchtvaart. Dat kost even weinig als een overheid die precies weet waar het goedkoopst is, en de overheid krijgt er € 9 miljoen bij.'],
  'reken-lening': ['Hoe maakt een bank geld?', 'Je hebt € 2.000 gespaard en leent € 10.000. De bank zet dat bedrag op je rekening en noteert een even grote schuld: er is € 10.000 geld bij, gemaakt met één boeking. Dat geld gaat rond, naar de aannemer en via je loon terug naar jou. Als je de lening aflost, dan schrapt de bank je schuld en het geld dat ze bij de lening maakte. Er is weer € 2.000, net als bij het begin.'],
  'reken-sparen': ['Wat is je spaargeld later waard?', 'Als je 30 jaar lang € 100 per maand opzijzet tegen 5% rendement per jaar, dan heb je op het einde € 83.226, terwijl je zelf € 36.000 inlegde. Het grootste deel is rente op rente, en dat deel groeit vooral in de laatste jaren. Door 2% inflatie per jaar koop je met dat bedrag wel maar evenveel als met € 45.947 vandaag.'],
  'reken-groei': ['1% of 2% groei, maakt dat uit?', 'Twee landen beginnen met hetzelfde inkomen van € 100, na inflatie. Na 50 jaar is het inkomen bij 1% groei per jaar € 164 en bij 2% groei € 269: het land dat 2% groeit, is dan 64% rijker. Na 100 jaar is het verschil € 270 tegen € 724.'],
  'reken-bakkers': ['Hoeveel bakkers telt het dorp?', 'Een brood bakken kost € 2. Eén bakker met een monopolie vraagt € 5 en verkoopt 300 broden per dag. Met vijf bakkers die concurreren, zakt de prijs naar € 3 en worden er 500 broden verkocht. Spreken die vijf bakkers de prijs af, dan zijn we terug bij € 5 en 300 broden, alsof er maar één bakker was. Dat is een kartel.'],
  'reken-vermogen': ['Vermogensbelasting of meerwaardebelasting?', 'Een vermogen van € 100 brengt 4% op, maar 2% inflatie neemt de helft van die opbrengst weg. Een vermogensbelasting van 1% neemt € 1, de helft van de echte opbrengst. Een meerwaardebelasting van 10% neemt € 0,40, wat 20% van de echte opbrengst is, omdat ook de winst die alleen de inflatie goedmaakt belast wordt.'],
  'reken-netto': ['Wie draagt netto bij?', 'Alles wat een gezin aan de overheid betaalt, min alles wat het terugkrijgt in geld en in diensten, gemiddeld per jaar en per vijfde van de gezinnen, van het laagste inkomen links naar het hoogste rechts. De laagste drie groepen ontvangen netto, de hoogste twee dragen netto bij. Cijfers voor 2022.'],
  'reken-vergrijzing': ['Hoeveel werkenden per gepensioneerde?', 'Als 73% van de mensen tussen 20 en 64 jaar werkt, zoals vandaag, dan dragen in 2025 26 werkenden samen 10 gepensioneerden. In 2070 zijn dat er nog 17, omdat er meer ouderen zijn.'],
  'reken-schuld': ['Waar staat de Belgische schuld in 2040?', 'Als de overheid elk jaar een primair tekort van 3% van het bbp heeft (het tekort zonder de rente), de rente op de schuld gemiddeld 2,1% is en de economie met inflatie 3% per jaar groeit, dan stijgt de schuld van 108% van het bbp in 2025 tot 137% in 2040.'],
};
// zinnen die over de site of over knoppen gaan: [pagina, wat er op de site staat, wat er in het boek staat]
// <p>…</p>: de hele alinea; anders een stuk van een zin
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

class Ruw extends Error {}
const elementen = n => n.kids.filter(k => k.tag);
const leeg = k => !k.tag && !k.tekst.trim();
const isInline = k => !k.tag || (INLINE.has(k.tag) && !VERBODEN.has(k.tag) && k.kids.every(isInline));
const attrsObj = n => {
  const a = { klassen: [] };
  for (const [k, v] of attrLijst(n.attrs)) { if (k === 'class') a.klassen = v.split(/\s+/).filter(Boolean); else if (k === 'id') a.id = v; else a[k] = v; }
  return a;
};
const heeftAttrs = a => a.klassen.length || Object.keys(a).length > 1;

export function zetOm(pagina, src) {
  const d = dom(src), html = elementen(d).find(k => k.tag === 'html');
  const head = elementen(html).find(k => k.tag === 'head'), body = elementen(html).find(k => k.tag === 'body');
  const bron = n => src.slice(n.start, n.end);
  const binnen = n => src.slice(n.openEnd, n.closeStart);
  const vind = (n, f) => { for (const k of elementen(n)) { if (f(k)) return k; const r = vind(k, f); if (r) return r; } };
  const meldingen = [], bestanden = {};
  const noten = new Map(), labels = new Set();
  let wachtend = [], ruwNr = 0;

  /* ---- tekst ---- */
  const esc = t => t.replace(/[ \t\n\r]+/g, ' ').replace(/[\\*[\]]/g, '\\$&').replace(/\{\{/g, '\\{\\{').replace(/\|/g, '\\|');
  const label = (titel, url) => {
    const sleutel = titel + '|' + url;
    if (noten.has(sleutel)) return noten.get(sleutel);
    const woorden = titel.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&\w+;/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(w => !['de', 'het', 'een', 'van', 'en', 'in', 'op', 'the', 'of', 'a', 'and', 'voor', 'per', 'met'].includes(w));
    let l = woorden.slice(0, 3).join('-') || 'bron', x = l, i = 2;
    while (labels.has(x)) x = `${l}-${i++}`;
    labels.add(x); noten.set(sleutel, x);
    wachtend.push(`[^${x}]: [${titel.replace(/[\]\\]/g, '\\$&')}](${url})`);
    return x;
  };
  const inl = kids => {
    let uit = '';
    kids.forEach((k, j) => {
      if (!k.tag) { uit += esc(k.tekst); return; }
      const a = attrsObj(k), i = binnen(k);
      if (k.tag === 'a' && a.klassen.join(' ') === 'bron' && i === '[bron]' && a.href && a.title !== undefined && Object.keys(a).length === 3) {
        if (uit.endsWith('&nbsp;')) uit = uit.slice(0, -6);
        else if (!/ $/.test(uit) && uit !== '') throw new Ruw('bron zonder spatie ervoor');
        uit += `[^${label(a.title, a.href)}]`; return;
      }
      if ((k.tag === 'b' || k.tag === 'i') && !heeftAttrs(a) && k.kids.length) {
        const t = inl(k.kids), m = k.tag === 'b' ? '**' : '*';
        if (!t.trim() || /^\s|\s$/.test(t) || (k.tag === 'i' && /^\*|\*$/.test(t))) throw new Ruw('vet of cursief met spaties aan de rand');
        uit += m + t + m; return;
      }
      if (k.tag === 'a' && attrLijst(k.attrs).length === 1 && a.href !== undefined && !/[()\s]/.test(a.href)) { uit += `[${inl(k.kids)}](${a.href})`; return; }
      if (k.tag === 'br') { uit += src.slice(k.start, k.end); return; }
      uit += src.slice(k.start, k.openEnd) + inl(k.kids) + `</${k.tag}>`;
    });
    return uit;
  };
  // een regel mag niet beginnen met iets dat op een blok lijkt
  const veilig = t => t.trim().replace(/^(#{1,6}\s|- |\d+\. |:::|\{|: )/, m => '\\' + m);

  /* ---- blokken ---- */
  const metAttrs = (a, regels) => heeftAttrs(a) || a.tag ? [`{${schrijfAttrs(a)}}`, ...regels] : regels;
  const flush = uit => { if (wachtend.length) { uit.push('', ...wachtend); wachtend = []; } };
  const ruw = n => {
    const s = bron(n);
    if (s.length > 600) {
      const naam = `html/${pagina}-${++ruwNr}.html`; bestanden[naam] = s + '\n';
      return [`:::html bestand=${naam}`];
    }
    return [':::html', ...s.split('\n'), ':::'];
  };
  const HB = /^<div class="hb((?: [\w-]+)*)"><span>((?:(?!<\/span>).)*)<\/span><div class="t"><i style="width:([\d.]+)%"><\/i><\/div><b>((?:(?!<\/b>).)*)<\/b><\/div>$/;

  const blokken = (kids, top) => {
    const uit = [], el = kids.filter(k => !leeg(k));
    if (el.some(k => !k.tag || INLINE.has(k.tag)) && el.some(k => k.tag && !INLINE.has(k.tag))) { // gemengd: losse tekst tussen blokken
      let run = [];
      const sluit = () => { if (run.some(k => !leeg(k))) { const t = inl(run).trim(); if (t) uit.push('', '{-}', veilig(t)); flush(uit); } run = []; };
      for (const k of kids) { if (!k.tag || INLINE.has(k.tag)) run.push(k); else { sluit(); uit.push(...blokken([k], top)); } }
      sluit(); return uit;
    }
    for (let j = 0; j < el.length; j++) {
      const k = el[j];
      if (k.tag === 'div' && HB.test(bron(k))) { // staafjes na elkaar: één :::staven
        const rijen = [];
        for (; j < el.length && el[j].tag === 'div' && HB.test(bron(el[j])); j++) {
          const m = bron(el[j]).match(HB);
          if (/[|*[\]\\{]/.test(m[2] + m[4])) throw new Ruw('staaf met vreemde tekens');
          rijen.push(`- ${m[2]} | ${m[4]} | ${m[3]}${m[1] ? ' | ' + m[1].trim().split(' ').join(' | ') : ''}`);
        }
        j--; uit.push('', ':::staven', ...rijen, ':::'); continue;
      }
      let r;
      try { r = blok(k, top, el, j); } catch (e) { if (!(e instanceof Ruw)) throw e; meldingen.push(`${pagina}: ${k.tag}.${klassen(k).join('.')} blijft HTML (${e.message})`); r = ruw(k); }
      uit.push('', ...r); flush(uit);
    }
    return uit;
  };

  const blok = (k, top, el, j) => {
    const a = attrsObj(k), kl = a.klassen;
    if (kl.includes('toneel') && a.id) { // een rekentool
      {
        bestanden[`html/${a.id}.html`] = bron(k) + '\n';
        const [titel, bij] = TOOLS[a.id] || ['', ''];
        if (!TOOLS[a.id]) meldingen.push(`${pagina}: rekentool ${a.id} heeft nog geen bijschrift voor het boek`);
        return [`:::rekentool id=${a.id}${titel ? ` titel="${titel}"` : ''}`, ...(bij ? [bij] : []), ':::'];
      }
    }
    if (VERBODEN.has(k.tag)) throw new Ruw('tekening of knoppen');
    if (/^h[1-6]$/.test(k.tag) && k.kids.every(isInline)) {
      const t = inl(k.kids).trim(), kort = k.tag === 'h2' && a.id ? korteTitels.get(a.id) : undefined;
      if (kort !== undefined && kort !== platte(k.kids)) a.kort = kort;
      return [`${'#'.repeat(+k.tag[1])} ${t}${heeftAttrs(a) ? ` {${schrijfAttrs(a)}}` : ''}`];
    }
    if (k.tag === 'p' && k.kids.every(isInline)) return metAttrs(a, [veilig(inl(k.kids))]);
    if ((k.tag === 'ul' || k.tag === 'ol') && elementen(k).every(li => li.tag === 'li' && !li.attrs.trim() && li.kids.every(isInline)) && k.kids.every(x => x.tag || leeg(x))) {
      return metAttrs(a, elementen(k).map((li, i) => (k.tag === 'ol' ? `${i + 1}. ` : '- ') + inl(li.kids).trim()));
    }
    if (k.tag === 'dl' && !heeftAttrs(a)) {
      const r = [':::dl'];
      for (const d of elementen(k)) {
        const [dt, dd] = elementen(d);
        if (d.tag !== 'div' || d.attrs.trim() || elementen(d).length !== 2 || dt.tag !== 'dt' || dd.tag !== 'dd' || dd.attrs.trim()) throw new Ruw('woordenlijst');
        const ta = attrsObj(dt);
        r.push('', `${veilig(inl(dt.kids))}${heeftAttrs(ta) ? ` {${schrijfAttrs(ta)}}` : ''}`, `: ${inl(dd.kids).trim()}`);
      }
      return [...r, ':::'];
    }
    if (CONTAINERS.has(k.tag) || k.tag === 'summary') {
      const kids = k.kids;
      if (!['section', 'main', 'header'].includes(k.tag) && elementen(k).some(x => VERBODEN.has(x.tag))) throw new Ruw('tekening of knoppen'); // knoppen naast elkaar: de witruimte telt
      if (kids.every(isInline)) { // alleen tekst: een alinea met een ander element
        if (!kids.some(x => !leeg(x))) throw new Ruw('leeg element');
        return [`{${schrijfAttrs({ ...a, tag: k.tag })}}`, veilig(inl(kids))];
      }
      if (top && k.tag === 'section' && a.id && Object.keys(a).length === 2 && kl.length === 0) { // ## Titel {#id}
        const eerste = kids.findIndex(x => !leeg(x)), h = kids[eerste];
        if (h?.tag === 'h2' && !h.attrs.trim() && h.kids.every(isInline)) {
          const h2 = inl(h.kids).trim(), kort = korteTitels.get(a.id);
          return [`## ${h2} {#${a.id}${kort !== undefined && kort !== platte(h.kids) ? ` kort="${kort}"` : ''}}`, ...blokken(kids.slice(eerste + 1), false)];
        }
      }
      let naam = k.tag, rest = { ...a };
      if (k.tag === 'div' && ALIAS[kl[0]]) { naam = ALIAS[kl[0]]; rest.klassen = kl.slice(1); }
      let inhoud = kids;
      if (naam === 'kader') { // de vette titel bovenaan wordt kop=
        const eerste = kids.findIndex(x => !leeg(x)), b = kids[eerste];
        if (b?.tag === 'b' && !b.attrs.trim() && b.kids.length === 1 && !b.kids[0].tag && !/["\\*[]/.test(b.kids[0].tekst)) { rest.kop = b.kids[0].tekst.trim(); inhoud = kids.slice(eerste + 1); }
      }
      const s = schrijfAttrs(rest);
      return [`:::${naam}${s ? ' ' + s : ''}`, ...blokken(inhoud, false), '', ':::'];
    }
    throw new Ruw('onbekend element');
  };
  const platte = kids => kids.map(x => x.tag ? platte(x.kids) : x.tekst).join('').replace(/\s+/g, ' ').trim();

  /* ---- de pagina ---- */
  const meta = {};
  const tekstVan = n => n && platte(n.kids);
  const metaVan = (k, v) => attr(elementen(head).find(x => x.tag === 'meta' && attr(x, k) === v) || { attrs: '' }, 'content');
  meta.titel = tekstVan(elementen(head).find(x => x.tag === 'title'));
  meta.beschrijving = metaVan('name', 'description');
  if (metaVan('property', 'og:title') !== meta.titel) meta['og-titel'] = metaVan('property', 'og:title');
  if (metaVan('property', 'og:description') !== meta.beschrijving) meta['og-beschrijving'] = metaVan('property', 'og:description');
  const scripts = elementen(head).filter(x => x.tag === 'script');
  meta.js = scripts.some(x => /site\.js/.test(attr(x, 'src') || '')) ? 'ja' : 'nee';
  const extra = scripts.filter(x => !attr(x, 'src'));
  if (extra.length) { const naam = `html/${pagina}-kop.html`; bestanden[naam] = extra.map(bron).join('\n') + '\n'; meta['kop-html'] = naam; if (extra[0].start > (scripts.find(x => attr(x, 'src'))?.start ?? Infinity)) meta['kop-html-na-js'] = 'ja'; }

  const header = elementen(body).find(x => x.tag === 'header'), korteTitels = new Map();
  let inhoudKids;
  if (klassen(header).includes('deelkop')) {
    const wrap = elementen(header)[0], h1 = elementen(wrap).find(x => x.tag === 'h1'), p = elementen(wrap).find(x => x.tag === 'p');
    meta.kop = inl(h1.kids).trim();
    const intro = inl(p.kids).trim(); if (intro !== meta.beschrijving) meta.intro = intro;
    const cur = vind(wrap, x => x.tag === 'a' && attr(x, 'aria-current') !== undefined && attr(x, 'aria-label') === undefined && x.ouder.attrs.includes('Onderwerpen'));
    if (cur) { meta.menu = attr(cur, 'href'); if (attr(cur, 'aria-current') !== 'page') meta['menu-stand'] = attr(cur, 'aria-current'); }
    if (vind(wrap, x => klassen(x).includes('tabs'))) meta.tabs = 'ja';
    const main = vind(body, x => x.tag === 'main'), nav = vind(body, x => klassen(x).includes('inhoud'));
    if (nav) for (const a of elementen(nav).filter(x => x.tag === 'a')) korteTitels.set(attr(a, 'href').slice(1), platte(a.kids));
    const volgend = elementen(body).find(x => klassen(x).includes('volgend'));
    if (volgend) {
      meta.volgend = attr(volgend, 'href');
      const w = elementen(volgend)[0], [strong, span] = elementen(w), b = elementen(span)[0];
      meta['volgend-titel'] = inl(strong.kids).trim();
      meta['volgend-label'] = inl(b.kids).trim();
      meta['volgend-tekst'] = inl(span.kids.filter(x => x !== b)).trim();
    }
    meta.sjabloon = nav ? 'deel' : 'woorden';
    inhoudKids = main.kids;
    if (meta.sjabloon === 'woorden' && attr(main, 'class') !== 'woorden wrap') throw new Error('woordenlijst: onverwachte main');
    // nakijken dat "In dit deel" uit de titels volgt
    // de ankers van de titels: het id van de h2, of van de sectie waarin die h2 eerst staat
    const ankers = [], zoek = n => { for (const k of elementen(n)) { if (k.tag === 'h2') { const id = attr(k, 'id') || (k.ouder.tag === 'section' && elementen(k.ouder)[0] === k ? attr(k.ouder, 'id') : ''); if (id) ankers.push(id); } else zoek(k); } };
    zoek(main);
    if (nav && [...korteTitels.keys()].join() !== ankers.filter(id => korteTitels.has(id)).join()) throw new Error(`${pagina}: "In dit deel" volgt niet de titels`);
    meta._nietInInhoud = nav ? ankers.filter(id => !korteTitels.has(id)) : [];
    if (meta._nietInInhoud.length) meldingen.push(`${pagina}: titels die niet in "In dit deel" staan: ${meta._nietInInhoud}`);
  } else {
    meta.sjabloon = 'start';
    const footer = elementen(body).find(x => x.tag === 'footer');
    inhoudKids = body.kids.filter(x => x !== footer && x.start < footer.start);
  }

  let regels = blokken(inhoudKids, meta.sjabloon !== 'start');
  // secties die niet in "In dit deel" staan
  for (const id of meta._nietInInhoud || []) { const i = regels.findIndex(r => r.startsWith('## ') && r.includes(`{#${id}`)); if (i >= 0) regels[i] = regels[i].replace(/\}$/, ' inhoud=nee}'); }
  delete meta._nietInInhoud;
  let md = regels.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^(:::(?!if |html bestand)[a-z].*|#{1,6} .*)\n\n/gm, '$1\n').replace(/\n\n:::$/gm, '\n:::').trim() + '\n';

  // site en boek
  for (const [p, oud, nieuw] of TEKST.filter(t => t[0] === pagina)) {
    const heel = oud.match(/^<p>(.*)<\/p>$/), zoek = heel ? '\n' + esc(heel[1]) + '\n' : esc(oud);
    const keer = md.split(zoek).length - 1;
    const intro = meta.intro ?? meta.beschrijving;
    if (keer === 0 && !heel && intro?.split(zoek).length === 2) { meta.intro = intro.replace(zoek, `{{ site: ${esc(oud)} | boek: ${esc(nieuw)} }}`); continue; }
    if (keer === 0) { meldingen.push(`${p}: tekst voor het boek niet gevonden: ${oud}`); continue; }
    if (keer > 1) throw new Error(`${p}: deze tekst staat er meer dan één keer: ${oud}`);
    md = md.replace(zoek, heel
      ? `\n:::if site\n${esc(heel[1])}\n:::\n` + (nieuw ? `\n:::if boek\n${esc(nieuw.replace(/^<p>|<\/p>$/g, ''))}\n:::\n` : '')
      : `{{ site: ${esc(oud)} | boek: ${esc(nieuw)} }}`);
  }

  if (meta.intro !== undefined) { const { intro, ...rest } = meta; Object.keys(meta).forEach(k => delete meta[k]); Object.assign(meta, { titel: rest.titel, beschrijving: rest.beschrijving, intro }, rest); }
  const fm = Object.entries(meta).map(([k, v]) => `${k}: ${v}`).join('\n');
  return { md: `---\n${fm}\n---\n\n${md}`, bestanden, meldingen };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const paginas = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).map(f => f.replace('.html', ''));
  fs.mkdirSync(path.join(INHOUD, 'html'), { recursive: true });
  for (const p of paginas) {
    const { md, bestanden, meldingen } = zetOm(p, fs.readFileSync(path.join(ROOT, p + '.html'), 'utf8').replace(/\r\n/g, '\n'));
    fs.writeFileSync(path.join(INHOUD, p + '.md'), md);
    for (const [naam, inhoud] of Object.entries(bestanden)) fs.writeFileSync(path.join(INHOUD, naam), inhoud);
    meldingen.forEach(m => console.log('  ' + m));
    console.log(`${p}: ${md.split('\n').length} regels, ${Object.keys(bestanden).length} HTML-bestanden`);
  }
}
