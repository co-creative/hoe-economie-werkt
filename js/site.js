/* Rekentools. Elke tool start alleen op een pagina waar zijn elementen staan. */
{
const $=i=>document.getElementById(i);
const nl=(n,d=0)=>n.toLocaleString('nl-BE',{minimumFractionDigits:d,maximumFractionDigits:d});
const eur=n=>'€\u00a0'+nl(Math.round(n));
const pct=n=>n.toLocaleString('nl-BE',{maximumFractionDigits:1})+'%';

/* hulpjes voor de getekende taferelen */
const reeks=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const zet=(x,y,s,k='')=>`<g transform="translate(${x} ${y})"${k}>${s}</g>`;
const tekst=(x,y,id,k='')=>`<text x="${x}" y="${y}" text-anchor="middle" class="${k}" id="${id}"></text>`;
const mens=(k='',extra='')=>`<g class="mens ${k}"><circle cy="-37" r="8.500"/><path d="M-10 0v-17a10 10 0 0 1 20 0v17z"/><path class="mond" d="M-3.500 -35q3.500 4 7 0"/><path class="sip" d="M-3.500 -33q3.500 -4 7 0"/>${extra}</g>`;
const eerste=(el,q,n,k='op')=>el.querySelectorAll(q).forEach((x,i)=>x.classList.toggle(k,i<n));
/* bouwt een tafereel in brede of smalle vorm, en zet het stil als het niet in beeld is */
const toneel=(el,bouw)=>{let s=null;const maat=()=>{const n=el.parentNode.clientWidth<620;if(n!==s){s=n;bouw(n)}};
  new ResizeObserver(maat).observe(el.parentNode);maat();new IntersectionObserver(([x])=>el.classList.toggle('stil',!x.isIntersecting)).observe(el);};

/* ruilen: Portugal en Engeland. Alles telt in halve miljoenen; de onderste rij van elke voorraad is wat een land zonder handel heeft. */
if($('ruilscene')){
const sv=$('ruilscene'),rustig=matchMedia('(prefers-reduced-motion:reduce)'),mln=h=>nl(h/2,h%2?1:0);
const BASIS={pw:10,ps:5,ew:4,es:4},MAX={pw:20,ps:10,ew:8,es:8};
const VAK={pw:[34,19],ps:[250,38],ew:[52,38],es:[262,42]};
const plek=(k,i)=>{const [x,d]=VAK[k],c=BASIS[k],w=k[1]==='w';return[x+(i%c)*d,358-Math.floor(i/c)*(w?48:30)]};
const FLES='<path d="M-2.5 -40h5v11q4 3 4 8v18q0 3-3 3h-7q-3 0-3-3v-18q0-5 4-8z"/><path class="et" d="M-6.5 -17h13v9h-13z"/>';
const ROL='<path d="M-7 -20H12q3 0 3 3V-3l-3 3l-3 -3l-3 3l-3 -3l-3 3l-3 -3V-6H-9z"/><circle class="et" cx="-8" cy="-12" r="8"/><path class="dr" d="M-8 -12q2 -2 2 1q-1 3 -4 1q-2 -4 2 -6q6 0 6 5M4 -15h11M4 -10h11"/>';
const vorm=k=>k[1]==='w'?FLES:ROL;
const rank='<path d="M-15 0v-27M15 0v-27" stroke="#d9c7de" stroke-width="2"/><path d="M-18 -19q-2 -8 6 -8q4 -5 9 -2q5 -4 9 0q5 -3 8 2q6 1 4 8q-4 4 -8 1q-5 4 -10 0q-5 4 -9 0q-6 3 -9 -1z" fill="#7fb592"/><g fill="#ff8fa3">'+[-10,1,11].map(x=>`<circle cx="${x-2.5}" cy="-15" r="2.6"/><circle cx="${x+2.5}" cy="-15" r="2.6"/><circle cx="${x}" cy="-10.500" r="2.6"/><circle cx="${x}" cy="-6.500" r="2"/>`).join('')+'</g>';
const voorraad=k=>reeks(BASIS[k],i=>zet(...plek(k,i),`<g class="vak">${vorm(k)}</g>`))
  +reeks(MAX[k],i=>zet(...plek(k,i),`<g class="stuk ${k[1]==='w'?'fles':'rol'}" data-k="${k}" style="transition-delay:${i*22}ms">${vorm(k)}</g>`))
  +`<text id="r-${k}" x="${k[1]==='w'?22:236}" y="381"></text>`;
const kade='<path d="M6 250h428q6 0 6 6v126q0 12-12 12H12q-12 0-12-12V256q0-6 6-6z" fill="#33203b"/><path d="M4 250h432v7H4z" fill="#b39cca"/>';
const portugal=`<g class="zon"><circle cx="372" cy="66" r="25" fill="#ffd98a"/><g class="stralen" stroke="#ffd98a" stroke-width="4" stroke-linecap="round">${reeks(8,i=>`<path d="M372 28v-9" transform="rotate(${45*i} 372 66)"/>`)}</g></g>
  <path d="M8 250C50 150 140 100 225 142C300 180 350 205 434 250Z" fill="#5b3f66"/><path d="M8 250C90 205 180 205 270 250Z" fill="#6d4d7a"/>
  ${reeks(10,i=>zet(i<5?36+i*44:78+(i-5)*38,i<5?247:200,`<g class="stuk" data-rank="p">${rank}</g>`))}
  <path d="M292 192h110v58H292z" fill="#f3e8f5"/><path d="M382 192h20v58h-20z" fill="#d9c7de"/><path d="M282 194L302 162h90L412 194Z" fill="#ff8fa3"/>
  ${reeks(5,i=>`<rect class="raam" data-raam="p" x="${300+i*20}" y="208" width="12" height="17" rx="2"/>`)}<path d="M336 232h18v18h-18z" fill="#5b3f66"/>`;
const engeland=`<path d="M8 250C70 180 170 180 240 205C320 180 390 200 434 250Z" fill="#4a3553"/>
  <g class="rook" id="rrook" fill="#b39cca">${reeks(3,i=>`<circle cx="390" cy="112" r="12" style="animation-delay:${-i*1.3}s"/>`)}</g>
  <path d="M378 118h24v132h-24z" fill="#d9c7de"/><path d="M375 112h30v10h-30z" fill="#ff8fa3"/>
  <path d="M232 250V172L268 146V172L304 146V172L340 146V172L376 146V250Z" fill="#f3e8f5"/><path d="M376 146V250H340V172Z" fill="#d9c7de"/>
  ${reeks(8,i=>`<rect class="raam" data-raam="e" x="${246+i%4*32}" y="${184+Math.floor(i/4)*32}" width="18" height="20" rx="2"/>`)}
  ${reeks(4,i=>zet(36+i*48,247,`<g class="stuk" data-rank="e">${rank}</g>`))}
  <g class="wolk"><path d="M42 122q-20 0-20-17t20-17q5-20 27-20q20 0 26 17q24-3 26 18q0 19-21 19z" fill="#b39cca"/><g class="regen" stroke="#d9c7de" stroke-width="3" stroke-linecap="round">${reeks(5,i=>`<path d="M${42+i*16} 132l-5 13" style="animation-delay:${-i*.23}s"/>`)}</g></g>`;
const land=(id,naam,x,y,s)=>zet(x,y,s+kade+voorraad(id+'w')+voorraad(id+'s')+`<text class="land" x="${id==='p'?14:150}" y="${id==='p'?62:62}">${naam}</text>`);
const schip='<g class="dein"><path d="M-3 -96h5v62h-5zM-37 -80h4v46h-4z" fill="#d9c7de"/><path d="M4 -94q42 20 40 50H4z" fill="#f3e8f5"/><path d="M-31 -78q24 12 24 34h-24z" fill="#d9c7de"/><path d="M2 -96l-19 -5l19 -6z" fill="#ff8fa3"/><g id="rlading"></g><path d="M-64 -34H66Q58 0 34 4H-38Q-58 2-64 -34Z" fill="#ff8fa3"/><path d="M-62 -26H64L62 -18H-60Z" fill="#b3264a"/></g><path d="M-74 6q12 -7 24 0t24 0t24 0t24 0t24 0t24 0" fill="none" stroke="#d9cfe0" stroke-width="3" stroke-linecap="round"/>';
const golf=(x,y,i)=>`<path class="golf" style="animation-delay:${-i*.7}s" d="M${x} ${y}q10 -7 20 0t20 0t20 0"/>`;

let smal=null,P,E,haven,schipX=0,schipY=0,kant=1,fase='maak',beurt=0;
const stukken=k=>[...sv.querySelectorAll(`[data-k=${k}]`)];
const nu=()=>{const p=+$('rp').value/10,e=+$('re').value/25;return{p,e,pw:2*p,ps:10-p,ew:2*e,es:8-2*e}};
const vaar=(x,y,k=kant)=>{schipX=x;schipY=y;kant=k;$('rschip').setAttribute('transform',`translate(${x} ${y}) scale(${k} 1)`)};
const bouw=()=>{
  P=[smal?0:20,0];E=smal?[0,545]:[660,0];haven=smal?[[330,494],[190,560]]:[[240,490],[880,490]];
  const W=smal?440:1120,H=smal?955:528,lucht=smal?210:270;
  sv.setAttribute('viewBox',`0 0 ${W} ${H}`);
  const gv=smal?[[20,450],[110,510],[210,440],[30,560],[250,500],[360,540]]:[[470,330],[560,380],[500,430],[60,440],[330,500],[700,430],[1010,440],[610,300],[620,490],[90,500],[960,505]];
  sv.innerHTML=`<defs><linearGradient id="rlucht" x2="0" y2="1"><stop stop-color="#241529"/><stop offset="1" stop-color="#7a4a72"/></linearGradient><linearGradient id="rzee" x2="0" y2="1"><stop stop-color="#4b3a72"/><stop offset="1" stop-color="#241a3d"/></linearGradient></defs>
  <rect width="${W}" height="${lucht}" fill="url(#rlucht)"/><rect y="${lucht}" width="${W}" height="${H-lucht}" fill="url(#rzee)"/>
  ${gv.map(([x,y],i)=>golf(x,y,i)).join('')}${land('p','Portugal',...P,portugal)}${smal?'':land('e','Engeland',...E,engeland)}
  <g id="rschip">${schip}</g>${smal?land('e','Engeland',...E,engeland):''}<g id="rvlucht"></g>`;
  vaar(...haven[0],1);};
const toonVoorraad=v=>{for(const k in MAX){stukken(k).forEach((s,i)=>{s.classList.toggle('op',i<v[k]);s.classList.toggle('extra',fase==='klaar'&&i<v[k]&&i>=BASIS[k])});
  $('r-'+k).textContent=mln(v[k])+' miljoen '+(k[1]==='w'?'flessen':'meter')}};
const teken=()=>{const v=nu(),w=v.pw+v.ew,s=v.ps+v.es,dw=w-14,ds=s-9,start=v.p===5&&v.e===2,goed=!start&&dw>=0&&ds>=0;
  const heen=v.pw-10,terug=v.es-4,na={pw:10,ps:v.ps+terug,ew:v.ew+heen,es:4};
  $('rpv').textContent=`${10*v.p}% wijn, ${100-10*v.p}% stof`;$('rev').textContent=`${25*v.e}% wijn, ${100-25*v.e}% stof`;
  for(const [i,n] of [['p',v.p],['e',v.e]])sv.querySelectorAll(`[data-rank=${i}]`).forEach((x,j)=>x.classList.toggle('op',j<n));
  sv.querySelectorAll('[data-raam=p]').forEach((x,j)=>x.classList.toggle('aan',j<v.ps/2));sv.querySelectorAll('[data-raam=e]').forEach((x,j)=>x.classList.toggle('aan',j<v.es));
  $('rrook').style.opacity=v.es/8;
  if(fase!=='vaart')toonVoorraad(fase==='klaar'?na:v);
  for(const [id,t,d,e] of [['rw',w,dw,'flessen'],['rs',s,ds,'meter']]){$(id).textContent=mln(t)+' miljoen';$(id+'d').textContent=d?`${mln(Math.abs(d))} miljoen ${e} ${d>0?'meer':'minder'} dan ieder voor zich`:`${e}, evenveel als ieder voor zich`;$(id).parentNode.classList.toggle('winst',d>0);}
  const k=$('rknop');k.disabled=fase==='vaart';
  k.textContent=fase==='vaart'?'Het schip is onderweg':fase==='klaar'?'Opnieuw':goed?'Laat het schip uitvaren':start?'Laat ze specialiseren':'Toon een verdeling die werkt';
  $('rt').textContent=fase==='vaart'?`Portugal stuurt ${mln(heen)} miljoen flessen wijn naar Engeland en krijgt er ${mln(terug)} miljoen meter stof voor terug.`
   :fase==='klaar'?`${ds?`Portugal heeft nu evenveel wijn als zonder handel, en ${mln(ds)} miljoen meter stof extra.`:'Portugal heeft evenveel als zonder handel.'} ${dw?`Engeland heeft evenveel stof, en ${mln(dw)} miljoen flessen wijn extra.`:'Engeland heeft evenveel als zonder handel.'} Niemand werkte er een uur langer voor.${ds&&dw?'':' Met een andere ruilprijs delen ze de winst.'}`
   :start?'Elk land maakt alles zelf en verdeelt zijn werk in twee gelijke helften. Zie jij een verdeling die samen meer wijn én meer stof oplevert?'
   :goed?'Samen maken ze nu meer, met evenveel werk. Alleen ligt het nog op de verkeerde plek: kijk naar de lege vakken. Daar dient handel voor.'
   :`Samen maken ze nu minder ${dw<0?'wijn':''}${dw<0&&ds<0?' én minder ':''}${ds<0?'stof':''} dan toen ieder alles zelf deed. Wie geeft het minst op om wijn te maken?`;
  return{heen,terug,goed,start,v,na};};

const tween=(ms,f,b)=>new Promise(ok=>{const t0=performance.now();const stap=t=>{if(b!==beurt)return;const u=Math.min(1,Math.max(0,(t-t0)/ms));f(u);u<1?requestAnimationFrame(stap):ok()};requestAnimationFrame(stap)});
const zacht=u=>u*u*(3-2*u);
const dek=(i,n,w)=>w?[-44+(i%4)*17,-34-Math.floor(i/4)*24]:[-34+(i%2)*30,-34-Math.floor(i/2)*21];
/* laat stukken in een boog vliegen, een voor een */
const vlieg=(paren,k,b,aan)=>Promise.all(paren.map(([van,naar],i)=>{const g=document.createElementNS('http://www.w3.org/2000/svg','g');g.setAttribute('class',(k==='w'?'fles':'rol'));g.innerHTML=vorm('x'+k);g.style.opacity=0;$('rvlucht').append(g);
  return tween(650+i*110,u=>{const r=Math.max(0,(u*(650+i*110)-i*110)/650),z=zacht(r);if(r>0){g.style.opacity=1;aan.weg(i)}
    g.setAttribute('transform',`translate(${van[0]+(naar[0]-van[0])*z} ${van[1]+(naar[1]-van[1])*z-90*Math.sin(Math.PI*r)}) rotate(${rustig.matches?0:360*z}) scale(${van[2]+(naar[2]-van[2])*z})`)},b).then(()=>{g.remove();aan.er(i)})}));
const reis=async()=>{const {heen,terug,v,na}=teken(),b=++beurt;fase='vaart';teken();
  const L=$('rlading'),op=(l,k,i)=>{const [x,y]=plek(k,i);return[l[0]+x,l[1]+y,1]},aanDek=(i,w)=>{const [x,y]=dek(i,0,w);return[schipX+kant*x,schipY+y,.6]};
  const laad=(i,w)=>L.insertAdjacentHTML('beforeend',`<g class="${w?'fles':'rol'}" transform="translate(${dek(i,0,w).join(' ')}) scale(.6)">${w?FLES:ROL}</g>`);
  const stel=(k,i,aan)=>{const s=stukken(k)[i];s.style.transitionDelay='0ms';s.classList.toggle('op',aan);if(aan&&i>=BASIS[k])s.classList.add('extra')};
  const label=(k,n)=>$('r-'+k).textContent=mln(n)+' miljoen '+(k[1]==='w'?'flessen':'meter');
  const rij=n=>Array.from({length:n},(_,i)=>i),over=async(van,naar,k)=>{await tween(2600,u=>{const z=zacht(u);vaar(van[0]+(naar[0]-van[0])*z+(smal?-90*Math.sin(Math.PI*z):0),van[1]+(naar[1]-van[1])*z,k)},b)};
  await vlieg(rij(heen).map(i=>[op(P,'pw',v.pw-1-i),aanDek(i,1)]),'w',b,{weg:i=>stel('pw',v.pw-1-i,false),er:i=>laad(i,1)});label('pw',na.pw);
  await over(haven[0],haven[1],1);L.innerHTML='';
  await vlieg(rij(heen).map(i=>[aanDek(i,1),op(E,'ew',v.ew+i)]),'w',b,{weg(){},er:i=>stel('ew',v.ew+i,true)});label('ew',na.ew);
  await vlieg(rij(terug).map(i=>[op(E,'es',v.es-1-i),aanDek(i,0)]),'s',b,{weg:i=>stel('es',v.es-1-i,false),er:i=>laad(i,0)});label('es',na.es);
  await over(haven[1],haven[0],-1);L.innerHTML='';
  await vlieg(rij(terug).map(i=>[aanDek(i,0),op(P,'ps',v.ps+i)]),'s',b,{weg(){},er:i=>stel('ps',v.ps+i,true)});
  fase='klaar';vaar(...haven[0],1);teken();};
const stop=()=>{beurt++;fase='maak';$('rvlucht').innerHTML='';$('rlading').innerHTML='';stukken('pw').concat(stukken('ps'),stukken('ew'),stukken('es')).forEach(s=>s.style.transitionDelay='');vaar(...haven[0],1)};
$('rknop').addEventListener('click',()=>{const {goed}=teken();
  if(fase==='klaar'){stop();$('rp').value=50;$('re').value=50;teken()}
  else if(goed)reis()
  else{$('rp').value=80;$('re').value=0;teken()}});
['rp','re'].forEach(i=>$(i).addEventListener('input',()=>{stop();teken()}));
toneel(sv,s=>{smal=s;if(fase==='vaart'){beurt++;fase='klaar'}bouw();teken()});
}

/* vraag en aanbod */
if($('sd')){
const sd=$('sd'),wi=$('twinkel');let minimum=false;
const vent='<path d="M-2 0h4v-14h-4zM-9 0h18v3h-18z" fill="#d9c7de"/><circle cy="-22" r="12" fill="#33203b" stroke="#d9c7de" stroke-width="2"/><g class="wiek" fill="#ff8fa3"><path d="M0 -22q-7 -8 0 -10q6 3 0 10zM0 -22q10 -2 9 5q-6 4 -9 -5zM0 -22q-3 10 -9 5q-1 -6 9 -5z"/></g>';
const bouwWinkel=smal=>{const W=smal?440:840,H=smal?480:335,x0=smal?20:20,mx=smal?218:424,my=smal?[412,462]:[215,275];
  wi.setAttribute('viewBox',`0 0 ${W} ${H}`);
  wi.innerHTML=`<rect width="${W}" height="${H}" fill="#3c2547"/><circle cx="${smal?395:780}" cy="52" r="24" fill="#ffd98a"/><rect y="${smal?300:250}" width="${W}" height="${H}" fill="#241529"/>
  <g transform="translate(${x0} 0)"><path d="M0 78h380v222H0z" fill="#f3e8f5"/><path d="M14 124h352v162H14z" fill="#33203b"/><path d="M14 200h352v5H14zM14 281h352v5H14z" fill="#8f7aa8"/>
  ${reeks(10,i=>`<path d="M${i*38} 70h38v26a19 19 0 0 1 -38 0z" fill="${i%2?'#f3e8f5':'#ff8fa3'}"/>`)}
  ${reeks(20,i=>zet(33+i%10*35,i<10?278:197,`<g class="stuk waar">${vent}</g>`))}
  <g transform="translate(190 40)"><rect x="-62" y="-30" width="124" height="54" rx="8" fill="#1a0f1f" stroke="#ff8fa3" stroke-width="2"/>${tekst(0,10,'wprijs','groot')}</g></g>
  ${tekst(smal?110:120,smal?328:324,'wmaak')}${tekst(smal?330:630,smal?328:324,'wwil')}
  ${reeks(28,i=>zet((smal?25:444)+i%14*(smal?30:28.5),my[i<14?1:0]-(smal?0:0),`<g class="stuk klant">${mens()}</g>`))}`;drawSD();};
const toonWinkel=(prijs,maak,wil)=>{if(!$('wprijs'))return;const m=Math.round(maak/5),w=Math.round(wil/5);
  $('wprijs').textContent='€ '+nl(prijs,prijs%1?1:0);$('wmaak').textContent=nl(maak,maak%1?1:0)+' gemaakt';$('wwil').textContent=nl(wil,wil%1?1:0)+' gewild';
  eerste(wi,'.waar',m);eerste(wi,'.klant',w);wi.querySelectorAll('.waar').forEach((x,i)=>x.classList.toggle('over',i>=w));wi.querySelectorAll('.klant .mens').forEach((x,i)=>x.classList.toggle('mis',i>=m));};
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
  if(cap||vloer)toonWinkel(c,c,Math.max(0,a-c));else toonWinkel(pe,pe,pe);
  $('dqv').textContent=a<90?'weinig':a>110?'heel graag':'gemiddeld';
  $('pcn').textContent=minimum?'Minimumprijs':'Maximumprijs';$('pcv').textContent=(minimum?c<=10:c>=100)?'geen':'€ '+c;
  $('pm1').setAttribute('aria-pressed',!minimum);$('pm2').setAttribute('aria-pressed',minimum);
  $('sdt').innerHTML=cap?`<div class="big">Tekort: ${a-2*c} stuks</div>Aan € ${c} willen mensen <b>${a-c}</b> stuks kopen, maar bedrijven maken er maar <b>${c}</b>. Wie niet vroeg in de rij staat, vangt bot.`:vloer?`<div class="big">Overschot: ${c-Math.max(0,a-c)} stuks</div>Aan € ${c} willen bedrijven <b>${c}</b> stuks verkopen, maar mensen kopen er maar <b>${Math.max(0,a-c)}</b>. De rest blijft liggen.`:`<div class="big">Prijs € ${nl(pe)}</div>Er worden <b>${nl(pe)}</b> stuks gemaakt en verkocht.${(minimum?c>10:c<100)?` De ${soort} ligt ${c===pe?'op':minimum?'onder':'boven'} het evenwicht en heeft geen effect.`:''}`;
};
const roSD=new ResizeObserver(drawSD);roSD.observe(sd);toneel(wi,bouwWinkel);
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
const la=$('tstraat');let lx=[],lb=34,ly=250;
const bouwStraat=smal=>{const W=smal?440:840,k=smal?.66:1,g=smal?160:190;lx=[0,1,2].map(i=>W/6*(1+2*i));lb=smal?26:36;ly=g+(smal?78:92);la.setAttribute('viewBox',`0 0 ${W} ${smal?325:365}`);
  const brief=(kl)=>`<g class="${kl}"><rect x="${-lb/2+1}" y="-8" width="${lb-2}" height="15" rx="2"/><circle r="4.500" cy="-.5"/></g>`;
  la.innerHTML=`<rect width="${W}" height="370" fill="#4a2f58"/><path d="M0 ${g-30}Q${W*.25} ${g-100} ${W*.5} ${g-40}T${W} ${g-50}V${g}H0z" fill="#3c2547"/><rect y="${g}" width="${W}" height="210" fill="#241529"/>
  <g transform="translate(${lx[0]} ${g}) scale(${k})"><path d="M-52 0v-70h84v70z" fill="#f3e8f5"/><path d="M-64 -66L-10 -112L44 -66z" fill="#ff8fa3"/><path d="M-36 -48h22v22h-22z" fill="#ffd98a"/><path d="M2 0v-40h20v40z" fill="#5b3f66"/>${zet(62,0,mens())}</g>
  <g transform="translate(${lx[1]} ${g}) scale(${k})"><path d="M-74 -88L0 -128L74 -88z" fill="#f3e8f5"/><path d="M-74 -88h148v9h-148z" fill="#ff8fa3"/>${reeks(5,i=>`<path d="M${-64+i*28.500} -76h14v66h-14z" fill="#f3e8f5"/>`)}<path d="M-78 -10h156v10h-156z" fill="#d9c7de"/></g>
  <g transform="translate(${lx[2]} ${g}) scale(${k})"><path d="M-84 0v-82h72v82z" fill="#f3e8f5"/>${reeks(4,i=>`<path d="M${-88+i*20} -84h20v14a10 10 0 0 1 -20 0z" fill="${i%2?'#d9c7de':'#8f7aa8'}"/>`)}<path d="M-74 -54h30v28h-30z" fill="#ffd98a"/><path d="M-36 0v-52h16v52z" fill="#5b3f66"/>${zet(10,0,mens('werk'))}${zet(38,0,mens('werk'))}${zet(66,0,mens('werk'))}</g>
  ${reeks(25,i=>`<g class="papier" data-schuld="${i}">${brief('schuldbrief')}</g>`)}${reeks(30,i=>`<g class="papier" data-geld="${i}">${brief(i<5?'geld':'geld gouden')}</g>`)}
  ${['Jouw rekening','Jouw schuld','Anderen'].map((t,i)=>tekst(lx[i],ly+51,'lw'+i,'kop')+`<text x="${lx[i]}" y="${g+(smal?21:24)}" text-anchor="middle" class="stil2">${t}</text>`).join('')}`;drawLoan();};
/* elk briefje is € 400; goud is geld dat door de lening ontstond */
const toonStraat=(m,o,d)=>{if(!$('lw0'))return;const vak=(z,n)=>`translate(${lx[z]+(n%5-2)*lb}px,${ly+20-Math.floor(n/5)*11}px)`;
  const jij=m/400,and=o/400,nieuw=d?25:0,oudBij=ls>=3?1:0,goudBij=nieuw&&(ls===2||ls===3)?25:0;let a=0,b=0;
  la.querySelectorAll('[data-geld]').forEach((e,i)=>{const goud=i>=5,weg=goud&&!nieuw,ander=goud?goudBij:i<oudBij;e.style.transitionDelay=(i%25)*22+'ms';e.style.opacity=weg?0:1;e.style.transform=weg?`translate(${lx[1]}px,${ly-90}px) scale(.3)`:ander?vak(2,b++):vak(0,a++)});
  la.querySelectorAll('[data-schuld]').forEach((e,i)=>{e.style.transitionDelay=i*22+'ms';e.style.opacity=nieuw?1:0;e.style.transform=nieuw?vak(1,i):`translate(${lx[1]}px,${ly-90}px) scale(.3)`});
  if(a!==jij||b!==and)console.error('briefjes kloppen niet',a,jij,b,and);
  [m,d,o].forEach((v,i)=>$('lw'+i).textContent=eur(v));};
const drawLoan=()=>{const s=LS[ls],[m,o,d]=s.a;
 $('acc').textContent=eur(m);$('oth').textContent=eur(o);$('debt').textContent=eur(d);$('tot').textContent=eur(m+o);
 toonStraat(m,o,d);
 $('mm').style.width=(d/100)+'%';
 $('stp').textContent=ls?`Stap ${ls} van 5`:'Begin';
 $('mtxt').textContent=s.t;
 $('next').textContent=s.b||'Klaar';$('next').disabled=!s.b;$('next').style.opacity=s.b?1:.4;};
$('next').addEventListener('click',()=>{if(ls<5)ls++;drawLoan()});
$('reset').addEventListener('click',()=>{ls=0;drawLoan()});
toneel(la,bouwStraat);
}

/* sparen: rente op rente, en wat inflatie ervan overlaat */
if($('fv')){
const po=$('tpot');let kijk=null,potloop=0,px=420;
const bouwPot=smal=>{const W=smal?440:840;px=smal?220:420;po.setAttribute('viewBox',`0 0 ${W} ${smal?420:345}`);
  po.innerHTML=`<rect width="${W}" height="420" fill="#3c2547"/><rect y="296" width="${W}" height="124" fill="#5b3f66"/><rect y="296" width="${W}" height="7" fill="#8f7aa8"/>
  ${reeks(80,i=>`<g class="munt" data-m="${i}"><circle r="12"/><circle class="rand" r="8"/></g>`)}
  <path d="M${px-104} 62v-14h208v14M${px-104} 62q-22 10 -22 32v182q0 22 22 22h208q22 0 22 -22V94q0 -22 -22 -32z" fill="#fff" fill-opacity=".07" stroke="#f3e8f5" stroke-width="5" stroke-linejoin="round"/><path d="M${px+104} 100v120" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".25"/><rect x="${px-116}" y="36" width="232" height="14" rx="5" fill="#ff8fa3"/>
  ${tekst(smal?110:150,smal?338:130,'pj','groot')}${tekst(smal?330:150,smal?338:166,'pw','groot')}${tekst(px,smal?400:328,'pv')}${tekst(smal?220:690,smal?370:130,'pk1')}${tekst(690,166,'pk2','groot')}`;comp();};
/* munten: roze is eigen inleg, goud is rente; hun oppervlakte volgt de koopkracht */
const toonPot=(fv,inl,kr,y,eind)=>{if(!$('pj'))return;let v=1;for(let t=1;eind/v>80;t++)v=[1,1.5,2,3,5,7.5][t%6]*10**Math.floor(t/6);
  const n=Math.max(1,Math.min(80,Math.round(fv/v))),eigen=Math.round(n*inl/fv),r=12*Math.sqrt(kr),per=Math.floor(232/(2*r)),st=232/per;
  po.querySelectorAll('.munt').forEach((e,i)=>{const rij=Math.floor(i/per),aan=i<n;e.classList.toggle('rente',i>=eigen);e.style.opacity=aan?1:0;e.style.transform=aan?`translate(${px-116+(i%per+.5)*st+(rij%2?st*.18:-st*.18)*(per>1?.5:0)}px,${294-r-rij*r*1.86}px) scale(${r/12})`:`translate(${px-90+i*37%180}px,70px) scale(${r/12})`});
  $('pj').textContent='Jaar '+y;$('pw').textContent=eur(fv);const echt=eur(fv*kr);$('pk1').textContent=px<300?'Koopkracht: '+echt:'Koopkracht';$('pk2').textContent=px<300?'':echt;$('pv').textContent=`Elke munt is ${eur(v)}`;};
const comp=()=>{const m=+$('sm').value,y=+$('sj').value,r=+$('sr').value,p=+$('si').value,i=r/1200,k=12*y;
  const fv=i?m*((1+i)**k-1)/i:m*k,inl=m*k,gain=fv-inl;
  $('smv').textContent=eur(m);$('sjv').textContent=y+' jaar';$('srv').textContent=pct(r);$('siv').textContent=pct(p);
  const j=kijk??y,kj=12*j,fj=i?m*((1+i)**kj-1)/i:m*kj;toonPot(fj,m*kj,1/(1+p/100)**j,j,fv);
  $('fv').textContent=eur(fv);
  $('fv1').style.width=(100*inl/fv)+'%';$('fv2').style.width=(100*gain/fv)+'%';
  $('fvl1').textContent='Zelf ingelegd: '+eur(inl);$('fvl2').textContent='Opbrengst: '+eur(gain);
  $('fvr').textContent=(p?`Daarmee koop je dan evenveel als met ${eur(fv/(1+p/100)**y)} vandaag.`:'Zonder inflatie koop je daar dan evenveel mee als vandaag.')
    +(r<p?' Je rendement ligt lager dan de inflatie, dus je spaargeld verliest koopkracht.':'');};
['sm','sj','sr','si'].forEach(i=>$(i).addEventListener('input',()=>{potloop++;kijk=null;comp()}));
$('jspeel').addEventListener('click',()=>{const b=++potloop,y=+$('sj').value;kijk=1;const stap=()=>{if(b!==potloop)return;comp();if(kijk<y){kijk++;setTimeout(stap,Math.max(110,Math.min(400,5000/y)))}else kijk=null};stap()});
toneel(po,bouwPot);
}

/* waar het geld van een bedrijf naartoe gaat: Eurostat nasa_10_nf_tr, België, S11, 2025; in % van B1G + D39 */
if($('bakebar')){
const bake=[['Lonen',44,'#8f7aa8'],['Sociale bijdragen',13,'#f3e8f5'],['Machines en gebouwen vervangen',20,'#ff8fa3'],['Belastingen',7,'#d9c7de'],['Rente, dividenden en groei',16,'#c9a3d6']];
$('bakebar').innerHTML=bake.map(([t,v,c])=>`<div style="width:${v}%;background:${c}" title="${t}">${v>=8?'€ '+v:''}</div>`).join('');
$('bakekeys').innerHTML=bake.map(([t,v,c])=>`<span style="--c:${c}">${t}: € ${v}</span>`).join('');
}

/* vermogensbelasting of meerwaardebelasting, per € 100 belast vermogen */
if($('rd')){
const gl=$('tglas'),hoog=14;
let mw=false;const tarief={v:1,m:10};
const bouwGlas=smal=>{const W=smal?440:840,b=smal?84:120,mid=i=>W/6*(1+2*i);
  gl.setAttribute('viewBox',`0 0 ${W} 330`);
  gl.innerHTML=`<rect width="${W}" height="330" fill="#33203b"/><rect y="226" width="${W}" height="104" fill="#241529"/>
  ${reeks(3,i=>zet(mid(i),226,`<rect class="peil spook" x="${-b/2+5}" y="-140" width="${b-10}" height="140"/><rect class="peil${i===2?' goud':''}" id="gp${i}" x="${-b/2+5}" y="-140" width="${b-10}" height="140"/><path d="M${-b/2} -150V-6q0 6 6 6h${b-12}q6 0 6 -6V-150" fill="none" stroke="#f3e8f5" stroke-width="4" stroke-linecap="round"/><path d="M${b/2-16} -134v90" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".3"/><rect class="tekortpeil" id="gt${i}" x="${-b/2}" y="5" width="${b}" height="72"/>`)+tekst(mid(i),smal?28:30,'gn'+i)+tekst(mid(i),smal?56:60,'gw'+i,'groot'))}
  ${[0,1].map(i=>zet((mid(i)+mid(i+1))/2,0,`<g id="gd${i}">${reeks(4,j=>`<path class="drup" d="M0 118q9 13 0 19q-9 -6 0 -19" style="animation-delay:${-j*.4}s"/>`)}</g><ellipse class="plas" id="gl${i}" cy="290" rx="${smal?28:60}" ry="8"/>`)+tekst((mid(i)+mid(i+1))/2,320,'gx'+i)).join('')}`;calc();};
const e=x=>(x<0?'\u2212':'')+'€ '+nl(Math.abs(x),2),r2=x=>Math.round(100*x)/100;
const toonGlas=(r,i,b)=>{if(!$('gp0'))return;const w=[r,r2(r-i),r2(r-i-b)];
  ['Opbrengst','Na inflatie','Na belasting'].forEach((n,k)=>{$('gn'+k).textContent=n;$('gw'+k).textContent=e(w[k]);$('gp'+k).style.transform=`scaleY(${Math.min(1,Math.max(0,w[k])/10)})`;$('gt'+k).style.transform=`scaleY(${Math.min(1,Math.max(0,-w[k])/9)})`;
    gl.querySelectorAll('.spook')[k].style.transform=`scaleY(${k?Math.min(1,Math.max(0,w[k-1])/10):0})`;$('gw'+k).setAttribute('class','groot'+(w[k]<0?' rood':k===2&&w[k]>0?' goud':''))});
  [[i,'inflatie'],[b,'belasting']].forEach(([v,n],k)=>{$('gd'+k).style.opacity=v?1:0;$('gl'+k).style.transform=`scale(${Math.sqrt(Math.min(v,6)/6)})`;$('gx'+k).textContent=v?n:''});};
const calc=()=>{const r=+$('rd').value,i=+$('if').value,t=+$('vt').value,echt=r2(r-i);
  const b=mw?r2(Math.max(0,r)*t/100):t,over=r2(echt-b),naam=mw?'meerwaardebelasting':'vermogensbelasting';
  $('rdv').textContent=pct(r);$('ifv').textContent=pct(i);$('vtv').textContent=pct(t);
  $('o1').textContent=e(r);$('o2').textContent=e(-i);$('o3').textContent=e(-b);$('o4').textContent=e(over);
  toonGlas(r,i,b);
  $('ot').textContent=!t?(r<0?`Je vermogen krimpt, ook zonder ${naam}.`:echt>0?`Zonder ${naam} hou je je hele echte opbrengst.`:echt?`De inflatie is hoger dan je opbrengst, dus je vermogen verliest koopkracht, ook zonder ${naam}.`:`De inflatie eet je hele opbrengst op, ook zonder ${naam}.`)
    :mw?(r<=0?'Je maakt geen winst, dus je betaalt geen meerwaardebelasting. Een vermogensbelasting zou je nu wel betalen.'
      :echt<=0?'Je betaalt belasting op winst die alleen de inflatie goedmaakt. Echt rijker word je niet.'
      :!i?`De belasting neemt ${pct(t)} van je winst.`
      :`De belasting is ${pct(t)} van je winst, maar ${nl(100*b/echt)}% van je echte opbrengst, omdat ook de winst die alleen de inflatie goedmaakt belast wordt.`)
    :r<0?'Je vermogen krimpt, en toch betaal je de belasting. Een meerwaardebelasting zou je nu niet betalen.'
    :echt<=0?'Ook zonder belasting word je niet rijker, want de inflatie is minstens even hoog als je opbrengst. De belasting komt daar nog bij.'
    :over<0?'De belasting is hoger dan je echte opbrengst, dus je vermogen verliest koopkracht.'
    :`De belasting neemt ${nl(100*t/echt)}% van je echte opbrengst.`;};
const kies=m=>{if(m===mw)return;tarief[mw?'m':'v']=+$('vt').value;mw=m;const vt=$('vt');
  $('bv').setAttribute('aria-pressed',!mw);$('bm').setAttribute('aria-pressed',mw);
  [vt.min,vt.max,vt.step]=mw?[0,50,1]:[0,3,0.1];vt.value=tarief[mw?'m':'v'];
  $('vtn').textContent=mw?'Meerwaardebelasting, op je winst':'Vermogensbelasting, op je hele vermogen';
  $('o3n').textContent=mw?'Meerwaardebelasting':'Vermogensbelasting';
  $('vtu').textContent=mw?'We rekenen alsof je elk jaar verkoopt en de winst belast wordt. In België is de eerste 10.000 euro winst per jaar vrijgesteld. Rood is wat er van je vermogen zelf af gaat.'
    :'Dit geldt alleen voor het deel van het vermogen dat belast wordt. In veel voorstellen ligt er een hoge drempel, en daaronder betaal je niets. Andere belastingen op de opbrengst zijn niet meegeteld. Rood is wat er van je vermogen zelf af gaat.';
  calc();};
$('bv').addEventListener('click',()=>kies(false));$('bm').addEventListener('click',()=>kies(true));
['rd','if','vt'].forEach(i=>$(i).addEventListener('input',calc));toneel(gl,bouwGlas);
}

/* netto bijdrage per vijfde van de gezinnen; cijfers uit tools/netto-bijdrage.mjs */
if($('tnetto')){
const netto={"werk":[12940,30891,48040,81464,136669],"bezit":[2590,6351,9710,13461,42420],"grens":[21798,28445,34836,42927],"grensJaar":2024,"inkomensbelasting":[1026,4402,8723,16356,37290],"bijdragen":[4569,10560,15995,26401,41374],"btw":[6713,8540,10292,12550,13556],"vermogen":[491,1221,1858,2540,7453],"venb":[427,952,1525,2607,9300],"venbBuitenland":41,"venbTotaal":21682,"uitkeringen":[15580,20749,22585,21085,24231],"zorg":[6147,7880,7817,7070,6899],"onderwijs":[8528,6640,5911,6023,4757],"anderNatura":[4586,5146,4555,3721,2753]};; // euro per gezin, 2022
const posten=[['inkomensbelasting','Inkomensbelasting','#ff8fa3','b'],['bijdragen','Sociale bijdragen','#e0607a','b'],['btw','Btw en accijnzen°','#ffc2cd','b'],['vermogen','Op bezit en erfenis°','#b8465e','b'],['venb','Vennootschapsbelasting°','#f7a072','b'],
  ['uitkeringen','Uitkeringen en pensioen','#c9a3d6','o'],['zorg','Zorg','#8f7aa8','o'],['onderwijs','Onderwijs','#e6d6ec','o'],['anderNatura','Andere diensten','#6f5a87','o']];
const namen=['laagste vijfde','tweede vijfde','middelste vijfde','vierde vijfde','hoogste vijfde'],kort=['Laagste','Tweede','Middelste','Vierde','Hoogste'];
const aan=Object.fromEntries(posten.map(p=>[p[0],true]));let kies=2,nw=840;
const sv=$('tnetto'),y0=118,k=.00125,som=(i,kant)=>posten.reduce((s,[n,,,z])=>s+(z===kant&&aan[n]?netto[n][i]:0),0);
posten.forEach(([n,t,c,z])=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed','true');b.innerHTML=`<i style="--c:${c}"></i>${t} <b id="np${n}"></b>`;
  b.addEventListener('click',()=>{aan[n]=!aan[n];b.setAttribute('aria-pressed',aan[n]);tekenNetto()});$(z==='b'?'nbetaalt':'nontvangt').append(b)});
const bouwNetto=smal=>{nw=smal?440:840;const H=smal?300:290,L=smal?0:76,b=smal?56:96,kol=(nw-L)/5,mid=i=>L+kol*(i+.5);sv.setAttribute('viewBox',`0 0 ${nw} ${H}`);
  sv.innerHTML=`<rect width="${nw}" height="${H}" fill="#33203b"/>`+reeks(5,i=>`<g class="kolom" data-vijfde="${i}" style="cursor:pointer"><rect x="${mid(i)-kol/2}" width="${kol}" height="${H}" fill="#fff" opacity="0" id="nk${i}"/>`+
    posten.map(([n])=>`<rect id="nr${i}${n}" x="${mid(i)-b/2}" width="${b}" fill="${posten.find(p=>p[0]===n)[2]}"/>`).join('')+
    tekst(mid(i),20,'nl'+i,'klein')+tekst(mid(i),smal?42:44,'nv'+i,'kop')+tekst(mid(i),H-14,'nn'+i)+`</g>`)+
    `<line x1="0" x2="${nw}" y1="${y0}" y2="${y0}" stroke="#f3e8f5" stroke-width="2" opacity=".6"/>${smal?'':`<text x="10" y="${y0-10}" class="klein" text-anchor="start">ontvangt</text><text x="10" y="${y0+24}" class="klein" text-anchor="start">betaalt</text>`}`;
  sv.querySelectorAll('.kolom').forEach(g=>g.addEventListener('click',()=>{kies=+g.dataset.vijfde;tekenNetto()}));tekenNetto();};
const tekenNetto=()=>{
  document.querySelectorAll('[data-vijfde]').forEach(x=>{if(x.tagName==='BUTTON')x.setAttribute('aria-pressed',+x.dataset.vijfde===kies)});
  if($('nk0'))for(let i=0;i<5;i++){let op=0,neer=0;
    posten.forEach(([n,,,z])=>{const r=$('nr'+i+n),h=aan[n]?netto[n][i]*k:0;if(z==='o'){op+=h;r.setAttribute('y',y0-op)}else{r.setAttribute('y',y0+neer);neer+=h}r.setAttribute('height',h)});
    const s=som(i,'b')-som(i,'o');$('nl'+i).textContent=s>=0?'draagt bij':'ontvangt';$('nv'+i).textContent=(nw<500?'':'€\u00a0')+nl(Math.abs(s));$('nv'+i).setAttribute('class','kop'+(s>=0?' goud':' rood'));
    $('nn'+i).textContent=kort[i];$('nk'+i).setAttribute('opacity',i===kies?.08:0);}
  const b=som(kies,'b'),o=som(kies,'o'),s=b-o;
  const g=netto.grens.map(x=>x/12);$('nw').textContent=eur(netto.werk[kies]);$('nz').textContent=eur(netto.bezit[kies]);
  $('ng').textContent=kies===0?'tot '+eur(g[0]):kies===4?'boven '+eur(g[3]):eur(g[kies-1])+' – '+eur(g[kies]);
  $('nb').textContent=eur(b);$('no').textContent=eur(o);$('nsn').textContent=s>=0?'Draagt netto bij':'Ontvangt netto';$('ns').textContent=eur(Math.abs(s));
  posten.forEach(([n])=>{$('np'+n).textContent=eur(netto[n][kies])});};
document.querySelectorAll('button[data-vijfde]').forEach(x=>x.addEventListener('click',()=>{kies=+x.dataset.vijfde;tekenNetto()}));
const waar=()=>{const v=+$('ni').value,eq=1+.5*($('nvolw').value-1)+.3*$('nkind').value;if(!v)return;
  const per=v*12/eq;kies=netto.grens.filter(x=>x<per).length;tekenNetto();
  $('nwaar').textContent=`Per volwassene-equivalent is dat ${eur(per/12)} per maand. Je gezin zit in het ${namen[kies]}, volgens de inkomens van ${netto.grensJaar}.`;};
['ni','nvolw','nkind'].forEach(i=>$(i).addEventListener('input',waar));
toneel(sv,bouwNetto);
}

/* vergrijzing */
if($('tplank')){
const eld={y25:[2025,28],y40:[2040,37],y70:[2070,43]};let yk='y25';
const pk=$('tplank');let pw=840;
const bouwPlank=smal=>{pw=smal?440:840;pk.setAttribute('viewBox',`0 60 ${pw} 270`);
  pk.innerHTML=`<rect width="${pw}" height="330" fill="#3c2547"/><rect y="292" width="${pw}" height="38" fill="#241529"/>
  ${reeks(31,i=>`<g class="drager" data-d="${i}">${mens('werk','<path class="arm" d="M-9 -20L-13 -52M9 -20L13 -52"/><path class="zweet" d="M13 -46q5 7 0 10q-5 -3 0 -10"/>')}</g>`)}
  <path id="plank" fill="none" stroke="#d9c7de" stroke-width="9" stroke-linecap="round"/>
  ${reeks(10,i=>`<g class="oudje" data-o="${i}">${mens('oud','<path class="haar" d="M-8.500 -38a8.500 8.500 0 0 1 17 0q-8 -5 -17 0z"/><path class="stok" d="M15 0v-22q0 -5 -5 -5"/>')}</g>`)}
  ${tekst(pw/2,100,'pkop','kop')}`;age();};
const toonPlank=nw=>{if(!$('plank'))return;const nauw=pw<500,last=Math.max(0,30-nw)/16,diep=last*(nauw?13:24),b=pw-(nauw?30:90),l=(pw-b)/2,top=287-53*(nauw?.86:1.2)+last*6;
  const y=x=>top+diep*(1-((x-pw/2)/(b/2))**2);$('plank').style.d=`path("M${l} ${top}Q${pw/2} ${top+2*diep} ${l+b} ${top}")`;$('plank').setAttribute('d',`M${l} ${top}Q${pw/2} ${top+2*diep} ${l+b} ${top}`);
  pk.querySelectorAll('.oudje').forEach((g,i)=>{const x=l+b*(i+.5)/10;g.style.transform=`translate(${x}px,${y(x)-5}px) scale(${nauw?.9:1.15})`});
  pk.querySelectorAll('.drager').forEach((g,i)=>{const x=l+b*(Math.min(i,nw-1)+.5)/nw,ruimte=292-y(x)-5;g.style.transform=`translate(${x}px,292px) scale(${ruimte/53})`;g.style.opacity=i<nw?1:0});
  pk.classList.toggle('zwaar',nw<21);$('pkop').textContent=`${nw} werkenden dragen 10 gepensioneerden`;};
const age=()=>{const [yr,e]=eld[yk],r=+$('wr').value,w=r/e,w80=80/e;
  $('wrv').textContent=pct(r);$('wpo').textContent=nl(w,1);
  const nw=Math.round(10*w);
  toonPlank(nw);
  $('wpt').textContent=`${yr}: ${e} 67-plussers per 100 mensen op arbeidsleeftijd. Per 10 gepensioneerden (roze) zijn er ${nw} werkenden (paars).`+(r<80?` Met 80% aan het werk zouden het er ${nl(w80,1)} per 67-plusser zijn.`:'');
  Object.keys(eld).forEach(k=>$(k).setAttribute('aria-pressed',k===yk));};
Object.keys(eld).forEach(k=>$(k).addEventListener('click',()=>{yk=k;age()}));
$('wr').addEventListener('input',age);toneel(pk,bouwPlank);
}

/* wie moet besparen */
if($('tlucht')){
const fb=[['Stroom',15000,50],['Cement',30000,130],['Luchtvaart',45000,400]],mln=x=>'\u20ac '+(x/1e6).toLocaleString('nl-BE',{maximumFractionDigits:1})+(x?' mln':'');
const yr={yk1:['Iedereen max. 15.000 ton',e=>Math.max(0,e-15000)],yk2:['Iedereen de helft',e=>e/2],yk3:['Iedereen 15.000 ton minder',e=>Math.min(e,15000)],yk4:['Overheid kiest stroom en luchtvaart',(e,c)=>c===50?e:c===400?30000:0]};
let ym='yk2';
const lu=$('tlucht');
const pluim=(n,dx,dy,r)=>reeks(n,i=>`<g class="stuk pluim"><circle class="puf" cx="${i*dx}" cy="${i*dy}" r="${r+i*3}" style="animation-delay:${-i*.8}s"/></g>`);
const bouwLucht=smal=>{const W=smal?440:840,H=smal?300:350,k=smal?.62:1,g=smal?215:262,cx=i=>W/6*(1+2*i);
  const molen=(x,h,s)=>`<g transform="translate(${x} 0) scale(${s})"><path d="M-2.500 0L-1.500 ${-h}h3L2.500 0z" fill="#f3e8f5"/><g transform="translate(0 ${-h})"><g class="wiek" fill="#f3e8f5">${reeks(3,i=>`<path d="M0 0q7 -20 0 -44q-5 20 0 44" transform="rotate(${120*i})"/>`)}</g></g></g>`;
  lu.setAttribute('viewBox',`0 0 ${W} ${H}`);
  lu.innerHTML=`<defs><linearGradient id="lhel" x2="0" y2="1"><stop stop-color="#4b3a72"/><stop offset="1" stop-color="#d98aa6"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#lhel)"/>
  <circle cx="${W*.5}" cy="${smal?60:70}" r="${smal?22:30}" fill="#ffd98a"/><rect id="lsmog" width="${W}" height="${H}" fill="#2a1c26"/>
  <path d="M0 ${g}h${W}V${H}H0z" fill="#1a0f1f"/>
  <g data-s="0" transform="translate(${cx(0)} ${g}) scale(${k})"><g class="oud"><path d="M-80 0q16 -50 6 -100h48q-10 50 6 100zM0 0q16 -40 6 -78h42q-10 38 6 78z" fill="#d9c7de"/><g transform="translate(-48 -116)">${pluim(5,16,-17,15)}</g></g><g class="nieuw">${molen(-60,118,1)}${molen(0,150,1)}${molen(62,104,1)}</g></g>
  <g data-s="1" transform="translate(${cx(1)} ${g}) scale(${k})"><path d="M-90 0v-46h60v46zM-24 0v-104h44v104zM24 0v-70h60v70z" fill="#f3e8f5"/><path d="M-24 -104l22 -18l22 18z" fill="#ff8fa3"/><path d="M52 -70v-54h18v54z" fill="#d9c7de"/><path d="M-30 -30L-24 -80" stroke="#d9c7de" stroke-width="8"/><g transform="translate(62 -140)">${pluim(5,8,-17,14)}</g></g>
  <g data-s="2" transform="translate(${cx(2)} ${g-(smal?95:150)}) scale(${k})"><g class="dein"><g transform="translate(-86 6)">${pluim(5,-15,3,9)}</g><path d="M-70 -8Q-20 -16 44 -14Q78 -10 84 2Q70 12 30 12H-50Q-72 8 -78 -34H-62L-46 -10z" fill="#f3e8f5"/><path d="M-6 4L-34 42H-18L30 4z" fill="#ff8fa3"/>${reeks(6,i=>`<circle cx="${-28+i*15}" cy="-4" r="3" fill="#5b3f66"/>`)}</g></g>
  ${reeks(3,i=>tekst(cx(i),g+(smal?26:30),'ln'+i,'kop')+tekst(cx(i),g+(smal?48:54),'lk'+i)+tekst(cx(i),g+(smal?70:77),'lu'+i))}`;ydraw();};
const toonLucht=(cuts,left)=>{if(!$('lsmog'))return;$('lsmog').style.opacity=left/90000*.82;
  fb.forEach(([n,e,c],i)=>{const g=lu.querySelector(`[data-s="${i}"]`),rest=e-cuts[i];eerste(g,'.pluim',Math.ceil(rest/9000));g.classList.toggle('schoon',!rest);
    $('ln'+i).textContent=n;$('lk'+i).textContent=`€ ${c} per ton`;$('lu'+i).textContent=rest?`nog ${nl(rest)} ton`:'geen uitstoot';$('lu'+i).setAttribute('class',rest<e?'goud':'');});};
const yrun=(k,p)=>{const f=k==='ykp'?((e,c)=>c<p?e:0):yr[k][1];const cuts=fb.map(([n,e,c])=>f(e,c));
  const cost=fb.reduce((t,[n,e,c],i)=>t+cuts[i]*c,0),left=fb.reduce((t,[n,e],i)=>t+e-cuts[i],0),rev=k==='ykp'?left*p:0;return{cuts,cost,left,rev};};
const ydraw=()=>{const p=+$('yp').value,r=yrun(ym,p);
  $('ypv').textContent='\u20ac '+nl(p);
  toonLucht(r.cuts,r.left);
  $('yo1').textContent=nl(r.left);$('yo1').style.color=r.left<=45000?'var(--ink)':'var(--rose)';
  $('yo2').textContent=mln(r.cost);$('yo3').textContent=mln(r.rev);
  $('yot').textContent=ym==='yk4'?`Het doel is gehaald, maar de overheid koos de verkeerde sector: de luchtvaart, waar minder uitstoten het duurst is, in plaats van cement. Dat kost ${mln(r.cost)}. De overheid kent de kost van elk bedrijf niet, en zo'n verkeerde keuze is snel gemaakt.`:ym!=='ykp'?`Het doel is gehaald, maar dat kost ${mln(r.cost)}. Vergelijk dat met de andere manieren.`:r.left>45000?`Bij \u20ac ${nl(p)} is de prijs te laag: het doel van 45.000 ton wordt niet gehaald.`:r.left<45000?`Bij \u20ac ${nl(p)} schakelt ook de luchtvaart om, waar het erg duur is. Dat is meer dan nodig voor dit doel.`:'Stroom en cement schakelen vanzelf om, de luchtvaart betaalt. De opbrengst is geen verlies: de overheid kan ze teruggeven of andere belastingen verlagen.';
  const rows=[...Object.entries(yr).map(([k,[t]])=>[t,yrun(k,0).cost,k]),['Een prijs van \u20ac 200',yrun('ykp',200).cost,'ykp']];
  $('ycmp').innerHTML=rows.map(([t,c,k])=>`<div class="hb${k===ym?' be':''}"><span>${t}</span><div class="t"><i style="width:${100*c/Math.max(...rows.map(x=>x[1]))}%"></i></div><b>${mln(c)}</b></div>`).join('');
  ['yk1','yk2','yk3','yk4','ykp'].forEach(k=>$(k).setAttribute('aria-pressed',k===ym));};
['yk1','yk2','yk3','yk4','ykp'].forEach(k=>$(k).addEventListener('click',()=>{ym=k;ydraw()}));
$('yp').addEventListener('input',()=>{ym='ykp';ydraw()});toneel(lu,bouwLucht);
}

/* schuld */
if($('sch')){
const sch=$('sch'),sb=$('tsneeuw');let reeksSchuld=[108],sw=840,rolt=0;
const straal=d=>(sw<500?25:38)*Math.sqrt(Math.max(d,0)/108),helling=x=>sw<500?150+x*.32:120+x*.2;
const bol=i=>{const j=Math.min(14,Math.floor(i)),a=reeksSchuld,d=a[j]+(a[j+1]-a[j])*(i-j),r=straal(d),x=(sw<500?48:80)+i/15*(sw<500?322:650);return{d,r,x,y:helling(x)-r*(sw<500?1.05:1.02)}};
const bouwSneeuw=smal=>{sw=smal?440:840;const H=smal?340:350;sb.setAttribute('viewBox',`0 0 ${sw} ${H}`);
  const den=(x,s)=>`<g transform="translate(${x} ${helling(x)+4}) scale(${s})"><path d="M-3 0v-10h6v10z" fill="#5b3f66"/><path d="M-18 -8L0 -36L18 -8zM-14 -26L0 -52L14 -26z" fill="#6f9c86"/></g>`;
  sb.innerHTML=`<defs><linearGradient id="snacht" x2="0" y2="1"><stop stop-color="#241529"/><stop offset="1" stop-color="#7a4a72"/></linearGradient></defs><rect width="${sw}" height="${H}" fill="url(#snacht)"/>
  <circle id="szon" cx="${sw-60}" cy="56" r="28" fill="#ffd98a"/>${reeks(smal?14:26,i=>`<circle class="vlok" cx="${(i*97)%sw}" cy="${(i*53)%150}" r="${2+i%3*.7}" style="animation-delay:${-i*.9}s"/>`)}
  <path d="M0 ${H*.62}L${sw*.2} ${H*.3}L${sw*.38} ${H*.6}L${sw*.6} ${H*.36}L${sw} ${H*.8}V${H}H0z" fill="#4a3553"/>
  <path d="M0 ${helling(0)}L${sw} ${helling(sw)}V${H}H0z" fill="#f3e8f5"/>${den(smal?22:36,.8)}${den(smal?424:812,smal?.8:1.1)}
  ${[0,5,10].map(i=>`<circle class="spoor" id="ss${i}"/>`).join('')}${[0,5,10,15].map(i=>tekst(bol(i).x,helling(bol(i).x)+(smal?28:32),'sj'+i,'donkertekst')+tekst(bol(i).x,helling(bol(i).x)+(smal?48:53),'sv'+i,'donkertekst')).join('')}
  <g id="sbal"><circle r="100" fill="#fff"/><path d="M-60 -50q30 -30 60 -26M20 60q40 -8 52 -46M-70 20q8 30 34 46M-8 -8q18 -12 34 6" fill="none" stroke="#b39cca" stroke-width="9" stroke-linecap="round"/></g>${tekst(0,0,'sbt','kop')}`;sdraw();};
const zetBal=i=>{const {d,r,x,y}=bol(i);$('sbal').setAttribute('transform',`translate(${x} ${y}) rotate(${i*62}) scale(${r/100})`);$('sbt').setAttribute('x',Math.min(sw-70,Math.max(70,x)));$('sbt').setAttribute('y',y-r-12);$('sbt').textContent=`${2025+Math.floor(i)}: ${nl(d)}%`;};
const toonSneeuw=a=>{reeksSchuld=a;rolt++;if(!$('sbal'))return;[0,5,10,15].forEach(i=>{const {d,r,x,y}=bol(i);$('sj'+i).textContent=2025+i;$('sv'+i).textContent=nl(d)+'%';if(i<15){const c=$('ss'+i);c.setAttribute('cx',x);c.setAttribute('cy',y);c.setAttribute('r',r)}});
  $('szon').style.opacity=a[15]<108?1:0;sb.classList.toggle('dooi',a[15]<108);zetBal(15);};
$('sroll').addEventListener('click',()=>{const b=++rolt,t0=performance.now();const stap=t=>{if(b!==rolt)return;const u=Math.min(1,Math.max(0,(t-t0)/4200));zetBal(15*u*u*(1.6-.6*u));if(u<1)requestAnimationFrame(stap)};requestAnimationFrame(stap)});
const sdraw=()=>{const p=+$('sp').value,r=+$('sr2').value,g=+$('sg').value;
  let d=108;const a=[108];for(let y=2026;y<=2040;y++){d=d*(1+r/100)/(1+g/100)+p;a.push(d)}
  document.querySelectorAll('[data-schuld]').forEach(k=>k.setAttribute('aria-pressed',k.dataset.schuld===[p,r,g].join()));
  $('spv').textContent=pct(p);$('sr2v').textContent=pct(r);$('sgv').textContent=pct(g);
  const W=sch.clientWidth||500,H=280,L=46,R=12,T=12,B=26,top=Math.max(140,Math.ceil(Math.max(...a)/20)*20),bot=Math.min(0,Math.floor(Math.min(...a)/20)*20);
  const X=i=>L+i/15*(W-L-R),Y=v=>T+(top-v)/(top-bot)*(H-T-B);
  let g2='';for(let v=bot;v<=top;v+=top-bot>200?50:20)g2+=`<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L-6}" y="${Y(v)+4}" text-anchor="end">${v}%</text>`;
  [0,5,10,15].forEach(i=>g2+=`<text x="${X(i)}" y="${H-6}" text-anchor="${i?i===15?'end':'middle':'start'}">${2025+i}</text>`);
  g2+=`<line x1="${L}" x2="${W-R}" y1="${Y(60)}" y2="${Y(60)}" stroke="var(--dusk)" stroke-dasharray="5 4"/><text x="${W-R}" y="${Y(60)-6}" text-anchor="end">Europese norm 60%</text>`;
  g2+=`<polyline fill="none" stroke="var(--rose)" stroke-width="3" points="${a.map((v,i)=>X(i)+','+Y(v)).join(' ')}"/><circle cx="${X(15)}" cy="${Y(a[15])}" r="5" fill="var(--rose)"/>`;
  sch.innerHTML=g2;toonSneeuw(a);
  const last=a[15];$('so1').textContent=nl(last)+'%';$('so2').textContent=nl(r*last/100,1)+'% bbp';
  const up=last>108,to=`${nl(last)}% in 2040`;$('sot').textContent=r===g?(up?`De rente en de groei zijn even hoog, dus elk primair tekort komt er gewoon bij. De schuld stijgt tot ${to}.`:last<108?`De rente en de groei zijn even hoog, en het overschot doet de schuld dalen tot ${to}.`:'De rente en de groei zijn even hoog en er is geen primair tekort. De schuld blijft dus gelijk.'):r>g?(up?`Dit is het sneeuwbaleffect: de rente ligt hoger dan de groei, dus de schuld groeit zelfs zonder primair tekort. Ze loopt op tot ${to}.`:`De rente ligt hoger dan de groei, maar het overschot is groot genoeg: de schuld daalt tot ${to}.`):(up?`Dit is nog geen sneeuwbaleffect, want de groei ligt hoger dan de rente. De schuld stijgt door het primair tekort, tot ${to}.`:`De groei ligt hoger dan de rente en het primair tekort is beperkt. De schuld daalt tot ${to}.`);};
toneel(sb,bouwSneeuw);const roSch=new ResizeObserver(sdraw);roSch.observe(sch);
['sp','sr2','sg'].forEach(i=>$(i).addEventListener('input',sdraw));
document.querySelectorAll('[data-schuld]').forEach(k=>k.addEventListener('click',()=>{k.dataset.schuld.split(',').forEach((w,i)=>$(['sp','sr2','sg'][i]).value=w);sdraw();if(!matchMedia('(prefers-reduced-motion:reduce)').matches)$('sroll').click()}));
}

/* vrije markt: hoeveel operatoren telt het land? (Cournot: kost € 6 per abonnement per maand, niemand betaalt meer dan € 50) */
if($('mprijs')){
let samen=false,vals=false;
const pl=$('tplein'),kl=['#ff8fa3','#8f7aa8','#7fb592','#ffd98a','#e0506f'];
const bouwPlein=smal=>{const W=smal?440:840,H=smal?430:330,per=smal?5:10,b=smal?84:80,x0=smal?52:60,yy=smal?[180,290]:[205,205];
  pl.setAttribute('viewBox',`0 0 ${W} ${H}`);
  pl.innerHTML=`<rect width="${W}" height="${H}" fill="#4a2f58"/><path d="M0 ${yy[0]-40}Q${W*.25} ${yy[0]-110} ${W*.5} ${yy[0]-50}T${W} ${yy[0]-60}V${H}H0z" fill="#3c2547"/><rect y="${yy[0]}" width="${W}" height="${H}" fill="#241529"/>
  <g transform="translate(${W/2} 46)"><path d="M-70 -34h140v58h-140z" fill="#1a0f1f" stroke="#ff8fa3" stroke-width="2"/>${tekst(0,6,'bprijs','groot')}${tekst(0,18,'bwat','mini')}</g>
  ${reeks(10,i=>zet(x0+i%per*b,yy[Math.floor(i/per)],`<path d="M-30 0v-66h60v66z" class="leegpand"/><g class="stuk pand"><path d="M-32 0v-68h64v68z" fill="#f3e8f5"/><path d="M-37 -68L-26 -92h52l11 24z" fill="#5b3f66"/><path d="M-25 -5v-37h31v37z" fill="#ffd98a"/><rect x="-16" y="-38" width="13" height="23" rx="2.5" fill="#5b3f66"/><rect x="-14" y="-35" width="9" height="15" fill="#8fd3ff"/><path class="mast" d="M17 -92v-13M10 -110q7 -7 14 0M6 -115q11 -11 22 0"/><path d="M11 0v-42h15v42z" fill="#5b3f66"/>${reeks(4,j=>`<path d="M${-34+j*17} -58h17v9a8.500 8.500 0 0 1 -17 0z" fill="${j%2?'#fff':kl[i%5]}"/>`)}<path class="luik" d="M-26 -47h33v25h-33zM-26 -41h33M-26 -35h33M-26 -29h33"/></g>`))}
  ${reeks(10,i=>i%per?`<path class="touw" data-t="${i}" d="M${x0+(i%per-1)*b} ${yy[Math.floor(i/per)]-92}q${b/2} 24 ${b} 0"/>`:'')}
  ${reeks(12,i=>zet((smal?28:70)+i*(smal?35:63.5),H-58,`<g class="koper">${mens('','<rect class="gsm" x="11" y="-30" width="10" height="17" rx="2.5"/>')}</g>`))}
  ${tekst(W/2,H-24,'bkoop')}`;teken();};
const prijs=(n,af)=>af?28:(50+6*n)/(n+1);
// wie vals speelt, kiest zijn beste antwoord op de anderen, die elk hun deel van de 500 klanten van het kartel houden
const teken=()=>{const n=+$('mn').value,rest=500*(n-1)/n,qv=500-rest/2,p=vals?50-.044*(rest+qv):prijs(n,samen),q=1000*(50-p)/44,e=x=>'€ '+nl(x,2);
  $('mnv').textContent=n;$('mprijs').textContent=e(p);$('mq').textContent=nl(Math.round(q));$('mw').textContent=eur(Math.round((vals?500/n:q/n)*(p-6)/10)*10);
  $('mwn').textContent=vals?'Winst per maand van elke andere operator':'Winst per maand, per operator';$('mvr').hidden=!vals;$('mv').textContent=eur(Math.round(qv*(p-6)/10)*10);
  $('mt').textContent=n===1?'Eén operator heeft een monopolie. Hij vraagt veel, want klanten kunnen nergens anders heen. Zo was het in België tot de jaren negentig.'
    :vals?'Eén operator verkoopt stiekem goedkoper dan afgesproken. Hij wint klanten en verdient het meest, en de anderen verdienen minder dan met de afspraak. Als zij ook goedkoper worden, dan is het kartel voorbij.'
    :samen?`${n} operatoren, maar toch de prijs van een monopolie. De klant heeft op papier keuze, in de praktijk niet. Dat is een kartel, en dat is verboden.`
    :n===2?'Met een tweede operator zakt de prijs al flink.'
    :n===3?'Drie operatoren: zo zag de Belgische markt er tot eind 2024 uit. Kleine abonnementen waren hier duurder dan in de buurlanden.'
    :n===4?'Een vierde operator drukt de prijs nog wat verder. In België kwam Digi er eind 2024 bij, en de anderen verlaagden de prijzen van hun goedkope merken.'
    :'Wie te veel vraagt, verliest klanten aan de concurrenten. De prijs zakt richting de kost van € 6.';

  if($('bprijs')){$('bprijs').textContent=e(p);$('bwat').textContent='per maand';eerste(pl,'.pand',n);pl.querySelectorAll('.touw').forEach(x=>x.classList.toggle('vast',+x.dataset.t<n));const m=Math.round(12*q/1000);pl.querySelectorAll('.koper .mens').forEach((x,i)=>x.classList.toggle('mis',i>=m));
    pl.classList.toggle('kartel',samen&&n>1);$('bkoop').textContent=`${m} van de 12 klanten nemen het abonnement`;}
  $('mk1').setAttribute('aria-pressed',!samen&&!vals);$('mk2').setAttribute('aria-pressed',samen);$('mk3').setAttribute('aria-pressed',vals);};
$('mk1').addEventListener('click',()=>{samen=vals=false;teken()});
$('mk2').addEventListener('click',()=>{samen=true;vals=false;if($('mn').value==='1')$('mn').value=3;teken()});
$('mk3').addEventListener('click',()=>{vals=true;samen=false;if($('mn').value==='1')$('mn').value=3;teken()});
$('mn').addEventListener('input',()=>{if($('mn').value==='1')samen=vals=false;teken()});toneel(pl,bouwPlein);
}

/* groei: klein verschil, groot gevolg */
if($('guit')){
const st=$('tstad'),gew=[.55,.95,.7,1.35,1.05,1.5,.8,.6],volg=gew.flatMap((g,k)=>Array.from({length:16},(_,v)=>[k,v,(v+.6)/g])).sort((a,b)=>a[2]-b[2]).slice(0,73);let speelt=0;
const bouwStad=smal=>{const W=smal?440:840,b=smal?24:40,h=smal?14:15;st.setAttribute('viewBox',`0 0 ${W} 370`);
  const stad=(k,x0,kleur)=>`<g data-stad="${k}">${volg.map(([c,v])=>zet(x0+c*(b+1),292-v*h,`<g class="stuk"><rect width="${b-1}" height="${h-.5}" y="${-h}" fill="${kleur[c%2]}"/>${reeks(smal?2:3,i=>`<rect x="${(smal?4:6)+i*(smal?10:11)}" y="${-h+4}" width="6" height="${h-7}" fill="${(c*7+v*3+i*5)%4?'#ffd98a':'#5b3f66'}"/>`)}</g>`)).join('')}</g>`;
  st.innerHTML=`<rect width="${W}" height="370" fill="#33203b"/>${reeks(24,i=>`<circle cx="${(i*137)%W}" cy="${(i*41)%170}" r="1.500" fill="#d9c7de" opacity=".7"/>`)}<path d="M0 270Q${W*.25} 215 ${W*.5} 262T${W} 250V370H0z" fill="#4a3553"/><rect y="292" width="${W}" height="78" fill="#1a0f1f"/>
  ${stad(1,smal?11:46,['#8f7aa8','#a48fbd'])}${stad(2,smal?229:466,['#ff8fa3','#e06d84'])}
  ${[1,2].map(k=>tekst(W/4*(2*k-1),320,'sk'+k)+tekst(W/4*(2*k-1),352,'sw'+k,'groot')).join('')}`;teken();};
const teken=()=>{const j=+$('gj').value,na=x=>100*(1+x/100)**j,voor=100*(na(2)/na(1)-1);
  if($('sk1'))[1,2].forEach(k=>{eerste(st,`[data-stad="${k}"] .stuk`,Math.round(na(k)/10));$('sk'+k).textContent=k+'% per jaar';$('sw'+k).textContent=eur(na(k))});
  $('gjv').textContent=j+' jaar';$('guit').textContent='+'+nl(voor)+'%';
  $('gt').textContent=`Na ${j} jaar is een land dat 2% per jaar groeit ${nl(voor)}% rijker dan een land dat 1% groeit, ook al begonnen ze gelijk.`;
  $('gcmp').innerHTML=[0,1,2,3].map(x=>`<div class="hb${x===2?' be':''}"><span>${x?x+'% per jaar':'Zonder groei'}</span><div class="t"><i style="width:${100*na(x)/na(3)}%"></i></div><b>${eur(na(x))}</b></div>`).join('');};
$('gj').addEventListener('input',()=>{speelt++;teken()});
$('gspeel').addEventListener('click',()=>{const b=++speelt;let j=10;const stap=()=>{if(b!==speelt)return;$('gj').value=j;teken();j+=5;if(j<=100)setTimeout(stap,220)};stap()});
toneel(st,bouwStad);
}
/* wachtlijst: waar komt het geld vandaan? Bedragen in miljoen euro per jaar. */
if($('twacht')){
const wl=$('twacht'),WACHT=17889,BUDGET=.030212,N=30,KL=['#ffd98a','#8fc7e8','#7fb592','#b9a0d6','#ff8fa3','#e0a066','#4fc4b5','#f3e8f5'],velden=['kd','kl','kv','kt','kk','kb','ki','kr'];let gehaald=false,rijk=true;
const bouwRij=smal=>{const b=smal?440:840,k=smal?10:15,rijen=N/k,h=smal?300:236;wl.setAttribute('viewBox',`0 0 ${b} ${h}`);
  wl.innerHTML=`<rect width="${b}" height="${h}" fill="#3c2547"/>${reeks(rijen,r=>`<rect y="${120+r*76}" width="${b}" height="6" fill="#241529"/>`)}
  ${reeks(N,i=>zet(b/k*(i%k+.5),120+Math.floor(i/k)*76,`<g transform="scale(1.15)"><g class="juich" style="animation-delay:${i%k*45}ms">${mens('mis')}</g></g>`))}<g id="kfeest"></g>${tekst(b/2,38,'kkop','kop')}`;gehaald=false;kies();};
/* doel gehaald: confetti in de kleuren van wie betaalt */
const feest=geld=>{const [,,b,h]=wl.getAttribute('viewBox').split(' ').map(Number),mee=KL.filter((_,i)=>geld[i]>0);
  $('kfeest').innerHTML=reeks(70,i=>`<rect class="snipper" x="${(i*137.5)%b}" y="-14" width="${6+i%3*2}" height="11" rx="1" fill="${mee[i%mee.length]}" style="--val:${h+30}px;--zij:${(i*53)%90-45}px;--draai:${360+(i*97)%540}deg;animation-delay:${(i*61)%900}ms;animation-duration:${1700+(i*83)%1100}ms"/>`);};
const kies=()=>{const [d,l,v,t,k2,b,n,r]=velden.map(i=>+$(i).value);
  const geld=[82.749*2/3*(1-.02*d)*d,10*l,.794*v,250*2/3*((1+t/100)**.53-1),40*k2,9*b,2.16*n,2.964*r],som=geld.reduce((a,x)=>a+x,0),hulp=Math.min(WACHT,som/BUDGET),rond=x=>Math.round(x/100)*100;
  const klaar=hulp>=WACHT;
  $('kdv').textContent=d?`+ € ${d}`:'niet';$('klv').textContent=l?l+'%':'niet';$('kvv').textContent=v?v===100?'alles':v+'%':'niet';$('ktv').textContent=t?`+ ${t}%`:'niet';
  [['kk',k2],['kb',b],['ki',n],['kr',r]].forEach(([i,w])=>$(i+'v').textContent=w?w===100?'alles':w+'%':'niet');
  $('kg').textContent=`€ ${nl(Math.round(som/10)*10)} mln`;$('kh').textContent=klaar?'iedereen':nl(rond(hulp));$('kw').textContent=klaar?'0':nl(rond(WACHT-hulp));
  const weg=100*(1-(1+t/100)**-.47);
  const wie=[d&&`Een cheque kost dan € ${12+d} of meer. Een gezin met 3 uur poetshulp per week betaalt ongeveer € ${nl(150*d)} per jaar meer. ${nl(2*d)}% van die cheques valt weg, en een deel van de poetshulpen verliest werk.`,
    l&&`Het personeel van De Lijn moet hetzelfde doen met ${l}% minder geld. Lukt dat niet, dan rijden er minder bussen.`,
    v&&(v===100?'Alle verenigingen voor volwassenen verliezen hun steun, ook wie goed werk levert.':`Verenigingen voor volwassenen krijgen samen € ${nl(Math.round(.794*v))} miljoen minder.`),
    t&&`Een ticket van € 3 kost € ${nl(3*(1+t/100),2)}. Ongeveer ${nl(weg)}% van de reizigers die meer betalen, haakt af, en een deel neemt de auto.`,
    k2&&(rijk?`Een op de vier gezinnen krijgt ongeveer € ${nl(92*k2)} per kind per jaar minder. De andere behouden alles.`:`Elk gezin krijgt ongeveer € ${nl(23*k2)} per kind per jaar minder, ook wie weinig verdient.`),
    b&&`Wie voor 2020 een woning kocht met een lening, verliest ${b===100?'zijn hele belastingvoordeel':b+'% van zijn belastingvoordeel'}. Dat was in 2023 gemiddeld € 1.700 per jaar. De overheid breekt dan een belofte.`,
    n&&`Fabrieken die veel stroom verbruiken, krijgen € ${nl(2.16*n)} miljoen minder. Sommige kunnen naar het buitenland vertrekken. Dit geld was bedoeld voor klimaat en industrie.`,
    r&&`De VRT krijgt € ${nl(2.964*r)} miljoen minder. Een deel kan ze opvangen door efficiënter te werken of met meer reclame, maar er verdwijnen wellicht ook programma's en jobs.`];
  $('kkrijk').setAttribute('aria-pressed',rijk);$('kkalle').setAttribute('aria-pressed',!rijk);
  $('kwie').innerHTML=wie.map((x,i)=>x?`<li><i style="display:inline-block;width:11px;height:11px;border-radius:2px;margin-right:8px;background:${KL[i]}"></i>${x}</li>`:'').join('')||'<li>Niemand betaalt meer. De mensen op de wachtlijst betalen de prijs: ze blijven wachten.</li>';
  const op=Math.round(hulp/WACHT*N);wl.querySelectorAll('.mens').forEach((m,i)=>{const aan=i<op;m.classList.toggle('mis',!aan);let c=0,g=(i+.5)*som/Math.max(1,op);while(c<KL.length-1&&g>geld[c]){g-=geld[c];c++}m.style.fill=aan?KL[c]:''});
  if($('kkop'))$('kkop').textContent=klaar?'Doel gehaald! Iedereen krijgt een budget':hulp?`${nl(100*hulp/WACHT)}% van de wachtlijst geholpen`:'Iedereen wacht';
  if($('kfeest')&&klaar!==gehaald){gehaald=klaar;wl.classList.toggle('gehaald',klaar);if(klaar)feest(geld);else $('kfeest').innerHTML=''}
  document.querySelectorAll('[data-kies]').forEach(k=>k.setAttribute('aria-pressed',k.dataset.kies===[d,l,v,t,k2,b,n,r].join()));};
velden.forEach(i=>$(i).addEventListener('input',kies));
[['kkrijk',true],['kkalle',false]].forEach(([i,w])=>$(i).addEventListener('click',()=>{rijk=w;kies()}));
document.querySelectorAll('[data-kies]').forEach(k=>k.addEventListener('click',()=>{k.dataset.kies.split(',').forEach((w,i)=>$(velden[i]).value=w);kies()}));
/* de uitleg staat onder het vraagteken, of erboven als er onderaan geen plaats is */
document.querySelectorAll('.watis').forEach(k=>{const u=$(k.getAttribute('popovertarget'));u.addEventListener('toggle',e=>{if(e.newState!=='open')return;
  const r=k.getBoundingClientRect(),b=u.offsetWidth,h=u.offsetHeight,breed=document.documentElement.clientWidth,onder=r.bottom+10+h<innerHeight||r.top-10-h<0;
  u.style.left=scrollX+Math.max(16,Math.min(breed-b-16,r.right-b))+'px';u.style.top=scrollY+(onder?r.bottom+10:r.top-10-h)+'px'})});
toneel(wl,bouwRij);
}
}
