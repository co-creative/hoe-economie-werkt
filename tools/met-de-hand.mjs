// Hertekent een SVG alsof ze met de hand gemaakt is: wiebelige lijnen, een inktrand rond elk vlak en handschrift.
// De punten zelf verschuiven niet, dus een staaf of een lijn toont nog altijd hetzelfde cijfer.
// Kent rect, line, polyline, polygon, circle, path en text; groepen (<g>) en verlopen blijven staan. Zonder filters, want netpdf tekent die niet.
const INKT = '#24152b';
const f = n => +n.toFixed(2);

// een pad met M L H V C Q A Z (ook in kleine letters) als reeksen punten; hoek = een echte hoek, geen punt op een boog
function punten(d) {
  const t = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g), uit = []; let i = 0, c = '', x = 0, y = 0, sx = 0, sy = 0, r;
  const n = () => +t[i++], zet = (a, b, hoek = true) => { x = a; y = b; r.p.push([x, y, hoek]); };
  while (i < t.length) {
    if (/[a-z]/i.test(t[i])) c = t[i++];
    const k = c.toUpperCase(), dx = c === k ? 0 : x, dy = c === k ? 0 : y;
    if (k === 'M') { x = dx + n(); y = dy + n(); sx = x; sy = y; uit.push(r = { p: [[x, y, true]], dicht: false }); c = c === 'M' ? 'L' : 'l'; }
    else if (k === 'L') zet(dx + n(), dy + n());
    else if (k === 'H') zet(dx + n(), y);
    else if (k === 'V') zet(x, dy + n());
    else if (k === 'C' || k === 'Q') {
      const q = [[x, y]]; for (let j = 0; j < (k === 'C' ? 3 : 2); j++) q.push([dx + n(), dy + n()]);
      for (let s = 1; s <= 40; s++) { let l = q; while (l.length > 1) l = l.slice(1).map((e, j) => [l[j][0] + (e[0] - l[j][0]) * s / 40, l[j][1] + (e[1] - l[j][1]) * s / 40]); zet(l[0][0], l[0][1], s === 40); }
    } else if (k === 'A') { // cirkelboog (rx = ry)
      let R = n(); n(); n(); const groot = n(), zin = n(), X = dx + n(), Y = dy + n(), ox = x, oy = y, L = Math.hypot(X - ox, Y - oy); if (!L) continue; R = Math.max(R, L / 2);
      const h = Math.sqrt(Math.max(0, R * R - L * L / 4)) * (groot === zin ? -1 : 1), cx = (ox + X) / 2 - h * (Y - oy) / L, cy = (oy + Y) / 2 + h * (X - ox) / L;
      const a = Math.atan2(oy - cy, ox - cx); let b = Math.atan2(Y - cy, X - cx) - a; if (zin && b < 0) b += 2 * Math.PI; if (!zin && b > 0) b -= 2 * Math.PI;
      const m = Math.max(4, Math.ceil(Math.abs(b) * 8)); for (let s = 1; s <= m; s++) zet(cx + R * Math.cos(a + b * s / m), cy + R * Math.sin(a + b * s / m), s === m);
    } else if (k === 'Z') { r.dicht = true; x = sx; y = sy; }
    else throw new Error('met-de-hand: onbekend in een pad: ' + c);
  }
  return uit;
}

export function metDeHand(svg) {
  const [, breed, hoog] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number), u = breed / 316; // in de pdf is een figuur 316 punt breed
  let z = [...svg].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483646, 7) + 1; // elke figuur haar eigen, vaste wiebel
  const rnd = () => (z = z * 16807 % 2147483647) / 2147483647 - .5;
  const teken = (p, dicht, wiebel) => {
    const q = dicht ? [...p, p[0]] : p; let d = `M${f(q[0][0])} ${f(q[0][1])}`;
    for (let i = 1; i < q.length; i++) {
      const [x, y] = q[i - 1], [X, Y] = q[i], L = Math.hypot(X - x, Y - y), n = Math.max(1, Math.round(L / (13 * u))), nx = -(Y - y) / (L || 1), ny = (X - x) / (L || 1);
      if (n === 1) { d += `L${f(X)} ${f(Y)}`; continue; }
      const v = [[x, y]]; for (let j = 1; j < n; j++) { const w = rnd() * 2 * wiebel * u; v.push([x + (X - x) * j / n + nx * w, y + (Y - y) * j / n + ny * w]); } v.push([X, Y]);
      for (let j = 1; j < v.length - 1; j++) d += `Q${f(v[j][0])} ${f(v[j][1])} ${j === v.length - 2 ? `${f(X)} ${f(Y)}` : `${f((v[j][0] + v[j + 1][0]) / 2)} ${f((v[j][1] + v[j + 1][1]) / 2)}`}`;
    }
    return d + (dicht ? 'Z' : '');
  };
  const vorm = (reeksen, a, wiebel = .5) => {
    const vul = a.fill ?? '#000', wit = /^(#fff|#ffffff|white|rgb\(255, 255, 255\))$/i, kleur = a.stroke && a.stroke !== 'none' && !wit.test(a.stroke) ? a.stroke : '', lijntje = vul === 'none' || !vul;
    const dik = lijntje ? Math.max(+(a['stroke-width'] || 1), /d9cfe0|226, 215|221, 208|205, 185/i.test(kleur) ? 0 : 1.5 * u) : 1.3 * u;
    return `<path d="${reeksen.map(r => teken(r.p, r.dicht, wiebel)).join('')}" fill="${vul || 'none'}" stroke="${lijntje ? kleur || INKT : kleur || INKT}" stroke-width="${f(dik)}" stroke-linecap="round" stroke-linejoin="round"${a['stroke-dasharray'] ? ` stroke-dasharray="${a['stroke-dasharray']}"` : ''}${a.opacity ? ` opacity="${a.opacity}"` : ''}/>`;
  };
  let eerste = true;
  return svg.replace(/font-family="[^"]*"/, 'font-family="Patrick Hand"').replace(/<(rect|line|polyline|polygon|circle|path)\b([^>]*?)\/?>(?:<\/\1>)?/g, (heel, soort, rest) => {
    const a = Object.fromEntries([...rest.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]])), g = k => +(a[k] || 0);
    if (soort === 'rect' && eerste && g('width') === breed) { eerste = false; return heel; } // de witte achtergrond
    if (soort === 'rect') { const [x, y, b, h] = [g('x'), g('y'), g('width'), g('height')]; return h < .1 || b < .1 ? '' : vorm([{ p: [[x, y], [x + b, y], [x + b, y + h], [x, y + h]], dicht: true }], a); }
    if (soort === 'line') return vorm([{ p: [[g('x1'), g('y1')], [g('x2'), g('y2')]] }], { ...a, fill: 'none' });
    if (soort === 'polyline' || soort === 'polygon') return vorm([{ p: a.points.trim().split(/\s+/).map(p => p.split(',').map(Number)), dicht: soort === 'polygon' }], soort === 'polyline' ? { ...a, fill: 'none' } : a, .25);
    if (soort === 'circle') { const p = [], n = Math.max(16, Math.round(g('r') / u * 1.6)), fase = rnd() * 6; for (let i = 0; i < n; i++) { const h = i * 2 * Math.PI / n, r = g('r') + Math.sin(h * 3 + fase) * Math.min(g('r') * .04, .6 * u); // een bolletje dat net niet rond is
      p.push([g('cx') + r * Math.cos(h), g('cy') + r * Math.sin(h)]); } return vorm([{ p, dicht: true }], a); }
    return vorm(punten(a.d), a, .35);
  }).replace(/<text\b([^>]*)>/g, (_, rest) => {
    const vet = /font-weight="(6|7)00"/.test(rest); // het handschrift heeft geen vette letter: wat vet was, wordt iets groter
    return `<text${rest.replace(/ font-weight="[^"]*"/, '').replace(/ font-family="[^"]*"/, '').replace(/font-size="([\d.]+)(px)?"/, (_, s) => `font-size="${f(s * (vet ? 1.28 : 1.22))}"`)}>`;
  });
}
