// Editor in de pagina. Wordt alleen door tools/bewerk.mjs ingeladen, nooit op de gepubliceerde site.
(() => {
  const { pagina, token, paginas } = window.BEWERK;
  let { hash, terug } = window.BEWERK;
  const velden = [...document.querySelectorAll('[data-e]')];
  const isSvg = v => v instanceof SVGElement;
  const inhoud = v => (isSvg(v) ? v.textContent : v.innerHTML);
  const begin = new Map(velden.map(v => [v, inhoud(v)]));
  const anders = () => velden.filter(v => inhoud(v) !== begin.get(v));
  let aan = sessionStorage.bewerkModus !== 'bekijken', actief = null, bezig = false;

  /* ---- balk ---- */
  const huis = document.createElement('div');
  const s = huis.attachShadow({ mode: 'open' });
  s.innerHTML = `<style>
    :host{position:fixed;inset:auto 0 0 0;z-index:99999}
    .b{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 14px;background:#fff;color:#1a0f1f;border-top:2px solid #b3264a;font:14px Inter,system-ui,sans-serif}
    button,select{font:inherit;min-height:34px;padding:0 10px;border:1px solid #cdb9d4;border-radius:6px;background:#fff;color:inherit;cursor:pointer}
    button:hover:enabled{background:#f6f0f8}button:disabled,select:disabled{opacity:.4;cursor:default}
    button:focus-visible,select:focus-visible{outline:2px solid #1a0f1f;outline-offset:1px}
    .op{background:#b3264a;border-color:#b3264a;color:#fff;font-weight:600}.op:hover:enabled{background:#8f1c3a}
    .s{flex:1 1 60px;text-align:right}.s.fout{color:#b3264a;font-weight:600}
    [hidden]{display:none!important}
    input,textarea{font:inherit;color:inherit;border:1px solid #8a6f95;border-radius:6px;padding:6px 9px;background:#fff}
    #vraag{flex:1 1 100%;display:flex;gap:6px;align-items:center}#vraag input{flex:1}
    .p{position:fixed;top:0;right:0;bottom:var(--balk,54px);width:min(340px,100vw);box-sizing:border-box;overflow:auto;padding:14px;background:#f6f0f8;color:#1a0f1f;border-left:1px solid #cdb9d4;font:14px/1.45 Inter,system-ui,sans-serif}
    .p h2{margin:0 0 10px;font-size:16px}.kop{margin-bottom:10px;display:flex;justify-content:space-between;align-items:start}
    .k{background:#fff;border:1px solid #cdb9d4;border-radius:8px;padding:10px;margin:0 0 10px}.k.nu{border-color:#b3264a;box-shadow:0 0 0 1px #b3264a}
    .k q{display:block;color:#5f4a69;border-left:3px solid #e0506f;padding-left:8px;margin-bottom:6px;cursor:pointer;quotes:none}
    .k p{margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere}.k small{color:#5f4a69}.k textarea{width:100%;box-sizing:border-box;min-height:62px;resize:vertical}
    .r{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
    hr{width:1px;height:22px;margin:0 4px;border:0;background:#cdb9d4}
  </style><div class="b" role="toolbar" aria-label="Editor">
    <button id="modus"></button>
    <select id="pagina" aria-label="Pagina"></select><hr>
    <button id="vet" title="Vet (Ctrl+B)"><b>B</b></button><button id="cursief" title="Cursief (Ctrl+I)"><i>I</i></button><button id="link" title="Link toevoegen of wijzigen">Link</button><hr>
    <button id="opm" title="Opmerking bij de selectie, of wijs iets aan">Opmerking</button><button id="paneel" aria-expanded="false"></button><hr>
    <select id="blok" aria-label="Welk blok"></select>
    <button data-op="omhoog" title="Omhoog" aria-label="Blok omhoog">↑</button><button data-op="omlaag" title="Omlaag" aria-label="Blok omlaag">↓</button><button data-op="dupliceer">Dupliceer</button><button data-op="verwijder">Verwijder</button>
    <span class="s" id="status" role="status"></span>
    <button id="ongedaan" title="Draai de laatste keer opslaan terug">Terugdraaien</button>
    <button class="op" id="opslaan" title="Ctrl+S">Opslaan</button>
    <form id="vraag" hidden><label for="antw" id="vraagt"></label><input id="antw" autocomplete="off"><button>OK</button><button type="button" id="nee">Annuleer</button></form>
  </div><aside class="p" id="lijst" aria-label="Opmerkingen" hidden></aside>`;
  document.body.append(huis);
  document.body.style.paddingBottom = '64px';
  const $ = i => s.getElementById(i);
  const stijl = document.createElement('style');
  stijl.textContent = `.bewerk [data-e]{cursor:text;outline:1px dashed transparent;outline-offset:3px}
    .bewerk [data-e]:hover{outline-color:currentColor}.bewerk [data-e]:focus{outline:2px solid #e0506f}
    .bewerk [data-e].gewijzigd{text-decoration:underline dotted #e0506f 2px;text-underline-offset:4px}
    .bewerk text[data-e]{pointer-events:all}.blokmerk{box-shadow:0 0 0 6px rgba(224,80,111,.22)}
    ::highlight(opmerking){background:#ffd84d;color:#1a0f1f}::highlight(opmerking-nu){background:#ff9f1c;color:#1a0f1f}
    @media(min-width:900px){.met-lijst body{padding-right:340px;hyphens:auto}}
    .opm-tekening{outline:3px solid #ffd84d;outline-offset:3px}
    .wijs-aan,.wijs-aan *{cursor:crosshair!important}.wijs-aan .wijs{outline:3px solid #ff9f1c!important;outline-offset:3px}`;
  document.head.append(stijl);

  const meld = (t, fout) => { $('status').textContent = t; $('status').classList.toggle('fout', !!fout); };
  const NAAM = b => (b.matches('.box') ? 'Tekstblok' : b.matches('.hb') ? 'Staaf' : b.matches('.note') ? 'Kader' : b.matches('.opt') ? 'Standpunt' : b.matches('details') ? 'Mythe' : b.matches('dl>div') ? 'Begrip' : { P: 'Alinea', LI: 'Punt', H3: 'Tussentitel' }[b.tagName] || 'Kaart');
  const blokken = () => { const r = []; for (let b = actief && actief.closest('[data-b]'); b; b = b.parentElement.closest('[data-b]')) r.push(b); return r; };
  const gekozen = () => blokken()[$('blok').selectedIndex];
  const merkBlok = () => { document.querySelectorAll('.blokmerk').forEach(x => x.classList.remove('blokmerk')); const b = aan && gekozen(); if (b && blokken().length > 1) b.classList.add('blokmerk'); };
  const teken = () => {
    const n = anders();
    velden.forEach(v => v.classList.toggle('gewijzigd', n.includes(v)));
    $('opslaan').disabled = !n.length || bezig;
    $('ongedaan').disabled = !terug || !!n.length || bezig;
    if (!$('status').classList.contains('fout') || n.length) meld(n.length ? `${n.length} niet opgeslagen` : '');
  };
  const balk = () => {
    const r = blokken();
    $('blok').innerHTML = r.map(b => `<option>${NAAM(b)}</option>`).join('') || '<option>Geen blok</option>';
    [$('blok'), ...s.querySelectorAll('[data-op]')].forEach(x => { x.disabled = !aan || !r.length; });
    ['vet', 'cursief', 'link'].forEach(i => { $(i).disabled = !aan || !actief || isSvg(actief); });
    merkBlok();
  };
  const zet = () => {
    document.documentElement.classList.toggle('bewerk', aan);
    $('modus').textContent = aan ? 'Bekijken' : 'Bewerken';
    $('modus').title = aan ? 'Naar bekijken: links en knoppen werken weer' : 'Naar bewerken: klik in een tekst om te typen';
    velden.forEach(v => { if (isSvg(v)) return; if (aan) { v.contentEditable = 'true'; v.spellcheck = true; } else v.removeAttribute('contenteditable'); });
    if (aan) document.querySelectorAll('details').forEach(d => { d.open = true; });
    else actief = null;
    balk(); teken();
  };

  /* window.prompt bestaat niet in elke browser (zoals het venster van de Claude-app) */
  let antwoord = null;
  const sluitVraag = w => { $('vraag').hidden = true; const f = antwoord; antwoord = null; if (f) f(w); };
  const vraag = (label, waarde) => new Promise(ok => {
    sluitVraag(null); antwoord = ok;
    $('vraagt').textContent = label; $('antw').value = waarde; $('vraag').hidden = false; $('antw').focus(); $('antw').select();
  });
  $('vraag').onsubmit = e => { e.preventDefault(); sluitVraag($('antw').value); };
  $('nee').onclick = () => sluitVraag(null);
  $('antw').onkeydown = e => { if (e.key === 'Escape') sluitVraag(null); };

  /* ---- opslaan ---- */
  const post = async (pad, data) => {
    bezig = true; teken();
    try {
      const a = await fetch('/__bewerk/' + pad, { method: 'POST', headers: { 'X-Bewerk': token, 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      if (!a.ok) throw new Error('De editor is herstart. Kopieer je tekst en herlaad de pagina.');
      return await a.json();
    } catch (e) { return { fout: e instanceof TypeError ? 'Geen verbinding: draait de editor nog?' : e.message }; } finally { bezig = false; }
  };
  let weg = false;
  const herlaad = m => { weg = true; sessionStorage.bewerkNa = JSON.stringify({ y: scrollY, m }); location.reload(); };
  const bewaar = async op => {
    const lijst = anders();
    if (bezig || (!lijst.length && !op)) return;
    const waarden = new Map(lijst.map(v => [v, inhoud(v)]));
    const r = await post('opslaan', { pagina, hash, op, edits: lijst.map(v => ({ i: +v.dataset.e, html: waarden.get(v) })) });
    if (r.fout) { teken(); return meld(r.fout, true); }
    const m = 'Opgeslagen' + (r.ook.length ? `, ook in ${r.ook.join(', ')}` : '');
    lijst.forEach(v => { if (!r.leeg.includes(+v.dataset.e)) begin.set(v, waarden.get(v)); });
    hash = r.hash; terug = r.terug;
    if (r.herlaad && !anders().length) return herlaad(m);
    teken();
    if (r.leeg.length) meld('Een lege tekst is niet opgeslagen. Gebruik Verwijder om een blok te wissen.', true);
    else if (!anders().length) meld(m);
  };
  $('opslaan').onclick = () => bewaar();
  $('ongedaan').onclick = async () => { const r = await post('ongedaan', {}); if (r.fout) { teken(); meld(r.fout, true); } else herlaad('Teruggedraaid'); };
  $('modus').onclick = () => { aan = !aan; sessionStorage.bewerkModus = aan ? 'bewerken' : 'bekijken'; zet(); };
  $('pagina').innerHTML = paginas.map(p => `<option${p === pagina ? ' selected' : ''}>${p}</option>`).join('');
  $('pagina').onchange = e => { location.href = '/' + e.target.value; setTimeout(() => { e.target.value = pagina; }, 300); };
  $('blok').onchange = merkBlok;
  s.querySelectorAll('[data-op]').forEach(k => { k.onclick = () => { const b = gekozen(); if (b) bewaar({ soort: k.dataset.op, b: +b.dataset.b }); }; });

  /* ---- opmaak: de selectie in de tekst moet blijven staan ---- */
  ['vet', 'cursief', 'link'].forEach(i => $(i).addEventListener('mousedown', e => e.preventDefault()));
  $('vet').onclick = () => document.execCommand('bold');
  $('cursief').onclick = () => document.execCommand('italic');
  $('link').onclick = async () => {
    const sel = getSelection(), n = sel.anchorNode, a = n && (n.nodeType === 1 ? n : n.parentElement).closest('[data-e] a');
    if (!a && sel.isCollapsed) return meld('Selecteer eerst de tekst voor de link.', true);
    const bereik = sel.getRangeAt(0).cloneRange();
    const veld = actief;
    const u = await vraag('Adres van de link (leeg = weghalen)', a ? a.getAttribute('href') : 'https://');
    veld.focus();
    sel.removeAllRanges(); sel.addRange(bereik);
    if (u === null) return;
    if (a) { if (u.trim()) a.setAttribute('href', u.trim()); else a.replaceWith(...a.childNodes); } else if (u.trim()) document.execCommand('createLink', false, u.trim());
    teken();
  };

  /* ---- typen ---- */
  document.addEventListener('focusin', e => { const v = e.target.closest && e.target.closest('[data-e]'); if (aan && v) { actief = v; balk(); } });
  document.addEventListener('input', e => { if (e.target.closest('[data-e]')) teken(); });
  document.addEventListener('paste', e => {
    if (!aan || !e.target.closest || !e.target.closest('[data-e]')) return;
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s+/g, ' '));
  });
  document.addEventListener('drop', e => { if (aan && e.target.closest && e.target.closest('[data-e]')) e.preventDefault(); });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); return void bewaar(); }
    const v = aan && e.target.closest && e.target.closest('[data-e]');
    if (!v) return;
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      const b = v.closest('[data-b]');
      if (e.shiftKey) document.execCommand('insertLineBreak');
      else if (b && ['P', 'LI'].includes(b.tagName)) bewaar({ soort: 'nieuw', b: +b.dataset.b });
    }
    // in een knop of uitklaptitel zou de spatiebalk klikken
    if (e.key === ' ' && v.closest('summary,button')) { e.preventDefault(); document.execCommand('insertText', false, ' '); }
  });
  document.addEventListener('keyup', e => { if (aan && e.key === ' ' && e.target.closest && e.target.closest('summary,button')) e.preventDefault(); });
  document.addEventListener('click', e => {
    if (wijzen || !aan || e.composedPath().includes(huis)) return;
    const v = e.target.closest('[data-e]');
    if (e.target.closest('a') && !(e.ctrlKey || e.metaKey)) e.preventDefault();
    if (!v) return;
    if (v.closest('summary,button')) { e.preventDefault(); e.stopPropagation(); }
    if (isSvg(v)) {
      actief = v; balk();
      vraag('Tekst in de tekening', v.textContent).then(t => { if (t !== null && t.trim()) { v.textContent = t.trim(); teken(); } });
    }
  }, true);
  addEventListener('beforeunload', e => { if (!weg && anders().length) e.preventDefault(); });

  /* ---- opmerkingen ---- */
  let opm = [], nieuw = null, nu = null, wijzen = false, bereiken = new Map(), toonKlaar = false, concept = {};
  // alle tekst op de pagina als een lange regel, met per teken de plaats; de pagina zelf verandert niet
  const kaart = () => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.parentElement.closest('script,style') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    let t = ''; const plek = [];
    for (let n; (n = w.nextNode());) for (let i = 0; i < n.data.length; i++) {
      const wit = /\s/.test(n.data[i]);
      if (wit && t.endsWith(' ')) continue;
      t += wit ? ' ' : n.data[i]; plek.push([n, i]);
    }
    return { t, plek };
  };
  const citeer = r => {
    const { t, plek } = kaart(), raak = [];
    plek.forEach(([n, i], k) => { if (r.comparePoint(n, i) === 0 && r.comparePoint(n, i + 1) === 0) raak.push(k); });
    if (!raak.length) return null;
    let a = raak[0], b = raak.at(-1) + 1;
    while (t[a] === ' ' && a < b) a++;
    while (t[b - 1] === ' ' && b > a) b--;
    if (a === b) return null;
    b = Math.min(b, a + 300);
    const sec = plek[a][0].parentElement.closest('section[id],[id]:not(html,body)');
    const s2 = plek[a][0].parentElement.closest('section[id]') || sec;
    return { citaat: t.slice(a, b), voor: t.slice(Math.max(0, a - 40), a), sectie: s2 ? s2.id : '' };
  };
  const zoek = () => {
    const { t, plek } = kaart();
    bereiken = new Map();
    const lijst = opm.filter(o => o.pagina === pagina && o.open);
    for (const o of nieuw ? [...lijst, nieuw] : lijst) {
      const tek = /^svg#[\w-]+$/.test(o.element || '') && document.querySelector(o.element);
      if (tek) { const r = document.createRange(); r.selectNode(tek); bereiken.set(o, r); continue; }
      if (!o.citaat) continue;
      let a = t.indexOf(o.voor + o.citaat);
      a = a >= 0 ? a + o.voor.length : t.indexOf(o.citaat);
      if (a < 0) continue;
      const r = document.createRange(), [n1, i1] = plek[a], [n2, i2] = plek[a + o.citaat.length - 1];
      r.setStart(n1, i1); r.setEnd(n2, i2 + 1);
      bereiken.set(o, r);
    }
    // in een tekening zou de markering de letters onleesbaar maken: daar komt een rand omheen
    const svg = r => { const n = r.startContainer.childNodes[r.startOffset] || r.startContainer; return (n.nodeType === 1 ? n : n.parentElement).closest('svg'); };
    const rand = new Set([...bereiken.values()].map(svg));
    document.querySelectorAll('svg').forEach(x => x.classList.toggle('opm-tekening', rand.has(x)));
    if (!window.Highlight) return;
    const is = o => (nieuw ? o === nieuw : o.id === nu);
    CSS.highlights.set('opmerking', new Highlight(...[...bereiken].filter(([o, r]) => !is(o) && !svg(r)).map(x => x[1])));
    CSS.highlights.set('opmerking-nu', new Highlight(...[...bereiken].filter(([o, r]) => is(o) && !svg(r)).map(x => x[1])));
  };
  const el = (tag, eig = {}, ...kids) => { const x = Object.assign(document.createElement(tag), eig); x.append(...kids); return x; };
  const naarPlek = o => {
    const r = bereiken.get(o); nu = o.id || null; zoek(); lijstje();
    if (r) scrollTo({ top: scrollY + r.getBoundingClientRect().top - innerHeight / 3, behavior: 'smooth' });
  };
  const stuur = async data => {
    const r = await post('opmerking', data); teken();
    if (r.fout) { meld(r.fout, true); return false; }
    opm = r.opmerkingen; return true;
  };
  const lijstje = () => {
    const hier = opm.filter(o => o.pagina === pagina), open = hier.filter(o => o.open), klaar = hier.filter(o => !o.open);
    $('paneel').textContent = `Lijst (${open.length})`;
    $('paneel').title = 'Opmerkingen tonen of verbergen';
    $('paneel').setAttribute('aria-expanded', String(!$('lijst').hidden));
    if ($('lijst').hidden) return;
    const focus = s.activeElement && s.activeElement.dataset.voor, y = $('lijst').scrollTop;
    const veld = (sleutel, hint) => { const v = el('textarea', { value: concept[sleutel] || '', placeholder: hint, ariaLabel: hint }); v.dataset.voor = sleutel; v.oninput = () => { concept[sleutel] = v.value; }; return v; };
    const kaartje = o => {
      const k = el('div', { className: 'k' + (o.id === nu ? ' nu' : '') });
      if (o.citaat) k.append(el('q', { textContent: o.citaat, title: 'Toon in de pagina', onclick: () => naarPlek(o) }));
      if (o.open && !bereiken.has(o)) k.append(el('small', { textContent: o.citaat ? 'Deze tekst is intussen gewijzigd.' : 'Over de hele pagina' }));
      o.berichten.forEach(b => k.append(el('p', {}, el('b', { textContent: b.van === 'claude' ? 'Claude' : 'Jij' }), el('small', { textContent: ' ' + new Date(b.datum).toLocaleString('nl-BE', { dateStyle: 'short', timeStyle: 'short' }) }), el('br'), b.tekst)));
      const v = veld(o.id, 'Antwoord'), r = el('div', { className: 'r' });
      if (o.open) k.append(v);
      const knop = (naam, actie, tekst) => el('button', { textContent: naam, onclick: async () => {
        const t = tekst ? v.value.trim() : '';
        if (actie === 'antwoord' && !t) return v.focus();
        if (await stuur({ actie, id: o.id, tekst: t })) { delete concept[o.id]; zoek(); lijstje(); }
      } });
      if (o.open) r.append(knop('Antwoord', 'antwoord', true), knop('Afhandelen', 'klaar', true)); else r.append(knop('Heropen', 'heropen'));
      r.append(knop('Verwijder', 'verwijder'));
      k.append(r); return k;
    };
    const uit = [el('div', { className: 'kop' }, el('h2', { textContent: 'Opmerkingen' }), el('button', { textContent: 'Sluit', onclick: () => { nieuw = null; paneel(false); } }))];
    if (nieuw) {
      const v = veld('nieuw', 'Schrijf je opmerking'), k = el('div', { className: 'k nu' });
      if (nieuw.citaat) k.append(el('q', { textContent: nieuw.citaat }));
      const klaarMet = () => { nieuw = null; delete concept.nieuw; zoek(); lijstje(); };
      const plaats = async () => { if (!v.value.trim()) return v.focus(); if (await stuur({ actie: 'nieuw', pagina, tekst: v.value, ...nieuw })) { nu = opm.at(-1).id; klaarMet(); } };
      v.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) plaats(); if (e.key === 'Escape') klaarMet(); };
      k.append(v, el('div', { className: 'r' }, el('button', { className: 'op', textContent: 'Plaats', onclick: plaats }), el('button', { textContent: 'Annuleer', onclick: klaarMet })));
      uit.push(k);
    }
    uit.push(...open.map(kaartje));
    if (!open.length && !nieuw) uit.push(el('p', { textContent: 'Nog geen opmerkingen op deze pagina. Selecteer tekst en klik op Opmerking.' }));
    if (klaar.length) { uit.push(el('button', { textContent: toonKlaar ? 'Verberg afgehandeld' : `Toon afgehandeld (${klaar.length})`, onclick: () => { toonKlaar = !toonKlaar; lijstje(); } })); if (toonKlaar) uit.push(el('div', { className: 'r' }, ...klaar.map(kaartje))); }
    const elders = paginas.map(p => [p, opm.filter(o => o.open && o.pagina === p).length]).filter(([p, n]) => n && p !== pagina);
    if (elders.length) uit.push(el('p', { textContent: 'Ook open: ' + elders.map(([p, n]) => `${p} (${n})`).join(', ') }));
    $('lijst').replaceChildren(...uit);
    $('lijst').scrollTop = y;
    if (focus) { const v = s.querySelector(`[data-voor="${focus}"]`); if (v) { v.focus(); v.setSelectionRange(v.value.length, v.value.length); } }
  };
  const paneel = open => {
    huis.style.setProperty('--balk', s.querySelector('.b').offsetHeight + 'px');
    $('lijst').hidden = !open; document.documentElement.classList.toggle('met-lijst', open); sessionStorage.bewerkPaneel = open ? '1' : ''; zoek(); lijstje();
  };
  const maak = c => {
    nieuw = c || { citaat: '', voor: '', sectie: '' }; nu = null; paneel(true);
    $('lijst').scrollTop = 0; const v = s.querySelector('[data-voor="nieuw"]'); if (v) v.focus();
  };
  // een leeg class-attribuut zou als wijziging van de tekst tellen
  const wijsWeg = () => document.querySelectorAll('.wijs').forEach(x => { x.classList.remove('wijs'); if (!x.classList.length) x.removeAttribute('class'); });
  const wijs = w => {
    wijzen = w; document.documentElement.classList.toggle('wijs-aan', w);
    $('opm').textContent = w ? 'Annuleer' : 'Opmerking';
    if (!w) { wijsWeg(); teken(); } else meld('Klik iets aan');
  };
  $('opm').addEventListener('mousedown', e => e.preventDefault());
  $('opm').onclick = () => {
    if (wijzen) return wijs(false);
    const sel = getSelection(), c = sel.rangeCount && !sel.isCollapsed ? citeer(sel.getRangeAt(0)) : null;
    if (c) maak(c); else wijs(true);
  };
  $('paneel').onclick = () => { const open = $('lijst').hidden; if (!open) nieuw = null; paneel(open); };
  document.addEventListener('mouseover', e => {
    if (!wijzen || e.composedPath().includes(huis)) return;
    wijsWeg();
    e.target.classList.add('wijs');
  });
  addEventListener('keydown', e => { if (wijzen && e.key === 'Escape') wijs(false); });
  ['mousedown', 'pointerdown'].forEach(t => addEventListener(t, e => { if (wijzen && !e.composedPath().includes(huis)) { e.preventDefault(); e.stopPropagation(); } }, true));
  addEventListener('click', e => {
    if (e.composedPath().includes(huis)) return;
    if (wijzen) {
      e.preventDefault(); e.stopPropagation(); wijs(false);
      let x = e.target; // een staaf of tekening zonder tekst: neem het geheel eromheen
      while (x !== document.body && !x.textContent.trim()) x = x.parentElement;
      if (x === document.body || x.matches('html,main')) return maak(null);
      const r = document.createRange(); r.selectNodeContents(x);
      const m = x.closest('svg') || x, bij = m.closest('[id]');
      const naam = m.tagName.toLowerCase() + (m.id ? '#' + m.id : '') + (bij && bij !== m ? ` in #${bij.id}` : '');
      return maak({ ...citeer(r), element: naam });
    }
    const raak = [...bereiken].find(([o, r]) => o.id && [...r.getClientRects()].some(q => e.clientX >= q.left && e.clientX <= q.right && e.clientY >= q.top && e.clientY <= q.bottom));
    if (raak && !nieuw) { nu = raak[0].id; paneel(true); const k = s.querySelector('.k.nu'); if (k) k.scrollIntoView({ block: 'nearest' }); }
  }, true);

  // volg wat er buiten de editor verandert, bijvoorbeeld als Claude een opmerking verwerkt
  let gewaarschuwd = '';
  const volg = async () => {
    if (bezig || weg) return;
    const was = hash, wasOpm = opm;
    let r;
    try { const a = await fetch('/__bewerk/staat?pagina=' + pagina); if (!a.ok) return; r = await a.json(); } catch { return; }
    if (bezig || weg || was !== hash || wasOpm !== opm) return;
    if (r.hash !== hash) {
      const schrijft = nieuw || !$('vraag').hidden || Object.values(concept).some(x => x.trim());
      if (!anders().length && !schrijft) return herlaad('De pagina is bijgewerkt');
      if (gewaarschuwd !== r.hash) { gewaarschuwd = r.hash; meld('Deze pagina is buiten de editor gewijzigd. Kopieer je tekst en herlaad.', true); }
    }
    if (JSON.stringify(r.opmerkingen) !== JSON.stringify(opm)) { opm = r.opmerkingen; zoek(); lijstje(); }
  };
  setInterval(volg, 3000);
  // de rekentools tekenen hun tekst opnieuw: zoek de opmerkingen dan ook opnieuw
  let wacht = 0;
  new MutationObserver(() => { clearTimeout(wacht); wacht = setTimeout(() => { if (!opm.length && !nieuw) return; const n = bereiken.size; zoek(); if (n !== bereiken.size) lijstje(); }, 150); }).observe(document.body, { childList: true, characterData: true, subtree: true });

  document.execCommand('styleWithCSS', false, false);
  zet();
  if (sessionStorage.bewerkNa) {
    const { y, m } = JSON.parse(sessionStorage.bewerkNa);
    delete sessionStorage.bewerkNa;
    scrollTo({ top: y, behavior: 'instant' });
    meld(m);
  }
  paneel(!!sessionStorage.bewerkPaneel);
  volg();
})();
