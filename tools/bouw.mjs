// Maakt de HTML-pagina's van de site uit inhoud/*.md.
//   node tools/bouw.mjs             alle pagina's
//   node tools/bouw.mjs --controle  meldt pagina's die niet meer bij hun .md passen, en schrijft niets
// Zie README.md, "Teksten schrijven".
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { lees, html, inline, inhoud } from './md.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const INHOUD = path.join(ROOT, 'inhoud');
export const SITE = { medium: 'site', site: true, boek: false };
const MENU = [['basis.html', 'Basis'], ['geld.html', 'Geld'], ['welvaart.html', 'Welvaart'], ['groei.html', 'Groei'], ['systemen.html', 'Vrije markt'], ['overheid.html', 'Overheid'], ['beleid.html', 'Beleid'], ['belgie.html', 'België'], ['woordenlijst.html', 'Woordenlijst']];
const TABS = [['belgie.html', 'Werk en welvaart'], ['belgie-begroting.html', 'Belastingen en begroting'], ['belgie-beleid.html', 'Beleid en keuzes']];
const VOET = '<footer class="voet donker"><div class="wrap"><span>De basis van economie in gewone taal, toegepast op België.</span><nav aria-label="Onderaan"><a href="index.html#principes">Waar we van vertrekken</a><a href="index.html#mythes">Mythes</a><a href="woordenlijst.html">Woordenlijst</a><a href="woordenlijst.html#bronnen">Bronnen</a></nav></div></footer>';
const versie = (f, root = ROOT) => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);

const extraKop = (m, IN) => fs.readFileSync(path.join(IN, m['kop-html']), 'utf8').replace(/\r\n/g, '\n').trimEnd();
export const paginas = () => fs.readdirSync(INHOUD).filter(f => f.endsWith('.md')).map(f => f.replace(/\.md$/, ''));

// opties.data: SITE of de data voor het boek; opties.boek: ook de tekst voor het boek, als data-attributen
export function bouwPagina(naam, opties = {}) {
  const root = opties.map || ROOT, IN = path.join(root, 'inhoud');
  const bestand = `inhoud/${naam}.md`;
  const { meta: m, boom, noten } = lees(fs.readFileSync(path.join(IN, naam + '.md'), 'utf8'), bestand);
  const data = opties.data || SITE;
  const ctx = { data, noten, bron: () => { throw new Error('bron in de kop van de pagina'); } };
  const inl = t => inline(t, ctx);
  const inhoudHtml = html(boom, { data, noten, map: IN, boek: opties.boek, merk: opties.merk, top: m.sjabloon !== 'start' });
  const M = sleutel => opties.merk ? opties.merk({ type: 'meta', sleutel }, 'tekst', {}) : '';
  const kop = [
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
  let lijf;
  if (m.sjabloon === 'start') lijf = [inhoudHtml];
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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const controle = process.argv.includes('--controle'), uit = process.argv.includes('--uit') ? process.argv[process.argv.indexOf('--uit') + 1] : ROOT;
  let mis = 0;
  for (const p of paginas()) {
    const h = bouwPagina(p), doel = path.join(uit, p + '.html');
    if (controle) { if (!fs.existsSync(doel) || fs.readFileSync(doel, 'utf8').replace(/\r\n/g, '\n') !== h) { mis++; console.log(`${p}.html past niet bij inhoud/${p}.md`); } }
    else fs.writeFileSync(doel, h);
  }
  if (controle) { console.log(mis ? `${mis} pagina's moeten opnieuw gebouwd worden: node tools/bouw.mjs` : 'Alle pagina\'s passen bij hun .md'); process.exitCode = mis ? 1 : 0; }
  else console.log(`${paginas().length} pagina's gebouwd`);
}
