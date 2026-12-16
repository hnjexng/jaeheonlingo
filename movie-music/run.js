/* 정답 러너: 문제를 읽고 정답이 적힌 스크린으로 갈아타는 3차선 게임 */
window.makeRunner=({pool,onEnd,onWrong,onRight,esc,best,RM})=>{
const $=(s,r=document)=>r.querySelector(s);
const doll=new Image();doll.src='doll.webp';
const LV=[['Andante',8.6,'#5b1023','#22131b'],['Moderato',7.6,'#6a1a12','#241512'],['Allegro',6.6,'#4a1140','#1f1220'],['Vivace',5.7,'#12304a','#101820'],['Presto',4.9,'#1b1b1f','#0d0c0e']];
let el,cv,cx,W=0,H=0,ro=null,on=false;
let G=null,mute=false;try{mute=localStorage.getItem('yeot-mute')==='1'}catch(e){}

/* ---- 소리: 오펜바흐 캉캉(1858) 8비트 ---- */
let AC=null,bus,sfxBus,timer=0,nextT=0,step=0;
const CAN=[62,0,0,0, 64,67,66,64, 69,0,69,0, 69,71,66,67, 64,0,64,0, 64,67,66,64, 74,74,73,71, 69,67,66,64];
const BASS=[38,45,45,40,45,45,38,45];
const hz=n=>440*2**((n-69)/12);
function audio(){try{if(!AC){AC=new(window.AudioContext||window.webkitAudioContext)();bus=AC.createGain();sfxBus=AC.createGain();bus.connect(AC.destination);sfxBus.connect(AC.destination);vol()}if(AC.state==='suspended')AC.resume()}catch(e){AC=null}}
const vol=()=>{if(AC){bus.gain.value=mute?0:.045;sfxBus.gain.value=mute?0:.16}};
function note(f,d,type,v,at=0,out,f2){if(!AC)return;const t=AC.currentTime+at,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(out||sfxBus);o.start(t);o.stop(t+d+.02)}
const FX={ok(){[76,81,88].forEach((n,i)=>note(hz(n),.14,'square',.5,i*.07))},bad(){note(260,.4,'sawtooth',.7,0,null,60)},move(){note(480,.06,'triangle',.45,0,null,760)},pick(){note(hz(93),.07,'square',.3)},tick(){note(hz(81),.08,'square',.4)},go(){note(hz(93),.25,'square',.5)},end(){[74,69,66,62].forEach((n,i)=>note(hz(n),.22,'triangle',.7,i*.15))}};
function music(){if(!AC||!G||G.state!=='run')return;const s=60/(128+G.lv*14)/2;while(nextT<AC.currentTime+.18){const i=step%32,at=Math.max(0,nextT-AC.currentTime);if(CAN[i])note(hz(CAN[i]+12),s*.9,'square',.5,at,bus);if(i%2===0)note(hz(BASS[(i/4)|0]+(i%4?12:0)),s*1.2,'triangle',1,at,bus);nextT+=s;step++}}
function play(){if(!AC)return;nextT=AC.currentTime+.06;clearInterval(timer);timer=setInterval(music,30)}
const stop=()=>clearInterval(timer);

/* ---- 화면 ---- */
const FAR=7,F=1.5;
const hy=()=>H*.3,py=()=>H*.83;
const sc=d=>F/(F+Math.max(d,-F*.8));
const yAt=d=>hy()+(py()-hy())*sc(d);
const half=()=>Math.min(W*.47,300);
const xAt=(l,d)=>W/2+(l-1)*half()*.667*sc(d);

function mount(){
  el=document.createElement('div');el.id='game';el.innerHTML=`<canvas></canvas>
  <div class="gtop"><div class="ghud"><span id="gh" aria-label="하트"></span><span id="gs">0</span><button type="button" id="gm" aria-label="소리 켜고 끄기"></button><button type="button" id="gp" aria-label="일시정지"><svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg></button></div><p id="gq" aria-live="polite"></p></div>
  <div id="gf"></div><div id="gc"></div>
  <div class="gpads"><i id="gi"></i>${[0,1,2].map(i=>`<button type="button" data-l="${i}"></button>`).join('')}</div>
  <div class="gsheet" hidden></div>`;
  document.body.append(el);document.documentElement.classList.add('playing');
  cv=$('canvas',el);cx=cv.getContext('2d');
  ro=new ResizeObserver(()=>{const r=el.getBoundingClientRect(),p=Math.min(2,devicePixelRatio||1);W=r.width;H=r.height;cv.width=W*p;cv.height=H*p;cx.setTransform(p,0,0,p,0,0);draw();pill()});ro.observe(el);
  $('.gpads',el).onpointerdown=e=>{const b=e.target.closest('[data-l]');if(b)to(+b.dataset.l)};
  $('.gpads',el).onclick=e=>{const b=e.target.closest('[data-l]');if(b&&e.detail===0)to(+b.dataset.l)};
  $('#gp').onclick=()=>pause();$('#gm').onclick=()=>{mute=!mute;try{localStorage.setItem('yeot-mute',mute?1:0)}catch(e){}audio();vol();icon()};icon();
  let sx=null;cv.onpointerdown=e=>{if(G.state==='show')return skip();sx=e.clientX};
  cv.onpointermove=e=>{if(sx===null)return;const d=e.clientX-sx;if(Math.abs(d)>34){to(G.lane+(d>0?1:-1));sx=e.clientX}};
  cv.onpointerup=cv.onpointercancel=()=>{sx=null};
}
const icon=()=>{$('#gm').innerHTML=`<svg viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6L8 10z"/>${mute?'<path d="M17 10l4 4M21 10l-4 4"/>':'<path d="M17 9a4 4 0 0 1 0 6"/>'}</svg>`};
const pill=()=>{const b=$(`[data-l="${G?G.lane:1}"]`,el),i=$('#gi');if(b&&i){i.style.width=b.offsetWidth+'px';i.style.transform=`translateX(${b.offsetLeft}px)`}};

function to(l){if(!G||!['run','count'].includes(G.state))return;l=Math.max(0,Math.min(2,l));if(l===G.lane)return;G.lane=l;FX.move();pill()}

function start(filter){
  const L=pool(filter);if(!L.length)return;
  audio();on=true;mountOnce();
  G={filter,deck:[],L,lane:1,px:1,vx:0,hearts:3,score:0,right:0,combo:0,max:0,lv:0,miss:[],gate:null,notes:[],parts:[],d0:0,t:0,shake:0,hit:0,hop:0,state:'count',cut:0};
  hud();ask();countdown();
  last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);
}
const mountOnce=()=>{if(!el||!el.isConnected)mount();$('.gsheet',el).hidden=true};
function countdown(){
  G.state='count';stop();const c=$('#gc');let n=3;clearInterval(G.cd);
  const f=()=>{if(!G||G.state!=='count')return clearInterval(G&&G.cd);if(n===0){clearInterval(G.cd);c.textContent='';FX.go();G.state='run';play();return}c.innerHTML=`<b>${n}</b>`;FX.tick();n--};
  f();G.cd=setInterval(f,620);
}
function ask(){
  if(!G.deck.length){G.deck=[...G.L].sort(()=>Math.random()-.5)}
  const q0=G.deck.shift(),tidy=t=>t.replace(/</g,'〈').replace(/>/g,'〉'),q={...q0,q:tidy(q0.q),a:tidy(q0.a),x:q0.x.map(tidy)},ch=[q.a,...[...q.x].sort(()=>Math.random()-.5).slice(0,2)].sort(()=>Math.random()-.5);
  G.gate={q,ch,d:FAR,done:false};G.dur=LV[G.lv][1]*(.82+Math.min(60,q.q.length)/130);
  const p=$('#gq');p.textContent=q.q;if(!RM)p.animate([{opacity:0,transform:'translateY(-10px)'},{opacity:1,transform:'none'}],{duration:240,easing:'ease-out'});
  el.querySelectorAll('[data-l]').forEach((b,i)=>{b.className='';b.textContent=ch[i]});pill();
  const l=Math.random()*3|0;G.notes.push(...[0,1,2].map(i=>({l:(l+(i>1?1:0))%3,d:FAR*.42+i*.62})));
}
function hud(){
  $('#gh').innerHTML=[0,1,2].map(i=>`<svg viewBox="0 0 24 24" class="${i<G.hearts?'':'off'}"><path d="M12 20S4 15 4 9a4.3 4.3 0 0 1 8-2 4.3 4.3 0 0 1 8 2c0 6-8 11-8 11z"/></svg>`).join('');
  $('#gs').textContent=G.score;
}
function flash(h,c){const f=$('#gf');f.innerHTML=h;f.className=c;void f.offsetWidth;f.classList.add('on')}
function judge(){
  const g=G.gate,ok=g.ch[G.lane]===g.q.a;g.done=true;g.ok=ok;
  el.querySelectorAll('[data-l]').forEach((b,i)=>{if(g.ch[i]===g.q.a)b.className='ok';else if(i===G.lane)b.className='no'});
  if(ok){
    G.combo++;G.max=Math.max(G.max,G.combo);G.right++;const p=10+Math.min(G.combo,10)*2;G.score+=p;onRight(g.q);FX.ok();G.hop=1;burst(26);
    flash(`+${p}${G.combo>2?`<small>${G.combo}연속</small>`:''}`,'ok');
    if(G.combo%10===0&&G.hearts<3)G.hearts++;
    const lv=Math.min(LV.length-1,G.right/6|0);if(lv!==G.lv){G.lv=lv;flash(LV[lv][0]+'<small>빨라진다</small>','lv')}
    hud();
  }else{
    G.combo=0;G.hearts--;G.hit=1;G.shake=1;G.miss.push(g.q);onWrong(g.q);FX.bad();navigator.vibrate&&navigator.vibrate(120);hud();
    flash(`정답은 ${esc(g.q.a)}<small>${esc(g.q.e||'')}</small>`,'no');
    G.state='show';stop();G.deck.splice(3,0,g.q);G.tm=setTimeout(skip,2400);
  }
}
function skip(){if(!G||G.state!=='show')return;clearTimeout(G.tm);$('#gf').classList.remove('on');if(G.hearts<=0)return over();G.state='run';ask();if(document.hidden)pause();else play()}
function pause(){
  if(!G||!['run','count'].includes(G.state))return;clearInterval(G.cd);$('#gc').textContent='';G.state='pause';stop();
  sheet(`<h2>잠깐 멈춤</h2><p>지금 ${G.score}점, ${G.right}문제 맞힘.</p><button type="button" class="btn pri" data-a="resume">이어서 달리기</button><button type="button" class="btn" data-a="quit">그만하기</button>`);
}
function over(){
  G.state='over';stop();FX.end();const r=onEnd(G),b=best();
  sheet(`<img src="doll.webp" alt="" width="360" height="770"><p class="lab">${r?'최고 기록 갱신':'최고 기록 '+b+'점'}</p><h2 class="big" data-n="${G.score}">${G.score}</h2><p>${G.right}문제 맞힘, 최고 ${G.max}연속, ${LV[G.lv][0]}까지 갔어.</p>
  ${G.miss.length?`<ul>${[...new Map(G.miss.map(q=>[q.id,q])).values()].map(q=>`<li>${esc(q.q)}<b>${esc(q.a)}</b></li>`).join('')}</ul>`:''}
  <button type="button" class="btn yel" data-a="again">한 번 더</button><button type="button" class="btn" data-a="quit">나가기</button>`,r);
}
function sheet(h,party){
  const s=$('.gsheet',el);s.innerHTML=`<div>${h}</div>`;s.hidden=false;
  if(!RM)s.firstChild.animate([{transform:'translateY(100%)'},{transform:'none'}],{duration:360,easing:'cubic-bezier(.2,.9,.3,1)'});
  if(party)burst(60);
  s.onclick=e=>{const a=e.target.closest('[data-a]')?.dataset.a;if(a==='resume'){s.hidden=true;countdown()}if(a==='again')start(G.filter);if(a==='quit')quit()};
  s.querySelector('button').focus({preventScroll:true});
}
function quit(){on=false;stop();if(G){clearInterval(G.cd);clearTimeout(G.tm)}cancelAnimationFrame(raf);ro&&ro.disconnect();el&&el.remove();el=null;G=null;document.documentElement.classList.remove('playing');onEnd(null)}

const burst=n=>{if(RM)return;for(let i=0;i<n;i++)G.parts.push({x:xAt(G.px,0),y:py()-70,vx:(Math.random()-.5)*520,vy:-Math.random()*520-120,r:Math.random()*6,s:5+Math.random()*7,c:['#ffe11a','#fff','#ff8ba0','#b3203f'][i%4],t:1})};

let raf=0,last=0;
function loop(now){
  if(!on||!G)return;const dt=Math.min(.05,(now-last)/1000);last=now;step2(dt);draw();raf=requestAnimationFrame(loop);
}
function step2(dt){
  G.t+=dt;const moving=G.state==='run';
  const k=RM?1:Math.min(1,dt*13);G.vx=(G.lane-G.px);G.px+=G.vx*k;
  G.hop=Math.max(0,G.hop-dt*2.1);G.hit=Math.max(0,G.hit-dt*.8);G.shake=Math.max(0,G.shake-dt*2.6);
  G.parts=G.parts.filter(p=>(p.t-=dt*1.1)>0);G.parts.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=1100*dt;p.r+=dt*9});
  if(!moving)return;
  const v=FAR/G.dur;G.d0+=v*dt;
  G.notes.forEach(n=>{n.d-=v*dt;if(!n.got&&Math.abs(n.d)<.16&&n.l===G.lane){n.got=1;G.score++;FX.pick();hud()}});G.notes=G.notes.filter(n=>n.d>-.9&&!n.got);
  const g=G.gate;if(g){g.d-=v*dt;if(!g.done&&g.d<=.12)judge();else if(g.done&&g.ok&&g.d<-.32)ask()}
}
const quad=(x1,y1,w1,x2,y2,w2)=>{cx.beginPath();cx.moveTo(x1-w1,y1);cx.lineTo(x1+w1,y1);cx.lineTo(x2+w2,y2);cx.lineTo(x2-w2,y2);cx.closePath();cx.fill()};
function draw(){
  if(!W||!G)return;const [name,,sky,floor]=LV[G.lv],Y=hy(),P=py(),h=half(),m=W/2;
  cx.save();if(G.shake>0&&!RM)cx.translate(Math.sin(G.t*70)*9*G.shake,0);
  cx.fillStyle=floor;cx.fillRect(-20,0,W+40,H);
  const g=cx.createLinearGradient(0,0,0,Y);g.addColorStop(0,floor);g.addColorStop(1,sky);cx.fillStyle=g;cx.fillRect(-20,0,W+40,Y);
  /* 영사기 불빛 */
  cx.fillStyle='#ffffff0d';for(const s of[-1,1]){const a=Math.sin(G.t*.5+s)*W*.1;cx.beginPath();cx.moveTo(m,Y);cx.lineTo(m+s*W*.2+a,0);cx.lineTo(m+s*W*.62+a,0);cx.closePath();cx.fill()}
  /* 무대 스크린에 지금 빠르기 */
  const sw=Math.min(W*.44,280),sh=Math.min(sw*.5,Y*.42);cx.fillStyle='#0f0c0e';cx.fillRect(m-sw/2-5,Y-sh-13,sw+10,sh+10);cx.fillStyle='#f7eff1';cx.fillRect(m-sw/2,Y-sh-8,sw,sh);
  cx.fillStyle='#b3203f';cx.textAlign='center';cx.textBaseline='middle';cx.font=`400 ${sw*.15}px "Gasoek One","Pretendard Variable",sans-serif`;cx.fillText(name,m,Y-sh*.5-8);
  /* 커튼 */
  for(const s of[0,1])for(let i=0;i<4;i++){const w=W*.055,x=s?W-(i+1)*w:i*w,b=Y*(1.02-i*.1);cx.fillStyle=i%2?'#941731':'#b3203f';cx.beginPath();cx.moveTo(x,0);cx.lineTo(x+w+1,0);cx.lineTo(x+w+1,b);cx.quadraticCurveTo(x+w/2,b+12+Math.sin(G.t*1.6+i)*4,x,b);cx.fill()}
  /* 객석 */
  cx.fillStyle='#0000004d';for(let i=0;i<14;i++){const x=(i+.5)*W/14;cx.beginPath();cx.arc(x,Y+3,W/34,Math.PI,0);cx.fill()}
  /* 필름 길 */
  const s0=sc(70),y2=H+10,s2=(y2-Y)/(P-Y);
  cx.fillStyle='#0f0c0e';quad(m,Y+(P-Y)*s0,h*1.16*s0,m,y2,h*1.16*s2);
  cx.fillStyle='#2b2126';quad(m,Y+(P-Y)*s0,h*s0,m,y2,h*s2);
  cx.fillStyle='#f7eff1';for(let i=-3;i<44;i++){const d=i*.42-(G.d0%.42),e=d+.2;if(d<-F*.62)continue;const a=sc(d),b=sc(e);for(const s of[-1,1]){cx.beginPath();cx.moveTo(m+s*h*1.05*b,yAt(e));cx.lineTo(m+s*h*1.11*b,yAt(e));cx.lineTo(m+s*h*1.11*a,yAt(d));cx.lineTo(m+s*h*1.05*a,yAt(d));cx.fill()}}
  /* 컷 선과 레인 */
  for(let i=0;i<12;i++){const d=i*1.5-(G.d0%1.5);if(d<-F*.6)continue;cx.fillStyle='#ffffff14';quad(m,yAt(d+.05),h*sc(d+.05),m,yAt(d),h*sc(d))}
  cx.strokeStyle='#ffffff2e';cx.lineWidth=2;for(const s of[-1,1]){cx.beginPath();cx.moveTo(m+s*h*.333*s0,Y+(P-Y)*s0);cx.lineTo(m+s*h*.333*s2,y2);cx.stroke()}
  if(G.state!=='over'){const a=.1+.05*Math.sin(G.t*5);cx.fillStyle=`rgba(255,225,26,${a})`;const x0=m+(G.px-1)*h*.667*s0,x2=m+(G.px-1)*h*.667*s2;quad(x0,Y+(P-Y)*s0,h*.333*s0,x2,y2,h*.333*s2)}
  /* 게이트와 음표는 먼 것부터 */
  const th=[];if(G.gate&&G.gate.d>-F*.75)th.push({d:G.gate.d,f:gate});G.notes.forEach(n=>th.push({d:n.d,f:()=>eighth(n)}));
  th.sort((a,b)=>b.d-a.d);th.filter(t=>t.d>0).forEach(t=>t.f());hero();th.filter(t=>t.d<=0).forEach(t=>t.f());
  G.parts.forEach(p=>{cx.save();cx.globalAlpha=Math.min(1,p.t*2);cx.translate(p.x,p.y);cx.rotate(p.r);cx.fillStyle=p.c;cx.fillRect(-p.s/2,-p.s/3,p.s,p.s*.66);cx.restore()});
  cx.restore();
}
function wrap(t,w,f){cx.font=`800 ${f}px "Pretendard Variable",Pretendard,sans-serif`;const L=[];let c='';for(const k of t.split(/(?<= )/)){if(cx.measureText(c+k).width>w&&c){L.push(c.trim());c=k}else c+=k}L.push(c.trim());return L}
function gate(){
  const g=G.gate,s=sc(g.d),y=yAt(g.d),w=half()*.6*s,t=w*.78,lift=half()*.36*s;cx.globalAlpha=g.d<0?Math.max(0,1+g.d*1.6):Math.min(1,(FAR-g.d)*2.5);
  for(let i=0;i<3;i++){
    const x=xAt(i,g.d),hit=g.done&&g.ch[i]===g.q.a,bad=g.done&&!hit&&i===G.lane,top=y-lift-t;
    cx.fillStyle='#0f0c0e';cx.fillRect(x-w/2,top,w*.05,t+lift);cx.fillRect(x+w/2-w*.05,top,w*.05,t+lift);
    cx.fillStyle=hit?'#ffe11a':bad?'#b3203f':'#fff';cx.beginPath();cx.roundRect(x-w/2,top,w,t,w*.07);cx.fill();
    cx.lineWidth=Math.max(1,w*.035);cx.strokeStyle='#0f0c0e';cx.stroke();
    let f=w*.2,L=wrap(g.ch[i],w*.86,f);while((L.length*f*1.2>t*.88||L.some(k=>cx.measureText(k).width>w*.9))&&f>4){f*=.9;L=wrap(g.ch[i],w*.86,f)}
    cx.fillStyle=bad?'#fff':'#1e1719';cx.textAlign='center';cx.textBaseline='middle';L.forEach((k,j)=>cx.fillText(k,x,top+t/2+(j-(L.length-1)/2)*f*1.2));
  }
  cx.globalAlpha=1;
}
function eighth(n){
  const s=sc(n.d),r=half()*.075*s,x=xAt(n.l,n.d),y=yAt(n.d)-half()*.16*s-Math.sin(G.t*5+n.d)*4*s;
  cx.fillStyle='#ffe11a';cx.strokeStyle='#ffe11a';cx.lineWidth=r*.34;cx.beginPath();cx.ellipse(x,y,r,r*.74,-.4,0,7);cx.fill();
  cx.beginPath();cx.moveTo(x+r*.85,y-r*.2);cx.lineTo(x+r*.85,y-r*2.7);cx.quadraticCurveTo(x+r*1.2,y-r*1.9,x+r*1.9,y-r*1.6);cx.stroke();
}
function hero(){
  if(!doll.naturalWidth)return;
  const h=Math.min(H*.25,half()*1.08),w=h*doll.naturalWidth/doll.naturalHeight,x=xAt(G.px,0),run=G.state==='run'&&!RM;
  const b=run?Math.abs(Math.sin(G.t*(8+G.lv))):0,j=Math.sin(Math.PI*G.hop)*h*.35,y=py()+h*.06,sq=run?1-.05*(1-b):1;
  cx.fillStyle='#0007';cx.beginPath();cx.ellipse(x,y+2,w*.42*(1-j/h*.6),h*.035,0,0,7);cx.fill();
  cx.save();cx.translate(x,y-b*h*.06-j);cx.rotate(G.vx*.22+(run?Math.sin(G.t*(8+G.lv))*.05:0)+(G.hit>0?Math.sin(G.t*40)*.14*G.hit:0));cx.scale(2-sq,sq);
  if(G.hit>0&&Math.sin(G.t*36)>0)cx.globalAlpha=.4;cx.drawImage(doll,-w/2,-h,w,h);cx.restore();
}
addEventListener('keydown',e=>{
  if(!on||!G)return;const k=e.key;
  if(G.state==='show'&&(k===' '||k==='Enter')){e.preventDefault();return skip()}
  if(k==='ArrowLeft'){e.preventDefault();to(G.lane-1)}else if(k==='ArrowRight'){e.preventDefault();to(G.lane+1)}else if(/^[123]$/.test(k))to(+k-1);
  else if(k==='Escape'||k==='p'){e.preventDefault();pause()}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&on)pause()});
return{start,quit,get on(){return on},_g:()=>G};
};
