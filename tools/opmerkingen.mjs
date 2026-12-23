// Opmerkingen bij de tekst. Ze staan in tools/opmerkingen.json: lokaal, niet in Git, niet op de site.
//   node tools/opmerkingen.mjs                      open opmerkingen, met bestand en regel
//   node tools/opmerkingen.mjs alles                ook de afgehandelde
//   node tools/opmerkingen.mjs antwoord <id> "..."  antwoorden, blijft open
//   node tools/opmerkingen.mjs klaar <id> "..."     antwoorden en afhandelen
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { mdBestand } from './bewerk-md.mjs';

const bestand = map => path.join(map, 'tools', 'opmerkingen.json');
export const lijst = map => (fs.existsSync(bestand(map)) ? JSON.parse(fs.readFileSync(bestand(map), 'utf8')) : []);
// Windows (virusscanner, zoekindex) houdt een bestand soms heel even vast: dan opnieuw proberen
export const zetBestand = (vol, tekst) => {
  const tmp = vol + '.tmp';
  fs.writeFileSync(tmp, tekst);
  for (let i = 0; ; i++) {
    try { return fs.renameSync(tmp, vol); } catch (e) {
      if (i >= 20 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) { fs.rmSync(tmp, { force: true }); throw e; }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
};
const bewaar = (map, l) => {
  fs.mkdirSync(path.dirname(bestand(map)), { recursive: true });
  zetBestand(bestand(map), JSON.stringify(l, null, 2) + '\n');
};
const kort = (s, n) => String(s ?? '').slice(0, n);

export function doe(map, { actie, id, tekst, pagina, citaat, voor, sectie, element }, van) {
  const l = lijst(map), t = kort(tekst, 5000).trim(), o = l.find(x => x.id === id);
  const bericht = () => ({ van, tekst: t, datum: new Date().toISOString() });
  if (actie === 'nieuw') {
    if (!t) throw new Error('De opmerking is leeg.');
    l.push({ id: crypto.randomBytes(3).toString('hex'), pagina, sectie: kort(sectie, 200), element: kort(element, 200), citaat: kort(citaat, 1000), voor: kort(voor, 100), open: true, berichten: [bericht()] });
  } else {
    if (!o) throw new Error(`Opmerking ${id} bestaat niet.`);
    if (actie === 'antwoord') { if (!t) throw new Error('Het antwoord is leeg.'); o.berichten.push(bericht()); if (van === 'jij') o.open = true; }
    else if (actie === 'klaar') { if (t) o.berichten.push(bericht()); o.open = false; }
    else if (actie === 'heropen') o.open = true;
    else if (actie === 'verwijder') l.splice(l.indexOf(o), 1);
    else throw new Error('Onbekende actie');
  }
  bewaar(map, l);
  return l;
}

/* In welke regel van de bron staat het citaat? Anders de regel van de sectie. */
export function regel(src, { citaat, voor = '', sectie }) {
  const T = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', shy: '\u00ad' };
  // genormaliseerde tekst van de body, met per teken de plaats in de bron
  let s = '';
  const plek = [], start = Math.max(0, src.indexOf('<body'));
  const re = /<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>|<[^>]*>|&(\w+);|[\s\S]/g;
  re.lastIndex = start;
  for (let m; (m = re.exec(src));) {
    if (m[0][0] === '<' && m[0].length > 1) continue;
    let c = m[2] ? T[m[2]] ?? m[0] : m[0];
    if (/\s/.test(c)) { if (s.endsWith(' ')) continue; c = ' '; }
    for (const x of c) { s += x; plek.push(m.index); }
  }
  let p = citaat ? s.indexOf(voor + citaat) : -1;
  if (p >= 0) p += voor.length; else if (citaat) p = s.indexOf(citaat);
  let at = p >= 0 ? plek[p] : sectie ? src.indexOf(`id="${sectie}"`) : -1;
  if (at < 0) return null;
  return { regel: src.slice(0, at).split('\n').length, exact: p >= 0 };
}

/* Hetzelfde voor een pagina uit inhoud/*.md: de opmaak telt niet mee bij het zoeken. */
export function regelMd(src, { citaat, sectie }) {
  const plat = r => r.replace(/\[\^[^\]]+\]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '').replace(/\*\*|\*|\\/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  const regels = src.split('\n'), zoek = String(citaat || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  let i = zoek ? regels.findIndex(r => plat(r).includes(zoek)) : -1;
  const exact = i >= 0;
  if (i < 0 && sectie) i = regels.findIndex(r => new RegExp(`(#|id=)${sectie}(\\s|\\}|$)`).test(r));
  return i < 0 ? null : { regel: i + 1, exact };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), m = a.indexOf('--map');
  const map = m >= 0 ? path.resolve(a.splice(m, 2)[1]) : path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const [wat = 'open', id, ...t] = a;
  try {
    if (['antwoord', 'klaar'].includes(wat)) {
      doe(map, { actie: wat, id, tekst: t.join(' ') }, 'claude');
      console.log(`${id}: ${wat === 'klaar' ? 'afgehandeld' : 'beantwoord'}`);
    } else if (['open', 'alles'].includes(wat)) {
      const l = lijst(map).filter(o => wat === 'alles' || o.open);
      if (!l.length) console.log('Geen opmerkingen.');
      for (const o of l) {
        const md = mdBestand(map, o.pagina), f = path.join(map, o.pagina);
        const r = fs.existsSync(md) ? regelMd(fs.readFileSync(md, 'utf8'), o) : fs.existsSync(f) ? regel(fs.readFileSync(f, 'utf8'), o) : null;
        console.log(`[${o.id}] ${fs.existsSync(md) ? 'inhoud/' + path.basename(md) : o.pagina}${r ? ':' + r.regel : ''}${o.sectie ? ' #' + o.sectie : ''}${o.open ? '' : ' (afgehandeld)'}`);
        if (o.element) console.log(`  op: ${o.element}`);
        if (o.citaat) console.log(`  bij: "${o.citaat}"${r && r.exact ? '' : ' (staat niet letterlijk in de bron: gewijzigd of door js/site.js gemaakt)'}`);
        o.berichten.forEach(b => console.log(`  ${b.van}: ${b.tekst.replace(/\n/g, '\n    ')}`));
      }
    } else throw new Error('Gebruik: open | alles | antwoord <id> "tekst" | klaar <id> "tekst"');
  } catch (e) { console.error(e.message); process.exit(1); }
}
