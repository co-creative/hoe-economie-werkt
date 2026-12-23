// Vergelijkt twee versies van een pagina na normalisatie: witruimte, volgorde van attributen, entiteiten en ?v=.
//   node tools/vergelijk.mjs <map-a> <map-b> [pagina.html ...]
// Zonder pagina's: alle .html-bestanden in map-a. Met --ref: map-a is een git-revisie (bv. HEAD).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { dom, INLINE, attrLijst, ontsnap } from './html.mjs';

export function normaal(src) {
  const uit = [];
  const tekst = s => ontsnap(s).replace(/[ \t\n\r\f]+/g, ' ');
  const loop = (n, d) => {
    const kids = n.kids.filter(k => !k.tag || true);
    const blok = k => k && k.tag && !INLINE.has(k.tag);
    kids.forEach((k, j) => {
      if (!k.tag) {
        let t = tekst(k.tekst);
        if (j === 0 || blok(kids[j - 1])) t = t.trimStart();
        if (j === kids.length - 1 || blok(kids[j + 1])) t = t.trimEnd();
        if (t) uit.push('  '.repeat(d) + JSON.stringify(t));
        return;
      }
      const a = attrLijst(k.attrs || '').map(([x, v]) => [x, ontsnap(v).replace(/\?v=[\w.]+$/, '?v=*').replace(/\s+/g, ' ').trim()]).sort((p, q) => p[0] < q[0] ? -1 : 1);
      uit.push('  '.repeat(d) + '<' + k.tag + a.map(([x, v]) => ` ${x}="${v}"`).join('') + '>' + (k.script !== undefined ? ' ' + JSON.stringify(k.script.trim()) : ''));
      loop(k, d + 1);
    });
  };
  loop(dom(src.replace(/\r\n/g, '\n')), 0);
  return uit;
}

export function verschil(a, b, naam, context = 3) {
  const x = normaal(a), y = normaal(b);
  let i = 0; while (i < x.length && i < y.length && x[i] === y[i]) i++;
  if (i === x.length && i === y.length) return null;
  let ex = x.length - 1, ey = y.length - 1; while (ex > i && ey > i && x[ex] === y[ey]) { ex--; ey--; }
  const knip = s => s.length > 220 ? s.slice(0, 220) + '…' : s;
  return `${naam}: verschil vanaf regel ${i + 1} (${ex - i + 1} regels oud, ${ey - i + 1} nieuw)\n` +
    x.slice(Math.max(0, i - context), i).map(s => '    ' + knip(s)).join('\n') + '\n' +
    x.slice(i, Math.min(ex + 1, i + 8)).map(s => '  - ' + knip(s)).join('\n') + '\n' +
    y.slice(i, Math.min(ey + 1, i + 8)).map(s => '  + ' + knip(s)).join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))) {
  const args = process.argv.slice(2), ref = args.includes('--ref');
  const [a, b, ...paginas] = args.filter(x => x !== '--ref');
  const lijst = paginas.length ? paginas : fs.readdirSync(b).filter(f => f.endsWith('.html'));
  const lees = (m, f) => ref && m === a ? execFileSync('git', ['show', `${a}:${f}`], { cwd: b, encoding: 'utf8', maxBuffer: 1e8 }) : fs.readFileSync(path.join(m, f), 'utf8');
  let fouten = 0;
  for (const f of lijst) {
    const v = verschil(lees(a, f), lees(b, f), f);
    if (v) { fouten++; console.log(v + '\n'); }
  }
  console.log(fouten ? `${fouten} van ${lijst.length} pagina's verschillen` : `Alle ${lijst.length} pagina's zijn gelijk`);
  process.exitCode = fouten ? 1 : 0;
}
