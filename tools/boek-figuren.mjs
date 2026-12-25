// Figuren voor het boek: SVG op een witte achtergrond, gemaakt om te drukken.
// boek.mjs zet ze als SVG in de epub en in de pdf (netpdf tekent tekst in SVG sinds 0.1.0-preview.10).
// Elke rekentool van de site krijgt hier één tekening voor het boek, met de cijfers uit de tool. In de hoofdstukken staat ze als :::figuur id=reken-….

const INKT = '#24152b', GRIJS = '#6f6178', LIJN = '#d9cfe0', ROOS = '#c2365a', PAARS = '#8f7aa8', LICHT = '#e6dcef', GOUD = '#d9a441';
const W = 1000, KLEINST = 19;
const nl = (x, d = 0) => x.toLocaleString('nl-BE', { minimumFractionDigits: d, maximumFractionDigits: d });
const eur = (x, d = 0) => '€\u00a0' + nl(x, d);
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// tekst; de maten zijn 1,25 keer groter dan genoteerd. In de pdf is een tekening 1000 breed op 316 punt, dus de kleinste letter (19) is er 7,5 punt.
// Een \n maakt een tweede regel.
const tekst = (x, y, t, o = {}) => { const s = Math.max(o.s || 22, KLEINST) * 1.25, r = String(t).split('\n');
  const y0 = y - (r.length - 1) * s * .55; // elke regel is een eigen <text>, zonder <tspan>
  return r.map((l, i) => `<text x="${x}" y="${+(y0 + i * s * 1.1).toFixed(2)}" font-size="${s}" font-weight="${o.w || 400}" fill="${o.c || INKT}" text-anchor="${o.a || 'start'}">${esc(l)}</text>`).join(''); };
// een label in twee regels als het te lang is voor de breedte
const breek = (t, breedte) => { if (t.length * 13 <= breedte || !t.includes(' ')) return t; const i = [...t.matchAll(/ /g)].map(x => x.index).sort((a, b) => Math.abs(a - t.length / 2) - Math.abs(b - t.length / 2))[0]; return t.slice(0, i) + '\n' + t.slice(i + 1); };
const svg = (h, inhoud) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" font-family="Inter, sans-serif"><rect width="${W}" height="${h}" fill="#fff"/>${inhoud}</svg>`;
const mooi = max => { const s = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]; const e = 10 ** Math.floor(Math.log10(max)); for (const m of s) if (m * e >= max) return m * e; return 10 * e; };

// liggende staven met een schaal; rijen: { label, sub, waarde, tekst, nadruk, doel }
export function staven(rijen, o = {}) {
  const pct = rijen.every(r => /%/.test(r.tekst));
  let max = o.max || (pct && Math.max(...rijen.map(r => r.waarde)) > 20 ? Math.max(100, mooi(Math.max(...rijen.map(r => r.waarde)))) : mooi(Math.max(...rijen.map(r => r.waarde))));
  const L = o.labelBreedte || 290, R = 150, x0 = L, bw = W - L - R - 20, rh = rijen.some(r => r.sub) ? 80 : 54, top = 16;
  const h = top + rijen.length * rh + 62, sx = v => x0 + bw * Math.max(0, v) / max;
  const stap = [1, 2, 2.5, 5].map(m => m * 10 ** Math.floor(Math.log10(max / 4))).concat([10 * 10 ** Math.floor(Math.log10(max / 4))]).find(st => max / st <= 5);
  max = Math.ceil(max / stap - 1e-9) * stap;
  const ticks = []; for (let t = 0; t <= max + 1e-9; t += stap) ticks.push(+t.toFixed(6));
  let s = ticks.map(t => `<line x1="${sx(t)}" y1="${top - 4}" x2="${sx(t)}" y2="${top + rijen.length * rh}" stroke="${LIJN}" stroke-width="1.5"/>` +
    tekst(sx(t), top + rijen.length * rh + 30, nl(t, t % 1 ? 1 : 0) + (pct ? '%' : ''), { s: 17, c: GRIJS, a: 'middle' })).join('');
  rijen.forEach((r, i) => {
    const y = top + i * rh, bh = 30, by = y + (rh - bh) / 2;
    s += tekst(0, by + 23 - (r.sub ? 12 : 0), r.label, { s: 20, c: r.nadruk ? ROOS : INKT });
    if (r.sub) s += tekst(0, by + 46, r.sub, { s: 16, c: GRIJS });
    s += r.doel ? `<rect x="${x0}" y="${by}" width="${sx(r.waarde) - x0}" height="${bh}" fill="none" stroke="${INKT}" stroke-width="2" stroke-dasharray="7 5"/>`
      : `<rect x="${x0}" y="${by}" width="${Math.max(2, sx(r.waarde) - x0)}" height="${bh}" rx="3" fill="${r.nadruk ? ROOS : PAARS}"/>`;
    s += tekst(W - 4, by + 24, r.tekst, { s: 20, w: 600, a: 'end' });
  });
  s += `<line x1="${x0}" y1="${top - 4}" x2="${x0}" y2="${top + rijen.length * rh}" stroke="${INKT}" stroke-width="2"/>`;
  if (!pct && (o.prefix || o.suffix)) s += tekst(W - 4, top + rijen.length * rh + 30, ('in ' + (o.prefix || '').trim() + ' ' + (o.suffix || '').trim()).replace(/ +/g, ' ').trim(), { s: 16, c: GRIJS, a: 'end' });
  if (pct && max === 100) s += tekst(sx(100), top + rijen.length * rh + 56, '= alles', { s: 16, c: GRIJS, a: 'middle' });
  return svg(h, s);
}

// één balk van 100, verdeeld in delen; delen: [naam, waarde]
export function verdeling(delen, o = {}) {
  const kl = [PAARS, '#b9a6cc', ROOS, GOUD, '#5b4370', '#e7a3b4'], tot = delen.reduce((a, d) => a + d[1], 0);
  let x = 0, s = '';
  delen.forEach(([n, v], i) => {
    const b = (W - 2) * v / tot;
    s += `<rect x="${x + 1}" y="20" width="${b - 2}" height="70" fill="${kl[i % kl.length]}"/>` + (b > 60 ? tekst(x + b / 2, 64, eur(v), { s: 22, w: 600, a: 'middle', c: i === 1 ? INKT : '#fff' }) : '');
    x += b;
  });
  delen.forEach(([n, v], i) => {
    const kol = i % 2, rij = Math.floor(i / 2), lx = kol * 500, ly = 136 + rij * 40;
    s += `<rect x="${lx}" y="${ly - 16}" width="18" height="18" fill="${kl[i % kl.length]}"/>` + tekst(lx + 28, ly, `${n}: ${eur(v)}`, { s: 20 });
  });
  return svg(136 + Math.ceil(delen.length / 2) * 40, s);
}

// een assenstelsel; geeft functies terug om lijnen en punten te tekenen
const assen = (o) => {
  const { x0 = 90, y0 = 60, b = W - 150, h = 420, xmax, ymax, xs = [], ys = [], xl = '', yl = '', xf = v => nl(v), yf = v => nl(v) } = o;
  const X = v => x0 + b * v / xmax, Y = v => y0 + h - h * v / ymax;
  let s = ys.map(v => `<line x1="${x0}" y1="${Y(v)}" x2="${x0 + b}" y2="${Y(v)}" stroke="${LIJN}" stroke-width="1.5"/>` + tekst(x0 - 12, Y(v) + 7, yf(v), { s: 18, c: GRIJS, a: 'end' })).join('');
  s += xs.map(v => tekst(X(v), y0 + h + 30, xf(v), { s: 18, c: GRIJS, a: 'middle' })).join('');
  s += `<path d="M${x0} ${y0}V${y0 + h}H${x0 + b}" fill="none" stroke="${INKT}" stroke-width="2"/>`;
  s += tekst(x0 + b, y0 + h + 58, xl, { s: 18, c: GRIJS, a: 'end' }) + tekst(x0 - 70, y0 - 28, yl, { s: 18, c: GRIJS });
  return { X, Y, s, hoogte: y0 + h + 70 };
};
const lijn = (pt, kleur, dik = 4, streep = '') => `<polyline points="${pt.map(p => p.join(',')).join(' ')}" fill="none" stroke="${kleur}" stroke-width="${dik}" stroke-linejoin="round"${streep ? ` stroke-dasharray="${streep}"` : ''}/>`;
const legende = (x, y, items) => items.map(([n, k, vorm], i) => (vorm === 'lijn' ? `<line x1="${x}" y1="${y + i * 38 - 8}" x2="${x + 30}" y2="${y + i * 38 - 8}" stroke="${k}" stroke-width="4"/>` : `<rect x="${x}" y="${y + i * 38 - 20}" width="24" height="24" fill="${k}"/>`) + tekst(x + 40, y + i * 38, n, { s: 18 })).join('');

// staven naast elkaar in groepen; groepen: [naam, [waarde per reeks]]
const groepen = (titel, gr, reeksen, o = {}) => {
  const max = o.max || mooi(Math.max(...gr.flatMap(g => g[1]))), h = o.h || 240, y0 = 80, x0 = o.x0 ?? 0, b = o.b || W;
  const gw = b / gr.length, sw = Math.min(90, gw / (reeksen.length + 1.2));
  let s = tekst(x0, 30, titel, { s: 22, w: 600 });
  gr.forEach(([n, vs], gi) => {
    const gx = x0 + gi * gw + (gw - sw * vs.length) / 2;
    vs.forEach((v, i) => {
      const bh = h * v / max, x = gx + i * sw;
      s += `<rect x="${x + 4}" y="${y0 + h - bh}" width="${sw - 8}" height="${bh}" fill="${reeksen[i][1]}"/>` + tekst(x + sw / 2, y0 + h - bh - 10, o.f ? o.f(v) : nl(v, v % 1 ? 1 : 0), { s: 17, w: 600, a: 'middle' });
    });
    const naam = breek(n, gw - 10); s += tekst(x0 + gi * gw + gw / 2, y0 + h + 34 + (naam.includes('\n') ? 13 : 0), naam, { s: 17, a: 'middle' });
  });
  s += `<line x1="${x0}" y1="${y0 + h}" x2="${x0 + b}" y2="${y0 + h}" stroke="${INKT}" stroke-width="2"/>`;
  return s;
};

export const TEKENINGEN = {
  'reken-handel': () => {
    const gr = [['Zonder handel', [7, 4.5]], ['Met specialisatie en handel', [8, 5]]];
    return svg(420, groepen('Wat Portugal en Engeland samen hebben, in miljoen', gr, [['Wijn, flessen', ROOS], ['Stof, meter', PAARS]], { max: 10, b: 580 }) +
      legende(620, 150, [['Wijn, miljoen flessen', ROOS], ['Stof, miljoen meter', PAARS]]) +
      tekst(620, 270, 'Met hetzelfde werk:', { s: 18, c: GRIJS }) + tekst(620, 306, '+1 miljoen flessen', { s: 18, w: 600 }) + tekst(620, 342, '+0,5 miljoen meter', { s: 18, w: 600 }));
  },
  'reken-prijs': () => {
    const a = assen({ xmax: 100, ymax: 100, xs: [0, 20, 40, 60, 80, 100], ys: [0, 20, 40, 60, 80, 100], xl: 'Aantal ventilatoren', yl: 'Prijs (€)', b: 560, h: 440 });
    const { X, Y } = a;
    let s = a.s + lijn([[X(0), Y(100)], [X(100), Y(0)]], PAARS) + lijn([[X(0), Y(0)], [X(100), Y(100)]], INKT);
    s += tekst(X(11), Y(91), 'vraag', { s: 19, c: PAARS, w: 600 }) + tekst(X(100) + 10, Y(100) + 8, 'aanbod', { s: 19, w: 600 });
    s += `<rect x="${X(30)}" y="${Y(30) - 9}" width="${X(70) - X(30)}" height="18" fill="${ROOS}" opacity=".85"/>` + lijn([[X(0), Y(30)], [X(100), Y(30)]], ROOS, 2.5, '9 6');
    s += `<rect x="${X(20)}" y="${Y(80) - 9}" width="${X(80) - X(20)}" height="18" fill="${GOUD}" opacity=".9"/>` + lijn([[X(0), Y(80)], [X(100), Y(80)]], GOUD, 2.5, '9 6');
    s += `<circle cx="${X(50)}" cy="${Y(50)}" r="7" fill="${INKT}"/>` + tekst(X(54), Y(50) + 8, 'evenwicht', { s: 17 });
    s += tekst(680, Y(80) - 10, 'Minimumprijs € 80', { s: 20, w: 600 }) + tekst(680, Y(80) + 18, 'overschot van 60', { s: 19 }) + tekst(680, Y(80) + 46, '(80 gemaakt, 20 gekocht)', { s: 17, c: GRIJS });
    s += tekst(680, Y(30) - 10, 'Maximumprijs € 30', { s: 20, w: 600 }) + tekst(680, Y(30) + 18, 'tekort van 40', { s: 19 }) + tekst(680, Y(30) + 46, '(70 gevraagd, 30 gemaakt)', { s: 17, c: GRIJS });
    return svg(a.hoogte, s);
  },
  'reken-co2': () => staven([
    { label: 'Iedereen max. 15.000 ton', waarde: 14, tekst: '€ 14 mln' },
    { label: 'Iedereen de helft', waarde: 11.3, tekst: '€ 11,3 mln' },
    { label: 'Iedereen 15.000 ton minder', waarde: 8.7, tekst: '€ 8,7 mln' },
    { label: 'Overheid kiest stroom en luchtvaart', waarde: 12.8, tekst: '€ 12,8 mln' },
    { label: 'Een prijs van € 200 per ton', waarde: 4.7, tekst: '€ 4,7 mln', nadruk: true },
  ].map(r => ({ ...r, label: breek(r.label, 380) })), { labelBreedte: 400, prefix: '€ ', suffix: ' mln', max: 15 }),
  'reken-lening': () => { // dezelfde bedragen als in js/site.js: [jij, anderen, schuld]
    const st = [['Begin', 2000, 0, 0], ['Lenen', 12000, 0, 10000], ['Aannemer\nbetalen', 2000, 10000, 10000], ['Rente\nbetalen', 1600, 10400, 10000], ['Loon\nontvangen', 11600, 400, 10000], ['Lening\naflossen', 1600, 400, 0]];
    const y0 = 300, sy = v => v * 215 / 12000, gw = W / 6, f = v => nl(v / 1000, v % 1000 ? 1 : 0); let s = tekst(0, 30, 'Al het geld samen en jouw schuld bij de bank, in duizend euro', { s: 22, w: 600 });
    st.forEach(([n, jij, and, sch], g) => {
      const x = g * gw + 20, b = 66, top = y0 - sy(jij + and);
      s += `<rect x="${x}" y="${y0 - sy(jij)}" width="${b}" height="${sy(jij)}" fill="${ROOS}"/>` + (and ? `<rect x="${x}" y="${top}" width="${b}" height="${sy(and)}" fill="${GOUD}"/>` : '');
      if (and && jij > 5000) s += tekst(x + b / 2, y0 - sy(jij) / 2 + 8, f(jij), { s: 17, a: 'middle', c: '#fff' });
      if (and > 5000) s += tekst(x + b / 2, top + sy(and) / 2 + 8, f(and), { s: 17, a: 'middle' });
      s += tekst(x + b / 2, top - 12, f(jij + and), { s: 18, w: 600, a: 'middle' });
      if (sch) s += `<rect x="${x + b + 8}" y="${y0 - sy(sch)}" width="${b - 14}" height="${sy(sch)}" fill="${LICHT}"/>` + tekst(x + b + 34, y0 - sy(sch) / 2 + 8, f(sch), { s: 17, a: 'middle' });
      s += tekst(g * gw + gw / 2, y0 + 34 + (n.includes('\n') ? 13 : 0), n, { s: 17, a: 'middle' });
    });
    s += `<line x1="0" y1="${y0}" x2="${W}" y2="${y0}" stroke="${INKT}" stroke-width="2"/>`;
    return svg(425, s + legende(0, 408, [['Geld van jou', ROOS]]) + legende(300, 408, [['Geld van anderen', GOUD]]) + legende(640, 408, [['Jouw schuld bij de bank', LICHT]]));
  },
  'reken-sparen': () => {
    const r = .05 / 12, jaren = 30, pt = [];
    for (let j = 0; j <= jaren; j++) { const n = j * 12, fv = n ? 100 * ((1 + r) ** n - 1) / r : 0; pt.push([j, fv, 1200 * j, fv / 1.02 ** j]); }
    const a = assen({ xmax: 30, ymax: 90000, xs: [0, 5, 10, 15, 20, 25, 30], ys: [0, 20000, 40000, 60000, 80000], xl: 'Jaren', yl: 'Euro', yf: v => v ? nl(v / 1000) + '.000' : '0', x0: 120, y0: 180, b: 640, h: 400 });
    const { X, Y } = a;
    let s = a.s + `<polygon points="${pt.map(p => `${X(p[0])},${Y(p[1])}`).join(' ')} ${X(30)},${Y(36000)} ${X(0)},${Y(0)}" fill="${GOUD}" opacity=".85"/>`;
    s += `<polygon points="${pt.map(p => `${X(p[0])},${Y(p[2])}`).join(' ')} ${X(30)},${Y(0)} ${X(0)},${Y(0)}" fill="${ROOS}" opacity=".85"/>`;
    s += lijn(pt.map(p => [X(p[0]), Y(p[3])]), INKT, 3, '8 6');
    s += tekst(X(30) + 10, Y(83226) + 7, eur(83226), { s: 20, w: 600 }) + tekst(X(30) + 10, Y(45947) + 7, eur(45947), { s: 20, w: 600 }) + tekst(X(30) + 10, Y(36000) + 24, eur(36000), { s: 20, w: 600 });
    s += legende(0, 30, [['Rente op rente', GOUD], ['Zelf ingelegd: € 100 per maand', ROOS], ['Wat het waard is na 2% inflatie per jaar', INKT, 'lijn']]);
    return svg(a.hoogte, s);
  },
  'reken-groei': () => {
    const a = assen({ xmax: 100, ymax: 15000, xs: [0, 25, 50, 75, 100], ys: [0, 5000, 10000, 15000], xl: 'Jaren', yl: 'Inkomen per maand (€)', x0: 110, y0: 140, b: 700, h: 400 });
    const { X, Y } = a, p1 = [], p2 = [], na = (g, j) => 2000 * (1 + g) ** j;
    for (let j = 0; j <= 100; j += 2) { p1.push([X(j), Y(na(.01, j))]); p2.push([X(j), Y(na(.02, j))]); }
    let s = a.s + lijn(p1, PAARS) + lijn(p2, ROOS);
    s += `<circle cx="${X(0)}" cy="${Y(2000)}" r="6" fill="${INKT}"/>` + tekst(X(0) + 14, Y(2000) + 38, eur(2000), { s: 19, w: 600 });
    for (const j of [50, 100]) { const v1 = na(.01, j), v2 = na(.02, j); s += `<circle cx="${X(j)}" cy="${Y(v1)}" r="6" fill="${PAARS}"/><circle cx="${X(j)}" cy="${Y(v2)}" r="6" fill="${ROOS}"/>` +
      (j < 100 ? tekst(X(j) - 12, Y(v2) - 10, eur(v2), { s: 19, w: 600, a: 'end' }) : tekst(X(j) + 12, Y(v2) + 6, eur(v2), { s: 19, w: 600 })) + tekst(X(j) + 12, Y(v1) + (j < 100 ? 30 : 8), eur(v1), { s: 19, w: 600 }); }
    s += legende(0, 28, [['2% groei per jaar', ROOS, 'lijn']]) + legende(330, 28, [['1% groei per jaar', PAARS, 'lijn']]) + tekst(W, 28, 'Beide beginnen bij € 2.000.', { s: 17, c: GRIJS, a: 'end' });
    return svg(a.hoogte, s);
  },
  'reken-operatoren': () => {
    const gr = [['Eén operator', 28, 500], ['Vier die concurreren', 14.8, 800], ['Vier met een afspraak', 28, 500]], kost = 6, max = 30;
    let s = groepen('Prijs van een abonnement per maand', gr.map(g => [g[0], [g[1]]]), [['prijs', ROOS]], { max, h: 190, f: v => eur(v, 2) });
    const h = 190, y = 80 + h - h * kost / max;
    s += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${INKT}" stroke-width="2" stroke-dasharray="8 6"/>` + tekst(W, y - 10, `kost: € ${kost}`, { s: 17, a: 'end' });
    s += `<g transform="translate(0 370)">${groepen('Klanten die het abonnement nemen, per 1.000', gr.map(g => [g[0], [g[2]]]), [['klanten', PAARS]], { max: 1000, h: 190 })}</g>`;
    return svg(690, s);
  },
  'reken-vermogen': () => {
    const rijen = [['Vermogensbelasting\nvan 1%', 2, 1, 1], ['Meerwaardebelasting\nvan 10%', 2, .4, 1.6]], L = 300, b = W - L - 20, sx = v => b * v / 4;
    let s = tekst(0, 30, 'Wat er overblijft van € 4 opbrengst op € 100 vermogen', { s: 22, w: 600 });
    rijen.forEach(([n, inf, bel, over], i) => {
      const y = 70 + i * 90; let x = L;
      s += tekst(0, y + 32, n, { s: 21 });
      for (const [v, k, c] of [[inf, LICHT, INKT], [bel, ROOS, '#fff'], [over, PAARS, '#fff']]) { s += `<rect x="${x}" y="${y}" width="${sx(v) - 2}" height="50" fill="${k}"/>` + (sx(v) > 90 ? tekst(x + sx(v) / 2, y + 34, eur(v, 2), { s: 17, w: 600, a: 'middle', c }) : tekst(x + sx(v) / 2, y + 78, eur(v, 2), { s: 17, w: 600, a: 'middle' })); x += sx(v); } // een smal stuk krijgt zijn bedrag eronder
    });
    s += legende(L, 300, [['Inflatie: verloren koopkracht', LICHT], ['Belasting', ROOS], ['Wat je echt overhoudt', PAARS]]);
    return svg(400, s);
  },
  'reken-netto': () => {
    const gr = [['Laagste', -21615], ['Tweede', -14740], ['Middelste', -2475], ['Vierde', 22555], ['Hoogste', 70333]];
    const y0 = 340, k = 250 / 80000, gw = (W - 170) / 5;
    let s = tekst(0, 30, 'Saldo per gezin per jaar, per vijfde van de gezinnen', { s: 22, w: 600 });
    s += tekst(0, 110, 'draagt\nnetto bij', { s: 16, c: GRIJS }) + tekst(0, y0 + 90, 'ontvangt\nnetto', { s: 16, c: GRIJS });
    gr.forEach(([n, v], i) => {
      const x = 170 + i * gw + gw * .18, b = gw * .64, hgt = Math.abs(v) * k;
      s += `<rect x="${x}" y="${v > 0 ? y0 - hgt : y0}" width="${b}" height="${hgt}" fill="${v > 0 ? PAARS : ROOS}"/>`;
      s += tekst(x + b / 2, v > 0 ? y0 - hgt - 12 : y0 + hgt + 30, (v > 0 ? '+' : '−') + eur(Math.abs(v)), { s: 17, w: 600, a: 'middle' });
      s += tekst(x + b / 2, v > 0 ? y0 + 30 : y0 - 14, n, { s: 19, a: 'middle', c: GRIJS });
    });
    s += `<line x1="170" y1="${y0}" x2="${W}" y2="${y0}" stroke="${INKT}" stroke-width="2"/>`;
    return svg(470, s);
  },
  'reken-vergrijzing': () => {
    const pop = (x, y, k) => `<circle cx="${x}" cy="${y}" r="9" fill="${k}"/><path d="M${x} ${y + 9}V${y + 26}M${x - 10} ${y + 22}L${x} ${y + 13}L${x + 10} ${y + 22}M${x - 8} ${y + 40}L${x} ${y + 26}L${x + 8} ${y + 40}" fill="none" stroke="${k}" stroke-width="4.5"/>`; // een stokmannetje
    let s = '';
    [['2025', 26], ['2070', 17]].forEach(([jaar, n], r) => {
      const y = 40 + r * 190;
      s += tekst(0, y + 30, jaar, { s: 26, w: 600 }) + tekst(0, y + 68, `${n} werkenden per`, { s: 15, c: GRIJS }) + tekst(0, y + 94, '10 gepensioneerden', { s: 15, c: GRIJS });
      for (let i = 0; i < n; i++) s += pop(290 + (i % 13) * 34, y + (i < 13 ? 0 : 52), ROOS);
      for (let i = 0; i < 10; i++) s += pop(790 + (i % 5) * 34, y + (i < 5 ? 0 : 52), PAARS);
    });
    s += legende(278, 430, [['Werkenden', ROOS]]) + legende(730, 430, [['Gepensioneerden', PAARS]]);
    return svg(450, s);
  },
  'reken-schuld': () => {
    const pt = [[2025, 108]]; let d = 108;
    for (let j = 2026; j <= 2040; j++) { d = d * 1.021 / 1.03 + 3; pt.push([j, d]); }
    const a = assen({ xmax: 15, ymax: 150, xs: [0, 5, 10, 15], xf: v => String(2025 + v), ys: [0, 30, 60, 90, 120, 150], yf: v => v + '%', xl: 'Jaar', yl: 'Schuld, in % van het bbp', b: 640, h: 400 });
    const { X, Y } = a;
    let s = a.s + lijn([[X(0), Y(60)], [X(15), Y(60)]], GRIJS, 2.5, '9 6') + tekst(X(15) + 10, Y(60) + 6, 'Europese norm: 60%', { s: 18, c: GRIJS });
    s += lijn(pt.map(([j, v]) => [X(j - 2025), Y(v)]), ROOS) + `<circle cx="${X(15)}" cy="${Y(d)}" r="7" fill="${ROOS}"/>` + tekst(X(15) + 12, Y(d) + 7, nl(d) + '% in 2040', { s: 20, w: 600 });
    s += tekst(X(0) + 10, Y(108) + 34, '108% in 2025', { s: 18 });
    return svg(a.hoogte, s);
  },
};

/* ---- de tekeningen van de site, opnieuw getekend voor het boek ---- */
// de kringloop van de startpagina, op wit
export function kringloop() {
  const pijl = (d, x, y, h) => `<path d="${d}" fill="none" stroke="${PAARS}" stroke-width="4"/><g transform="translate(${x} ${y}) rotate(${h})"><path d="M-2 -9L15 0L-2 9Z" fill="${PAARS}" stroke="${PAARS}"/></g>`;
  const v = (x, y, b, h, k) => `<rect x="${x}" y="${y}" width="${b}" height="${h}" fill="${k}"/>`, zet = (x, y, i) => `<g transform="translate(${x} ${y}) scale(1.2)">${i}</g>`, t = (x, y, w, o) => tekst(x, y, w, { a: 'middle', s: 19, ...o });
  const s = pijl('M190 245Q380 205 570 245', 570, 245, 12) + pijl('M570 290Q380 330 190 290', 190, 290, 192) + pijl('M110 372Q120 425 312 430', 312, 430, 1) + pijl('M448 430Q640 425 652 378', 652, 378, -78) +
    pijl('M640 200Q630 82 460 76', 460, 76, 182) + pijl('M300 76Q130 82 110 192', 110, 192, 100) + pijl('M150 208Q190 122 298 114', 298, 114, -3) +
    zet(110, 262, v(-32, -6, 64, 46, '#fff') + `<path d="M-42 -4L0 -38L42 -4Z" fill="${ROOS}"/>` + v(-9, 14, 18, 26, PAARS) + v(-26, 4, 11, 11, LICHT)) +
    zet(650, 262, v(22, -48, 12, 44, LICHT) + `<path d="M-40 40V-8L-20 -22V-8L0 -22V-8L20 -22V-8L40 -22V40Z" fill="#fff"/>` + v(-29, 6, 13, 10, GOUD) + v(-7, 6, 13, 10, GOUD) + v(15, 6, 13, 10, GOUD) + v(-9, 23, 17, 17, PAARS)) +
    zet(380, 74, `<path d="M-46 -8L0 -34L46 -8Z" fill="${ROOS}"/>` + [-38, -17, 4, 25].map(x => v(x, -4, 11, 32, '#fff')).join('') + v(-48, 29, 96, 7, LICHT)) +
    zet(380, 420, v(-32, -30, 64, 58, LICHT) + `<circle cx="0" cy="-1" r="15" fill="#fff"/><path d="M0 -10V8M-9 -1H9" fill="none" stroke="${INKT}" stroke-width="2"/>`) +
    t(380, 144, 'Overheid', { w: 600 }) + t(110, 340, 'Gezinnen', { w: 600 }) + t(650, 340, 'Bedrijven', { w: 600 }) + t(380, 482, 'Banken', { w: 600 }) +
    t(380, 209, 'aankopen') + t(380, 338, 'lonen') + t(205, 402, 'sparen') + t(560, 402, 'leningen') + t(668, 92, 'belastingen') + t(262, 172, 'belastingen') + t(84, 86, 'diensten,\nuitkeringen');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="496" viewBox="0 0 760 496" font-family="Inter, sans-serif"><rect width="760" height="496" fill="#fff"/>${s}</svg>`;
}
// tekst over regels verdelen; tekens: hoeveel tekens er op een regel passen
const regels = (t, tekens) => t.split(' ').reduce((r, w) => { if (r.length && (r.at(-1) + ' ' + w).length <= tekens) r[r.length - 1] += ' ' + w; else r.push(w); return r; }, []);
const kolom = (x, y, rr, o) => rr.map((l, i) => tekst(x, y + i * 30, l, o)).join('');

// een vicieuze cirkel: vier stappen rond een kring; stappen: [{ kop, tekst }]
export function cirkel(stappen) {
  const cx = W / 2, cy = 250, r = 92;
  let s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${ROOS}" stroke-width="6"/>` +
    [-45, 45, 135, 225].map(h => `<g transform="rotate(${h} ${cx} ${cy})"><path d="M${cx - 10} ${cy - r - 13}L${cx + 14} ${cy - r}L${cx - 10} ${cy - r + 13}Z" fill="${ROOS}"/></g>`).join('');
  const zet = (st, x, y, a, kopTekens, tekens, midden) => {
    const k = regels(st.kop, kopTekens), t = regels(st.tekst, tekens), y0 = midden ? y - (k.length + t.length) * 15 + 22 : y;
    s += kolom(x, y0, k, { s: 20, w: 600, c: ROOS, a }) + kolom(x, y0 + k.length * 30 + 2, t, { s: 19, a });
  };
  zet(stappen[0], cx, 28, 'middle', 60, 46); zet(stappen[1], cx + r + 40, cy, 'start', 29, 28, true);
  zet(stappen[2], cx, cy + r + 50, 'middle', 60, 46); zet(stappen[3], cx - r - 40, cy, 'end', 26, 28, true);
  return svg(cy + r + 128, s);
}

// een schaal van links naar rechts met landen erop; punten: [{ naam, plek (0-100), rij (0 laag, 1, 2 hoog) }]
export function schaal(punten, o) {
  const y = 250, X = v => 10 + (W - 20) * v / 100;
  let s = `<defs><linearGradient id="schaalkleur"><stop offset="0" stop-color="${PAARS}"/><stop offset="1" stop-color="${ROOS}"/></linearGradient></defs>`;
  for (const p of punten) {
    const top = y - 32 - p.rij * 74, naam = breek(p.naam, 150), b = Math.max(...naam.split('\n').map(l => l.length)) * 13 / 2, x = Math.min(W - b, Math.max(b, X(p.plek)));
    s += `<line x1="${X(p.plek)}" y1="${top}" x2="${X(p.plek)}" y2="${y}" stroke="${INKT}" stroke-width="2"/>` + tekst(x, top - 10 - (naam.includes('\n') ? 13 : 0), naam, { a: 'middle' , s: 19 });
  }
  s += `<rect x="0" y="${y}" width="${W}" height="14" rx="7" fill="url(#schaalkleur)"/>`;
  s += `<path d="M${X(10)} ${y + 36}H${X(38)}" stroke="${INKT}" stroke-width="3" fill="none"/><path d="M${X(38)} ${y + 27}l16 9l-16 9z" fill="${INKT}"/>` + tekst(X(24.5), y + 70, o.pijl, { a: 'middle', s: 19 });
  s += `<path d="M${X(50)} ${y + 40}V${y + 28}H${X(100)}V${y + 40}" stroke="${ROOS}" stroke-width="3" fill="none"/>` + tekst(X(100), y + 70, o.zone, { a: 'end', s: 19, c: ROOS });
  s += tekst(0, y + 118, o.links, { s: 20, w: 600 }) + tekst(W, y + 118, o.rechts, { s: 20, w: 600, a: 'end' });
  return svg(y + 130, s);
}

// een taart met de legende ernaast; delen: [{ d (het pad van de site, 220 breed), kleur, naam, tekst }]
export function taart(delen, getal, eenheid) {
  let s = `<g transform="scale(1.35)">${delen.map(d => `<path d="${d.d}" fill="${boekkleur(d.kleur)}" stroke="#fff" stroke-width="2"/>`).join('')}</g>` +
    tekst(148.5, 152, getal, { s: 38, w: 600, a: 'middle' }) + tekst(148.5, 184, eenheid, { s: 19, c: GRIJS, a: 'middle' });
  const rij = 50, y0 = 148 - delen.length * rij / 2;
  delen.forEach((d, i) => {
    const y = y0 + i * rij;
    if (i) s += `<line x1="350" y1="${y}" x2="${W}" y2="${y}" stroke="${LIJN}" stroke-width="1.5"/>`;
    s += `<rect x="350" y="${y + 15}" width="20" height="20" fill="${boekkleur(d.kleur)}"/>` + tekst(384, y + 34, d.naam, { s: 20 }) + tekst(W, y + 34, d.tekst, { s: 20, w: 600, a: 'end' });
  });
  return svg(300, s);
}
const boekkleur = k => k.replace(/#e0506f|rgb\(224, 80, 111\)/gi, ROOS);

// een SVG van de site, al met vaste kleuren en maten (zie losseSvg in boek.mjs); legende: [{ naam, tekst, kleur, streep }]
export function vanSite({ breed, hoog, inhoud }, legende = []) {
  const kol = breed / (legende.length || 1), s = legende.map((l, i) => {
    const x = i * kol, y = hoog + 14, t = (dy, tekst, maat, w, c) => `<text x="${x}" y="${y + dy}" font-size="${maat}" font-weight="${w}" fill="${c}">${esc(tekst)}</text>`;
    return `<line x1="${x}" y1="${y}" x2="${x + kol - 12}" y2="${y}" stroke="${boekkleur(l.kleur)}" stroke-width="3"${l.streep ? ' stroke-dasharray="7 5"' : ''}/>` + t(17, l.naam, 11.5, 400, INKT) + t(35, l.tekst, 15, 600, INKT);
  }).join('');
  const h = hoog + (legende.length ? 54 : 0);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${breed}" height="${h}" viewBox="0 0 ${breed} ${h}" font-family="Inter, sans-serif"><rect width="${breed}" height="${h}" fill="#fff"/>${boekkleur(inhoud)}${s}</svg>`;
}
