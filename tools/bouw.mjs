// Maakt de HTML-pagina's van de site uit inhoud/*.md.
// De site is kort: index.html en rekentools.html (uit inhoud/site/*.md) en een doorverwijzing onder de naam van elk
// hoofdstuk. De hoofdstukken zelf (inhoud/*.md) zijn het boek: tools/boek.mjs en de editor bouwen ze met bouwPagina.
//   node tools/bouw.mjs             de site schrijven
//   node tools/bouw.mjs --controle  meldt bestanden die niet meer bij hun .md passen, en schrijft niets
// Zie README.md, "Teksten schrijven".
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { lees, html, inline, inhoud } from './md.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const INHOUD = path.join(ROOT, 'inhoud');
export const SITE = { medium: 'site', site: true, boek: false };
// de hoofdstukken van het boek, in volgorde; deel: een deel begint bij dit hoofdstuk
export const BOEK = [{ naam: 'inleiding' }, { naam: 'basis', deel: 'Hoe economie werkt' }, { naam: 'geld' }, { naam: 'welvaart' }, { naam: 'groei' }, { naam: 'systemen' },
  { naam: 'overheid' }, { naam: 'beleid' }, { naam: 'belgie', deel: 'België' }, { naam: 'belgie-begroting' }, { naam: 'belgie-beleid' }, { naam: 'woordenlijst', deel: 'Bijlage' }];
const MENU = [['basis.html', 'Basis'], ['geld.html', 'Geld'], ['welvaart.html', 'Welvaart'], ['groei.html', 'Groei'], ['systemen.html', 'Vrije markt'], ['overheid.html', 'Overheid'], ['beleid.html', 'Beleid'], ['belgie.html', 'België'], ['woordenlijst.html', 'Woordenlijst']];
const TABS = [['belgie.html', 'Werk en welvaart'], ['belgie-begroting.html', 'Belastingen en begroting'], ['belgie-beleid.html', 'Beleid en keuzes']];
const VOET = '<footer class="voet donker"><div class="wrap"><span>De basis van economie in gewone taal, toegepast op België.</span><nav aria-label="Onderaan"><a href="index.html#principes">Waar we van vertrekken</a><a href="index.html#mythes">Mythes</a><a href="woordenlijst.html">Woordenlijst</a><a href="woordenlijst.html#bronnen">Bronnen</a></nav></div></footer>';
const versie = (f, root = ROOT) => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);

const extraKop = (m, IN) => fs.readFileSync(path.join(IN, m['kop-html']), 'utf8').replace(/\r\n/g, '\n').trimEnd();
export const paginas = () => fs.readdirSync(INHOUD).filter(f => f.endsWith('.md')).map(f => f.replace(/\.md$/, ''));
export const sitePaginas = () => fs.readdirSync(path.join(INHOUD, 'site')).filter(f => f.endsWith('.md')).map(f => f.replace(/\.md$/, ''));
// de titel van een hoofdstuk zoals in het boek: "Geld – Hoe economie werkt" wordt Geld, "België: Beleid en keuzes" wordt Beleid en keuzes
export const hoofdstukTitel = m => m.titel.split(' – ')[0].replace(/^België: (.)/, (_, c) => c.toUpperCase());

// de blokken die alleen de site gebruikt; ze lezen de hoofdstukken van het boek
const leesHoofdstuk = (naam, root) => lees(fs.readFileSync(path.join(root, 'inhoud', naam + '.md'), 'utf8'), `inhoud/${naam}.md`);
const attr = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
function siteBlokken(root, data, inl) {
  const boek = data.leanpub;
  return {
    // per deel een lijst met de hoofdstukken: titel, beschrijving en de titels van de secties; elk linkt naar het boek
    hoofdstukken: () => {
      const groepen = [];
      for (const h of BOEK) {
        if (h.deel || !groepen.length) groepen.push({ deel: h.deel || '', items: [] });
        const { meta, boom } = leesHoofdstuk(h.naam, root), secties = inhoud(boom).map(x => x.tekst);
        groepen.at(-1).items.push(`<li><a href="${attr(boek)}"><strong>${inl(hoofdstukTitel(meta))}</strong><span class="vraag">${inl(meta.beschrijving)}</span><span class="over">${secties.map(inl).join(' · ')}</span></a></li>`);
      }
      return groepen.map(g => (g.deel ? `<h3 class="deelnaam">${inl(g.deel)}</h3>\n` : '') + `<ul>\n${g.items.join('\n')}\n</ul>`).join('\n');
    },
    // een lijst met alle rekentools; elke tool heeft een eigen pagina (rekentoolPagina)
    rekentools: () => `<div class="delen toollijst"><ul>\n${alleRekentools(root).map(t =>
      `<li><a href="${t.pagina}"><strong>${inl(t.titel)}</strong><span class="vraag">${inl(t.kort || '')}</span><span class="over">Uit het hoofdstuk ${inl(t.hoofdstuk)}</span></a></li>`).join('\n')}\n</ul></div>`,
  };
}

// elke rekentool uit het boek, in de volgorde van het boek, met de tekst eromheen: van de titel boven de tool
// tot de volgende titel. Staat de tool in een blok (zoals :::naast), dan telt dat blok als één stuk.
export function alleRekentools(root = ROOT) {
  const uit = [];
  for (const h of BOEK) {
    const { meta, boom, noten } = leesHoofdstuk(h.naam, root);
    const zoek = (n, top) => { for (const k of n.kids || []) { if (k.type === 'blok' && k.naam === 'rekentool') uit.push({ k, top: top ?? k }); else zoek(k, top ?? k); } };
    zoek(boom);
    for (const t of uit.filter(t => !t.meta)) {
      const kids = boom.kids, i = kids.indexOf(t.top);
      let a = i, b = i;
      while (a > 0 && kids[a - 1].type !== 'kop') a--;
      while (b < kids.length - 1 && kids[b + 1].type !== 'kop') b++;
      let k = a - 1; while (k >= 0 && !(kids[k].type === 'kop' && kids[k].a?.id)) k--; // de dichtste titel met een id, voor de link in de editor
      Object.assign(t, { meta, noten, naam: h.naam, stuk: kids.slice(a, b + 1), sectie: a > 0 ? kids[a - 1].tekst : '', anker: k >= 0 ? kids[k].a.id : '' });
    }
  }
  return uit.map(({ k, meta, noten, naam, stuk, sectie, anker }) => ({
    id: k.a.id, titel: k.a.titel, kort: k.a.kort, pagina: `rekentool-${k.a.id.replace(/^reken-/, '')}.html`,
    hoofdstuk: hoofdstukTitel(meta), naam, noten, stuk, sectie, anker,
  }));
}

// de pagina van één rekentool: de uitleg uit het boek, met de tool erin
export function rekentoolPagina(t, i, alle, root = ROOT) {
  const IN = path.join(root, 'inhoud'), data = { ...SITE, leanpub: LEANPUB(root) };
  const inl = x => inline(x, { data, noten: t.noten, bron: () => '' });
  // links naar andere hoofdstukken of naar een plek in het hoofdstuk bestaan op de site niet meer: gewone tekst
  const uitleg = html({ type: 'doc', kids: t.stuk }, { data, noten: t.noten, map: IN })
    .replace(/<a href="(?!https?:)[^"]*"[^>]*>(.*?)<\/a>/gs, '$1');
  const m = { titel: `${t.titel} – Rekentool – Hoe economie werkt`, beschrijving: t.kort || t.titel, js: 'ja' };
  const vorige = alle[i - 1], volgende = alle[i + 1];
  return [...htmlKop(m, root, IN, `inhoud/${t.naam}.md`), SITEKOP(data),
    '<header class="deelkop donker"><div class="wrap">',
    `  <p class="bovenkop"><a href="rekentools.html">Rekentools</a> · uit het hoofdstuk ${inl(t.hoofdstuk)}</p>`,
    `  <h1>${inl(t.titel)}</h1>`, ...(t.kort ? [`  <p>${inl(t.kort)}</p>`] : []),
    '</div></header>', '',
    '<div class="hoofdstuk wrap toolpagina">',
    `<nav class="inhoud" aria-label="Over deze rekentool"><b>Uit het boek</b><span>Deze uitleg komt uit het hoofdstuk <strong>${inl(t.hoofdstuk)}</strong>${t.sectie ? `, bij "${inl(t.sectie)}"` : ''}.</span><a class="knop" href="${attr(data.leanpub)}">Lees het boek</a></nav>`,
    '<main>', '<section>', uitleg,
    `<p class="meer">Meer hierover, en over wat er bij deze vereenvoudiging wegvalt, lees je in het hoofdstuk <b>${inl(t.hoofdstuk)}</b> van <a href="${attr(data.leanpub)}">het boek</a>.</p>`,
    '</section>', '</main>', '</div>', '',
    '<nav class="toolnav wrap" aria-label="Andere rekentools">',
    vorige ? `<a class="vorige" href="${vorige.pagina}"><span>Vorige rekentool</span><strong>${inl(vorige.titel)}</strong></a>` : '<span></span>',
    `<a href="rekentools.html"><span>Overzicht</span><strong>Alle rekentools</strong></a>`,
    volgende ? `<a class="volgende" href="${volgende.pagina}"><span>Volgende rekentool</span><strong>${inl(volgende.titel)}</strong></a>` : '<span></span>',
    '</nav>', SITEVOET(data), '</body>', '</html>', ''].join('\n');
}
const SITEKOP = data => `<header class="donker"><div class="wrap balk"><a class="merk" href="index.html">Hoe economie werkt</a><nav aria-label="Hoofdmenu"><a href="index.html#inhoud">Wat staat erin</a><a href="rekentools.html">Rekentools</a><a href="${attr(data.leanpub)}">Het boek op Leanpub</a></nav></div></header>`;
const SITEVOET = data => `<footer class="voet donker"><div class="wrap"><span>Hoe economie werkt, een boek van Jeroen Haegebaert.</span><nav aria-label="Onderaan"><a href="index.html">Start</a><a href="rekentools.html">Rekentools</a><a href="${attr(data.leanpub)}">Het boek op Leanpub</a></nav></div></footer>`;
// een oud adres van een hoofdstuk stuurt door naar de startpagina
export const doorverwijzing = naam => `<!DOCTYPE html>
<!-- ${naam}.html was een hoofdstuk op de site; de tekst staat nu in het boek. Gemaakt door tools/bouw.mjs -->
<html lang="nl"><head><meta charset="utf-8"><title>Hoe economie werkt</title>
<meta http-equiv="refresh" content="0; url=index.html"><link rel="canonical" href="index.html"><meta name="robots" content="noindex">
</head><body><p>Deze pagina is verhuisd. <a href="index.html">Naar de startpagina</a></p></body></html>
`;

// opties.data: SITE of de data voor het boek; opties.boek: ook de tekst voor het boek, als data-attributen
// de kop van elke pagina: titel, beschrijving, css en js
const htmlKop = (m, root, IN, bestand) => [
    '<!DOCTYPE html>',
    `<!-- Gemaakt uit ${bestand}: pas dat bestand aan en draai daarna node tools/bouw.mjs -->`,
    '<html lang="nl">', '<head>', '<meta charset="utf-8">', '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${m.titel}</title>`,
    `<meta name="description" content="${m.beschrijving}">`,
    `<meta property="og:title" content="${m['og-titel'] ?? m.titel}">`,
    `<meta property="og:description" content="${m['og-beschrijving'] ?? m.beschrijving}">`,
    '<meta property="og:type" content="website">',
    `<link rel="stylesheet" href="css/site.css?v=${versie('css/site.css', root)}">`,
    ...(m['kop-html'] && m['kop-html-na-js'] !== 'ja' ? [extraKop(m, IN)] : []),
    ...(m.js === 'ja' ? [`<script src="js/site.js?v=${versie('js/site.js', root)}" defer></script>`] : []),
    ...(m['kop-html'] && m['kop-html-na-js'] === 'ja' ? [extraKop(m, IN)] : []),
    '</head>', '<body>',
];

// opties.site: een pagina van de site, uit inhoud/site/
export function bouwPagina(naam, opties = {}) {
  const root = opties.map || ROOT, IN = path.join(root, 'inhoud');
  const bestand = opties.site ? `inhoud/site/${naam}.md` : `inhoud/${naam}.md`;
  const { meta: m, boom, noten } = lees(fs.readFileSync(path.join(root, bestand), 'utf8'), bestand);
  const data = opties.data || (opties.site ? { ...SITE, leanpub: m.leanpub || LEANPUB(root) } : SITE);
  const ctx = { data, noten, bron: () => { throw new Error('bron in de kop van de pagina'); } };
  const inl = t => inline(t, ctx);
  const eigen = opties.site ? siteBlokken(root, data, inl) : undefined;
  const inhoudHtml = html(boom, { data, noten, map: IN, boek: opties.boek, merk: opties.merk, eigen, top: !['start', 'site'].includes(m.sjabloon) });
  const M = sleutel => opties.merk ? opties.merk({ type: 'meta', sleutel }, 'tekst', {}) : '';
  const kop = htmlKop(m, root, IN, bestand);
  let lijf;
  if (m.sjabloon === 'start') lijf = [inhoudHtml];
  else if (m.sjabloon === 'site') return [...kop, SITEKOP(data), inhoudHtml, SITEVOET(data), '</body>', '</html>', ''].join('\n');
  else {
    const menu = MENU.map(([h, t]) => `<a href="${h}"${h === m.menu ? ` aria-current="${m['menu-stand'] || 'page'}"` : ''}>${t}</a>`).join('');
    lijf = [
      '<header class="deelkop donker"><div class="wrap">',
      `  <div class="balk"><a class="merk" href="index.html">Hoe economie werkt</a><nav aria-label="Onderwerpen">${menu}</nav></div>`,
      `  <h1${M('kop')}>${inl(m.kop)}</h1>`,
      `  <p${M(m.intro !== undefined ? 'intro' : 'beschrijving')}>${inl(m.intro ?? m.beschrijving)}</p>`,
      ...(m.tabs === 'ja' ? [`  <nav class="tabs" aria-label="Delen over België">${TABS.map(([h, t]) => `<a href="${h}"${h === naam + '.html' ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`] : []),
      '</div></header>', '',
    ];
    if (m.sjabloon === 'woorden') lijf.push('<main class="woorden wrap">', inhoudHtml, '</main>');
    else {
      lijf.push('<div class="hoofdstuk wrap">', '<nav class="inhoud" aria-label="In dit deel"><b>In dit deel</b>',
        ...inhoud(boom).map(x => `<a href="#${x.id}">${inl(x.tekst)}</a>`), '</nav>', '<main>', inhoudHtml, '</main>', '</div>', '');
      if (m.volgend) lijf.push(`<a class="volgend" href="${m.volgend}"><span class="wrap"><strong${M('volgend-titel')}>${inl(m['volgend-titel'])}</strong><span><b>${inl(m['volgend-label'])}</b>${opties.merk ? `<span${M('volgend-tekst')}>${inl(m['volgend-tekst'])}</span>` : inl(m['volgend-tekst'])}</span></span></a>`);
    }
  }
  return [...kop, ...lijf, VOET, '</body>', '</html>', ''].join('\n');
}

// het adres van het boek staat één keer, in de front matter van inhoud/site/index.md
const LEANPUB = root => lees(fs.readFileSync(path.join(root, 'inhoud', 'site', 'index.md'), 'utf8')).meta.leanpub;

// alle bestanden van de site: naam -> inhoud
export function bouwSite(root = ROOT) {
  const uit = {};
  for (const p of sitePaginas()) uit[p + '.html'] = bouwPagina(p, { site: true, map: root });
  const tools = alleRekentools(root);
  tools.forEach((t, i) => { uit[t.pagina] = rekentoolPagina(t, i, tools, root); });
  for (const p of paginas()) if (!uit[p + '.html']) uit[p + '.html'] = doorverwijzing(p);
  return uit;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const controle = process.argv.includes('--controle'), uit = process.argv.includes('--uit') ? process.argv[process.argv.indexOf('--uit') + 1] : ROOT;
  const site = bouwSite();
  let mis = 0;
  for (const [f, h] of Object.entries(site)) {
    const doel = path.join(uit, f);
    if (controle) { if (!fs.existsSync(doel) || fs.readFileSync(doel, 'utf8').replace(/\r\n/g, '\n') !== h) { mis++; console.log(`${f} past niet bij de bron`); } }
    else fs.writeFileSync(doel, h);
  }
  if (controle) { console.log(mis ? `${mis} bestanden moeten opnieuw gebouwd worden: node tools/bouw.mjs` : 'Alle pagina\'s passen bij hun .md'); process.exitCode = mis ? 1 : 0; }
  else console.log(`${Object.keys(site).length - paginas().length} pagina's en ${paginas().length} doorverwijzingen gebouwd`);
}
