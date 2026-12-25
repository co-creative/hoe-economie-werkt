// Zet zachte afbreekstreepjes (U+00AD) in Nederlandse tekst, met de patronen van TeX (tools/afbreken-nl.txt).
// Zo kan netpdf een lang woord afbreken en blijven er geen gaten in een uitgevulde regel.
import { readFileSync } from 'node:fs';

const patronen = new Map(); let langste = 0;
for (const p of readFileSync(new URL('./afbreken-nl.txt', import.meta.url), 'utf8').split(/\r?\n/)) {
  if (!p || p.startsWith('%')) continue;
  const letters = p.replace(/\d/g, ''), punten = [0];
  for (const c of p) if (/\d/.test(c)) punten[punten.length - 1] = +c; else punten.push(0);
  patronen.set(letters, punten); langste = Math.max(langste, letters.length);
}
const bekend = new Map();
function woord(w) {
  if (bekend.has(w)) return bekend.get(w);
  const t = '.' + w.toLowerCase() + '.', p = new Array(t.length + 1).fill(0);
  for (let i = 0; i < t.length; i++) for (let n = 1; n <= langste && i + n <= t.length; n++) {
    const q = patronen.get(t.slice(i, i + n)); if (q) q.forEach((v, j) => { if (v > p[i + j]) p[i + j] = v; });
  }
  let uit = '';
  for (let i = 0; i < w.length; i++) { // minstens drie letters aan elke kant; niet voor een trema, want dat valt weg bij het afbreken
    if (i >= 3 && w.length - i >= 3 && p[i + 1] % 2 && !/[äëïöü]/i.test(w[i])) uit += '\u00ad';
    uit += w[i];
  }
  bekend.set(w, uit); return uit;
}
// geen afkortingen (BIPT), geen namen met een hoofdletter middenin (ReFuelEU), geen stuk van een webadres en geen Engels
const ENGELS = /(tions?|ional|ics|ysis)$|^(problem|economists)$/i, ENGELSE_TITEL = /\b(the|and|for|from|with|to|can)\b/;
export const breekAf = t => t.length < 200 && ENGELSE_TITEL.test(t) ? t
  : t.replace(/[^\s]+/g, s => /[/@]|\w\.\w/.test(s) ? s : s.replace(/\p{L}{7,}/gu, w => /\p{L}\p{Lu}/u.test(w) || ENGELS.test(w) ? w : woord(w)));
