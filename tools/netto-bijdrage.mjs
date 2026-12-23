// Rekent uit wat een gezin per vijfde gemiddeld betaalt en ontvangt (België).
// Gebruik: node tools/netto-bijdrage.mjs [jaar]   (standaard 2022)
// Bronnen: OESO, distributionele nationale rekeningen (de Belgische cijfers komen van de Nationale Bank)
// en OESO-belastingontvangsten. Het resultaat is een JS-regel om in js/site.js te plakken.

const JAAR = process.argv[2] || '2022';
const API = 'https://sdmx.oecd.org/public/rest/data/';
const Q = ['QG1', 'QG2', 'QG3', 'QG4', 'QG5'];

async function haal(flow, sleutel = 'all') {
  const url = `${API}${flow},/${sleutel}?startPeriod=${JAAR}&endPeriod=${JAAR}&format=csvfile`;
  let r;
  for (let poging = 1; ; poging++) { // de OESO-server geeft soms even een fout of beperkt het aantal vragen
    r = await fetch(url, { headers: { 'Accept-Language': 'en' } }); // met de standaard 'Accept-Language: *' geeft de server een fout
    if (r.ok) break;
    if (poging === 6) throw new Error(`${r.status} bij ${url}`);
    await new Promise(z => setTimeout(z, 15000 * poging));
  }
  const [kop, ...regels] = (await r.text()).trim().split(/\r?\n/).map(l => l.split(','));
  return regels.map(v => Object.fromEntries(kop.map((k, i) => [k, v[i]])));
}

// rijen van België filteren en per vijfde een getal geven
const perVijfde = (rijen, f) => Q.map(q => {
  const x = rijen.find(r => r.INCOME_GROUP === q && f(r));
  if (!x || x.OBS_VALUE === '') throw new Error('ontbreekt: ' + q);
  return +x.OBS_VALUE;
});

const inkomen = (await haal('OECD.SDD.NAD,DSD_EGDNA_INC_INC@DF_INC_INC')).filter(r => r.REF_AREA === 'BEL' && r.UNIT_MEASURE === 'XDC');
const verbruik = (await haal('OECD.SDD.NAD,DSD_EGDNA_CONS_INC@DF_CONS_INC')).filter(r => r.REF_AREA === 'BEL' && r.UNIT_MEASURE === 'XDC');
const bevolking = (await haal('OECD.SDD.NAD,DSD_EGDNA_SOCDEM@DF_SOCIODEMOGRAPHIC_QUINTILES')).filter(r => r.REF_AREA === 'BEL');
const belasting = (await haal('OECD.CTP.TPS,DSD_REV_COMP_OECD@DF_RSOECD', 'BEL..........')).filter(r => r.SECTOR === 'S13' && r.UNIT_MEASURE === 'XDC');

const post = (tr, kant, uitg = '_Z') => perVijfde(inkomen, r => r.TRANSACTION === tr && r.ACCOUNTING_ENTRY === kant && r.EXPENDITURE === uitg);
const gezinnen = perVijfde(bevolking, r => r.UNIT_MEASURE === 'HH' && r.HOUSEHOLD_TYPE === '_T' && r.HOUSEHOLD_OWNERSHIP === '_T');
const ontvangst = code => { const x = belasting.find(r => r.STANDARD_REVENUE === code && r.CTRY_SPECIFIC_REVENUE === '_T'); return +x.OBS_VALUE * 1000; }; // miljard naar miljoen

// 1. rechtstreeks uit de rekeningen (miljoen euro per vijfde)
const inkomensbelasting = post('D5', 'D');   // personenbelasting, roerende voorheffing en andere belastingen op inkomen en vermogen
const bijdragen = post('D61', 'D');          // sociale bijdragen van werknemer, werkgever en zelfstandige
const uitkeringen = post('D62', 'C');        // pensioenen, kinderbijslag, werkloosheid, ziekte, leefloon...
const zorg = post('D63', 'C', 'GF07');
const onderwijs = post('D63', 'C', 'GF09');
const anderNatura = post('D63', 'C', '_TXGF07_09');
const woning = post('B2G', 'B');             // inkomen uit woningen, ook de eigen woning
const vermogensinkomen = post('D4', 'C');    // intresten, dividenden, huur van grond

// 2. btw en accijnzen: eigen verbruik per soort, met een geschat belastinggewicht per soort,
//    daarna geschaald zodat het totaal gelijk is aan de echte opbrengst
const gewicht = { CP01: .057, CP02: .45, CP03: .174, CP04: .05, CP05: .174, CP06: .04, CP07: .25, CP08: .174, CP09: .14, CP10: 0, CP11: .10, CP12: .08 };
const ruw = Q.map((q, i) => Object.entries(gewicht).reduce((s, [cp, g]) =>
  s + g * +verbruik.find(r => r.INCOME_GROUP === q && r.TRANSACTION === 'P31DC' && r.EXPENDITURE === cp).OBS_VALUE, 0));
const verbruiksbelastingen = ontvangst('T_5110') + ontvangst('T_5121') + ontvangst('T_5126') + ontvangst('T_5128');
const btw = ruw.map(x => x * verbruiksbelastingen / ruw.reduce((a, b) => a + b));

// 3. belastingen op vermogen die niet in D5 zitten
const verdeel = (totaal, sleutel) => { const s = sleutel.reduce((a, b) => a + b); return sleutel.map(x => totaal * x / s); };
const onroerend = verdeel(ontvangst('T_4110'), woning);                                      // onroerende voorheffing van gezinnen
const erf = verdeel(ontvangst('T_4300'), vermogensinkomen);                                 // erf- en schenkbelasting
const overdracht = verdeel(ontvangst('T_4400'), woning.map((w, i) => w + vermogensinkomen[i])); // registratierechten en beurstaks
const vermogen = Q.map((_, i) => onroerend[i] + erf[i] + overdracht[i]);

// 4. vennootschapsbelasting: betalen bedrijven, maar uiteindelijk dragen mensen ze. We volgen de gangbare aanname
//    (onder meer van het Congressional Budget Office in de VS): 75% komt terecht bij wie aandelen bezit, 25% bij werknemers via lagere lonen.
//    Het deel van de aandeelhouders dat in het buitenland woont, telt niet mee: dat aandeel schatten we uit de dividenden
//    en de herbelegde winsten die Belgische bedrijven naar het buitenland uitkeren (Eurostat, nationale rekeningen).
const nr = await (await fetch(`https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nasa_10_nf_tr?geo=BE&time=${JAAR}&unit=CP_MEUR&na_item=D42&na_item=D43&lang=en`)).json();
const nrw = (dir, item, sector) => { const c = nr.dimension, st = k => nr.size.slice(nr.id.indexOf(k) + 1).reduce((a, b) => a * b, 1);
  return nr.value[c.direct.category.index[dir] * st('direct') + c.na_item.category.index[item] * st('na_item') + c.sector.category.index[sector] * st('sector')] || 0; };
const uitgekeerd = ['D42', 'D43'].reduce((s, x) => s + nrw('PAID', x, 'S11') + nrw('PAID', x, 'S12'), 0);
const buitenland = ['D42', 'D43'].reduce((s, x) => s + nrw('RECV', x, 'S2'), 0) / uitgekeerd;
const venbTotaal = ontvangst('T_1200');
const lonen = post('D1', 'C');
const venb = Q.map((_, i) => .25 * venbTotaal * lonen[i] / lonen.reduce((a, b) => a + b)
  + .75 * (1 - buitenland) * venbTotaal * vermogensinkomen[i] / vermogensinkomen.reduce((a, b) => a + b));
console.error('  vennootschapsbelasting', Math.round(venbTotaal), 'miljoen, deel in het buitenland', (100 * buitenland).toFixed(1) + '%, deel bij Belgische gezinnen', Math.round(venb.reduce((a, b) => a + b)));

// naar euro per gezin
const pg = a => a.map((x, i) => Math.round(x * 1e6 / gezinnen[i]));
const werk = post('D1', 'C').map((x, i) => x + post('B3G', 'B')[i]); // lonen (met werkgeversbijdragen) en inkomen van zelfstandigen
const bezit = vermogensinkomen.map((x, i) => x + woning[i]);            // intresten, dividenden, huur en de eigen woning

// grenzen tussen de vijfden: netto beschikbaar inkomen per volwassene-equivalent, uit de meest recente EU-SILC-enquête
// (de verdeling verschuift weinig, en zo kan je met een inkomen van vandaag vergelijken)
const silc = await (await fetch(`https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/ilc_di01?geo=BE&sinceTimePeriod=${JAAR}&unit=EUR&lang=en`)).json();
const d = silc.dimension, stap = k => silc.size.slice(silc.id.indexOf(k) + 1).reduce((a, b) => a * b, 1);
const tijden = Object.keys(d.time.category.index), laatste = tijden.at(-1);
const grens = ['QU1', 'QU2', 'QU3', 'QU4'].map(q => silc.value[d.quant_inc.category.index[q] * stap('quant_inc') + d.statinfo.category.index.TC * stap('statinfo') + d.time.category.index[laatste] * stap('time')]);
console.error('  grenzen uit EU-SILC', laatste, '(inkomen van het jaar ervoor):', grens.join(', '));

const uit = { werk: pg(werk), bezit: pg(bezit), grens, grensJaar: +laatste - 1, inkomensbelasting: pg(inkomensbelasting), bijdragen: pg(bijdragen), btw: pg(btw), vermogen: pg(vermogen), venb: pg(venb), venbBuitenland: Math.round(100 * buitenland), venbTotaal: Math.round(venbTotaal),
  uitkeringen: pg(uitkeringen), zorg: pg(zorg), onderwijs: pg(onderwijs), anderNatura: pg(anderNatura) };

console.error('Controle (miljoen euro, som van de vijfden):');
console.error('  D5', Math.round(inkomensbelasting.reduce((a, b) => a + b)), ' btw en accijnzen', Math.round(btw.reduce((a, b) => a + b)), '=', Math.round(verbruiksbelastingen));
console.error('  gezinnen per vijfde', gezinnen.join(', '));
console.error('  vermogen: onroerend', Math.round(ontvangst('T_4110')), 'erf', Math.round(ontvangst('T_4300')), 'overdracht', Math.round(ontvangst('T_4400')));
console.log(`const netto=${JSON.stringify(uit)}; // euro per gezin per vijfde, ${JAAR}, uit tools/netto-bijdrage.mjs`);
