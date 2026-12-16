{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const app=$('#app'),root=document.documentElement;
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'〈').replace(/>/g,'〉');
const fmt=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<mark>$1</mark>');
const plain=s=>esc(s).replace(/\*\*/g,'');
const wk=id=>WEEKS.find(w=>w.id===id);
const wname=id=>wk(id).t.replace('영화 속 ','');
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const toast=t=>{const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),1800)};
const SECS=WEEKS.flatMap(w=>w.secs.map(s=>({...s,w:w.id})));

/* ---------- 저장 ---------- */
const KEY='yeot-v1';
const base={t:0,read:{},got:{},know:{},fav:{},wrong:{},last:'',hide:false,best:0,done:0,runBest:0,runs:0};
let S={...base};
try{S={...base,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(e){}
let ref=null,pushT=0;
const local=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const save=()=>{S.t=Date.now();local();if(ref){clearTimeout(pushT);pushT=setTimeout(()=>ref.set(JSON.parse(JSON.stringify(S))).catch(()=>{}),1500)}};
async function sync(){
  try{
    if(!window.claude?.use)return;
    const [db,user]=await Promise.all([claude.use('db'),claude.use('user')]);
    if(!db||!user)return;
    const id=await user.id();if(!id)return;
    const r=db.doc('data/users/'+id+'/study'),snap=await r.get();
    if(snap.exists){
      const d=snap.data(),newer=(d.t||0)>S.t,m=newer?{...S,...d}:{...d,...S};
      m.read={...d.read};for(const k in S.read)m.read[k]=Math.max(S.read[k],m.read[k]||0);
      m.runBest=Math.max(S.runBest||0,d.runBest||0);S=JSON.parse(JSON.stringify(m));local();
      if(!busy())draw(false);
    }else if(snap.metadata?.fromCache)return;
    ref=r;if(S.t)save();
  }catch(e){}
}

/* ---------- 테마 ---------- */
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
const isDark=()=>{const m=root.dataset.mode||root.dataset.theme;return m?m==='dark':matchMedia('(prefers-color-scheme:dark)').matches};
const paintTheme=()=>{const d=isDark();$('#theme').classList.toggle('sun',d);$('#theme').setAttribute('aria-label',d?'라이트모드로 바꾸기':'다크모드로 바꾸기');$('#theme span').textContent=d?'라이트모드':'다크모드'};
try{const m=localStorage.getItem('yeot-mode');if(m)root.dataset.mode=m}catch(e){}
$('#theme').onclick=e=>{
  const set=()=>{root.dataset.mode=isDark()?'light':'dark';try{localStorage.setItem('yeot-mode',root.dataset.mode)}catch(x){}paintTheme()};
  if(RM||!document.startViewTransition)return set();
  const b=e.currentTarget.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2,R=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
  document.startViewTransition(set).ready.then(()=>root.animate({clipPath:[`circle(0 at ${x}px ${y}px)`,`circle(${R}px at ${x}px ${y}px)`]},{duration:420,easing:'ease-out',pseudoElement:'::view-transition-new(root)'})).catch(()=>{});
};
new MutationObserver(paintTheme).observe(root,{attributes:true,attributeFilter:['data-theme']});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',paintTheme);paintTheme();

/* ---------- 모션 ---------- */
const EASE='cubic-bezier(.3,1.25,.5,1)',OUT='cubic-bezier(.2,.8,.2,1)';
const mo=(el,k,o)=>{if(!RM&&el&&el.animate)return el.animate(k,{duration:280,easing:OUT,...o})};
const mem={pill:{},sw:{},bar:{},scroll:{}};
/* 화면을 다시 그려도 알약, 스위치, 막대가 이전 자리에서 이어서 움직이게 */
function settle(){
  $$('.sg',app).forEach(g=>{
    const k=route+g.dataset.g,p=$('[aria-pressed=true]',g);let i=$('.pill',g);
    if(!i){i=document.createElement('i');i.className='pill';g.prepend(i)}
    if(!p){i.style.opacity=0;delete mem.pill[k];return}
    const n={l:p.offsetLeft,t:p.offsetTop,w:p.offsetWidth,h:p.offsetHeight},o=mem.pill[k];
    Object.assign(i.style,{left:n.l+'px',top:n.t+'px',width:n.w+'px',height:n.h+'px',opacity:1});
    if(o&&(o.l!==n.l||o.t!==n.t))mo(i,[{left:o.l+'px',top:o.t+'px',width:o.w+'px'},{left:n.l+'px',top:n.t+'px',width:n.w+'px'}],{duration:320,easing:EASE});
    mem.pill[k]=n;
  });
  $$('.scroll',app).forEach((s,j)=>{
    const k=route+j,p=$('.sg [aria-pressed=true]',s);if(mem.scroll[k])s.scrollLeft=mem.scroll[k];
    s.onscroll=()=>mem.scroll[k]=s.scrollLeft;
    if(p&&s.scrollWidth>s.clientWidth){const r=p.getBoundingClientRect(),q=s.getBoundingClientRect();s.scrollTo({left:s.scrollLeft+r.left-q.left-(q.width-r.width)/2,behavior:RM?'auto':'smooth'})}
  });
  $$('.switch',app).forEach(w=>{const k=route+w.id,n=w.getAttribute('aria-checked')==='true',o=mem.sw[k];if(o!==undefined&&o!==n)knob(w,n);mem.sw[k]=n});
  $$('.meter i',app).forEach(m=>{const n=m.style.width,o=mem.bar[route];if(o&&o!==n)mo(m,[{width:o},{width:n}],{duration:380});mem.bar[route]=n});
  $$('.sk img',app).forEach(im=>{const f=()=>im.parentNode.classList.add('in');im.complete?f():im.onload=f});
}
const knob=(w,n)=>mo(w,[{transform:n?'translateX(0)':'translateX(18px)'},{transform:n?'translateX(18px)':'translateX(0)'}],{duration:240,easing:EASE,pseudoElement:'::after'});
new MutationObserver(settle).observe(app,{childList:true});
const rise=list=>list.slice(0,9).forEach((e,i)=>mo(e,[{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'none'}],{duration:340,delay:i*38,fill:'backwards'}));
const pop=e=>mo(e,[{transform:'scale(.5)'},{transform:'scale(1.3)'},{transform:'scale(1)'}],{duration:360});
const count=e=>{if(RM||!e)return;const n=+e.dataset.n,u=e.dataset.u||'',t=performance.now();const f=x=>{const p=Math.min(1,(x-t)/700);e.textContent=Math.round(n*(1-(1-p)**3))+u;if(p<1&&e.isConnected)requestAnimationFrame(f)};requestAnimationFrame(f)};
const party=(x=innerWidth/2,y=innerHeight*.35)=>{if(RM)return;for(let i=0;i<34;i++){const c=document.createElement('i');c.className='cf';c.style.cssText=`left:${x}px;top:${y}px;background:${['#ffd0d9','#ff8ba0','#b3203f','#8fe6bd'][i%4]}`;document.body.append(c);const a=Math.random()*7,d=90+Math.random()*190;c.animate([{transform:'translate(0,0)'},{transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d-90}px) rotate(${a*90}deg)`,offset:.4},{transform:`translate(${Math.cos(a)*d*1.2}px,${Math.sin(a)*d+340}px) rotate(${a*260}deg)`,opacity:0}],{duration:1100+Math.random()*500,easing:'ease-out'}).onfinish=()=>c.remove()}};
/* 누른 자리에서 퍼지는 물결 */
document.addEventListener('pointerdown',e=>{const b=e.target.closest('.btn,.opt,.tile,.steps a,.rb');if(!b||b.disabled||RM)return;const r=b.getBoundingClientRect(),i=document.createElement('i');i.className='rip';i.style.cssText=`left:${e.clientX-r.left}px;top:${e.clientY-r.top}px;--r:${Math.hypot(r.width,r.height)*2}px`;b.append(i);setTimeout(()=>i.remove(),520)});
/* 접고 펴는 답 */
document.addEventListener('click',e=>{const q=e.target.closest('.qa>summary');if(!q)return;e.preventDefault();fold(q.parentNode)});
function fold(d,open=!d.open){if(d.open===open)return;const a=$('.ans',d);if(open){d.open=true;d.classList.add('op');mo(a,[{height:0,opacity:0},{height:a.offsetHeight+'px',opacity:1}],{duration:260})}else{d.classList.remove('op');const m=mo(a,[{height:a.offsetHeight+'px',opacity:1},{height:0,opacity:0}],{duration:200});if(m)m.onfinish=()=>d.open=false;else d.open=false}}
/* 내리면 로고 줄이 숨고 올리면 다시 나옴 */
let lastY=0;addEventListener('scroll',()=>{const y=scrollY;if(Math.abs(y-lastY)<6)return;root.classList.toggle('up',y>lastY&&y>120);lastY=y},{passive:true});

/* ---------- 메뉴 ---------- */
const NAV=[['home','홈','M4 11l8-7 8 7v9h-5v-6H9v6H4z'],['notes','정리본','M5 4h11l3 3v13H5zM9 10h6M9 14h6'],['must','꼭 나옴','M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z'],['quiz','문제','M9 9a3 3 0 1 1 4 2.8c-.7.4-1 .9-1 1.7M12 17v.1M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'],['run','러너','M13 5a1.5 1.5 0 1 0 0-.1M7 20l3-5 3 2v4M10 15l1-6 4 2 3-1M11 9L7 10l-1 3'],['cards','카드','M4 8h12v12H4zM8 8V4h12v12h-4'],['summary','요약본','M4 6h16M4 12h10M4 18h6'],['terms','용어집','M5 4h14v16H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12'],['clips','영화 음악','M3 6h18v12H3zM8 6v12M16 6v12M3 12h5M16 12h5'],['last30','30분 전','M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z']];
$('#nav').innerHTML='<i id="line"></i>'+NAV.map(([h,t,d])=>`<a href="#${h}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>${t}</a>`).join('');
let lineAt=null;
function moveLine(anim=true){
  const n=$('#nav'),a=$('[aria-current]',n),i=$('#line'),side=innerWidth>=1040;if(!a)return;
  const p=side?{left:0,top:a.offsetTop,width:a.offsetWidth,height:a.offsetHeight}:{left:a.offsetLeft+8,top:a.offsetTop+a.offsetHeight-3,width:a.offsetWidth-16,height:3};
  const px=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v+'px']));
  Object.assign(i.style,px(p));const o=lineAt;lineAt=p;
  if(anim&&o&&(o.left!==p.left||o.top!==p.top)){
    const mid={left:Math.min(o.left,p.left),top:side?Math.min(o.top,p.top):p.top,width:Math.max(o.left+o.width,p.left+p.width)-Math.min(o.left,p.left),height:side?Math.max(o.top+o.height,p.top+p.height)-Math.min(o.top,p.top):3};
    mo(i,[px(o),{...px(mid),offset:.42},px(p)],{duration:380,easing:'ease-in-out'});
  }
  if(!side)n.scrollTo({left:a.offsetLeft-n.clientWidth/2+a.clientWidth/2,behavior:anim&&!RM?'smooth':'auto'});
}
addEventListener('resize',()=>{moveLine(false);settle()});document.fonts&&document.fonts.ready.then(()=>{moveLine(false);settle()});

const sg=(list,cur,name)=>`<div class="sg" data-g="${name}">${list.map(([v,t])=>`<button type="button" data-${name}="${v}" aria-pressed="${v===cur}">${t}</button>`).join('')}</div>`;
const weekList=[['all','전체'],...WEEKS.map(w=>[w.id,wname(w.id)])];
const sw=(id,on,t)=>`<button type="button" class="switch" role="switch" id="${id}" aria-checked="${!!on}">${t}</button>`;
const table=tb=>`<div class="tb"><table class="${tb.h.length>2?'stack':''}"><thead><tr>${tb.h.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${tb.r.map(r=>`<tr>${r.map((c,i)=>`<td data-l="${esc(tb.h[i])}">${fmt(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const bul=a=>a&&a.length?`<ul class="bul">${a.map(x=>`<li>${fmt(x)}</li>`).join('')}</ul>`:'';

/* ---------- 홈 ---------- */
const EXAM=new Date('2026-12-17T14:00:00+09:00');
let clockT=0;
const pct=(w,n)=>Math.round(wk(w).secs.filter(s=>(S.read[s.id]||0)>=n).length/wk(w).secs.length*100);
const rounds=n=>SECS.every(s=>(S.read[s.id]||0)>=n);
const left=()=>{const s=Math.max(0,Math.floor((EXAM-Date.now())/1e3)),z=n=>String(n).padStart(2,'0');return s?[Math.floor(s/3600),z(s/60%60|0),z(s%60)].join(':'):''};
const digits=t=>[...t].map(c=>`<i class="${c===':'?'co':''}">${c}</i>`).join('');
function tickClock(){const c=$('#ck');if(!c)return clearInterval(clockT);const t=left(),I=[...c.children];if(!t){c.textContent='끝. 고생했어';return clearInterval(clockT)}if(t.length!==I.length){c.innerHTML=digits(t);return}[...t].forEach((x,i)=>{if(I[i].textContent!==x){I[i].textContent=x;mo(I[i],[{transform:'translateY(-45%)',opacity:0},{transform:'none',opacity:1}],{duration:240})}})}
function home(){
  const go=S.last&&SECS.find(s=>s.id===S.last),rd=SECS.filter(s=>S.read[s.id]).length;
  const weak={};for(const k in S.wrong)if(S.wrong[k]){const q=k[0]==='q'&&QUIZ[+k.slice(1)];if(q)weak[q[0]]=(weak[q[0]]||0)+1}
  const ws=Object.entries(weak).sort((x,y)=>y[1]-x[1]),wn=ws.reduce((n,x)=>n+x[1],0);
  const gotN=MUST.filter((m,i)=>S.got['m'+i]).length;
  const st=[['notes','정리본 1회독','흐름부터 읽기. '+rd+'/'+SECS.length,rounds(1)],['must','꼭 나옴 '+MUST.length+'개','질문만 보고 말로 답하기. '+gotN+'개 외움',gotN===MUST.length],['quiz','문제 풀기',wn?'틀린 문제 '+wn+'개가 기다리는 중':'틀린 건 따로 모여',S.done>0&&!wn],['notes','빈칸으로 2회독','키워드 가리고 떠올리기',rounds(2)],['summary','요약본으로 3회독','주차당 한 화면',rounds(3)],['last30','시험 30분 전','타이머 켜고 순서대로',false]];
  app.innerHTML=`<section class="hero"><div class="pic sk"><img src="hero.webp" alt="머리카락이 숫자 6과 7 모양으로 선 빨간 머리 인형" width="720" height="902"></div>
  <div class="txt"><h1>좆만음</h1><p class="sub">영화로 만나는 음악 기말</p>
  <div class="clock"><span>12월 17일 목요일 오후 2시 시험까지</span><b id="ck" role="timer">${left()?digits(left()):'끝. 고생했어'}</b></div>
  <a class="btn pri" href="#${go?go.id:'w10-1'}">${go?'이어서 읽기: '+esc(go.t):'1회독 시작'}</a></div></section>
  <div class="wrap"><h2>이 순서대로 하면 돼</h2><div class="steps">${st.map((s,i)=>`<a href="#${s[0]}" class="${s[3]?'done':''}"><i>${s[3]?'<svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>':i+1}</i><b>${s[1]}</b><span>${s[2]}</span></a>`).join('')}</div>
  <a class="rb" href="#run"><div><b>정답 러너</b><span>${S.runBest?'최고 '+S.runBest+'점. 깨러 가기':'달리면서 외우는 게임'}</span></div><img src="doll.webp" alt="" width="360" height="770"></a>
  <section class="sect"><h2>회독 현황</h2><p class="mute">막대는 위에서부터 1, 2, 3회독. 시대 순서로 놓았어.</p><div class="prog">${WEEKS.map(w=>`<a href="#${w.secs[0].id}"><span><b>${w.t}</b><span class="small mute">${w.no}${w.tag?' '+w.tag:''}, ${w.secs.length}개 주제</span></span><span class="bars">${[1,2,3].map(n=>`<i style="--w:${pct(w.id,n)}%"></i>`).join('')}</span><em>${pct(w.id,1)}%</em></a>`).join('')}</div></section>
  ${ws.length?`<section class="sect"><h2>${esc(wname(ws[0][0]))}에서 제일 많이 틀렸어</h2><p class="mute">${ws.map(([k,n])=>wname(k)+' '+n+'개').join(', ')}</p><a class="btn pri wide" href="#quiz" data-wrong style="margin-top:12px">틀린 문제 다시 풀기</a></section>`:''}
  <section class="sect"><h2>기록 지우기</h2><p class="mute">회독, 외운 카드, 틀린 문제, 게임 기록이 모두 지워져.</p><button type="button" class="btn" id="reset" style="margin-top:12px">기록 지우기</button></section></div>`;
  clearInterval(clockT);clockT=setInterval(tickClock,1000);
  const w=$('[data-wrong]');if(w)w.onclick=()=>{Q.only=true;Q.run=null};
  $('#reset').onclick=e=>{if(e.target.dataset.sure){S={...base,read:{},got:{},know:{},fav:{},wrong:{}};save();render();toast('기록을 지웠어')}else{e.target.dataset.sure=1;e.target.textContent='정말 지울까? 한 번 더 누르기';mo(e.target,[{transform:'translateX(-6px)'},{transform:'translateX(6px)'},{transform:'none'}],{duration:200})}};
}

/* ---------- 정리본 ---------- */
const N={w:'w10',top:false};
const LV=['','참고','자주 나옴','꼭 봐'];
function notes(sec){
  if(sec)N.w=sec.split('-')[0];
  const w=wk(N.w);
  app.innerHTML=`<div class="wrap"><div class="head"><h1>정리본</h1><p>슬라이드 내용을 빠짐없이 옮기고, 시험에 쓰기 좋은 말로 다듬었어. 시대 순서라 10주차가 먼저야.</p></div>
  <div class="tool"><div class="row scroll">${sg(WEEKS.map(x=>[x.id,wname(x.id)]),N.w,'w')}</div>
  <div class="row scroll" style="gap:18px">${sw('hide',S.hide,'빈칸 모드')}${sw('top',N.top,'‘꼭 봐’만')}<button type="button" class="chip" id="openall" ${S.hide?'':'hidden'}>빈칸 다 열기</button></div></div>
  <div class="band"><h2>${w.no} ${w.t}${w.tag?' ('+w.tag+')':''}</h2><p>${esc(w.line)}</p></div>
  <div id="body" class="${S.hide?'hide':''}">${w.secs.filter(s=>!N.top||s.s===3).map(secHTML).join('')}</div>
  <div class="read"><button type="button" class="btn pri" id="next">${WEEKS.indexOf(w)<WEEKS.length-1?'다음: '+WEEKS[WEEKS.indexOf(w)+1].t:'꼭 나옴으로 가기'}</button></div></div>`;
  $$('[data-w]').forEach(b=>b.onclick=()=>{N.w=b.dataset.w;go('#'+wk(N.w).secs[0].id,true)});
  $('#hide').onclick=e=>{S.hide=!S.hide;save();e.currentTarget.setAttribute('aria-checked',S.hide);knob(e.currentTarget,S.hide);mem.sw[route+'hide']=S.hide;$('#body').classList.toggle('hide',S.hide);$('#openall').hidden=!S.hide;$$('#body mark.on').forEach(m=>m.classList.remove('on'))};
  $('#top').onclick=()=>{N.top=!N.top;notes()};
  $('#openall').onclick=()=>$$('#body mark').forEach(m=>m.classList.add('on','q'));
  $('#next').onclick=()=>{const i=WEEKS.indexOf(w);go(i<WEEKS.length-1?'#'+WEEKS[i+1].secs[0].id:'#must',true)};
  $('#body').onclick=e=>{
    const m=e.target.closest('mark');if(m&&S.hide)return m.classList.toggle('on');
    const r=e.target.closest('[data-read]'),u=e.target.closest('[data-undo]');
    if(r||u){const id=(r||u).dataset.read||u.dataset.undo;S.read[id]=Math.max(0,Math.min(3,(S.read[id]||0)+(r?1:-1)));S.last=id;save();
      const el=document.getElementById(id);$('.read',el).outerHTML=readHTML(id);if(r){const n=S.read[id];pop($$('.dots i',el)[n-1]);const w=wk(N.w);if(w.secs.every(s=>(S.read[s.id]||0)>=n)){party();toast(w.t+' '+n+'회독 끝!')}else toast(n+'회독 체크')}}
  };
  if(sec){const el=document.getElementById(sec);if(el&&sec!==w.secs[0].id)requestAnimationFrame(()=>el.scrollIntoView());S.last=sec;local()}
}
const readHTML=id=>{const n=S.read[id]||0;return `<div class="read"><span class="dots" role="img" aria-label="${n}회독">${[0,1,2].map(i=>`<i class="${i<n?'on':''}"></i>`).join('')}</span><button type="button" class="btn" data-read="${id}" ${n>2?'disabled':''}>${n>2?'3회독 끝':(n+1)+'회독 체크'}</button>${n?`<button type="button" class="chip" data-undo="${id}">취소</button>`:''}</div>`};
const secHTML=s=>`<section class="sec" id="${s.id}"><header><h3>${esc(s.t)}</h3><span class="lv lv${s.s}">${LV[s.s]}</span><span class="small mute">슬라이드 ${s.p}</span></header>
${s.why?`<p class="why">${esc(s.why)}</p>`:''}${bul(s.b)}${s.tb?table(s.tb):''}${s.tb2?table(s.tb2):''}${s.ex?`<div style="height:14px"></div>${bul(s.ex)}`:''}
${s.tip?`<div class="tip"><img src="face.webp" alt="" width="44" height="40"><p><b>외우는 요령</b>${esc(s.tip)}</p></div>`:''}${s.fix?`<p class="fix"><b>슬라이드 표기 주의</b>${esc(s.fix)}</p>`:''}${readHTML(s.id)}</section>`;

/* ---------- 요약본 ---------- */
function summary(){
  app.innerHTML=`<div class="wrap"><div class="head"><h1>요약본</h1><p>주차당 한 화면. 정리본을 두 번 본 다음에 읽으면 제일 잘 붙어.</p><div class="row">${sw('hide',S.hide,'빈칸 모드')}</div></div>
  <div class="sheet ${S.hide?'hide':''}" id="body">${WEEKS.map(w=>`<section class="one"><div><h2>${w.t}</h2><p class="mute small">${w.no}</p><p style="margin-top:10px">${esc(w.line)}</p></div>${bul(w.sum)}</section>`).join('')}</div>
  <section class="sect"><h2>한 줄로 보는 연표</h2><p class="mute">진한 연도는 시험용, 흐린 연도는 흐름 잡기용.</p><ul class="years">${YEARS.map(y=>`<li class="${y[3]?'big':''}"><b>${y[0]}</b><span>${esc(y[1])}</span></li>`).join('')}</ul></section></div>`;
  $('#hide').onclick=()=>{S.hide=!S.hide;save();summary()};
  $('#body').onclick=e=>{const m=e.target.closest('mark');if(m&&S.hide)m.classList.toggle('on')};
}

/* ---------- 꼭 나옴 ---------- */
const M={w:'all',left:false};
function must(){
  const L=MUST.map((m,i)=>({...m,i})).filter(m=>(M.w==='all'||m.w===M.w)&&(!M.left||!S.got['m'+m.i]));
  app.innerHTML=`<div class="wrap"><div class="head"><h1>시험에 꼭 나옴</h1><p>교수님이 시험 문제를 알려 준 건 아니고, 슬라이드에서 두 번 나온 것, 색 글씨와 밑줄, ‘최초’, 번호 목록, 비교 도식을 근거로 골랐어. 질문마다 근거를 적어 뒀어.</p></div>
  <div class="row scroll">${sg(weekList,M.w,'w')}</div><div class="row" style="margin:8px 0 16px;gap:18px">${sw('left',M.left,'못 외운 것만')}<button type="button" class="chip" id="all">답 다 펼치기</button></div>
  <div id="body">${L.map((m,n)=>`<details class="qa ${S.got['m'+m.i]?'got':''}" data-i="m${m.i}"><summary><span class="n">${n+1}</span><b>${esc(m.q)}<em>${wname(m.w)}. ${esc(m.why)}</em></b><span class="plus"></span></summary><div class="ans"><p>${fmt(m.a)}</p><div class="row"><button type="button" class="btn" data-got>${S.got['m'+m.i]?'외움 취소':'외웠음'}</button><a class="chip" href="#${m.sec}">정리본에서 보기</a></div></div></details>`).join('')||'<p>여긴 다 외웠네. 다음 주차로 가자.</p>'}</div>
  <section class="sect"><h2>서술형으로 나오면 이렇게</h2><p class="mute">키워드만 들어가면 점수는 나와. 모범답안은 슬라이드 문장으로 썼어.</p><div style="margin-top:12px">${ESSAY.map((e,n)=>`<details class="qa"><summary><span class="n">${n+1}</span><b>${esc(e.q)}</b><span class="plus"></span></summary><div class="ans"><ul class="keys">${e.k.map(k=>`<li>${esc(k)}</li>`).join('')}</ul><p>${esc(e.a)}</p></div></details>`).join('')}</div></section></div>`;
  $$('[data-w]').forEach(b=>b.onclick=()=>{M.w=b.dataset.w;must()});
  $('#left').onclick=()=>{M.left=!M.left;must()};
  $('#all').onclick=e=>{const o=e.target.dataset.o!=='1';$$('#body details').forEach((d,i)=>i<8?fold(d,o):(d.open=o,d.classList.toggle('op',o)));e.target.dataset.o=o?'1':'';e.target.textContent=o?'답 다 접기':'답 다 펼치기'};
  $('#body').onclick=e=>{const g=e.target.closest('[data-got]');if(!g)return;const d=g.closest('details'),k=d.dataset.i;S.got[k]=!S.got[k];save();d.classList.toggle('got',S.got[k]);g.textContent=S.got[k]?'외움 취소':'외웠음';if(S.got[k]){pop($('.n',d));fold(d,false);const nx=d.nextElementSibling;if(nx)nx.querySelector('summary').focus({preventScroll:true})}};
}

/* ---------- 30분 전 ---------- */
const T={end:0,left:1800,id:0};
const FILMS=WEEKS.flatMap(w=>w.clips.filter(c=>c.f).map(c=>({...c,w:w.id})));
function last30(){
  const uniq=FILMS.filter((c,i)=>FILMS.findIndex(d=>d.f===c.f&&d.c===c.c)===i);
  const inner=[
    `<ul class="pairs">${PAIRS.map(p=>`<li><div><b>${esc(p[0])}</b><span>${esc(p[1])}</span></div><div><b>${esc(p[2])}</b><span>${esc(p[3])}</span></div></li>`).join('')}</ul>`,
    `<ul class="lists">${LISTS.map(l=>`<li><b>${esc(l[0])}</b><div><span class="ac">${l[1]}</span><br>${esc(l[2])}</div></li>`).join('')}</ul>`,
    `<ul class="years">${YEARS.filter(y=>y[3]).map(y=>`<li class="big"><b>${y[0]}</b><span>${esc(y[1])}</span></li>`).join('')}</ul>`,
    `<ul class="duo">${uniq.map(c=>`<li>${esc(c.f)}<span>${esc(c.c)}</span></li>`).join('')}</ul>`,
    `<ul class="lists">${ESSAY.map(e=>`<li><b>${esc(e.q.replace(/[을를]? ?(비교하여 |작곡가와 함께 |세 가지 이상 들어 )?서술하시오\.$/,''))}</b><ul class="keys">${e.k.map(k=>`<li style="display:block;border:0">${esc(k)}</li>`).join('')}</ul></li>`).join('')}</ul>`,
    `<div class="chk">${['학생증이랑 펜 챙겼다','화장실 다녀왔다','모르는 단답은 비우지 말고 비슷한 말이라도 쓴다','서술형은 키워드부터 여백에 적고 시작한다'].map((t,i)=>`<label><input type="checkbox" id="c${i}">${t}</label>`).join('')}</div>`];
  app.innerHTML=`<section class="timer"><div class="in"><div><h1 style="font-size:clamp(24px,4vw,34px)">시험 시작 30분 전</h1><output id="tm">30:00</output><div class="row"><button type="button" class="btn wht" id="tgo">시작</button><button type="button" class="btn" id="trs" style="background:var(--deep);color:#fff">처음부터</button></div></div><img src="teto.webp" alt="" width="640" height="657"></div></section>
  <div style="background:var(--red);padding:0 clamp(16px,4vw,48px)"><div class="seg">${LAST.map((l,i)=>`<a href="#last30" data-b="${i}" style="--m:${l.m}" aria-label="${esc(l.t)} ${l.m}분"><span>${l.m}<small style="font-size:inherit">분</small></span></a>`).join('')}</div></div>
  <div class="wrap" style="padding-top:8px">${LAST.map((l,i)=>`<section class="blk" id="b${i}"><h2>${esc(l.t)}</h2><p>${l.m}분. ${esc(l.d)}</p>${inner[i]}</section>`).join('')}</div>`;
  $$('[data-b]').forEach(a=>a.onclick=e=>{e.preventDefault();$('#b'+a.dataset.b).scrollIntoView()});
  $('#tgo').onclick=()=>{if(T.end){T.left=Math.max(0,(T.end-Date.now())/1000);T.end=0}else{if(T.left<=0)T.left=1800;T.end=Date.now()+T.left*1000}tick30()};
  $('#trs').onclick=()=>{T.end=0;T.left=1800;T.cur=-1;tick30()};
  clearInterval(T.id);T.id=setInterval(tick30,500);T.cur=-1;tick30();
}
function tick30(){
  const o=$('#tm');if(!o)return clearInterval(T.id);
  let s=T.end?Math.max(0,(T.end-Date.now())/1000):T.left;if(T.end&&s<=0){T.end=0;T.left=0;s=0;toast('끝. 들어가서 찢어.')}
  const r=Math.ceil(s);o.textContent=String(r/60|0).padStart(2,'0')+':'+String(r%60).padStart(2,'0');
  $('#tgo').textContent=T.end?'잠깐 멈춤':s<1800&&s>0?'이어서':'시작';
  let el=(1800-s)/60,cur=-1;
  LAST.forEach((l,i)=>{const p=Math.max(0,Math.min(1,el/l.m));const a=$(`[data-b="${i}"]`);a.style.setProperty('--w',p*100+'%');a.classList.toggle('past',p>.5);if(el>=0&&el<l.m&&T.end)cur=i;el-=l.m});
  $$('.blk').forEach((b,i)=>b.classList.toggle('now',i===cur));
  if(cur>=0&&cur!==T.cur){if(T.cur>=0)toast('다음: '+LAST[cur].t);T.cur=cur}
}

/* ---------- 용어집 ---------- */
const G={v:'t',w:'all',q:'',hide:false,fav:false};
const CHO='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ',SING={ㄲ:'ㄱ',ㄸ:'ㄷ',ㅃ:'ㅂ',ㅆ:'ㅅ',ㅉ:'ㅈ'};
const cho=s=>{const c=s.charCodeAt(0)-0xac00;if(c<0||c>11171)return '숫자';const k=CHO[c/588|0];return SING[k]||k};
const ALL=[...TERMS.map(t=>({v:'t',t:t[0],e:t[1],w:t[2],c:t[3],d:t[4]})),...PEOPLE.map(p=>({v:'p',t:p[0],e:p[1],w:p[2],c:'인물',d:p[3]+(p[4]?'. 작품: '+p[4]:'')}))];
function terms(){
  app.innerHTML=`<div class="wrap"><div class="head"><h1>용어집</h1><p>용어 ${TERMS.length}개, 인물 ${PEOPLE.length}명. 뜻을 가리고 떠올린 다음 눌러서 확인해.</p></div>
  <input class="find" id="find" type="search" placeholder="용어, 작품, 사람 찾기" value="${esc(G.q)}" aria-label="용어 찾기">
  <div class="row scroll" style="margin-top:12px">${sg([['t','용어'],['p','인물']],G.v,'v')}<span style="width:8px"></span>${sg(weekList,G.w,'w')}</div>
  <div class="row" style="gap:18px;margin-top:6px">${sw('gh',G.hide,'뜻 가리기')}${sw('gf',G.fav,'별표만')}</div><div id="body" class="terms"></div></div>`;
  const draw=()=>{
    const q=G.q.trim().toLowerCase().replace(/\s/g,''),hit=x=>(x.t+x.e+x.d).toLowerCase().replace(/\s/g,'').includes(q);
    const L=ALL.filter(x=>(q?hit(x):x.v===G.v)&&(G.w==='all'||x.w===G.w)&&(!G.fav||S.fav[x.t])).sort((a,b)=>a.t.localeCompare(b.t,'ko'));
    let h='',k='';for(const x of L){const c=cho(x.t);if(c!==k){k=c;h+=`<h2>${c}</h2>`}h+=`<div class="term"><div><b>${esc(x.t)}</b><small>${esc(x.e)}${x.e?', ':''}${wname(x.w)}</small></div><p class="def">${esc(x.d)}</p><button type="button" class="star" data-f="${esc(x.t)}" aria-pressed="${!!S.fav[x.t]}" aria-label="${esc(x.t)} 별표"><svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z"/></svg></button></div>`}
    $('#body').innerHTML=h||'<p style="padding:32px 0">찾는 말이 없어. 다른 말로 찾아봐.</p>';$('#body').classList.toggle('hide',G.hide);
  };draw();
  $('#find').oninput=e=>{G.q=e.target.value;draw()};
  $$('[data-v]').forEach(b=>b.onclick=()=>{G.v=b.dataset.v;G.q='';terms()});$$('[data-w]').forEach(b=>b.onclick=()=>{G.w=b.dataset.w;terms()});
  $('#gh').onclick=()=>{G.hide=!G.hide;terms()};$('#gf').onclick=()=>{G.fav=!G.fav;terms()};
  $('#body').onclick=e=>{const s=e.target.closest('[data-f]');if(s){const k=s.dataset.f;S.fav[k]=!S.fav[k];save();s.setAttribute('aria-pressed',S.fav[k]);pop(s.firstElementChild);return}const d=e.target.closest('.def');if(d&&G.hide)d.classList.toggle('on')};
}

/* ---------- 영화 음악 ---------- */
const C={w:'all',hide:false};
const srcT=c=>c.s?'슬라이드에 적힘':c.q?'추정':c.g?'장면으로 확인':'영상 제목으로 확인';
function clips(){
  const L=WEEKS.filter(w=>C.w==='all'||w.id===C.w);
  app.innerHTML=`<div class="wrap"><div class="head"><h1>영화 음악</h1><p>수업 영상 ${WEEKS.reduce((n,w)=>n+w.clips.length,0)}개의 영화, 작곡가, 곡 이름. 슬라이드에 제목이 없는 영상은 링크의 제목이나 장면으로 확인했고, 확실하지 않은 건 ‘추정’이라고 적었어.</p></div>
  <div class="row scroll">${sg(weekList,C.w,'w')}</div><div class="row" style="margin-top:6px">${sw('ch',C.hide,'작곡가 가리기')}</div>
  <div id="body" class="${C.hide?'hide':''}">${L.map(w=>`<section class="sect" style="margin-top:28px"><h2 style="margin-bottom:8px">${w.t}</h2><table class="stack clip"><thead><tr><th>영화</th><th>작곡가, 주제</th><th>곡, 장면</th><th>영상</th><th>근거</th></tr></thead><tbody>${w.clips.map(c=>`<tr><td data-l="영화">${esc(c.f||'연주 영상')}</td><td data-l="작곡가"><span class="def">${esc(c.c)}</span></td><td data-l="곡">${esc(c.m)}</td><td data-l="영상"><a href="https://youtu.be/${c.y}" target="_blank" rel="noopener">보기</a></td><td data-l="근거"><span class="src">${srcT(c)}, ${c.p}쪽</span></td></tr>`).join('')}</tbody></table></section>`).join('')}</div></div>`;
  $$('[data-w]').forEach(b=>b.onclick=()=>{C.w=b.dataset.w;clips()});$('#ch').onclick=()=>{C.hide=!C.hide;clips()};
  $('#body').onclick=e=>{const d=e.target.closest('.def');if(d&&C.hide)d.classList.toggle('on')};
}

/* ---------- 카드 ---------- */
const F={w:'all',un:true,q:null,back:false,n:0};
function cards(){
  if(!F.q){const L=ALL.filter(x=>(F.w==='all'||x.w===F.w)&&(!F.un||!S.know[x.t]));F.q=shuffle(L);F.n=L.length;F.back=false}
  const x=F.q[0],done=F.n-F.q.length;
  app.innerHTML=`<div class="wrap"><div class="head"><h1>카드</h1><p>헷갈린다고 한 카드는 네 장 뒤에 다시 나와. 다 알 때까지 안 끝나.</p></div>
  <div class="row scroll">${sg(weekList,F.w,'w')}</div><div class="row" style="margin-top:6px">${sw('un',F.un,'모르는 것만')}</div>
  <div class="deck"><div class="meter" aria-hidden="true"><i style="width:${F.n?done/F.n*100:100}%"></i></div><p class="small mute">${done} / ${F.n}</p>
  ${x?`<button type="button" class="card ${F.back?'back':''}" id="flip" style="margin-top:8px">${F.back?`<p>${esc(x.d)}</p>${x.e?`<span class="small">${esc(x.e)}</span>`:''}`:`<strong>${esc(x.t)}</strong><span class="mute">${wname(x.w)}, ${x.c}</span>`}</button>
  <div class="two">${F.back?'<button type="button" class="btn" id="no">헷갈려</button><button type="button" class="btn pri" id="yes">알아</button>':'<button type="button" class="btn pri" id="f2" style="grid-column:1/-1">뒤집기</button>'}</div><p class="small mute hint">눌러서 뒤집고, 오른쪽으로 밀면 알아, 왼쪽으로 밀면 헷갈려.</p>`
  :`<div class="res"><div><h2>이 묶음은 다 들었다</h2><p style="margin:8px 0 16px">이제 문제로 확인해 봐.</p><div class="row"><a class="btn wht" href="#quiz">문제 풀기</a><button type="button" class="btn" id="again" style="color:var(--ink)">전부 다시</button></div></div><img src="teto.webp" alt="" width="640" height="657"></div>`}</div></div>`;
  $$('[data-w]').forEach(b=>b.onclick=()=>{F.w=b.dataset.w;F.q=null;cards()});$('#un').onclick=()=>{F.un=!F.un;F.q=null;cards()};
  if($('#flip')){drag($('#flip'));if($('#f2'))$('#f2').onclick=flip;if($('#yes')){$('#yes').onclick=()=>fly(1);$('#no').onclick=()=>fly(0)}}
  if($('#again'))$('#again').onclick=()=>{F.un=false;F.q=null;cards()};
}
const flip=()=>{const c=$('#flip');if(!c)return;const f=()=>{F.back=!F.back;cards();mo($('#flip'),[{transform:'perspective(900px) rotateY(-90deg)'},{transform:'none'}],{duration:190,easing:'ease-out'})};const m=mo(c,[{transform:'perspective(900px)'},{transform:'perspective(900px) rotateY(90deg)'}],{duration:140,easing:'ease-in'});m?m.onfinish=f:f()};
const fly=(k,x=0)=>{const c=$('#flip');if(!c||c.dataset.f)return;c.dataset.f=1;const m=mo(c,[{transform:`translateX(${x}px) rotate(${x/22}deg)`},{transform:`translateX(${k?130:-130}%) rotate(${k?18:-18}deg)`,opacity:.3}],{duration:230,easing:'ease-in'});const f=()=>{mark(k);mo($('#flip')||$('.res'),[{transform:'scale(.92)',opacity:0},{transform:'none',opacity:1}],{duration:200})};m?m.onfinish=f:f()};
function drag(c){let x0=null,dx=0;
  c.onpointerdown=e=>{x0=e.clientX;dx=0;try{c.setPointerCapture(e.pointerId)}catch(x){}};
  c.onpointermove=e=>{if(x0===null)return;dx=e.clientX-x0;if(!F.back)dx*=.25;c.style.transform=`translateX(${dx}px) rotate(${dx/22}deg)`;c.dataset.s=F.back&&Math.abs(dx)>40?(dx>0?'알아':'헷갈려'):''};
  c.onpointerup=c.onpointercancel=e=>{if(x0===null)return;x0=null;const d=dx;c.dataset.s='';if(F.back&&Math.abs(d)>90&&e.type==='pointerup')return fly(d>0?1:0,d);c.style.transform='';if(Math.abs(d)>6){mo(c,[{transform:`translateX(${d}px) rotate(${d/22}deg)`},{transform:'none'}],{easing:EASE});c.dataset.m=1;setTimeout(()=>delete c.dataset.m,60)}};
  c.onclick=()=>{if(!c.dataset.m)flip()};
}
const mark=k=>{const x=F.q.shift();if(k)S.know[x.t]=1;else{delete S.know[x.t];F.q.splice(Math.min(4,F.q.length),0,x)}F.back=false;save();cards()};

/* ---------- 문제 ---------- */
const Q={w:'all',k:'all',n:'10',only:false,run:null};
const norm=s=>s.toLowerCase().replace(/[\s〈〉<>‘’'".,:·\-()é]/g,m=>m==='é'?'e':'');
const bank=()=>QUIZ.map((q,i)=>({id:'q'+i,w:q[0],k:q[1],q:q[2],a:q[3],x:q[1]==='m'?q[4]:null,e:q[1]==='m'?q[5]:q[4]}));
const COMPS=[...new Set(FILMS.map(c=>c.c))];
const filmQ=()=>FILMS.filter(c=>!c.q).map((c,i)=>{const same=FILMS.filter(d=>d.f===c.f).map(d=>d.c);const others=shuffle(COMPS.filter(x=>!same.includes(x)&&/예시|주크|1기|3기|카스/.test(x)===/예시|주크|1기|3기|카스/.test(c.c))).slice(0,3);
  return {id:'f'+c.y,w:c.w,k:'f',q:`영화 <${c.f.replace(/ \(.+\)/,'')}>의 ‘${c.m.replace(/[‘’]/g,'')}’. 연결되는 것은?`,a:c.c,x:others,e:`${c.f} – ${c.c}, ${c.m}.`}});
const pool=()=>{let P=[...bank(),...filmQ()];if(Q.only)return P.filter(q=>S.wrong[q.id]);return P.filter(q=>(Q.w==='all'||q.w===Q.w)&&(Q.k==='all'||q.k===Q.k))};
const busy=()=>(route==='quiz'&&Q.run)||(route==='cards'&&F.back)||(route==='last30')||document.activeElement?.matches?.('input');
const GOOD=['제대로 들었네','이건 인정','오, 귀가 열렸다','맞았어. 다음'],BAD=['엿이나 들어','다시 듣고 와','이걸 틀려?','귀 막고 들었지'];
function quiz(){
  if(Q.run)return Q.run.match?matchUI():Q.run.i<Q.run.L.length?ask():result();
  const wn=[...bank(),...filmQ()].filter(q=>S.wrong[q.id]).length;if(!wn)Q.only=false;const n=pool().length;
  app.innerHTML=`<div class="wrap"><div class="head"><h1>문제</h1><p>객관식, OX, 단답, 영화 연결까지 ${QUIZ.length+filmQ().length}문제. 틀리면 따로 모이고, 다시 맞히면 빠져.</p></div><div class="set">
  <fieldset><legend>범위</legend><div class="row">${sg(weekList,Q.only?'':Q.w,'w')}${wn?`<button type="button" class="chip" id="only" aria-pressed="${Q.only}">틀린 문제 ${wn}개</button>`:''}</div></fieldset>
  <fieldset><legend>유형</legend><div class="row">${sg([['all','섞어서'],['m','객관식'],['o','OX'],['w','단답'],['f','영화 연결']],Q.k,'k')}</div></fieldset>
  <fieldset><legend>개수</legend><div class="row">${sg([['10','10문제'],['20','20문제'],['999','전부']],Q.n,'n')}</div></fieldset>
  <div class="row"><button type="button" class="btn pri" id="go" ${n?'':'disabled'}>${Math.min(n,+Q.n)}문제 시작</button><button type="button" class="btn" id="mt">짝 맞추기</button></div>
  ${S.done?`<p class="mute">지금까지 ${S.done}문제 풀었어.${S.best?' 짝 맞추기 최고 기록 '+S.best.toFixed(1)+'초.':''}</p>`:''}</div></div>`;
  $$('[data-w]').forEach(b=>b.onclick=()=>{Q.w=b.dataset.w;Q.only=false;quiz()});$$('[data-k]').forEach(b=>b.onclick=()=>{Q.k=b.dataset.k;Q.only=false;quiz()});$$('[data-n]').forEach(b=>b.onclick=()=>{Q.n=b.dataset.n;quiz()});
  if($('#only'))$('#only').onclick=()=>{Q.only=!Q.only;quiz()};
  $('#go').onclick=()=>begin(shuffle(pool()).slice(0,+Q.n));$('#mt').onclick=startMatch;
}
const begin=L=>{Q.run={L:L.map(q=>({...q,o:q.x?shuffle([q.a,...q.x]):q.k==='o'?[true,false]:null})),i:0,ok:0,miss:[],ans:undefined};quiz();scrollTo(0,0)};
function ask(){
  const R=Q.run,q=R.L[R.i],A=R.ans!==undefined,ok=A&&R.ok1,lab=v=>v===true?'O 맞다':v===false?'X 틀리다':esc(v);
  const right=q.k==='w'?q.a[0]:q.a;
  app.innerHTML=`<div class="wrap quiz ${A?'has':''}"><div class="row" style="justify-content:space-between"><span class="mute">${R.i+1} / ${R.L.length}, ${wname(q.w)}</span><button type="button" class="chip" id="quit">그만하기</button></div><div class="meter"><i style="width:${(R.i+(A?1:0))/R.L.length*100}%"></i></div>
  <h2>${esc(q.q)}</h2>${q.o?`<div class="opts">${q.o.map((v,i)=>`<button type="button" class="opt ${A?(v===q.a?'ok':v===R.ans?'no':''):''}" data-o="${i}" ${A?'disabled':''}><i>${i+1}</i><span>${lab(v)}</span></button>`).join('')}</div>`
  :`<form class="row" id="wf"><input class="find" id="wi" style="flex:1 1 220px" autocomplete="off" aria-label="답" placeholder="답 쓰기" value="${A?esc(R.ans):''}" ${A?'disabled':''}><button class="btn pri" ${A?'disabled':''}>확인</button></form>`}
  ${A?`<div class="fb ${ok?'good':'bad'}" role="status"><img src="${ok?'face':'teto'}.webp" alt="" width="${ok?72:130}"><div><strong>${ok?R.say:R.say}</strong>${ok?'':`<p>정답은 <b>${lab(right)}</b></p>`}<p>${esc(q.e)}</p><div class="row"><button type="button" class="btn pri" id="nx">${R.i+1<R.L.length?'다음 문제':'결과 보기'}</button>${q.k==='w'&&!ok?'<button type="button" class="chip" id="fine">맞게 쓴 거야</button>':''}</div></div></div>`:''}</div>`;
  if(!A)rise([$('.quiz h2'),...$$('.opt')]);
  $('#quit').onclick=()=>{Q.run=null;quiz()};
  $$('[data-o]').forEach(b=>b.onclick=()=>answer(q.o[b.dataset.o]));
  if($('#wf')){$('#wf').onsubmit=e=>{e.preventDefault();const v=$('#wi').value.trim();if(v)answer(v)};if(!A)$('#wi').focus()}
  if(A){if(!ok)mo($('.opt.no')||$('#wi'),[{transform:'translateX(-8px)'},{transform:'translateX(8px)'},{transform:'translateX(-4px)'},{transform:'none'}],{duration:260});else pop($('.opt.ok i'));$('#nx').onclick=nextQ;$('#nx').focus({preventScroll:true});if(innerWidth>700)$('.fb').scrollIntoView({block:'nearest'});if($('#fine'))$('#fine').onclick=()=>{R.ok++;R.ok1=true;R.miss.pop();delete S.wrong[q.id];save();nextQ()}}
}
function answer(v){const R=Q.run,q=R.L[R.i];R.ans=v;R.ok1=q.k==='w'?q.a.some(a=>norm(a)===norm(v)):v===q.a;S.done++;if(R.ok1){R.ok++;delete S.wrong[q.id]}else{R.miss.push(q);S.wrong[q.id]=(S.wrong[q.id]||0)+1}const P=R.ok1?GOOD:BAD;R.say=P[Math.random()*P.length|0];save();ask()}
const nextQ=()=>{const R=Q.run;R.i++;R.ans=undefined;quiz();scrollTo(0,0)};
function result(){
  const R=Q.run,p=Math.round(R.ok/R.L.length*100);
  app.innerHTML=`<div class="wrap quiz"><div class="res"><div><b data-n="${p}" data-u="점">${p}점</b><p style="margin:8px 0 18px;font-size:18px">${R.L.length}문제 중 ${R.ok}개. ${p===100?'더 들을 게 없다.':p>=80?'거의 다 들렸어.':p>=50?'반은 흘려들었네.':'정리본부터 다시 듣자.'}</p><div class="row">${R.miss.length?'<button type="button" class="btn wht" id="rm">틀린 것만 다시</button>':''}<button type="button" class="btn" id="new" style="color:var(--ink)">새로 풀기</button></div></div><img src="teto.webp" alt="" width="640" height="657"></div>
  ${R.miss.length?`<section class="sect"><h2>틀린 문제</h2><ul class="lists" style="margin-top:12px">${R.miss.map(q=>`<li><b>${esc(q.q)}</b><div><span class="ac">${q.a===true?'O':q.a===false?'X':esc(q.k==='w'?q.a[0]:q.a)}</span><br>${esc(q.e)}</div></li>`).join('')}</ul></section>`:''}</div>`;
  count($('.res b'));if(p>=80)party();if($('#rm'))$('#rm').onclick=()=>begin(shuffle(R.miss));$('#new').onclick=()=>{Q.run=null;quiz()};
}
function startMatch(){
  const src=[...PEOPLE.filter(p=>p[4]).map(p=>[p[0],p[4].split(', ')[0]]),...FILMS.filter(c=>!c.q&&!/예시|1기|3기/.test(c.c)).map(c=>[c.c,'영화 <'+c.f+'>'])].filter(p=>!/^영화 [^<]/.test(p[1]));
  const L=[],seen=new Set();for(const p of shuffle(src)){if(seen.has(p[0])||seen.has(p[1]))continue;seen.add(p[0]);seen.add(p[1]);L.push(p);if(L.length===6)break}
  Q.run={match:true,t0:Date.now(),left:6,pen:0,sel:null,tiles:shuffle(L.flatMap((p,i)=>[{i,t:p[0]},{i,t:p[1]}]))};quiz();scrollTo(0,0);
}
function matchUI(){
  const R=Q.run;
  app.innerHTML=`<div class="wrap"><div class="head"><h1>짝 맞추기</h1><p>작곡가와 작품, 작곡가와 영화를 이어 봐. 틀리면 1초씩 늘어나.</p></div><div class="tiles" id="body">${R.tiles.map((t,n)=>`<button type="button" class="tile ${t.ok?'gone':''}" data-t="${n}" aria-pressed="false">${esc(t.t)}</button>`).join('')}</div><div class="row" style="margin-top:18px"><button type="button" class="btn" id="quit">그만하기</button></div></div>`;
  $('#quit').onclick=()=>{Q.run=null;quiz()};
  $('#body').onclick=e=>{const b=e.target.closest('.tile');if(!b)return;const n=+b.dataset.t;
    if(R.sel===null){R.sel=n;b.setAttribute('aria-pressed',true);return}
    const a=$(`[data-t="${R.sel}"]`),A=R.tiles[R.sel],B=R.tiles[n];a.setAttribute('aria-pressed',false);if(R.sel===n){R.sel=null;return}R.sel=null;
    if(A.i===B.i){A.ok=B.ok=1;[a,b].forEach(x=>{const m=mo(x,[{transform:'scale(1)'},{transform:'scale(1.1)'},{transform:'scale(.6)',opacity:0}],{duration:260});m?m.onfinish=()=>x.classList.add('gone'):x.classList.add('gone')});if(!--R.left){const s=(Date.now()-R.t0)/1000+R.pen,rec=!S.best||s<S.best;if(rec)S.best=s;save();
      app.innerHTML=`<div class="wrap quiz"><div class="res"><div><b>${s.toFixed(1)}초</b><p style="margin:8px 0 18px;font-size:18px">${rec?'최고 기록이야.':'최고 기록은 '+S.best.toFixed(1)+'초.'}</p><div class="row"><button type="button" class="btn wht" id="rm">한 판 더</button><button type="button" class="btn" id="new" style="color:var(--ink)">문제로 가기</button></div></div><img src="teto.webp" alt="" width="640" height="657"></div></div>`;Q.run=null;if(rec)party();$('#rm').onclick=startMatch;$('#new').onclick=quiz}}
    else{R.pen++;[a,b].forEach(x=>{x.classList.add('bad');setTimeout(()=>x.classList.remove('bad'),450)})}};
}

/* ---------- 러너 ---------- */
const R0={w:'all'};
const short=t=>t.length<=13;
function runPool(w){
  const P=[];const two=a=>shuffle(a).slice(0,3);
  for(const q of [...bank(),...filmQ()]){if(!q.x||typeof q.a!=='string')continue;const x=q.x.filter(short);if(short(q.a)&&x.length>1)P.push({id:q.id,w:q.w,q:q.q,a:q.a,x,e:q.e})}
  for(const t of TERMS){const [n,,wk0,c,d]=t;if(!short(n)||d.includes(n))continue;const x=TERMS.filter(o=>o!==t&&o[3]===c&&short(o[0])&&!d.includes(o[0])).map(o=>o[0]);if(x.length<2)continue;let q=d.split('. ')[0];if(q.length<14)q=d.split('. ').slice(0,2).join('. ');P.push({id:'t:'+n,w:wk0,q:q.replace(/\.$/,''),a:n,x:two(x),e:t[1]})}
  for(const p of PEOPLE){if(!p[4]||!short(p[0]))continue;const g=p[4].split(', ')[0];if(/^(영화|교향시$|바이올린|교향곡)/.test(g))continue;P.push({id:'p:'+p[0],w:p[2],q:`<${g}>, 누구 작품?`,a:p[0],x:two(PEOPLE.filter(o=>o!==p&&short(o[0])&&!o[4].includes(g)).map(o=>o[0])),e:p[3]})}
  if(w==='miss')return P.filter(q=>S.wrong[q.id]);
  return P.filter(q=>w==='all'||q.w===w);
}
const runner=makeRunner({pool:runPool,esc,RM,best:()=>S.runBest||0,
  onRight:q=>{S.done++;delete S.wrong[q.id];save()},onWrong:q=>{S.done++;S.wrong[q.id]=(S.wrong[q.id]||0)+1;save()},
  onEnd:g=>{if(!g){if(route==='run')run();return}S.runs=(S.runs||0)+1;const r=g.score>(S.runBest||0);if(r)S.runBest=g.score;save();return r}});
function run(){
  const miss=runPool('miss').length;if(R0.w==='miss'&&!miss)R0.w='all';
  app.innerHTML=`<div class="rs"><div class="rsin"><h1>정답 러너</h1><p>문제를 읽고 정답이 적힌 스크린 앞으로 갈아타. 하트 세 개가 다 닳으면 끝이야.</p>
  <dl><div><dt>최고</dt><dd data-n="${S.runBest||0}" data-u="점">${S.runBest||0}점</dd></div><div><dt>달린 횟수</dt><dd data-n="${S.runs||0}" data-u="번">${S.runs||0}번</dd></div></dl></div><div class="rsdoll"><img src="doll.webp" alt="달릴 준비를 하는 빨간 머리 인형" width="360" height="770"></div></div>
  <div class="wrap runset"><h2>범위</h2><div class="row scroll">${sg([...weekList,...(miss?[['miss','틀린 것 '+miss]]:[])],R0.w,'w')}</div>
  <button type="button" class="btn pri wide big" id="rgo">${runPool(R0.w).length}문제 중에서 달리기</button>
  <ul class="bul"><li>화면을 좌우로 밀거나, 아래 답 버튼을 누르면 그 길로 가. 키보드는 ← → 와 1, 2, 3.</li><li>연속으로 맞히면 점수가 커지고, 열 번 이어지면 하트가 하나 돌아와.</li><li>여섯 문제를 맞힐 때마다 Andante에서 Presto까지 빨라져.</li><li>틀리면 멈춰서 정답을 보여 줘. 틀린 문제는 ‘문제’ 메뉴에도 모여.</li><li>배경음악은 오펜바흐의 캉캉이야. 소리는 게임 안에서 끌 수 있어.</li></ul></div>`;
  $$('[data-w]').forEach(b=>b.onclick=()=>{R0.w=b.dataset.w;run()});$('#rgo').onclick=()=>runner.start(R0.w);$$('dd[data-n]').forEach(count);
}

/* ---------- 키보드 ---------- */
addEventListener('keydown',e=>{
  if(runner.on)return;if(e.target.matches('input,select')||e.metaKey||e.ctrlKey||e.altKey)return;
  if(route==='cards'&&F.q&&F.q[0]){if(e.key===' '){e.preventDefault();flip()}else if(F.back&&e.key==='ArrowRight')fly(1);else if(F.back&&e.key==='ArrowLeft')fly(0)}
  if(route==='quiz'&&Q.run&&!Q.run.match&&Q.run.ans===undefined){const q=Q.run.L[Q.run.i],n=+e.key-1;if(q&&q.o&&n>=0&&n<q.o.length)answer(q.o[n])}
});

/* ---------- 이동 ---------- */
const V={home,notes,must,quiz,run,cards,summary,terms,clips,last30};
let route='home',first=true,token=0;const seen=new Set(['home','quiz','run']);
const go=(h,top)=>{if(location.hash===h)render();else location.hash=h;if(top)scrollTo(0,0)};
const skel=()=>`<div class="wrap" aria-busy="true"><div class="bone" style="width:46%;height:44px"></div><div class="bone" style="width:82%"></div><div class="bone" style="width:100%;height:44px;border-radius:22px;margin:22px 0"></div>${[70,92,84,60,88,76].map(w=>`<div class="bline"><div class="bone" style="width:${w*.6}%;height:20px"></div><div class="bone" style="width:${w}%"></div><div class="bone" style="width:${w*.8}%"></div></div>`).join('')}</div>`;
function draw(top=true){
  const h=location.hash.slice(1),sec=SECS.find(s=>s.id===h);
  route==='notes'?notes(sec&&top?h:undefined):V[route]();
}
function render(){
  if(runner.on)runner.quit();
  const h=location.hash.slice(1),sec=SECS.find(s=>s.id===h),old=route,t=++token;
  route=sec?'notes':V[h]?h:'home';
  const ix=r=>NAV.findIndex(n=>n[0]===r),dir=Math.sign(ix(route)-ix(old));
  $$('#nav a').forEach(a=>a.getAttribute('href')==='#'+route?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  moveLine(!first);root.classList.remove('up');scrollTo(0,0);lastY=0;
  const show=()=>{if(t!==token)return;draw();const side=innerWidth>=1040;
    if(!first&&dir)mo(app,[{opacity:0,transform:side?`translateY(${dir*18}px)`:`translateX(${dir*36}px)`},{opacity:1,transform:'none'}],{duration:260});
    rise($$('.steps a,.rb,.sec,.one,.qa,.term,.blk,.set>*,.runset>*',app).filter(e=>e.getBoundingClientRect().top<innerHeight));first=false};
  if(seen.has(route)||RM)show();else{seen.add(route);app.innerHTML=skel();setTimeout(show,first?0:260)}
}
addEventListener('hashchange',render);
render();sync();
}
