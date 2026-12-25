// Verdeelt het boek netjes over de pagina's. netpdf breekt een pagina af waar ze vol is; dit script leest het lay-outverslag,
// verbetert het sjabloon en rendert opnieuw, tot er niets meer te verbeteren valt:
// - een figuur blijft bij haar bijschrift. Past ze niet meer op de pagina, dan komt de alinea erna eerst, zodat er geen gat ontstaat;
// - een vak blijft heel, of wordt gesplitst met minstens twee regels aan elke kant als het te groot is;
// - de lijn boven een punt van een lijst blijft bij dat punt;
// - een alinea laat geen losse regel achter: de witruimte op de pagina rekt dan een regel uit;
// - een titel, of een zin die een lijst aankondigt, blijft bij wat volgt.
// Elk hoofdstuk begint op een nieuwe pagina, dus elk hoofdstuk wordt apart verbeterd, van voor naar achter.

const REGEL = 14, RUIMTE = /^:::spacer spacingCm=0\.\d+$/;
// het aantal regels van een blok: een vet woord of een nootcijfer ligt soms net iets hoger, dus pas vanaf 5 punt is het een nieuwe regel
const aantalRegels = runs => runs.filter(r => r.box.height).map(r => r.box.y + r.box.height).sort((a, b) => a - b).filter((y, i, a) => !i || y - a[i - 1] > 5).length;
const nieuwePagina = [':::pageBreak', ':::', ''];
// netpdf laat bovenaan een pagina de binnenmarge van een vak weg; met een onzichtbaar beetje wit ervoor blijft ze staan
const voorVak = [...nieuwePagina, ':::spacer spacingCm=0.01', ':::', ''];

// het sjabloon in blokken: { soort, van, tot } met regelnummers vanaf 0
function blokkenVan(regels) {
  const uit = []; let i = regels.indexOf('---', 1) + 1;
  while (i < regels.length) {
    if (!regels[i].trim()) { i++; continue; }
    const van = i, r = regels[i]; let soort;
    if (r.startsWith(':::')) {
      while (regels[i] !== ':::') i++;
      soort = RUIMTE.test(r) ? 'ruimte' : r.startsWith(':::paragraph fontSize') ? 'klein' : /^:::image path="images\/lijn-/.test(r) ? 'lijn' : /^:::image (?!.*left=)/.test(r) ? 'figuur' : r.startsWith(':::table') ? 'rij' : r.startsWith(':::pageBreak side') ? 'hoofdstuk' : r.startsWith(':::pageBreak') ? 'breuk' : 'ander'; i++;
    } else {
      const start = r[0] === '>';
      while (i < regels.length && regels[i].trim() && (regels[i][0] === '>') === start) i++;
      soort = start ? 'vak' : /^#/.test(r) ? 'kop' : /^!\[/.test(r) ? 'figuur' : /^(- |\d+\. )/.test(r) ? 'lijst' : /^\[\^/.test(r) ? 'noot' : 'alinea';
    }
    uit.push({ soort, van, tot: i }); // tot: de regel erna
  }
  return uit;
}

// render(tekst) maakt de pdf en geeft het lay-outverslag terug
export async function verdeel(tekst, render) {
  let regels = tekst.split('\n'); const klaar = new Map(); let verslag;
  for (let ronde = 0; ronde < 150; ronde++) {
    verslag = await render(regels.join('\n'));
    const blokken = blokkenVan(regels), vanRegel = new Map();
    let hoofdstuk = 0;
    blokken.forEach((b, i) => { if (b.soort === 'hoofdstuk') hoofdstuk++; b.nr = i; b.hoofdstuk = hoofdstuk; for (let r = b.van; r < b.tot; r++) vanRegel.set(r, b); });
    const paginas = verslag.pages.map(p => p.blocks.filter(b => b.line).map(b => ({ ...b, blok: vanRegel.get(b.line - 1), regels: aantalRegels(b.runs) })).filter(b => b.blok));
    const wijzigingen = [], gehad = new Set(); // per ronde één wijziging per hoofdstuk
    for (let p = 0; p + 1 < paginas.length; p++) {
      const hier = paginas[p], daar = paginas[p + 1]; if (!hier.length || !daar.length) continue;
      const L = hier.at(-1), F = daar[0], h = F.blok.hoofdstuk;
      if (L.blok.hoofdstuk !== h || gehad.has(h) || L.blok.soort === 'noot') continue;
      const w = verbeter(regels, blokken, hier, daar, klaar);
      if (w) { gehad.add(h); wijzigingen.push(w); }
    }
    if (!wijzigingen.length) break;
    for (const w of wijzigingen.sort((a, b) => b.van - a.van)) w.doe(regels);
  }
  return { tekst: regels.join('\n'), verslag };
}

function verbeter(regels, blokken, hier, daar, klaar) {
  const L = hier.at(-1), F = daar[0], l = L.blok, f = F.blok, eerste = hier[0].blok;
  const ONDER = 648 - 2.3 / 2.54 * 72, BOVEN = 2 / 2.54 * 72, wit = ONDER - (L.box.y + L.box.height);
  // elke verbetering gebeurt één keer (of keer); de tekst van het blok is de sleutel, want regelnummers verschuiven
  const eens = (wat, b, van, doe, keer = 1) => {
    const s = wat + '|' + b.hoofdstuk + '|' + regels.slice(b.van, b.tot).join('\n').slice(0, 200), n = klaar.get(s) || 0;
    if (n >= keer) return null; klaar.set(s, n + 1); return { van, doe };
  };
  const weg = b => r => r.splice(b.van, b.tot - b.van + (r[b.tot] === '' ? 1 : 0));
  const vorig = blokken[f.nr - 1];

  // witruimte die bovenaan een pagina terechtkwam
  if (vorig?.soort === 'ruimte' && l !== f && f.soort !== 'vak' && F.box.y > BOVEN + 2) return eens('ruimte', f.soort === 'lijn' ? l : f, vorig.van, weg(vorig));

  const slot = b => regels[b.van].includes('lijn-slot');
  // breek af voor blok b, en neem de titels en de aankondiging erboven mee
  const breekVoor = b => {
    let n = b.nr;
    for (;;) {
      const v = blokken[n - 1]; if (!v || v.nr < eerste.nr) break;
      if (v.soort === 'kop' || v.soort === 'lijn' && !slot(v) || v.soort === 'ruimte' || kondigtAan(v)) n--; else break;
    }
    if (blokken[n].nr <= eerste.nr) return null; // staat al bovenaan
    const w = blokken[n];
    return eens('breuk', b, w.van, r => { if (w.soort === 'ruimte') weg(w)(r); r.splice(w.van, 0, ...(blokken.slice(w.nr).find(x => x.soort !== 'ruimte').soort === 'vak' ? voorVak : nieuwePagina)); });
  };
  const kondigtAan = v => { const x = hier.find(b => b.blok === v); return v.soort === 'alinea' && x?.regels <= 2 && /:\s*$/.test(regels[v.tot - 1]); };
  // verdeel een regel extra wit over de titels, vakken en figuren van deze pagina
  const rek = b => {
    const plaatsen = [...new Set(hier.map(x => x.blok))].filter((x, i, a) => i && x.nr <= b.nr && ['kop', 'vak', 'figuur', 'lijn'].includes(x.soort) && !['kop', 'lijn'].includes(a[i - 1].soort) && blokken[x.nr - 1].soort !== 'breuk');
    if (!plaatsen.length) return null;
    const cm = Math.ceil(100 * (REGEL + 1) / 72 * 2.54 / plaatsen.length) / 100;
    return eens('rek', b, plaatsen[0].van, r => { for (const x of plaatsen.reverse()) r.splice(x.van, 0, `:::spacer spacingCm=${cm}`, ':::', ''); }, 3);
  };

  if (f.soort === 'noot') { const kop = blokken.slice(0, f.nr).findLast(b => b.soort === 'kop'); return hier.some(b => b.blok === kop) ? breekVoor(kop) : null; } // de titel Noten zonder noten
  if (l.soort === 'kop') return breekVoor(l);
  if (l.soort === 'lijn' && !slot(l)) return breekVoor(f); // alle lijnen zijn gelijk, dus het punt zelf is de sleutel
  if (f.soort === 'lijn' && slot(f)) return eens('slot', l, f.van, weg(f)); // de lijn onder een lijst is bovenaan een pagina overbodig

  // een figuur met haar bijschrift
  const figuur = f.soort === 'figuur' ? f : f.soort === 'klein' && l !== f && blokken.slice(l.nr, f.nr).some(b => b.soort === 'figuur') && !blokken.slice(l.nr, f.nr).some(b => ['alinea', 'kop', 'vak', 'lijst', 'rij'].includes(b.soort) && b !== l) ? blokken.slice(l.nr, f.nr).findLast(b => b.soort === 'figuur')
    : f.soort === 'klein' && l === f && [1, 2].some(k => blokken[f.nr - k]?.soort === 'figuur') ? blokken.slice(f.nr - 2, f.nr).find(b => b.soort === 'figuur') : null;
  if (figuur) {
    let a = figuur.nr; while (['ruimte', 'breuk'].includes(blokken[a - 1]?.soort)) a--; // ook voor een pagina-einde dat al voor de figuur staat
    let z = figuur.nr; while (['ruimte', 'klein', 'figuur'].includes(blokken[z + 1]?.soort)) z++;
    const bijeen = figuur === f, na = blokken[z + 1], voor = blokken[a - 1];
    // wat er voor de figuur kan komen: een alinea, een vak dat nog past, of bij veel wit de volgende titel met haar eerste alinea.
    // Kleine titels (#####) met een alinea eronder, zoals een reeks cijfers, blijven samen
    const klein = i => /^##### /.test(regels[blokken[i]?.van] || ''), paar = i => klein(i) && blokken[i + 1]?.soort === 'alinea';
    const cartoon = blokken.slice(a, z + 1).some(b => regels[b.van].includes(' width=8.4 ')); // een cartoon blijft in haar sectie
    let e = z + 1, reeks = false;
    if (paar(e)) { reeks = true; for (e++; ; e += 2 + (blokken[e + 1].soort === 'ruimte')) { const v = e + 1 + (blokken[e + 1]?.soort === 'ruimte'); if (!paar(v)) break; } }
    else if (wit > 100 && !cartoon) while (blokken[e]?.soort === 'kop' && !klein(e)) e++;
    const laatste = blokken[e], hoogte = daar.filter(b => b.blok.nr > z && b.blok.nr <= e).reduce((s, b) => s + b.box.height + 6, 20);
    const past = reeks ? daar.at(-1).blok.nr > e && hoogte < wit : laatste?.soort === 'alinea' ? !/:\s*$/.test(regels[laatste.tot - 1]) : laatste?.soort === 'vak' && e === z + 1 && daar.at(-1).blok.nr > laatste.nr && hoogte < wit;
    if ((!bijeen || wit > 3 * REGEL) && past && voor?.soort !== 'kop') {
      const x = eens(e > z + 1 ? 'titel' : 'ruil' + na.van, figuur, blokken[a].van, r => {
        const stuk = r.splice(na.van, laatste.tot - na.van + 1);
        if (['figuur', 'klein'].includes(voor?.soort) || laatste.soort === 'vak') stuk.unshift(':::spacer spacingCm=0.4', ':::', '');
        r.splice(blokken[a].van, 0, ...stuk);
      });
      if (x) return x;
    }
    return bijeen ? null : breekVoor(figuur);
  }

  if (l === f) {
    if (f.soort === 'vak') {
      const deel = hier.filter(b => b.blok === f), rest = daar.filter(b => b.blok === f), hoog = d => d.at(-1).box.y + d.at(-1).box.height - d[0].box.y, tel = d => d.reduce((s, b) => s + b.regels, 0);
      if (hoog(deel) <= 100 && hoog(deel) + hoog(rest) <= 330 || tel(deel) < 4) { const w = breekVoor(f); if (w) return w; }
      if (F.regels < 2 && F.kind !== 'heading' || L.regels < 2 && L.kind !== 'heading' && deel.length > 2) return rek(f);
      return null;
    }
    if (F.regels === 1 || L.regels === 1) {
      if (F.line === L.line) { const kopErvoor = blokken[f.nr - 1].soort === 'kop'; return (L.regels === 1 && kopErvoor ? breekVoor(f) : null) || rek(f) || (f.soort !== 'lijst' && L.regels <= 2 ? breekVoor(f) : null); }
    }
    return null;
  }
  // een aankondiging alleen onderaan
  if (kondigtAan(l) && ['lijst', 'vak', 'lijn'].includes(f.soort)) { const w = breekVoor(f); if (w) return w; }
  if (f.soort === 'vak' && !regels.slice(Math.max(0, f.van - 6), f.van).includes(':::pageBreak')) return eens('boven', f, vorig.soort === 'ruimte' ? vorig.van : f.van, r => { const van = vorig.soort === 'ruimte' ? (weg(vorig)(r), vorig.van) : f.van; r.splice(van, 0, ...voorVak); });
  return null;
}

// De mythes staan samen op twee pagina's: de titel met de hand geschreven, de tekening en de uitleg om en om links en rechts,
// en eronder wat er wel van klopt. De blokken staan op een vaste plaats; een eerste keer renderen meet hoe hoog elke tekst is.
const PT = 72 / 2.54, BEELDBREEDTE = 5.1, TUSSEN = 0.35, BREED = 11.14, LETTER = 8.8, TITELHOOG = 19, BREEDTE_PAGINA = 15.24;
export async function legMythes(tekst, render, schrijf) {
  const regels = tekst.split('\n'), plek = regels.flatMap((r, i) => r.startsWith('<!--mythe ') ? [i] : []);
  if (!plek.length) return tekst;
  const M = plek.map(i => JSON.parse(regels[i].slice(10, -3))), start = regels.findLastIndex((r, i) => i < plek[0] && r.startsWith('### ')), inleiding = regels.slice(start, plek[0]);
  const alinea = (x, left, top, width) => [`:::paragraph left=${left.toFixed(3)} top=${top.toFixed(3)} width=${width.toFixed(3)} fontSize=${LETTER} alignment=left`, x, ':::', ''];
  const los = x => x.replace(/\]\(#[^)]*\)/g, '](https://example.com)'), smal = BREED - BEELDBREEDTE - TUSSEN;
  // meten: elke tekst alleen op een pagina, en de titel met de inleiding in de gewone tekst
  const kop = regels.slice(0, regels.indexOf('---', 1) + 1), maat = await render([...kop, ...inleiding.map(los), ...M.flatMap(m => [...nieuwePagina, ...alinea(los(m.fout), 2, 2, smal), ...nieuwePagina, ...alinea(los(m.wel), 2, 2, BREED)])].join('\n'));
  const blok = maat.pages.map(p => p.blocks.filter(b => b.kind !== 'header' && b.kind !== 'footer')), hoog = i => Math.max(...blok[i].map(b => b.box.y + b.box.height)) - 2 * PT;
  if (blok.length !== 1 + 2 * M.length) throw new Error('de mythes konden niet gemeten worden');
  const eerste = hoog(0) + 8, links = [blok[0][0].box.x / PT, BREEDTE_PAGINA - BREED - blok[0][0].box.x / PT]; // de marges wisselen tussen een rechter- en een linkerpagina
  M.forEach((m, i) => { m.f = hoog(1 + 2 * i); m.w = hoog(2 + 2 * i); m.b = BEELDBREEDTE * PT * 165 / 230; m.h = TITELHOOG + Math.max(m.b, m.f) + 5 + m.w; });
  const vol = 18.56 * PT, uit = [];
  [M.slice(0, 2), M.slice(2)].forEach((groep, g) => {
    const vrij = vol - (g ? 0 : eerste) - groep.reduce((s, m) => s + m.h, 0), gat = Math.min(50, vrij / (groep.length - 1));
    if (gat < 8) throw new Error(`de mythes passen niet op twee pagina's: op pagina ${g + 1} blijft er ${vrij.toFixed(0)} punt over`);
    let y = 2 * PT + (g ? 0 : eerste);
    if (g) uit.push(...nieuwePagina);
    groep.forEach((m, i) => {
      const nr = g * 2 + i, om = nr % 2, L = links[g], naam = `mythe-titel-${nr + 1}.svg`, rij = Math.max(m.b, m.f), top = (y + TITELHOOG) / PT;
      schrijf(naam, `<svg xmlns="http://www.w3.org/2000/svg" width="316" height="18" viewBox="0 0 316 18"><text x="0" y="13" font-family="Patrick Hand" font-size="14.5" fill="#b3264a">${m.titel.replace(/&/g, '&amp;')}</text></svg>`);
      uit.push(`:::image path="images/${naam}" left=${L.toFixed(3)} top=${(y / PT).toFixed(3)} width=${BREED} alt="${m.titel.replace(/["“”]/g, '')}"`, ':::', '',
        `:::image path="${m.beeld}" left=${(om ? L + smal + TUSSEN : L).toFixed(3)} top=${(top + (rij - m.b) / 2 / PT).toFixed(3)} width=${BEELDBREEDTE} alt="${m.alt}"`, ':::', '',
        ...alinea(m.fout, om ? L : L + BEELDBREEDTE + TUSSEN, top + (rij - m.f) / 2 / PT, smal), ...alinea(m.wel, L, top + (rij + 5) / PT, BREED));
      y += m.h + gat;
    });
  });
  return [...regels.slice(0, start), ...nieuwePagina, ...inleiding, ...uit, ...regels.slice(plek.at(-1) + 1)].join('\n');
}
