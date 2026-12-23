// HTML lezen tot een boom met tekst en elementen, met de plaats van alles in de bron.
// Voor tools/vergelijk.mjs en de Markdown-omzetting in tools/md.mjs.
export const LEEG = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
export const INLINE = new Set(['a', 'b', 'strong', 'i', 'em', 'sup', 'sub', 'br', 'small', 'span', 'abbr', 'code']);

export function dom(src) {
  const wortel = { tag: '#', attrs: '', kids: [], start: 0, openEnd: 0 };
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(script|style)\b((?:"[^"]*"|'[^']*'|[^'">])*)>([\s\S]*?)<\/\1>|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
  let nu = wortel, pos = 0, m;
  const tekst = (a, b) => { if (b > a) nu.kids.push({ tekst: src.slice(a, b), start: a, end: b }); };
  while ((m = re.exec(src))) {
    tekst(pos, m.index);
    pos = re.lastIndex;
    if (m[1]) { nu.kids.push({ tag: m[1].toLowerCase(), attrs: m[2], kids: [], script: m[3], start: m.index, end: pos }); continue; }
    if (!m[5]) continue; // commentaar of doctype
    const tag = m[5].toLowerCase();
    if (m[4]) {
      if (nu.tag !== tag) throw new Error(`</${tag}> sluit <${nu.tag}> (teken ${m.index})`);
      nu.closeStart = m.index; nu.end = pos; nu = nu.ouder;
      continue;
    }
    const n = { tag, attrs: m[6], start: m.index, openEnd: pos, closeStart: pos, end: pos, kids: [], ouder: nu };
    nu.kids.push(n);
    if (!LEEG.has(tag) && !m[6].endsWith('/')) nu = n;
  }
  tekst(pos, src.length);
  if (nu !== wortel) throw new Error(`<${nu.tag}> wordt niet gesloten`);
  return wortel;
}

// attributen in volgorde: [[naam, waarde]]; waarde '' voor een attribuut zonder waarde
export const attrLijst = s => [...s.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)].map(m => [m[1].toLowerCase(), m[2] ?? m[3] ?? m[4] ?? '']);
export const attr = (n, naam) => attrLijst(n.attrs || '').find(a => a[0] === naam)?.[1];
export const klassen = n => (attr(n, 'class') || '').split(/\s+/).filter(Boolean);

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', euro: '€', ndash: '–', mdash: '—', hellip: '…', shy: '\u00ad' };
export const ontsnap = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (h, e) => e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? h);
