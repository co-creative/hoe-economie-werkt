/* Rekentools. Elke tool start alleen op een pagina waar zijn elementen staan. */
{
const $=i=>document.getElementById(i);
const nl=(n,d=0)=>n.toLocaleString('nl-BE',{minimumFractionDigits:d,maximumFractionDigits:d});
const eur=n=>'€ '+nl(Math.round(n));
const pct=n=>n.toLocaleString('nl-BE',{maximumFractionDigits:1})+'%';

/* kringloop op de startpagina */
if($('kringuit')){
const uitleg={
 g:'Gezinnen: werkenden, gepensioneerden, zieken, werklozen, kinderen. Ze krijgen lonen, diensten en uitkeringen. Ze kopen, sparen en betalen belastingen. Sommige lenen ook, bijvoorbeeld voor een huis.',
 b:'Bedrijven krijgen geld uit aankopen en leningen. Ze betalen lonen en belastingen, en kopen ook bij elkaar.',
 o:'De overheid krijgt belastingen van gezinnen en bedrijven. Ze betaalt diensten en uitkeringen. Ze is ook werkgever en klant: ze betaalt lonen en koopt bij bedrijven. Komt ze geld tekort, dan leent ze.',
 k:'Banken krijgen spaargeld binnen en geven leningen, aan bedrijven maar ook aan gezinnen en de overheid.'};
const leeg=$('kringuit').textContent,knoppen=document.querySelectorAll('[data-wie]');
let wie=null;
const toon=()=>{
  knoppen.forEach(b=>b.setAttribute('aria-pressed',b.dataset.wie===wie));
  document.querySelectorAll('.stroom').forEach(s=>{const mee=s.dataset.van===wie||s.dataset.naar===wie;s.classList.toggle('aan',!!wie&&mee);s.classList.toggle('uit',!!wie&&!mee)});
  $('kringuit').textContent=wie?uitleg[wie]:leeg;};
knoppen.forEach(b=>b.addEventListener('click',()=>{wie=wie===b.dataset.wie?null:b.dataset.wie;toon()}));
}

/* vraag en aanbod */
if($('sd')){
const sd=$('sd');let minimum=false;
const drawSD=()=>{
  const W=sd.clientWidth||500,H=320,L=40,R=12,T=12,B=30;
  const a=+$('dq').value,c=+$('pc').value,pe=a/2;
  const X=q=>L+q/120*(W-L-R),Y=p=>H-B-p/115*(H-T-B);
  const d0=[Math.max(0,a-100),Math.min(a,100)],d1=[Math.min(a,120),a-Math.min(a,120)];
  const cap=!minimum&&c<pe,vloer=minimum&&c>pe,soort=minimum?'minimumprijs':'maximumprijs';
  let s=`<line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" stroke="var(--dusk)"/><line x1="${L}" y1="${T}" x2="${L}" y2="${H-B}" stroke="var(--dusk)"/>
  <text x="${W-R}" y="${H-8}" text-anchor="end">hoeveelheid</text><text x="${L+6}" y="${T+12}">prijs</text>
  <line x1="${X(0)}" y1="${Y(0)}" x2="${X(100)}" y2="${Y(100)}" stroke="var(--soft)" stroke-width="3"/>
  <text x="${X(96)-6}" y="${Y(96)+4}" text-anchor="end">aanbod</text>
  <line x1="${X(d0[0])}" y1="${Y(d0[1])}" x2="${X(d1[0])}" y2="${Y(d1[1])}" stroke="var(--dusk)" stroke-width="3"/>
  <text x="${X(d1[0]-14)+10}" y="${Y(d1[1]+14)}">vraag</text>`;
  if(cap||vloer){const qs=c,qd=Math.max(0,Math.min(a-c,120));
    s+=`<line x1="${L}" y1="${Y(c)}" x2="${W-R}" y2="${Y(c)}" stroke="var(--rose)" stroke-dasharray="5 4"/>
    <text x="${W-R}" y="${Y(c)-6}" text-anchor="end" style="fill:var(--rose)">${soort}</text>
    <line x1="${X(qs)}" y1="${Y(c)}" x2="${X(qd)}" y2="${Y(c)}" stroke="var(--rose)" stroke-width="8" stroke-linecap="round"/>
    <text x="${(X(qs)+X(qd))/2}" y="${Y(c)+(cap?22:-12)}" text-anchor="middle" style="fill:var(--rose)">${cap?'tekort':'overschot'}</text>`;}
  else s+=`<circle cx="${X(pe)}" cy="${Y(pe)}" r="7" fill="var(--rose)"/><text x="${X(pe)+12}" y="${Y(pe)+18}">evenwicht</text>`;
  sd.innerHTML=s;
  $('dqv').textContent=a<90?'weinig':a>110?'heel graag':'gemiddeld';
  $('pcn').textContent=minimum?'Minimumprijs':'Maximumprijs';$('pcv').textContent=(minimum?c<=10:c>=100)?'geen':'€ '+c;
  $('pm1').setAttribute('aria-pressed',!minimum);$('pm2').setAttribute('aria-pressed',minimum);
  $('sdt').innerHTML=cap?`<div class="big">Tekort: ${a-2*c} stuks</div>Aan € ${c} willen mensen <b>${a-c}</b> stuks kopen, maar bedrijven maken er maar <b>${c}</b>. Wie niet vroeg in de rij staat, vangt bot.`:vloer?`<div class="big">Overschot: ${c-Math.max(0,a-c)} stuks</div>Aan € ${c} willen bedrijven <b>${c}</b> stuks verkopen, maar mensen kopen er maar <b>${Math.max(0,a-c)}</b>. De rest blijft liggen.`:`<div class="big">Prijs € ${nl(pe)}</div>Er worden <b>${nl(pe)}</b> stuks gemaakt en verkocht.${(minimum?c>10:c<100)?` De ${soort} ligt ${c===pe?'op':minimum?'onder':'boven'} het evenwicht en heeft geen effect.`:''}`;
};
const roSD=new ResizeObserver(drawSD);roSD.observe(sd);
['dq','pc'].forEach(i=>$(i).addEventListener('input',drawSD));
$('pm1').addEventListener('click',()=>{minimum=false;$('pc').value=30;drawSD()});
$('pm2').addEventListener('click',()=>{minimum=true;$('pc').value=70;drawSD()});
}

/* lening */
if($('next')){
const LS=[
 {b:'Leen € 10.000',a:[2000,0,0],t:'Je hebt € 2.000 op je rekening, gespaard van je loon. Dat geld bestond al.'},
 {b:'Betaal de aannemer',a:[12000,0,10000],t:'De bank zette € 10.000 op je rekening en noteerde een even grote schuld. Er is nu € 10.000 meer geld, gemaakt met één boeking.'},
 {b:'Betaal een jaar rente',a:[2000,10000,10000],t:'Het geld staat nu bij de aannemer. Het is van rekening veranderd, maar er is evenveel geld als daarnet.'},
 {b:'Ontvang je loon',a:[1600,10400,10000],t:'Je betaalde € 400 rente (4%) met geld dat al bestond. Dat verdwijnt niet: de bank betaalt er lonen, kosten en dividenden mee, en zo komt het bij anderen terecht.'},
 {b:'Los de lening af',a:[11600,400,10000],t:'Het geld ging rond, en via je werkgever kwam € 10.000 bij jou terug als loon. In werkelijkheid duurt dat jaren.'},
 {b:null,a:[1600,400,0],t:'De bank schrapte je schuld en de € 10.000 die ze bij de lening maakte. Het extra geld is weg. De € 400 rente bestaat nog, bij anderen. Al het geld samen is weer € 2.000, net als bij het begin.'}];
let ls=0;
const drawLoan=()=>{const s=LS[ls],[m,o,d]=s.a;
 $('acc').textContent=eur(m);$('oth').textContent=eur(o);$('debt').textContent=eur(d);$('tot').textContent=eur(m+o);
 $('mm').style.width=(d/100)+'%';
 $('stp').textContent=ls?`Stap ${ls} van 5`:'Begin';
 $('mtxt').textContent=s.t;
 $('next').textContent=s.b||'Klaar';$('next').disabled=!s.b;$('next').style.opacity=s.b?1:.4;};
$('next').addEventListener('click',()=>{if(ls<5)ls++;drawLoan()});
$('reset').addEventListener('click',()=>{ls=0;drawLoan()});
drawLoan();
}

/* sparen: rente op rente, en wat inflatie ervan overlaat */
if($('fv')){
const comp=()=>{const m=+$('sm').value,y=+$('sj').value,r=+$('sr').value,p=+$('si').value,i=r/1200,k=12*y;
  const fv=i?m*((1+i)**k-1)/i:m*k,inl=m*k,gain=fv-inl;
  $('smv').textContent=eur(m);$('sjv').textContent=y+' jaar';$('srv').textContent=pct(r);$('siv').textContent=pct(p);
  $('fv').textContent=eur(fv);
  $('fv1').style.width=(100*inl/fv)+'%';$('fv2').style.width=(100*gain/fv)+'%';
  $('fvl1').textContent='Zelf ingelegd: '+eur(inl);$('fvl2').textContent='Opbrengst: '+eur(gain);
  $('fvr').textContent=(p?`Daarmee koop je dan evenveel als met ${eur(fv/(1+p/100)**y)} vandaag.`:'Zonder inflatie koop je daar dan evenveel mee als vandaag.')
    +(r<p?' Je rendement ligt lager dan de inflatie, dus je spaargeld verliest koopkracht.':'');};
['sm','sj','sr','si'].forEach(i=>$(i).addEventListener('input',comp));comp();
}

/* bakkerij */
if($('bakebar')){
const bake=[['Grondstoffen en energie',38,'#8f7aa8'],['Lonen',30,'#f3e8f5'],['Belastingen en bijdragen',17,'#ff8fa3'],['Investeringen',8,'#d9c7de'],['Winst',7,'#c9a3d6']];
$('bakebar').innerHTML=bake.map(([t,v,c])=>`<div style="width:${v}%;background:${c}" title="${t}">${v>=8?'€ '+v:''}</div>`).join('');
$('bakekeys').innerHTML=bake.map(([t,v,c])=>`<span style="--c:${c}">${t}: € ${v}</span>`).join('');
}

/* vermogensbelasting, per € 100 belast vermogen */
if($('rd')){
const calc=()=>{const r=+$('rd').value,i=+$('if').value,t=+$('vt').value,echt=r-i,over=Math.round(10*(echt-t))/10;
  const e=x=>(x<0?'\u2212':'')+'€ '+nl(Math.abs(x),2);
  $('rdv').textContent=pct(r);$('ifv').textContent=pct(i);$('vtv').textContent=pct(t);
  $('o1').textContent=e(r);$('o2').textContent=e(-i);$('o3').textContent=e(-t);$('o4').textContent=e(over);
  $('ot').textContent=!t?'Zonder vermogensbelasting hou je je hele echte opbrengst.'
    :echt<=0?'Ook zonder belasting word je niet rijker, want de inflatie is minstens even hoog als je opbrengst. De belasting komt daar nog bij.'
    :over<0?'De belasting is hoger dan je echte opbrengst, dus je vermogen verliest koopkracht.'
    :`De belasting neemt ${nl(100*t/echt)}% van je echte opbrengst.`;};
['rd','if','vt'].forEach(i=>$(i).addEventListener('input',calc));calc();
}

/* vergrijzing */
if($('ppl')){
const eld={y25:[2025,28],y40:[2040,37],y70:[2070,43]};let yk='y25';
const fig=c=>`<svg viewBox="0 0 22 44" class="${c}"><circle cx="11" cy="7" r="6"/><path d="M3 44V22a8 8 0 0 1 16 0v22z"/></svg>`;
const age=()=>{const [yr,e]=eld[yk],r=+$('wr').value,w=r/e,w80=80/e;
  $('wrv').textContent=pct(r);$('wpo').textContent=nl(w,1);
  const nw=Math.round(10*w);
  $('ppl').innerHTML=fig('o').repeat(10)+'<span style="width:14px"></span>'+fig('w').repeat(nw);
  $('wpt').textContent=`${yr}: ${e} 67-plussers per 100 mensen op arbeidsleeftijd. Per 10 gepensioneerden (roze) zijn er ${nw} werkenden (paars).`+(r<80?` Met 80% aan het werk zouden het er ${nl(w80,1)} per 67-plusser zijn.`:'');
  Object.keys(eld).forEach(k=>$(k).setAttribute('aria-pressed',k===yk));};
Object.keys(eld).forEach(k=>$(k).addEventListener('click',()=>{yk=k;age()}));
$('wr').addEventListener('input',age);age();
}

/* wie moet besparen */
if($('yfab')){
const fb=[['Stroom',15000,50],['Cement',30000,130],['Luchtvaart',45000,400]],mln=x=>'\u20ac '+(x/1e6).toLocaleString('nl-BE',{maximumFractionDigits:1})+(x?' mln':'');
const yr={yk1:['Iedereen max. 15.000 ton',e=>Math.max(0,e-15000)],yk2:['Iedereen de helft',e=>e/2],yk3:['Iedereen 15.000 ton minder',e=>Math.min(e,15000)],yk4:['Overheid kiest stroom en cement',(e,c)=>c<400?e:0]};
let ym='ykp';
const yrun=(k,p)=>{const f=k==='ykp'?((e,c)=>c<p?e:0):yr[k][1];const cuts=fb.map(([n,e,c])=>f(e,c));
  const cost=fb.reduce((t,[n,e,c],i)=>t+cuts[i]*c,0),left=fb.reduce((t,[n,e],i)=>t+e-cuts[i],0),rev=k==='ykp'?left*p:0;return{cuts,cost,left,rev};};
const ydraw=()=>{const p=+$('yp').value,r=yrun(ym,p);
  $('ypv').textContent='\u20ac '+nl(p);
  $('yfab').innerHTML=fb.map(([n,e,c],i)=>`<div class="fab"><span>${n}<small>\u20ac ${c} per ton</small></span><div class="t"><i class="k" style="width:${100*(e-r.cuts[i])/45000}%"></i><i class="c" style="width:${100*r.cuts[i]/45000}%"></i></div><b>${r.cuts[i]?'\u2212'+nl(r.cuts[i]):'0'}</b></div>`).join('');
  $('yo1').textContent=nl(r.left);$('yo1').style.color=r.left<=45000?'var(--ink)':'var(--rose)';
  $('yo2').textContent=mln(r.cost);$('yo3').textContent=mln(r.rev);
  $('yot').textContent=ym!=='ykp'?'Paars is wat elke sector nog uitstoot, gestreept wat eraf gaat.':r.left>45000?`Bij \u20ac ${nl(p)} is de prijs te laag: het doel van 45.000 ton wordt niet gehaald.`:r.left<45000?`Bij \u20ac ${nl(p)} schakelt ook de luchtvaart om, waar het erg duur is. Dat is meer dan nodig voor dit doel.`:'Stroom en cement schakelen vanzelf om, de luchtvaart betaalt. De opbrengst is geen verlies: de overheid kan ze teruggeven of andere belastingen verlagen.';
  const rows=[...Object.entries(yr).map(([k,[t]])=>[t,yrun(k,0).cost,k]),['Een prijs van \u20ac 200',yrun('ykp',200).cost,'ykp']];
  $('ycmp').innerHTML=rows.map(([t,c,k])=>`<div class="hb${k===ym?' be':''}"><span>${t}</span><div class="t"><i style="width:${100*c/14e6}%"></i></div><b>${mln(c)}</b></div>`).join('');
  ['yk1','yk2','yk3','yk4','ykp'].forEach(k=>$(k).setAttribute('aria-pressed',k===ym));};
['yk1','yk2','yk3','yk4','ykp'].forEach(k=>$(k).addEventListener('click',()=>{ym=k;ydraw()}));
$('yp').addEventListener('input',()=>{ym='ykp';ydraw()});ydraw();
}

/* schuld */
if($('sch')){
const sch=$('sch');
const sdraw=()=>{const p=+$('sp').value,r=+$('sr2').value,g=+$('sg').value;
  let d=108;const a=[108];for(let y=2026;y<=2040;y++){d=d*(1+r/100)/(1+g/100)+p;a.push(d)}
  $('spv').textContent=pct(p);$('sr2v').textContent=pct(r);$('sgv').textContent=pct(g);
  const W=sch.clientWidth||500,H=280,L=46,R=12,T=12,B=26,top=Math.max(140,Math.ceil(Math.max(...a)/20)*20),bot=Math.min(0,Math.floor(Math.min(...a)/20)*20);
  const X=i=>L+i/15*(W-L-R),Y=v=>T+(top-v)/(top-bot)*(H-T-B);
  let g2='';for(let v=bot;v<=top;v+=top-bot>200?50:20)g2+=`<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L-6}" y="${Y(v)+4}" text-anchor="end">${v}%</text>`;
  [0,5,10,15].forEach(i=>g2+=`<text x="${X(i)}" y="${H-6}" text-anchor="${i?i===15?'end':'middle':'start'}">${2025+i}</text>`);
  g2+=`<line x1="${L}" x2="${W-R}" y1="${Y(60)}" y2="${Y(60)}" stroke="var(--dusk)" stroke-dasharray="5 4"/><text x="${W-R}" y="${Y(60)-6}" text-anchor="end">Europese norm 60%</text>`;
  g2+=`<polyline fill="none" stroke="var(--rose)" stroke-width="3" points="${a.map((v,i)=>X(i)+','+Y(v)).join(' ')}"/><circle cx="${X(15)}" cy="${Y(a[15])}" r="5" fill="var(--rose)"/>`;
  sch.innerHTML=g2;
  const last=a[15];$('so1').textContent=nl(last)+'%';$('so2').textContent=nl(r*last/100,1)+'% bbp';
  const up=last>108,to=`${nl(last)}% in 2040`;$('sot').textContent=r===g?(up?`De rente en de groei zijn even hoog, dus elk primair tekort komt er gewoon bij. De schuld stijgt tot ${to}.`:last<108?`De rente en de groei zijn even hoog, en het overschot doet de schuld dalen tot ${to}.`:'De rente en de groei zijn even hoog en er is geen primair tekort. De schuld blijft dus gelijk.'):r>g?(up?`De rente ligt hoger dan de groei, dus de schuld groeit zelfs zonder primair tekort. Ze loopt op tot ${to}.`:`De rente ligt hoger dan de groei, maar het overschot is groot genoeg: de schuld daalt tot ${to}.`):(up?`De groei ligt hoger dan de rente, maar het primair tekort is te groot. De schuld stijgt toch, tot ${to}.`:`De groei ligt hoger dan de rente en het primair tekort is beperkt. De schuld daalt tot ${to}.`);};
const roSch=new ResizeObserver(sdraw);roSch.observe(sch);
['sp','sr2','sg'].forEach(i=>$(i).addEventListener('input',sdraw));
}

/* vrije markt: hoeveel bakkers telt het dorp? (Cournot: 100 broden minder per euro, niemand koopt boven € 8, kost € 2) */
if($('mprijs')){
let samen=false;
const prijs=(n,af)=>af?5:(8+2*n)/(n+1);
const teken=()=>{const n=+$('mn').value,p=prijs(n,samen),q=100*(8-p),e=x=>'€ '+nl(x,2);
  $('mnv').textContent=n;$('mprijs').textContent=e(p);$('mq').textContent=nl(Math.round(q));$('mw').textContent=eur(q*(p-2));
  $('mt').textContent=n===1?'Eén bakker heeft een monopolie. Hij bakt minder en vraagt meer, want klanten kunnen nergens anders heen.'
    :samen?`${n} bakkers, maar toch de prijs van een monopolie. De klant heeft op papier keuze, in de praktijk niet. Dat is een kartel.`
    :n<4?'Met een paar concurrenten daalt de prijs al flink.':'Wie te veel vraagt, verliest klanten aan de buren. De prijs zakt richting de kost van € 2.';
  const rij=[1,2,3,5,10];if(!rij.includes(n))rij.push(n);rij.sort((a,b)=>a-b);
  $('mcmp').innerHTML=rij.map(x=>{const y=prijs(x,samen);return `<div class="hb${x===n?' be':''}"><span>${x} bakker${x>1?'s':''}</span><div class="t"><i style="width:${20*y}%"></i></div><b>${e(y)}</b></div>`}).join('');
  $('mk1').setAttribute('aria-pressed',!samen);$('mk2').setAttribute('aria-pressed',samen);};
$('mk1').addEventListener('click',()=>{samen=false;teken()});
$('mk2').addEventListener('click',()=>{samen=true;if($('mn').value==='1')$('mn').value=3;teken()});
$('mn').addEventListener('input',teken);teken();
}

/* groei: klein verschil, groot gevolg */
if($('guit')){
const teken=()=>{const j=+$('gj').value,na=x=>100*(1+x/100)**j,voor=100*(na(2)/na(1)-1);
  $('gjv').textContent=j+' jaar';$('guit').textContent='+'+nl(voor)+'%';
  $('gt').textContent=`Na ${j} jaar is een land dat 2% per jaar groeit ${nl(voor)}% rijker dan een land dat 1% groeit, ook al begonnen ze gelijk.`;
  $('gcmp').innerHTML=[0,1,2,3].map(x=>`<div class="hb${x===2?' be':''}"><span>${x?x+'% per jaar':'Zonder groei'}</span><div class="t"><i style="width:${100*na(x)/na(3)}%"></i></div><b>${eur(na(x))}</b></div>`).join('');};
$('gj').addEventListener('input',teken);teken();
}
}
