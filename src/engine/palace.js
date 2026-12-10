
{
/* ---------- basics ---------- */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const L='ABCDE';
const D=JSON.parse($('#palace-data').textContent);
const CARDS=D.cards,BY={};CARDS.forEach((c,i)=>{c.ord=i;BY[c.id]=c});

/* ---------- motion: every animation names its job ---------- */
const JOBS=new Set(['CUE','FEEDBACK','CONTRAST','MECHANISM','PROGRESS']);
const RM=window.matchMedia?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
function anim(el,frames,opts,job){
  if(!JOBS.has(job))throw new Error('animation without a job');
  if(!el)return null;
  const end=frames[frames.length-1];
  if(RM.matches||!el.animate){ /* reduced motion: jump to the end state */
    if('opacity' in end)el.style.opacity=end.opacity;if('transform' in end)el.style.transform=end.transform;return null}
  return el.animate(frames,Object.assign({duration:400,easing:'cubic-bezier(.2,.7,.2,1)',fill:'both'},opts));
}

/* ---------- rooms, icons, anchors (all from data) ---------- */
const META=D.meta;
const ROOMS=D.rooms.map((r,i)=>Object.assign({i,short:r.short||r.name},r));
const RBY={};ROOMS.forEach(r=>RBY[r.id]=r);
const ICON={};ROOMS.forEach(r=>ICON[r.id]=r.icon);
const ico=(id,cls='')=>`<svg viewBox="0 0 24 24" aria-hidden="true" class="${cls}">${ICON[id]}</svg>`;
const taskLbl=r=>RBY[r].task?` · Task ${RBY[r].task}`:'';
const chip=r=>`<span class="chip" style="--rc:${RBY[r].color}">${ico(r)}${esc(RBY[r].name)}${taskLbl(r)}</span>`;
const ANCH={};Object.entries(D.anchors||{}).forEach(([k,a])=>ANCH[k]=[a.name,a.hook,a.svg||'',a.emoji||'',a.vb||24]);
const asvg=a=>{const x=ANCH[a];if(!x)return'';return x[3]?`<span class="emo" aria-hidden="true">${x[3]}</span>`:`<svg viewBox="0 0 ${x[4]} ${x[4]}" aria-hidden="true"${x[4]>24?' style="stroke-width:3"':''}>${x[2]}</svg>`};
const anchorHtml=(a,extra='')=>ANCH[a]?`<div class="anchor"${extra}>${asvg(a)}<div><b>${esc(ANCH[a][0])}</b><br><span class="small">${esc(ANCH[a][1])}</span></div></div>`:'';

/* ---------- state ---------- */
const KEY=META.key;
const blank=()=>({v:1,cards:{},days:{},kn:[],mode:'choose',here:ROOMS[0].id,scanI:0,walkI:0,whyOpen:{},theory:{done:{},checks:{},open:null}});
/* progress from an older trainer for this domain is carried over once (META.migrate) */
function migrate(m){try{const t=localStorage.getItem(m.from);if(!t)return null;const o=JSON.parse(t),S=blank(),ids=new Set(CARDS.map(c=>c.id));
  const isoUTC=n=>new Date(n*864e5).toISOString().slice(0,10),isoMs=ms=>{const d=new Date(ms);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  if(m.kind==='d3'&&o.c){for(const id in o.c){const c=o.c[id];if(!ids.has(id)||!c.b)continue;S.cards[id]={box:c.b,due:isoUTC(c.due),seen:c.n||1,right:c.r?1:0,wrong:c.r?0:1,last:isoUTC(c.last||c.due)}}
    for(const d in (o.log||{}))S.days[isoUTC(+d)]=o.log[d];S.kn=Object.keys(o.kn||{}).filter(id=>ids.has(id));S.mode=o.mode==='type'?'type':'choose'}
  else if(m.kind==='d4'&&o.box){for(const id in o.box){if(!ids.has(id)||!o.box[id])continue;S.cards[id]={box:o.box[id],due:isoMs(o.due[id]||Date.now()),seen:o.seen&&o.seen[id]||1,right:0,wrong:0,last:isoMs(o.due[id]||Date.now())}}
    Object.assign(S.days,o.days||{});S.kn=Object.keys(o.kn||{}).filter(id=>ids.has(id));S.mode=o.mode==='type'?'type':'choose'}
  else return null;S.migrated=m.from;return S}catch(e){return null}}
function load(){try{const t=localStorage.getItem(KEY);if(t){const o=JSON.parse(t);if(o&&typeof o.cards==='object')return Object.assign(blank(),o)}}catch(e){}
  if(META.migrate){const m=migrate(META.migrate);if(m){try{localStorage.setItem(KEY,JSON.stringify(m))}catch(e){}return m}}return blank()}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
let S=load();
let NOW=null;
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const today=()=>NOW||iso(new Date());
const addDays=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return iso(d)};

/* ---------- Leitner: boxes 1-5 at 0/1/3/7/16 days ---------- */
const IV=[0,0,1,3,7,16];
/* shared log of missed questions (key aip-missed-v1); the practice site's review queue reads it for history and retries */
const MKEY='aip-missed-v1';
function logAnswer(c,ok,yours,undo){try{let o=null;try{o=JSON.parse(localStorage.getItem(MKEY)||'null')}catch(e){}if(!o||o.v!==1||typeof o.items!=='object')o={v:1,items:{}};
  const g=META.domain+':'+c.id,x=o.items[g],d=today();
  if(undo){if(!x)return;x.n=Math.max(0,(x.n||1)-1);if(!x.n)delete o.items[g];else x.open=x.prevOpen??0}
  else if(!ok){o.items[g]={n:(x?x.n||0:0)+1,first:x&&x.first||d,last:d,yours:String(yours||'').slice(0,400),from:'palace',open:1,prevOpen:x?x.open||0:0}}
  else if(x&&x.open){x.open=0;x.fixed=d}else return;
  localStorage.setItem(MKEY,JSON.stringify(o))}catch(e){}}
function review(st,id,right,day){
  const c=st.cards[id]||{box:0,seen:0,right:0,wrong:0};
  const b=Math.max(1,c.box), nb=right?Math.min(5,b+1):1;
  st.cards[id]={box:nb,due:addDays(day,IV[nb]),seen:c.seen+1,right:c.right+(right?1:0),wrong:c.wrong+(right?0:1),last:day};
  st.days[day]=(st.days[day]||0)+1;return st.cards[id];
}
function dueList(st,day){return CARDS.filter(c=>{const s=st.cards[c.id];return s&&s.due<=day}).sort((a,b)=>{const x=st.cards[a.id],y=st.cards[b.id];return x.due<y.due?-1:x.due>y.due?1:(x.box-y.box)||(b.yield-a.yield)||(a.ord-b.ord)})}
function newList(st){return CARDS.filter(c=>!st.cards[c.id]).sort((a,b)=>(b.yield-a.yield)||(a.ord-b.ord))}
function interleave(pool,n){ /* never more than 2 in a row from one room */
  const out=[],rest=pool.slice();
  while(out.length<n&&rest.length){const k=out.length,blocked=k>=2&&out[k-1].room===out[k-2].room?out[k-1].room:null;
    const i=rest.findIndex(c=>c.room!==blocked);if(i<0)break;out.push(rest.splice(i,1)[0])}
  return out;
}
const buildSession=(st,day,n=20)=>interleave(dueList(st,day).concat(newList(st)),n);
function nextDue(st){let m=null;for(const k in st.cards){const d=st.cards[k].due;if(!m||d<m)m=d}return m}
function streak(st){let d=today(),n=0;if(!st.days[d])d=addDays(d,-1);while(st.days[d]){n++;d=addDays(d,-1)}return n}
function roomStatus(r){const cs=CARDS.filter(c=>c.room===r),seen=cs.filter(c=>S.cards[c.id]);if(!seen.length)return'new';
  return cs.every(c=>(S.cards[c.id]?.box||0)>=4)?'mastered':'learning'}
window.PALACE={review,buildSession,interleave,dueList,newList,addDays,IV,CARDS,ANCH,choicesFor:c=>choicesFor(c),setNow:d=>{NOW=d},blank,
  get state(){return S},set state(v){S=v},MECH:null,PAIRS:null,JOBS};

/* ---------- top: today card + floor plan ---------- */
function renderToday(){
  const day=today(),due=dueList(S,day).length,nw=newList(S).length,newToday=Math.max(0,Math.min(20-Math.min(due,20),nw));
  $('#today').innerHTML=`<div class="row" style="justify-content:space-between"><h2>Today’s session</h2><span class="small mut">${esc(day)}</span></div>
  <div class="nums"><div class="num"><b>${due}</b><span class="small">due</span></div><div class="num"><b>${newToday}</b><span class="small">new</span></div><div class="num"><b>${streak(S)}</b><span class="small">day streak</span></div></div>
  <div class="row"><span class="small mut">Answer by</span><div class="seg" role="group" aria-label="Answer mode"><button data-mode="choose" aria-pressed="${S.mode==='choose'}">Choosing</button><button data-mode="type" aria-pressed="${S.mode==='type'}">Typing</button></div></div>
  <div class="row"><button class="pri" id="start" ${due+newToday?'':'disabled'}>Start session</button><span class="small mut">${due+newToday?`${Math.min(20,due+newToday)} cards, due first, rooms interleaved`:esc(caughtUp())}</span></div>
  <ol class="small mut" style="margin:4px 0 0;padding-left:20px"><li>Read the trigger: the deciding constraints of a real question.</li><li>Produce the answer: pick <kbd>1</kbd>–<kbd>4</kbd> or type a few words.</li><li>Say how sure you are: <kbd>S</kbd> or <kbd>U</kbd>.</li><li>Reveal with <kbd>Space</kbd>, read the trap and anchor, then <kbd>→</kbd>.</li></ol>
  <p class="small mut" style="margin:0">Boxes 1–5 come back after 0, 1, 3, 7 and 16 days. Wrong answers restart at box 1.</p>`;
  $$('#today [data-mode]').forEach(b=>b.onclick=()=>{S.mode=b.dataset.mode;save();renderToday();if(SES&&SES.phase==='answer')renderCard()});
  const st=$('#start');if(st)st.onclick=startSession;
}
function caughtUp(){const n=nextDue(S),t=addDays(today(),1);return !n?'Nothing scheduled':n<=t?'All caught up – next cards due tomorrow':`All caught up – next cards due ${n}`}
const NARROW=window.matchMedia?matchMedia('(max-width: 560px)'):{matches:false};
let POS=[],VB='';
function layout(){const k=NARROW.matches?3:4;POS=ROOMS.map((r,i)=>{const row=Math.floor(i/k),col=row%2?k-1-i%k:i%k;return{x:6+col*98,y:6+row*94}});VB=`0 0 ${k*98+4} ${Math.ceil(ROOMS.length/k)*94+4}`}
layout();if(NARROW.addEventListener)NARROW.addEventListener('change',()=>{layout();renderPlan()});
function renderPlan(){
  const cx=i=>POS[i].x+46,cy=i=>POS[i].y+42;
  const path=ROOMS.map((r,i)=>`${i?'L':'M'}${cx(i)} ${cy(i)}`).join('');
  const rooms=ROOMS.map((r,i)=>{const st=roomStatus(r.id),cs=CARDS.filter(c=>c.room===r.id),m=cs.filter(c=>(S.cards[c.id]?.box||0)>=4).length;
    return `<g class="rm ${st}${TAB==='learn'&&LR.room===r.id?' studying':''}" data-room="${r.id}" tabindex="0" role="button" aria-label="${esc(r.name)}, ${st}, ${m} of ${cs.length} mastered"><rect class="base" x="${POS[i].x}" y="${POS[i].y}" width="92" height="84" rx="8"/><rect x="${POS[i].x}" y="${POS[i].y}" width="92" height="7" rx="3" fill="${r.color}"/><g transform="translate(${POS[i].x+8},${POS[i].y+15}) scale(.9)"><g class="ico" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICON[r.id]}</g></g><text x="${POS[i].x+8}" y="${POS[i].y+60}">${esc(r.short)}</text><text class="cnt" x="${POS[i].x+8}" y="${POS[i].y+76}">${m}/${cs.length}${r.task?' · '+r.task.split(' · ')[0]+(r.task.includes(' · ')?'+':''):''}</text></g>`}).join('');
  const hi=Math.max(0,ROOMS.findIndex(r=>r.id===S.here));
  $('#plan').innerHTML=`<svg viewBox="${VB}" role="img" aria-label="Floor plan of ${ROOMS.length} rooms"><path class="walkpath" d="${path}"/>${rooms}<g id="walker" style="transform:translate(${cx(hi)+28}px,${cy(hi)-24}px)"><circle r="8" fill="var(--ink)" stroke="var(--bg)" stroke-width="2.5"/><circle r="3" fill="var(--bg)"/></g></svg>`;
  $$('#plan .rm').forEach(g=>{const go=()=>openRoom(g.dataset.room,true);g.onclick=go;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}});
}
function moveWalker(room){ /* JOB: PROGRESS — walker steps to the learner's current room */
  const from=Math.max(0,ROOMS.findIndex(r=>r.id===S.here)),to=Math.max(0,ROOMS.findIndex(r=>r.id===room));S.here=room;save();
  const w=$('#walker');if(!w)return;const t=i=>`translate(${POS[i].x+74}px,${POS[i].y+18}px)`;
  w.style.transform=t(to);anim(w,[{transform:t(from)},{transform:t(to)}],{duration:500},'PROGRESS');
}

/* ---------- tabs ---------- */
const TABS=[['session','Session'],['learn','Learn'],['stem-scan','Stem scan'],['palace-walk','Palace walk'],['contrast','Contrast drill'],['mechanisms','Mechanisms'],['map','Map'],['progress','Progress']];
let TAB='session';
$('#tabs').innerHTML=TABS.map(([id,n])=>`<button role="tab" id="t-${id}" aria-controls="p-${id}" data-tab="${id}">${n}</button>`).join('');
$$('#tabs button').forEach(b=>b.onclick=()=>show(b.dataset.tab));
function show(t){TAB=t;$$('#tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===t));
  TABS.forEach(([id])=>$('#p-'+id).hidden=id!==t);
  try{if(location.hash!=='#'+t)history.replaceState(null,'','#'+t)}catch(e){}
  ({session:renderSession,learn:renderLearn,'stem-scan':renderScan,'palace-walk':renderWalk,contrast:renderContrast,mechanisms:renderMech,map:renderMap,progress:renderProgress})[t]();}
window.addEventListener('hashchange',()=>{const t=location.hash.slice(1);if(TABS.some(x=>x[0]===t)&&t!==TAB)show(t)});

/* ---------- session ---------- */
let SES=null;
const STOP=new Set('a an the and or of to for on in with via by per as is be at from into each only one then it its use using'.split(' '));
const toks=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w&&!STOP.has(w));
function grade(typed,ans){const A=[...new Set(toks(ans))],T=toks(typed);if(!A.length||!T.length)return false;
  const h=A.filter(w=>T.some(t=>t===w||(t.length>3&&w.length>3&&(w.startsWith(t)||t.startsWith(w))))).length;return h/A.length>=0.34}
const jac=(a,b)=>{const A=new Set(toks(a)),B=new Set(toks(b));let i=0;A.forEach(w=>{if(B.has(w))i++});return i/(A.size+B.size-i||1)};
function choicesFor(c){const pool=shuffle(CARDS.filter(x=>x.room===c.room&&x.id!==c.id&&x.answer!==c.answer&&x.answer!==c.trap&&jac(x.answer,c.answer)<.3));
  const out=[c.answer,c.trap];for(const x of pool){if(out.length>=4)break;if(!out.includes(x.answer))out.push(x.answer)}return shuffle(out)}
function startCustom(q,label){if(!q.length)return;SES={q,i:0,n:0,right:0,sureWrong:0,label,missed:[]};nextCard(true);show('session');renderToday()}
function startSession(){const q=buildSession(S,today());if(!q.length){renderToday();return}
  SES={q,i:0,n:0,right:0,sureWrong:0,missed:[]};nextCard(true);show('session');renderToday()}
function nextCard(first){if(!first)SES.i++;if(SES.i>=SES.q.length){SES.done=true;renderSession();renderToday();renderPlan();return}
  const c=SES.q[SES.i];Object.assign(SES,{phase:'answer',pick:null,typed:'',sure:null,isRight:null,prev:null,opts:choicesFor(c)});
  renderSession()}
function renderSession(){
  const P=$('#p-session');
  if(!SES){const day=today(),n=buildSession(S,day).length;
    P.innerHTML=n?`<div class="empty"><h2>Ready when you are</h2><p>Today’s queue has ${n} cards. Press <b>Start session</b> above. Keys: <kbd>1</kbd>–<kbd>4</kbd> choose, <kbd>S</kbd>/<kbd>U</kbd> sure or unsure, <kbd>Space</kbd> reveal, <kbd>→</kbd> next.</p><p class="mut">Each card gives you the deciding constraints of a real practice question. Produce the answer before you see it.</p></div>`
      :`<div class="empty"><h2>${esc(caughtUp())}</h2><p class="mut">Use Learn, Stem scan, Contrast drill or Mechanisms while you wait.</p></div>`;return}
  if(SES.done){const M=SES.missed||[];P.innerHTML=`<div class="empty"><h2>Session done</h2><p>${SES.n} reviewed · ${SES.right} right · ${SES.sureWrong} sure-but-wrong.</p><p class="mut">${esc(caughtUp())}. Missed cards went back to box 1 and return today.</p>
    <div class="row" style="justify-content:center">${M.length?`<button class="pri" id="retrym">Retry the ${M.length} missed now</button>`:''}<button ${M.length?'':'class="pri" '}id="again">Start another session</button></div></div>
    ${M.length?`<section class="missed" aria-labelledby="mh"><h2 id="mh">Questions you missed (${M.length})</h2>${M.map((m,i)=>`<article class="mq" style="--rc:${RBY[m.c.room].color}"><div class="hd">${chip(m.c.room)}<span class="small mut">${m.c.refs.map(esc).join(', ')}${m.sure?' · you were sure':''}</span></div>
     <p class="mtrig">${esc(m.c.trigger)}</p>
     <div class="mrow bad"><span class="lbl">Your answer</span><span>${m.yours?esc(m.yours):'<i>nothing typed</i>'}</span></div>
     <div class="mrow good"><span class="lbl">Correct answer</span><span>${esc(m.c.answer)}</span></div>
     <p class="small"><b>Why:</b> ${esc(m.c.trapWhy)}</p>
     <details><summary>Full question</summary><p class="qstem">${esc(m.c.stem)}</p><ol class="qopts" type="A">${m.c.options.map(o=>`<li class="${o.correct?'ok':''}">${o.correct?'✓ ':''}${esc(o.text)}</li>`).join('')}</ol><p class="small">${esc(m.c.explanation)}</p></details></article>`).join('')}</section>`:`<p class="mut" style="text-align:center">No misses this session.</p>`}`;
    $('#again').onclick=()=>{SES=null;startSession()};const rm=$('#retrym');if(rm)rm.onclick=()=>startCustom(shuffle(M.map(m=>m.c)),'Retry missed');return}
  renderCard();
}
function renderCard(){
  const c=SES.q[SES.i],P=$('#p-session'),rev=SES.phase==='back';
  const optHtml=S.mode==='choose'?`<ol class="opts">${SES.opts.map((o,k)=>`<li><button data-k="${k}" aria-pressed="${SES.pick===k}" ${rev?'disabled':''} class="${rev?(o===c.answer?'isright':SES.pick===k?'iswrong':''):''}"><kbd>${k+1}</kbd><span>${esc(o)}</span></button></li>`).join('')}</ol>`
    :`<div style="margin:16px 0"><label class="lbl" for="typed">Type the answer in a few words</label><input id="typed" style="width:100%" autocomplete="off" value="${esc(SES.typed)}" ${rev?'disabled':''} placeholder="a few key words"><span class="small mut">Press Enter to lock it in.</span></div>`;
  P.innerHTML=`<article class="cardx" style="--rc:${RBY[c.room].color}">
   <div class="hd">${chip(c.room)}<span class="small mut">${SES.label?esc(SES.label)+' · ':''}Card ${SES.i+1} of ${SES.q.length}${c.yield>1?' · <span class="badge hy">High-yield</span>':''}</span></div>
   <div class="prog" aria-hidden="true"><i id="pbar" style="transform:scaleX(${(SES.i+(rev?1:0))/SES.q.length})"></i></div>
   <span class="lbl" style="margin-top:14px">Trigger</span><h2 class="trig">${esc(c.trigger)}</h2>
   ${c.type==='multi2'?'<p class="small mut">The source asks for TWO actions; the answer is the pair.</p>':''}
   ${optHtml}
   <div class="row conf" role="group" aria-label="Confidence"><span class="small mut">Before you reveal:</span><button data-sure="1" aria-pressed="${SES.sure===true}" ${rev?'disabled':''}><kbd>S</kbd> Sure</button><button data-sure="0" aria-pressed="${SES.sure===false}" ${rev?'disabled':''}><kbd>U</kbd> Unsure</button>
   <button class="pri" id="reveal" ${canReveal()&&!rev?'':'disabled'}><kbd style="color:inherit">Space</kbd> Reveal</button></div>
   <div id="backside"></div></article>`;
  $$('#p-session [data-k]').forEach(b=>b.onclick=()=>choose(+b.dataset.k));
  $$('#p-session [data-sure]').forEach(b=>b.onclick=()=>setSure(b.dataset.sure==='1'));
  $('#reveal').onclick=reveal;
  const ti=$('#typed');if(ti&&!rev){ti.oninput=()=>{SES.typed=ti.value;$('#reveal').disabled=!canReveal()};ti.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();ti.blur();$('[data-sure="1"]').focus()}};if(SES.phase==='answer'&&!SES.typed)ti.focus()}
  if(rev)renderBack(false);
}
const answered=()=>S.mode==='choose'?SES.pick!==null:SES.typed.trim().length>1;
const canReveal=()=>answered()&&SES.sure!==null;
function choose(k){if(SES.phase==='back')return;SES.pick=k;renderCard()}
function setSure(v){if(SES.phase==='back')return;SES.sure=v;renderCard()}
function reveal(){if(!canReveal()||SES.phase==='back')return;const c=SES.q[SES.i];
  SES.isRight=S.mode==='choose'?SES.opts[SES.pick]===c.answer:grade(SES.typed,c.answer);
  SES.prev=S.cards[c.id]?JSON.parse(JSON.stringify(S.cards[c.id])):null;SES.prevDay=S.days[today()]||0;
  review(S,c.id,SES.isRight,today());SES.n++;if(SES.isRight)SES.right++;if(SES.sure&&!SES.isRight)SES.sureWrong++;
  SES.yours=S.mode==='choose'?SES.opts[SES.pick]:SES.typed.trim();if(!SES.isRight)SES.missed.push({c,yours:SES.yours,sure:SES.sure});logAnswer(c,SES.isRight,SES.yours);
  if(c.keynote&&!S.kn.includes(c.id))S.kn.push(c.id);save();SES.phase='back';renderCard();renderBack(true);renderToday();renderPlan();moveWalker(c.room);
  /* JOB: PROGRESS — the session bar advances only after the learner commits */
  anim($('#pbar'),[{transform:`scaleX(${SES.i/SES.q.length})`},{transform:`scaleX(${(SES.i+1)/SES.q.length})`}],{duration:350},'PROGRESS');}
function regrade(v){const c=SES.q[SES.i];if(SES.isRight===v)return;
  if(SES.prev)S.cards[c.id]=SES.prev;else delete S.cards[c.id];S.days[today()]=SES.prevDay;
  if(SES.isRight)SES.right--;if(SES.sure&&!SES.isRight)SES.sureWrong--;
  if(!SES.isRight){SES.missed=SES.missed.filter(m=>m.c!==c);logAnswer(c,false,'',true)}else logAnswer(c,false,SES.yours);if(!v)SES.missed.push({c,yours:SES.yours,sure:SES.sure});
  SES.isRight=v;review(S,c.id,v,today());if(v)SES.right++;if(SES.sure&&!v)SES.sureWrong++;save();renderCard();renderBack(false);renderToday();renderPlan()}
function renderBack(fresh){
  const c=SES.q[SES.i],ok=SES.isRight,sw=SES.sure&&!ok,sr=SES.sure&&ok,box=S.cards[c.id].box;
  const tv=c.options[c.trapIdx];
  $('#backside').innerHTML=`<div class="back">
   <p class="verdict ${ok?'good':'bad'}">${ok?(sr?'✓ Right, and you were sure.':'✓ Right — confidence is catching up.'):(sw?'✗ Wrong, and you were sure. Look at the trap.':'✗ Not this time.')} <span class="mut small">Now in box ${box}, due ${esc(S.cards[c.id].due)}.</span></p>
   ${S.mode==='type'?`<div class="row small"><span class="mut">You typed “${esc(SES.typed)}”. Auto-check says ${ok?'right':'wrong'}.</span><button data-rg="1">Count as right</button><button data-rg="0">Count as wrong</button></div>`:''}
   <div><span class="lbl">Answer</span><div class="ansbig">${esc(c.answer)}</div></div>
   <div><span class="lbl">Trap</span><span class="trapw" id="trapw"><span class="t0">${esc(c.trap)}</span><span class="t1" aria-label="Trap, struck out">${esc(c.trap)}</span><svg class="crack" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path d="M2 12L14 6L22 14L35 5L46 13L58 6L70 14L82 7L98 11"/></svg></span></div>
   ${!ok?`<p class="reason" id="reason"><b>Reason:</b> ${esc(c.trapWhy)}</p>`:''}
   ${anchorHtml(c.anchor,' id="anchor"')}
   <div class="meta"><span class="mut">Source</span>${c.refs.map(r=>`<span class="badge">${esc(r)}</span>`).join('')}${c.yield>1?`<span class="badge hy">In ${c.yield} files</span>`:'<span class="badge">1 file</span>'}</div>
   ${c.keynote?`<div class="kn"><b>⚠ Keynote (${esc(c.keynote.lvl)})</b> ${esc(c.keynote.note)} <a href="${esc(c.keynote.url)}" target="_blank" rel="noopener">AWS source</a></div>`:''}
   <details id="whynot" ${sw?'open':''}><summary>Why not the trap?</summary><p>${esc(c.trapWhy)}</p>${tv&&tv.why&&!tv.why.startsWith(String(c.trapWhy).slice(0,50))?`<p class="small mut">Source explanation for “${esc(tv.text)}”: ${esc(tv.why)}</p>`:''}</details>
   ${whyBlock(c)}
   <details><summary>Full question (${esc(c.id)})</summary><p class="qstem">${esc(c.stem)}</p><ol class="qopts" type="A">${c.options.map(o=>`<li class="${o.correct?'ok':''}">${o.correct?'✓ ':''}${esc(o.text)}</li>`).join('')}</ol><p class="small">${esc(c.explanation)}</p></details>
   <div class="row"><button class="pri" id="next"><kbd style="color:inherit">→</kbd> Next card</button>${CARD2CON[c.id]?`<button data-learn="${CARD2CON[c.id][0]}">Learn the theory: ${esc(CBY[CARD2CON[c.id][0]].title)}</button>`:`<button data-learn="P:${c.room}">Open the ${esc(RBY[c.room].name)} primer</button>`}</div></div>`;
  $('#next').onclick=()=>nextCard();$$('#backside [data-learn]').forEach(b=>b.onclick=()=>openConcept(b.dataset.learn,true));$$('[data-rg]').forEach(b=>b.onclick=()=>regrade(b.dataset.rg==='1'));
  const t0=$('#trapw .t0'),t1=$('#trapw .t1');t0.style.opacity=0;
  if(!fresh){t1.style.opacity=1;return}
  /* JOB: FEEDBACK — red pen strikes the trap, only after the learner committed */
  anim(t0,[{opacity:1},{opacity:0}],{duration:350},'FEEDBACK');anim(t1,[{opacity:0},{opacity:1}],{duration:350,delay:120},'FEEDBACK');
  if(sw){ /* JOB: FEEDBACK — strongest feedback: trap cracks, anchor slides in, reason appears */
    anim($('#trapw'),[{transform:'translateX(0)'},{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'translateX(0)'}],{duration:450},'FEEDBACK');
    anim($('#trapw .crack'),[{opacity:0},{opacity:1}],{duration:300,delay:250},'FEEDBACK');
    anim($('#anchor'),[{opacity:0,transform:'translateX(-28px)'},{opacity:1,transform:'none'}],{duration:500,delay:350},'FEEDBACK');
    anim($('#reason'),[{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:400,delay:200},'FEEDBACK');
  }else if(sr){ /* JOB: FEEDBACK — quiet confirm */
    anim($('.verdict'),[{opacity:.3},{opacity:1}],{duration:300},'FEEDBACK');
  }
}
document.addEventListener('keydown',e=>{
  if(TAB!=='session'||!SES||SES.done||e.metaKey||e.ctrlKey||e.altKey)return;
  const inInput=e.target.matches&&e.target.matches('input,textarea,select');if(inInput)return;
  if(SES.phase!=='back'){
    if(S.mode==='choose'&&/^[1-4]$/.test(e.key)&&+e.key<=SES.opts.length){choose(+e.key-1);e.preventDefault()}
    else if(e.key==='s'||e.key==='S'){setSure(true);e.preventDefault()}
    else if(e.key==='u'||e.key==='U'){setSure(false);e.preventDefault()}
    else if(e.key===' '){if(canReveal()){e.preventDefault();reveal()}else if(e.target.tagName!=='BUTTON')e.preventDefault()}
  }else if(e.key==='ArrowRight'){e.preventDefault();nextCard()}
});

/* ---------- stem scan ---------- */
let SC=null;
const SCAN_ORDER=CARDS.slice().sort((a,b)=>(b.yield-a.yield)||(a.ord-b.ord));
function scanLoad(){const c=SCAN_ORDER[S.scanI%SCAN_ORDER.length];const words=[];c.stem.replace(/\S+/g,(w,i)=>{words.push({w,s:i,e:i+w.length})});
  const ranges=c.cons.map(k=>{const s=c.stem.indexOf(k.p);return[s,s+k.p.length]});
  words.forEach(w=>{w.con=ranges.findIndex(([s,e])=>s>=0&&w.s<e&&w.e>s)});SC={c,words,picked:new Set(),checked:false}}
function renderScan(){if(!SC)scanLoad();const{c,words}=SC,P=$('#p-stem-scan');
  P.innerHTML=`<div class="grid2"><div><div class="row" style="justify-content:space-between">${chip(c.room)}<span class="small mut">${esc(c.id)} · stem ${S.scanI%SCAN_ORDER.length+1} of ${SCAN_ORDER.length}</span></div>
   <h3 style="margin:14px 0 6px">Tap the phrases that decide the answer</h3><p class="small mut">Usually 2–4 constraints: a must, a must-not, a scale or a “least effort”. Then check.</p>
   <p class="scan" id="scanp">${words.map((w,i)=>`<button class="w ${SC.checked?(w.con>=0?(SC.picked.has(i)?'hit':'miss'):(SC.picked.has(i)?'extra':'')):''}" data-i="${i}" aria-pressed="${SC.picked.has(i)}" ${SC.checked?'disabled':''}><span>${esc(w.w)}</span></button>`).join(' ')}</p>
   <div class="row"><button class="pri" id="scheck" ${SC.checked?'disabled':''}>Check</button><button id="snext">Next stem</button></div></div>
   <div id="sres">${SC.checked?scanResult():`<h3>Options</h3><ul class="olist">${c.options.map((o,k)=>`<li><span class="lt">${L[k]}</span><span class="tx">${esc(o.text)}</span></li>`).join('')}</ul>`}</div></div>`;
  $$('#scanp .w').forEach(b=>b.onclick=()=>{const i=+b.dataset.i;SC.picked.has(i)?SC.picked.delete(i):SC.picked.add(i);b.setAttribute('aria-pressed',SC.picked.has(i))});
  $('#scheck').onclick=()=>{SC.checked=true;renderScan();scanAnimate()};
  $('#snext').onclick=()=>{S.scanI++;save();SC=null;renderScan()};
}
function scanResult(){const{c,words}=SC;const caught=c.cons.filter((k,ci)=>words.some((w,i)=>w.con===ci&&SC.picked.has(i))).length;
  const dead=new Set(c.cons.flatMap(k=>k.kills));
  return `<h3>You caught ${caught} of ${c.cons.length} deciding phrases</h3><p class="small mut">Yellow = deciding phrase you tapped · red dashed = missed · struck = extra.</p>
  <ol class="clist">${c.cons.map(k=>`<li class="con"><span class="hlw">${esc(k.p)}</span> → ${k.kills.length?'eliminates '+k.kills.map(x=>L[x]).join(', '):'sets the scene (eliminates nothing alone)'}</li>`).join('')}</ol>
  <ul class="olist" id="solist">${c.options.map((o,k)=>`<li class="${dead.has(k)?'dead':''} ${o.correct?'win':''}"><span class="lt">${L[k]}</span><span class="tx">${o.correct?'✓ ':''}${esc(o.text)}</span></li>`).join('')}</ul>
  <p><b>Card:</b> ${esc(c.trigger)} → <span style="color:var(--ind);font-weight:600">${esc(c.answer)}</span></p>`}
function scanAnimate(){ /* JOB: FEEDBACK — constraints apply one by one after the learner checks */
  const cons=$$('#sres .con');cons.forEach((li,i)=>anim(li,[{opacity:0,transform:'translateX(-10px)'},{opacity:1,transform:'none'}],{duration:350,delay:i*450},'FEEDBACK'));
  const c=SC.c;$$('#solist li').forEach((li,k)=>{const first=c.cons.findIndex(x=>x.kills.includes(k));if(first>=0)anim(li,[{opacity:1},{opacity:.55}],{duration:300,delay:first*450+250},'FEEDBACK')});
}

/* ---------- palace walk ---------- */
let PW={shown:0,why:new Set()};
const top3=r=>CARDS.filter(c=>c.room===r).sort((a,b)=>(b.yield-a.yield)||(a.ord-b.ord)).slice(0,3);
/* ---------- room why ladder: one rung per design reason, said aloud before it opens ---------- */
const whyNotes=(src,seen)=>{const out=[];(src||[]).forEach(id=>{const c=CARDS.find(x=>x.refs.includes(id)||x.id===id);if(c&&c.keynote&&!seen.has(c.keynote.url+c.keynote.lvl)){seen.add(c.keynote.url+c.keynote.lvl);out.push(c.keynote)}});return out};
function whyLadder(r,open,pfx){const L=RWHY[r.id]||[],opened=(S.whyOpen&&S.whyOpen[r.id])||[],seen=new Set();
  if(!L.length)return'';
  return `<div class="whyl"><div class="row" style="justify-content:space-between"><span class="small mut">Each rung is a “why” behind this room. Say your reason out loud first, then open the rung and compare.</span><span class="small mut">${opened.length} of ${L.length} opened before</span></div>
   <ol class="rungs" style="--rc:${r.color}">${L.map((w,i)=>{const on=open.has(i);return `<li class="rung ${on?'on':''}"><button class="wq" data-w${pfx}="${i}" aria-expanded="${on}" aria-controls="wa${pfx}${i}"><span class="wn" aria-hidden="true">${i+1}</span><span>${esc(w.q)}</span></button>
     <div class="wa" id="wa${pfx}${i}" ${on?'':'hidden'}><p>${esc(w.a)}</p>${w.c?`<p class="small"><b>If you get it wrong:</b> ${esc(w.c)}</p>`:''}${w.src&&w.src.length?`<div class="meta"><span class="mut small">Rests on</span>${w.src.map(x=>`<span class="badge">${esc(x)}</span>`).join('')}</div>`:''}${whyNotes(w.src,seen).map(k=>`<div class="kn"><b>⚠ ${esc(k.lvl)}</b> ${esc(k.note)} <a href="${esc(k.url)}" target="_blank" rel="noopener">AWS source</a></div>`).join('')}</div></li>`}).join('')}</ol>
   <div class="row"><button id="whyall${pfx}">${open.size===L.length?'Hide all':'Open all'}</button></div></div>`}
function wireWhy(r,open,pfx,rerender){const L=RWHY[r.id]||[];if(!L.length)return;
  const mark=()=>{S.whyOpen=S.whyOpen||{};const cur=new Set(S.whyOpen[r.id]||[]);open.forEach(i=>cur.add(i));S.whyOpen[r.id]=[...cur].sort((a,b)=>a-b);save()};
  $$(`[data-w${pfx}]`).forEach(b=>b.onclick=()=>{const i=+b.getAttribute('data-w'+pfx);const was=open.has(i);was?open.delete(i):open.add(i);mark();rerender();
    const nb=$(`[data-w${pfx}="${i}"]`);if(nb)nb.focus();
    if(!was){ /* JOB: FEEDBACK — the answer appears after the learner committed to opening it */
      anim($('#wa'+pfx+i),[{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:220},'FEEDBACK')}});
  const all=$('#whyall'+pfx);if(all)all.onclick=()=>{if(open.size===L.length)open.clear();else L.forEach((w,i)=>open.add(i));mark();rerender();const n=$('#whyall'+pfx);if(n)n.focus()};
}
function renderWalk(enter){const N_=ROOMS.length,r=ROOMS[S.walkI%N_],cards=top3(r.id),P=$('#p-palace-walk');
  const anchors=[...new Set(CARDS.filter(c=>c.room===r.id).map(c=>c.anchor))].filter(a=>ANCH[a]);
  const hasWhy=(RWHY[r.id]||[]).length>0;
  P.innerHTML=`<div class="walk"><div class="row" style="justify-content:space-between"><span class="small mut">Room ${r.i+1} of ${N_}</span><div class="row"><button id="wprev">← Previous room</button><button id="wnext">Next room →</button></div></div>
   <div class="roomhd" id="roomhd" style="--rc:${r.color}">${ico(r.id)}<div><h2>${esc(r.name)}</h2><span class="mut">${r.task?'Task '+esc(r.task)+' · ':''}${CARDS.filter(c=>c.room===r.id).length} cards${r.blurb?' · '+esc(r.blurb):''}</span></div></div>
   ${r.place?`<p class="say">${esc(r.place)}</p>`:''}
   <p>Stand in the room. <b>Before revealing, say the three most-tested triggers here and their answers.</b> Then check yourself one at a time.</p>
   ${cards.map((c,k)=>`<div class="slot ${k<PW.shown?'on':''}">${k<PW.shown?`<span class="lbl">#${k+1} · ${c.refs.map(esc).join(' · ')}${c.yield>1?` · <span class="badge hy">In ${c.yield} files</span>`:''}</span><b>${esc(c.trigger)}</b><br>→ <span style="color:var(--ind);font-weight:600">${esc(c.answer)}</span>${hasWhy?'':`<div style="margin-top:10px">${whyBlock(c)}</div>`}`:`<span class="mut">#${k+1} hidden</span>`}</div>`).join('')}
   <div class="row">${PW.shown<cards.length?`<button class="pri" id="wrev">Reveal #${PW.shown+1}</button>`:'<span class="mut">Room done. Walk on.</span>'}<button id="wlearn">Open the room primer</button></div>
   ${hasWhy?`<h3>Why? ladder</h3>${whyLadder(r,PW.why,'w')}`:''}
   ${anchors.length?`<h3>Objects in this room</h3><div class="objs">${anchors.map(a=>anchorHtml(a)).join('')}</div>`:''}</div>`;
  $('#wprev').onclick=()=>{S.walkI=(S.walkI+N_-1)%N_;PW.shown=0;PW.why=new Set();save();renderWalk(true)};
  $('#wnext').onclick=()=>{S.walkI=(S.walkI+1)%N_;PW.shown=0;PW.why=new Set();save();renderWalk(true)};
  $('#wlearn').onclick=()=>openRoom(r.id,true);
  const b=$('#wrev');if(b)b.onclick=()=>{PW.shown++;renderWalk()};
  wireWhy(r,PW.why,'w',()=>renderWalk());
  if(!enter&&S.here!==r.id)moveWalker(r.id);
  if(enter){moveWalker(r.id); /* JOB: CUE — the new room's sign draws the eye once on entry */
    anim($('#roomhd'),[{opacity:0,transform:'translateX(-16px)'},{opacity:1,transform:'none'}],{duration:450},'CUE')}
}

/* ---------- contrast drill ---------- */
/* pair: {id,t,m:[[name,slot1,slot2...]],tpl:[text|slotIndex...],cues:[[text,mIndex]],note?} */
const PAIRS=D.pairs||[];
window.PALACE.PAIRS=PAIRS;
let CT={p:0,m:0,ans:{}};
const sentence=(p,m)=>p.tpl.map(x=>typeof x==='number'?(x===0?`<span class="sl nm" data-s="0">${esc(p.m[m][0])}</span>`:`<span class="sl" data-s="${x}">${esc(p.m[m][x])}</span>`):`<span class="fx">${esc(x)}</span>`).join(' ').replace(/ (?=<span class="fx">[.;:,])/g,'');
function renderContrast(){const P=$('#p-contrast');if(!PAIRS.length){P.innerHTML='<div class="empty">No look-alike pairs for this domain yet.</div>';return}
  const p=PAIRS[CT.p],cues=p.cues||[];
  P.innerHTML=`<div class="pairs" role="group" aria-label="Look-alike pairs">${PAIRS.map((x,i)=>`<button data-p="${i}" aria-pressed="${i===CT.p}">${esc(x.t)}</button>`).join('')}</div>
  <div style="max-width:860px"><h2>${esc(p.t)}</h2>${p.note?`<p class="small">${esc(p.note)}</p>`:''}<p class="mut small">Shared words fade; the deciding words move and light up. Read both, then answer the cues.</p>
  <div class="morph" id="morph" aria-live="polite">${sentence(p,CT.m)}</div>
  <div class="row" style="margin-top:12px">${p.m.map((m,i)=>`<button data-m="${i}" ${i===CT.m?'class="pri"':''}>Morph to ${esc(m[0])}</button>`).join('')}</div>
  <div class="facts">${p.m.map(m=>`<div><b>${esc(m[0])}</b><br>${p.tpl.map(x=>typeof x==='number'?(x?esc(m[x]):''):'').filter(Boolean).join(' · ')}</div>`).join('')}</div>
  ${cues.length?`<h3>Which one?</h3>${cues.map(([q,a],ci)=>{const k=p.id+ci,g=CT.ans[k];return `<div class="cue"><p style="margin:0 0 8px">${esc(q)}</p><div class="row">${p.m.map((m,i)=>`<button data-c="${ci}" data-i="${i}" ${g!==undefined?'disabled':''} style="${g!==undefined&&i===a?'border-color:var(--ok)':g===i&&i!==a?'border-color:var(--red)':''}">${esc(m[0])}</button>`).join('')}</div>${g!==undefined?`<p class="small" style="margin:8px 0 0">${g===a?'✓ Right.':'✗ It is '+esc(p.m[a][0])+'.'} ${esc(p.m[a][0])}: ${esc(p.m[a].slice(1).join('; '))}.</p>`:''}</div>`}).join('')}`:''}
  <div class="row" style="margin-top:14px"><button id="cnextp">Next pair →</button></div></div>`;
  $$('#p-contrast [data-p]').forEach(b=>b.onclick=()=>{CT.p=+b.dataset.p;CT.m=0;renderContrast()});
  $$('#p-contrast [data-m]').forEach(b=>b.onclick=()=>morphTo(+b.dataset.m));
  $$('#p-contrast [data-c]').forEach(b=>b.onclick=()=>{CT.ans[p.id+b.dataset.c]=+b.dataset.i;renderContrast()});
  $('#cnextp').onclick=()=>{CT.p=(CT.p+1)%PAIRS.length;CT.m=0;renderContrast();$('#p-contrast').scrollIntoView({block:'start'})};
}
function morphTo(m){if(m===CT.m)return;const p=PAIRS[CT.p],box=$('#morph');
  /* JOB: CONTRAST — shared words fade, deciding words lift out and the new ones land highlighted */
  const fx=$$('.fx',box),sl=$$('.sl',box);fx.forEach(e=>anim(e,[{opacity:1},{opacity:.35}],{duration:250},'CONTRAST'));
  const outs=sl.map(e=>anim(e,[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-10px)'}],{duration:250},'CONTRAST'));
  const swap=()=>{CT.m=m;box.innerHTML=sentence(p,m);$$('.fx',box).forEach(e=>anim(e,[{opacity:.35},{opacity:1}],{duration:450,delay:300},'CONTRAST'));
    $$('.sl',box).forEach((e,i)=>anim(e,[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:400,delay:i*90},'CONTRAST'));
    $$('#p-contrast [data-m]').forEach(b=>b.classList.toggle('pri',+b.dataset.m===m))};
  const a=outs.find(Boolean);if(a)a.finished.then(swap,swap);else swap();
}

/* ---------- mechanisms ---------- */
/* two kinds share one stage: kind "svg" (keyframed SVG, steps with WAAPI frames) and kind "lanes" (rows of nodes lit step by step) */
const MECH=D.mech||[];
window.PALACE.MECH=MECH;
let MS={i:0,anims:[],paused:false,ans:null,done:false,step:-1,timer:0};
const mechText=m=>m.kind==='lanes'?m.caps:m.text;
function mechStage(m){
  if(m.kind==='lanes')return `<div class="lanes" id="lanes">${m.lanes.map(l=>`<div class="lane">${l.map((n,j)=>(j?`<span class="arr" data-s="${n.s}" aria-hidden="true">→</span>`:'')+`<span class="node ${n.k||''}" data-s="${n.s}">${esc(n.t)}</span>`).join('')}</div>`).join('')}</div><p class="cap" id="mcap" aria-live="polite">Press Play. Each step lights up in order.</p>`;
  return `<div class="stage"><svg viewBox="0 0 480 300" role="img" aria-label="${esc(m.t)} animation"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--mut)"/></marker></defs>${m.svg}</svg></div>`}
function renderMech(){const P=$('#p-mechanisms');if(!MECH.length){P.innerHTML='<div class="empty">No mechanisms for this domain yet.</div>';return}
  const m=MECH[MS.i],c=Q(m.check);
  P.innerHTML=`<div class="mechs" role="group" aria-label="Mechanisms">${MECH.map((x,i)=>`<button data-mi="${i}" aria-pressed="${i===MS.i}">${esc(x.t)}</button>`).join('')}</div>
  <div class="grid2"><div>${mechStage(m)}
   <div class="row" style="margin-top:10px"><button class="pri" id="mplay">Play</button><button id="mpause">Pause</button><span class="small mut">${m.kind==='lanes'?'One step a second':'Under 6 seconds'}</span></div>
   <ol class="steps">${mechText(m).map(t=>`<li>${esc(t)}</li>`).join('')}</ol></div>
   ${c?`<div><h3>Check (${esc(c.id)})</h3><p class="qstem small">${esc(c.stem)}</p>${c.options.filter(o=>o.correct).length>1?`<p class="small mut">Pick one of the ${c.options.filter(o=>o.correct).length} correct answers.</p>`:''}<ul class="olist">${c.options.map((o,k)=>`<li style="padding:0;border:0"><button data-ma="${k}" style="width:100%;text-align:left;${MS.ans!==null?(o.correct?'border-color:var(--ok)':MS.ans===k?'border-color:var(--red)':''):''}" ${MS.ans!==null?'disabled':''}><b>${L[k]}</b> ${esc(o.text)}</button></li>`).join('')}</ul>
   ${MS.ans!==null?`<p>${c.options[MS.ans].correct?'✓ Right.':'✗ Not quite.'} ${esc(c.options[MS.ans].why||'')}</p>${c.options[MS.ans].correct?'':`<p class="small mut">Correct: ${esc(c.options.filter(o=>o.correct).map(o=>o.text).join(' + '))}</p>`}${c.explanation?`<details><summary>Full explanation</summary><p class="small">${esc(c.explanation)}</p></details>`:''}`:''}</div>`:''}</div>`;
  $$('[data-mi]').forEach(b=>b.onclick=()=>{stopMech();MS.i=+b.dataset.mi;MS.ans=null;MS.step=-1;renderMech()});
  $$('[data-ma]').forEach(b=>b.onclick=()=>{MS.ans=+b.dataset.ma;renderMech()});
  $('#mplay').onclick=playMech;$('#mpause').onclick=pauseMech;mechEnd(m);
}
function paintLanes(m){$$('#lanes [data-s]').forEach(el=>el.classList.toggle('on',+el.dataset.s<=MS.step));
  $$('#lanes .node').forEach(el=>el.classList.toggle('cur',+el.dataset.s===MS.step));
  const cp=$('#mcap');if(cp&&MS.step>=0)cp.textContent=`${MS.step+1}/${m.caps.length} · ${m.caps[MS.step]}`;
  $$('#p-mechanisms .steps li').forEach((li,i)=>li.classList.toggle('cur',i===MS.step))}
function mechEnd(m){if(m.kind==='lanes'){MS.step=m.caps.length-1;paintLanes(m);return}
  m.steps.forEach(s=>{const el=document.getElementById(s.id),e=s.kf[s.kf.length-1];if(!el)return;if('opacity' in e)el.style.opacity=e.opacity;if('transform' in e)el.style.transform=e.transform})}
function stopMech(){clearTimeout(MS.timer);MS.anims.forEach(a=>{try{a.finish()}catch(e){}});MS.anims=[];MS.paused=false}
function playMech(){stopMech();const m=MECH[MS.i];
  if(m.kind==='lanes'){ /* JOB: MECHANISM — the timeline advances one step per second, in order */
    if(RM.matches){MS.step=m.caps.length-1;paintLanes(m);return}
    MS.step=-1;paintLanes(m);const tick=()=>{if(MS.paused)return;MS.step++;paintLanes(m);
      const cur=$$('#lanes .node.cur');cur.forEach(el=>anim(el,[{transform:'scale(.94)',opacity:.4},{transform:'none',opacity:1}],{duration:350},'MECHANISM'));
      if(MS.step<m.caps.length-1)MS.timer=setTimeout(tick,1100)};
    MS.tick=tick;MS.timer=setTimeout(tick,200);$('#mpause').textContent='Pause';$('#mplay').textContent='Replay';return}
  /* JOB: MECHANISM — each step shows one part of the pipeline working, in order */
  MS.anims=m.steps.map(s=>anim(document.getElementById(s.id),s.kf,{duration:s.d,delay:s.t,easing:'ease-out',fill:s.fill||'both'},'MECHANISM')).filter(Boolean);
  $('#mpause').textContent='Pause';$('#mplay').textContent='Replay';}
function pauseMech(){const m=MECH[MS.i];
  if(m.kind==='lanes'){if(MS.step<0||MS.step>=m.caps.length-1)return;MS.paused=!MS.paused;if(MS.paused)clearTimeout(MS.timer);else MS.timer=setTimeout(MS.tick,300);$('#mpause').textContent=MS.paused?'Resume':'Pause';return}
  if(!MS.anims.length)return;MS.paused=!MS.paused;MS.anims.forEach(a=>MS.paused?a.pause():a.play());$('#mpause').textContent=MS.paused?'Resume':'Pause'}

/* ---------- learn: room primers + concept lessons ---------- */
const TH=D.theory||{atoms:[],concepts:[]},CON=TH.concepts,ATOM={},CBY={},CARD2CON={};
TH.atoms.forEach(a=>ATOM[a.id]=a);CON.forEach((k,i)=>{k.i=i;CBY[k.id]=k;k.cards.forEach(c=>(CARD2CON[c]=CARD2CON[c]||[]).push(k.id))});
const QX=D.extra||{};
const PRIM=D.primers||{};
const RWHY=D.roomWhy||{};
const TNARROW=window.matchMedia?matchMedia('(max-width: 860px)'):{matches:false};
const Q=ref=>BY[ref]||QX[ref];
const roomCons=r=>CON.filter(k=>k.room===r);
/* learn order: per room, the primer first, then that room's concepts */
const LORDER=ROOMS.flatMap(r=>['P:'+r.id,...roomCons(r.id).map(k=>k.id)]);
const isPrim=id=>typeof id==='string'&&id.startsWith('P:')&&!!RBY[id.slice(2)];
const validL=id=>isPrim(id)||!!CBY[id];
function ensureTheory(){if(!S.theory||typeof S.theory!=='object')S.theory={};const t=S.theory;t.done=t.done||{};t.checks=t.checks||{};if(!validL(t.open))t.open=LORDER[0];return t}
const LR={get room(){const o=ensureTheory().open;return isPrim(o)?o.slice(2):CBY[o].room}};
let TS={step:0,pre:null,skip:false,elim:0,faded:new Set(),fadedChecked:false,q:''};
const LW={why:new Set()};
const hl=s=>esc(s).replace(/\[\[(.+?)\]\]/g,'<mark class="hlw">$1</mark>');
function openConcept(id,go){const t=ensureTheory();if(!validL(id))return;t.open=id;save();TS={step:0,pre:null,skip:false,elim:0,faded:new Set(),fadedChecked:false,q:TS.q};LW.why=new Set();
  if(go&&TAB!=='learn'){show('learn')}else if(TAB==='learn')renderLearn();
  const rm=LR.room;if(S.here!==rm){renderPlan();moveWalker(rm)}else renderPlan();
  const top=$('#lesson');if(top&&top.getBoundingClientRect().top<0)top.scrollIntoView({block:'start'});}
const openRoom=(rid,go)=>openConcept('P:'+rid,go);
function primerOf(rid){if(PRIM[rid])return PRIM[rid];const cs=roomCons(rid),r=RBY[rid];
  return {simple:r.blurb||'',points:cs.map(k=>`${k.title}: ${k.rule}`),traps:cs.flatMap(k=>k.lesson.traps.slice(0,1)).slice(0,4),
    checks:CARDS.filter(c=>c.room===rid).sort((a,b)=>(b.yield-a.yield)||(a.ord-b.ord)).slice(0,2).map(c=>c.id),auto:true}}
const lText=id=>{if(isPrim(id)){const r=RBY[id.slice(2)],p=primerOf(r.id);return [r.name,r.blurb,p.say,p.simple,p.deep,...(p.points||[]),...(p.traps||[]).map(x=>x.t+' '+x.why)].join(' ')}
  const c=CBY[id];return [c.title,c.rule,...c.atoms.map(a=>ATOM[a].claim)].join(' ')};
const lTitle=id=>isPrim(id)?'Room primer':CBY[id].title;
function learnNav(cur){const t=ensureTheory(),qq=TS.q.trim().toLowerCase();
  if(qq){const hits=LORDER.filter(id=>lText(id).toLowerCase().includes(qq));
    return `<ul class="tnav">${hits.map(id=>`<li><button data-con="${id}" class="${id===cur?'on':''}">${t.done[id]?'✓ ':''}${esc(isPrim(id)?RBY[id.slice(2)].name+' primer':CBY[id].title)} <span class="small mut">· ${esc(RBY[isPrim(id)?id.slice(2):CBY[id].room].short)}</span></button></li>`).join('')||'<li class="mut small">Nothing matches.</li>'}</ul>`}
  return ROOMS.map(r=>{const ids=['P:'+r.id,...roomCons(r.id).map(k=>k.id)],dn=ids.filter(x=>t.done[x]).length;
    return `<details ${r.id===LR.room?'open':''} style="--rc:${r.color}"><summary><span class="dot" style="background:${r.color}"></span>${esc(r.name)} <span class="small mut">${dn}/${ids.length}</span></summary><ul class="tnav">${ids.map(id=>`<li><button data-con="${id}" class="${id===cur?'on':''}">${t.done[id]?'✓ ':''}${esc(lTitle(id))}</button></li>`).join('')}</ul></details>`}).join('')}
function learnSide(cur){const t=ensureTheory(),navOpen=!TNARROW.matches||TS.q||TS.navOpen,n=LORDER.filter(x=>t.done[x]).length;
  return `<aside class="tside"><details class="tall" id="tall" ${navOpen?'open':''}><summary>All lessons · ${n} of ${LORDER.length} done</summary><input id="tq" type="search" placeholder="Search primers, concepts and facts" aria-label="Search lessons" value="${esc(TS.q)}">${learnNav(cur)}</details></aside>`}
function bindSide(){$('#tall').ontoggle=e=>{TS.navOpen=e.target.open};
  $('#tq').oninput=e=>{TS.q=e.target.value;const pos=e.target.selectionStart;renderLearn();const n=$('#tq');n.focus();try{n.setSelectionRange(pos,pos)}catch(_){}};
  $$('#p-learn [data-con]').forEach(b=>b.onclick=()=>openConcept(b.dataset.con))}
function learnFoot(id){const i=LORDER.indexOf(id);return `<div class="row tfoot"><button id="cprev" ${i<=0?'disabled':''}>← Previous</button><button id="cnext" ${i>=LORDER.length-1?'disabled':''}><kbd>N</kbd> Next →</button></div>`}
function bindFoot(id){const i=LORDER.indexOf(id);$('#cprev').onclick=()=>openConcept(LORDER[Math.max(0,i-1)]);$('#cnext').onclick=()=>openConcept(LORDER[Math.min(LORDER.length-1,i+1)])}
function renderLearn(){const t=ensureTheory();if(isPrim(t.open))renderPrimer(t.open.slice(2));else renderTheory()}
function renderPrimer(rid){const t=ensureTheory(),id='P:'+rid,r=RBY[rid],p=primerOf(rid),P=$('#p-learn'),cs=roomCons(rid),n=CARDS.filter(c=>c.room===rid).length;let sn=0;const S_=t=>`<span class="n">${++sn}</span>${t}`;
  const checks=(p.checks||[]).filter(x=>Q(x));
  P.innerHTML=`<div class="theory">${learnSide(id)}
  <article class="lesson" id="lesson" style="--rc:${r.color}">
   <div class="hd">${chip(rid)}<span class="small mut">Room ${r.i+1} of ${ROOMS.length} · primer${t.done[id]?' · ✓ done':''}</span></div>
   <div class="roomhd" style="--rc:${r.color};margin-top:12px">${ico(rid)}<div><h2>${esc(r.name)}</h2><span class="mut">${esc(r.blurb||'')}${r.skills?' · Skills '+esc(r.skills.join(', ')):''}</span></div></div>
   ${p.say||r.place?`<section class="ls"><h3>${S_('Picture the room')}</h3>${r.place?`<p class="mut">${esc(r.place)}</p>`:''}${p.say?`<p class="say">${hl(p.say)}</p>`:''}</section>`:''}
   ${p.simple?`<section class="ls"><h3>${S_('In plain words')}</h3><p class="rule">${hl(p.simple)}</p></section>`:''}
   ${p.deep||(p.points&&p.points.length)||p.flow?`<section class="ls"><h3>${S_('What the exam tests here')}</h3>${p.deep?`<p>${hl(p.deep)}</p>`:''}${p.flow?`<div class="lane flowl" role="img" aria-label="Flow: ${esc(p.flow.join(' then '))}">${p.flow.map((n,j)=>(j?'<span class="arr on" aria-hidden="true">→</span>':'')+`<span class="node on">${esc(n)}</span>`).join('')}</div>`:''}${p.points&&p.points.length?`<ul class="pts">${p.points.map(x=>`<li>${hl(x)}</li>`).join('')}</ul>`:''}</section>`:''}
   ${p.table?`<section class="ls"><h3>${S_('Pick by need')}</h3><table class="stack ttable"><thead><tr>${p.table.h.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${p.table.r.map(row=>`<tr>${row.map(c=>`<td>${hl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`:''}
   ${p.code?`<section class="ls"><h3>${S_('What it looks like')}</h3><pre class="code">${esc(p.code)}</pre></section>`:''}
   ${(p.traps||[]).length?`<section class="ls"><h3>${S_('Traps')}</h3><ul class="traps">${p.traps.map(x=>`<li><span class="no">${esc(x.t)}</span><br><span class="small">${esc(x.why)}</span>${x.ref?` <span class="small mut">${esc(x.ref)}</span>`:''}</li>`).join('')}</ul></section>`:''}
   ${(RWHY[rid]||[]).length?`<section class="ls"><h3>${S_('Why? ladder')}</h3>${whyLadder(r,LW.why,'l')}</section>`:''}
   ${cs.length?`<section class="ls"><h3>${S_('Concept lessons in this room')}</h3><div class="row">${cs.map(k=>`<button data-con="${k.id}">${t.done[k.id]?'✓ ':''}${esc(k.title)}</button>`).join('')}</div></section>`:''}
   ${checks.length?`<section class="ls"><h3>${S_('Check')}</h3><p class="small mut">Real questions from this room. Answer before the explanation appears.</p>${checks.map((x,i)=>qBlock(x,'qc'+i)).join('')}</section>`:''}
   <div class="row" style="margin-top:16px"><button class="pri" id="practise">Practise this room (${n} cards)</button>${checks.length?'':`<button id="pdone">${t.done[id]?'Mark not done':'Mark primer done'}</button>`}</div>
   ${learnFoot(id)}
  </article></div>`;
  bindSide();bindFoot(id);wireWhy(r,LW.why,'l',renderPrimer.bind(null,rid));
  $('#practise').onclick=()=>startCustom(shuffle(CARDS.filter(c=>c.room===rid)),`Room practice: ${r.name}`);
  const pd=$('#pdone');if(pd)pd.onclick=()=>{if(t.done[id])delete t.done[id];else t.done[id]=true;save();renderPrimer(rid)};
  $$('#p-learn [data-qc]').forEach(b=>b.onclick=()=>{const ref=b.dataset.qc,q=Q(ref);t.checks[ref]=!!q.options[+b.dataset.j].correct;
    if(checks.every(x=>t.checks[x]!==undefined))t.done[id]=true;save();renderPrimer(rid)});
}

/* text wrapping for real-pixel SVG */
const CW=7.5;
function wrap(t,max,cw=CW){const out=[],per=Math.max(4,Math.floor(max/cw));String(t).split('|').forEach(part=>{let line='';
  const toks=[];part.split(' ').forEach(w=>{if(w.length>per){w.split(/(?<=[-/._])|(?<=[a-z])(?=[A-Z])/).forEach((x,i)=>toks.push([x,i>0]))}else toks.push([w,false])});
  toks.forEach(([w,glue])=>{while(w.length>per){const head=w.slice(0,per-1)+'-';if(line){out.push(line);line=''}out.push(head);w=w.slice(per-1)}
    const n=line?line+(glue?'':' ')+w:w;if(n.length*cw>max&&line){out.push(line);line=w}else line=n});out.push(line)});return out}
const tx=(x,y,lines,cls='',anchor='start')=>lines.map((l,i)=>`<text x="${x}" y="${y+i*18}" class="${cls}" text-anchor="${anchor}">${esc(l)}</text>`).join('');
const mk={ok:'#ok',bad:'#bad'};
function dg(d,W){ /* returns {svg,H}; every group carries data-s = step index */
  const P=10,G=[];let H=0;
  const box=(x,y,w,h,cls,s,inner)=>`<g class="g ${cls}" data-s="${s}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9"/>${inner}</g>`;
  if(d.t==='flow'){const n=d.n.length,gap=30,minW=136,cols=Math.max(1,Math.min(n,Math.floor((W-2*P+gap)/(minW+gap))));const w=(W-2*P-gap*(cols-1))/cols;
    const L=d.n.map(it=>wrap(it[0],w-20));const rows=[];for(let i=0;i<n;i+=cols)rows.push(d.n.slice(i,i+cols).map((_,j)=>i+j));
    let y=P;const pos=[];rows.forEach(r=>{const h=Math.max(...r.map(i=>L[i].length))*18+22;r.forEach((i,j)=>pos[i]={x:P+j*(w+gap),y,h});y+=h+40});H=y-40+P;
    d.n.forEach((it,i)=>{const p=pos[i],cls=it[1]||'';let a='';
      if(i>0){const q=pos[i-1];if(q.y===p.y)a=`<path class="ar" d="M${q.x+w+3} ${p.y+p.h/2}H${p.x-6}" marker-end="url(#ah)"/>`;
        else a=`<path class="ar" d="M${q.x+w/2} ${q.y+q.h+3}V${q.y+q.h+20}H${p.x+w/2}V${p.y-6}" marker-end="url(#ah)"/>`}
      G.push(`<g class="g" data-s="${it[2]}">${a}</g>`);
      G.push(box(p.x,p.y,w,p.h,cls,it[2],tx(p.x+w/2,p.y+p.h/2-(L[i].length-1)*9+5,L[i],'','middle')+(cls==='bad'?`<use href="#bad" x="${p.x+w-22}" y="${p.y-8}"/>`:'')))});
  }else if(d.t==='fan'){const sw=Math.min(W-2*P,420),sl=wrap(d.src,sw-24),sh=sl.length*18+22;G.push(box(P,P,sw,sh,'src',0,tx(P+12,P+sh/2-(sl.length-1)*9+5,sl,'b')));
    let y=P+sh+18;const bx=P+34,bw=W-bx-P;const tops=[];
    d.b.forEach(it=>{const l=wrap(it[0],bw-50),h=l.length*18+20;tops.push(y+h/2);
      G.push(`<g class="g" data-s="${it[2]}"><path class="ar" d="M${P+16} ${y+h/2}H${bx-6}" marker-end="url(#ah)"/></g>`);
      G.push(box(bx,y,bw,h,it[1]==='ok'?'acc':it[1]==='bad'?'bad':'',it[2],tx(bx+14,y+h/2-(l.length-1)*9+5,l)+(mk[it[1]]?`<use href="${mk[it[1]]}" x="${bx+bw-30}" y="${y+h/2-10}"/>`:'')));y+=h+12});
    G.unshift(`<g class="g" data-s="0"><path class="ar" d="M${P+16} ${P+sh}V${tops[tops.length-1]}" /></g>`);H=y-12+P;
  }else if(d.t==='vs'){const k=d.cols.length,wide=W>=560,lw=wide?Math.min(190,W*0.26):0,cw=(W-2*P-lw-(k-1)*8)/k;let y=P;
    const hl_=d.cols.map(c=>wrap(c,cw-16,8.2)),hh=Math.max(...hl_.map(l=>l.length))*18+16;
    G.push(`<g class="g" data-s="0">${d.cols.map((c,j)=>`<rect class="colh" x="${P+lw+j*(cw+8)}" y="${y}" width="${cw}" height="${hh}" rx="8"/>`+tx(P+lw+j*(cw+8)+cw/2,y+hh/2-(hl_[j].length-1)*9+5,hl_[j],'b onh','middle')).join('')}</g>`);y+=hh+8;
    d.rows.forEach(it=>{const [lab,vals,diff,s]=it;const ll=wrap(lab,wide?lw-12:W-2*P,8),vl=vals.map(v=>wrap(v,cw-16));const vh=Math.max(...vl.map(l=>l.length))*18+14;
      let g='';if(wide){g+=tx(P,y+vh/2-(ll.length-1)*9+5,ll,'lab')}else{g+=tx(P,y+13,ll,'lab');y+=ll.length*18+4}
      vals.forEach((v,j)=>{const x=P+lw+j*(cw+8);g+=`<rect class="${diff?'diff':'same'}" x="${x}" y="${y}" width="${cw}" height="${vh}" rx="7"/>`+tx(x+8,y+vh/2-(vl[j].length-1)*9+5,vl[j],diff?'onhl':'mutt')});
      G.push(`<g class="g" data-s="${s}">${g}</g>`);y+=vh+8});H=y+P-8;
  }else if(d.t==='env'){let y=P;const tl=wrap(d.title,W-2*P-24,8);G.push(`<g class="g" data-s="0"><rect class="flap" x="${P}" y="${y}" width="${W-2*P}" height="${tl.length*18+18}" rx="9"/>${tx(P+12,y+22,tl,'b onh')}</g>`);y+=tl.length*18+26;
    d.f.forEach(it=>{const [dep,t,m,s]=it,x=P+12+dep*24,w=W-P-x-8,l=wrap(t,w-(m?96:24)),h=l.length*18+16;
      const tag=m==='req'?'required':m==='opt'?'optional':m==='no'?'not allowed':'';
      G.push(`<g class="g f-${m||'h'}" data-s="${s}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/><rect class="bar" x="${x}" y="${y}" width="5" height="${h}" rx="2"/>${tx(x+14,y+h/2-(l.length-1)*9+5,l,m==='no'?'strk':m?'':'b')}${tag?`<text x="${x+w-10}" y="${y+h/2+5}" text-anchor="end" class="tag">${tag}</text>`:''}</g>`);y+=h+8});
    H=y+P-8;
  }else if(d.t==='tree'){let y=P;const wide=W>=560,qw=wide?(W-2*P)*0.5:W-2*P,aw=wide?W-2*P-qw-44:W-2*P-30;
    d.q.forEach((it,i)=>{const [q,a,m,s]=it;const ql=wrap(q===null?'Otherwise':q,qw-20,8),al=wrap(a,aw-44);const qh=ql.length*18+18,ah=al.length*18+18;let g='';
      g+=`<rect class="qbox" x="${P}" y="${y}" width="${qw}" height="${qh}" rx="9"/>`+tx(P+10,y+qh/2-(ql.length-1)*9+5,ql,'b');
      const ax=wide?P+qw+44:P+30,ay=wide?y:y+qh+10;
      g+=wide?`<path class="ar" d="M${P+qw+3} ${y+qh/2}H${ax-6}" marker-end="url(#ah)"/><text x="${P+qw+10}" y="${y+qh/2-6}" class="tag">${q===null?'':'yes'}</text>`:`<path class="ar" d="M${P+14} ${y+qh}V${ay+ah/2}H${ax-6}" marker-end="url(#ah)"/>`;
      g+=`<g class="${m==='bad'?'bad':'acc'}"><rect x="${ax}" y="${ay}" width="${aw}" height="${ah}" rx="9"/></g>`+tx(ax+10,ay+ah/2-(al.length-1)*9+5,al)+(mk[m]?`<use href="${mk[m]}" x="${ax+aw-30}" y="${ay+ah/2-10}"/>`:'');
      const bottom=wide?y+Math.max(qh,ah):ay+ah;G.push(`<g class="g" data-s="${s}">${g}</g>`);
      if(i<d.q.length-1)G.push(`<g class="g" data-s="${d.q[i+1][3]}"><path class="ar" d="M${P+qw/2} ${y+qh+(wide?3:0)}V${bottom+22}" marker-end="url(#ah)" ${wide?'':'style="display:none"'}/><text x="${P+qw/2+8}" y="${bottom+16}" class="tag">no</text></g>`);
      y=bottom+30});H=y-30+P;}
  return {H,svg:G.join('')};
}
const DEFS='<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--mut)"/></marker><g id="ok"><circle cx="10" cy="10" r="10" fill="var(--indf)"/><path d="M5 10l3.5 3.5L15 7" stroke="#fff" stroke-width="2.2" fill="none"/></g><g id="bad"><circle cx="10" cy="10" r="10" fill="var(--red)"/><path d="M6 6l8 8M14 6l-8 8" stroke="#fff" stroke-width="2.2"/></g></defs>';
function drawLesson(anim_){const host=$('#dg');if(!host)return;const k=CBY[ensureTheory().open],d=k.diagram,W=Math.max(280,Math.floor(host.clientWidth||560));
  const r=dg(d,W);host.innerHTML=`<svg width="${W}" height="${r.H}" viewBox="0 0 ${W} ${r.H}" role="img" aria-label="${esc(k.title)} diagram, step ${TS.step+1} of ${d.c.length}">${DEFS}${r.svg}</svg>`;
  $$('#dg .g').forEach(g=>{const s=+g.dataset.s;if(s>TS.step)g.style.opacity=0;
    else if(anim_&&s===TS.step)anim(g,[{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:450},'MECHANISM')}); /* JOB: MECHANISM — reveal only the step the learner asked for */
  $$('#caps li').forEach((li,i)=>{li.hidden=i>TS.step;li.classList.toggle('cur',i===TS.step)});
  const sc=$('#stepc');if(sc)sc.textContent=`Step ${TS.step+1} of ${d.c.length}`;
  const nb=$('#dnext'),pb=$('#dprev');if(nb)nb.disabled=TS.step>=d.c.length-1;if(pb)pb.disabled=TS.step<=0;}
function stepTo(n){const k=CBY[ensureTheory().open],m=k.diagram.c.length-1;n=Math.max(0,Math.min(m,n));if(n===TS.step)return;const fwd=n===TS.step+1;TS.step=n;drawLesson(fwd)}
const thRO=window.ResizeObserver?new ResizeObserver(()=>requestAnimationFrame(()=>{if(TAB==='learn'&&!isPrim(ensureTheory().open))drawLesson(false)})):null;

function stemMarked(c,upTo){let s=c.stem,out='',i=0;const R=c.cons.map((k,ci)=>{const p=s.indexOf(k.p);return{p,e:p+k.p.length,ci}}).filter(r=>r.p>=0).sort((a,b)=>a.p-b.p);
  R.forEach(r=>{if(r.p<i)return;out+=esc(s.slice(i,r.p))+`<mark class="hlw ${r.ci<upTo?'used':''}">${esc(s.slice(r.p,r.e))}</mark>`;i=r.e});return out+esc(s.slice(i))}
function qBlock(ref,id){const q=Q(ref);if(!q)return'';const st=ensureTheory().checks[ref];const done=st!==undefined;
  return `<div class="qcheck" id="${id}"><p class="small mut">${esc(ref)}</p><p class="qstem">${esc(q.stem)}</p>${q.type==='multi2'?'<p class="small mut">Pick one of the two correct answers.</p>':''}<ul class="olist">${q.options.map((o,j)=>`<li style="padding:0;border:0"><button data-qc="${ref}" data-j="${j}" ${done?'disabled':''} style="width:100%;text-align:left;${done&&o.correct?'border-color:var(--ok)':''}"><b>${L[j]}</b> ${esc(o.text)}</button></li>`).join('')}</ul>${done?`<p class="${st?'good':'bad'}"><b>${st?'✓ Right.':'✗ Not this time.'}</b> ${esc((q.options.find(o=>o.correct)||{}).why||'')}</p>`:''}</div>`}
function renderTheory(){const t=ensureTheory(),k=CBY[t.open],P=$('#p-learn'),room=RBY[k.room],rc=roomCons(k.room),idx=rc.indexOf(k);
  const gated=TS.pre===null&&!TS.skip&&!t.done[k.id];
  const pre=k.lesson.pre,w=BY[k.lesson.worked],f=k.lesson.faded?BY[k.lesson.faded]:null;
  const roomDone=rc.every(c=>t.done[c.id]);
  P.innerHTML=`<div class="theory">${learnSide(k.id)}
  <article class="lesson" id="lesson" style="--rc:${room.color}">
   <div class="hd">${chip(k.room)}<span class="small mut">Concept ${idx+1} of ${rc.length} in this room${t.done[k.id]?' · ✓ done':''}</span></div>
   <h2 style="margin:14px 0 4px">${esc(k.title)}</h2>
   ${roomDone?`<p class="small" style="color:var(--ok)">✓ Room complete. Take the room quiz or walk on.</p>`:''}
   <section class="ls"><h3><span class="n">1</span>Before you learn</h3><p>Trigger from a real question: <b>${esc(pre.q)}</b>. Which answer fits?</p>
    <div class="row">${pre.opts.map((o,j)=>`<button data-pre="${j}" ${TS.pre!==null?'disabled':''} style="${TS.pre===j?'border-color:var(--ind)':''}">${esc(o)}</button>`).join('')}</div>
    ${TS.pre!==null?'<p class="small mut">Locked in. You’ll see whether you were right after the rule.</p>':gated?'<p class="small mut">Guess first, even if unsure: a wrong guess still primes the memory. <button class="linkb" id="preskip">Skip</button></p>':''}</section>
   <div ${gated?'hidden':''}>
   <section class="ls"><h3><span class="n">2</span>Picture</h3><div class="dg" id="dg"></div>
    <div class="row"><button id="dprev">← Back</button><button class="pri" id="dnext">Next step →</button><button id="dall">Show all</button><span class="small mut" id="stepc"></span></div>
    <ol class="caps" id="caps">${k.diagram.c.map(c=>`<li>${esc(c)}</li>`).join('')}</ol></section>
   <section class="ls"><h3><span class="n">3</span>The rule</h3><p class="rule">${hl(k.rule)}</p>
    ${TS.pre!==null?`<p class="small ${pre.opts[TS.pre]===pre.ans?'good':'bad'}">${pre.opts[TS.pre]===pre.ans?'✓ Your guess was right.':'✗ Your guess was “'+esc(pre.opts[TS.pre])+'”. The answer was “'+esc(pre.ans)+'”.'}</p>`:''}
    ${k.analogy?`<p class="small mut">Think of it as: ${esc(k.analogy)}</p>`:''}
    ${k.table?`<table class="stack ttable"><thead><tr>${k.table.h.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${k.table.r.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`:''}</section>
   <section class="ls"><h3><span class="n">4</span>How the exam asks it</h3><ul class="cues">${k.lesson.cues.map(c=>`<li><mark class="hlw">“${esc(c.p)}”</mark> <span class="small mut">${esc(c.ref)}</span></li>`).join('')}</ul></section>
   <section class="ls"><h3><span class="n">5</span>Traps</h3><ul class="traps">${k.lesson.traps.map(x=>`<li><span class="no">${esc(x.t)}</span><br><span class="small">${esc(x.why)}</span> <span class="small mut">${esc(x.ref)}</span></li>`).join('')}</ul></section>
   <section class="ls"><h3><span class="n">6</span>Worked example</h3><p class="small mut">${esc(w.id)} · deciding phrases in yellow. Eliminate the options one constraint at a time.</p>
    <p class="qstem" id="wstem">${stemMarked(w,TS.elim)}</p>
    <ol class="clist">${w.cons.slice(0,TS.elim).map(c=>`<li><mark class="hlw">${esc(c.p)}</mark> → ${c.kills.length?'eliminates '+c.kills.map(x=>L[x]).join(', '):'sets the scene'}</li>`).join('')}</ol>
    <ul class="olist" id="wopts">${w.options.map((o,j)=>{const dead=w.cons.slice(0,TS.elim).some(c=>c.kills.includes(j)),fin=TS.elim>=w.cons.length;return `<li class="${dead?'dead':''} ${fin&&o.correct?'win':''}"><span class="lt">${L[j]}</span><span class="tx">${fin&&o.correct?'✓ ':''}${esc(o.text)}</span></li>`}).join('')}</ul>
    <div class="row">${TS.elim<w.cons.length?`<button class="pri" id="welim">Apply constraint ${TS.elim+1} of ${w.cons.length}</button>`:`<span class="small" style="color:var(--ok)">What is left is the answer: ${esc(w.answer)}</span>`}</div>
    ${f?`<h4>Now you: tap the deciding phrases (${esc(f.id)})</h4><p class="scan" id="fscan">${fadedWords(f)}</p><div class="row"><button class="pri" id="fcheck" ${TS.fadedChecked?'disabled':''}>Check</button></div><div id="fres">${TS.fadedChecked?fadedResult(f):''}</div>`:''}</section>
   <section class="ls"><h3><span class="n">7</span>Check</h3><p class="small mut">Real questions. Answer before the explanation appears.</p>${k.lesson.checks.map((r,i)=>qBlock(r,'qc'+i)).join('')}</section>
   <section class="ls"><h3><span class="n">8</span>Hook</h3><div class="anchor">${asvg(k.anchor)}<div><b>${esc(ANCH[k.anchor][0])}</b><br>${esc(k.hook)}</div></div>
    <div class="row" style="margin-top:12px"><button class="pri" id="practise">Practise these cards (${k.cards.length})</button>${k.related.map(r=>`<button data-con="${r}">Related: ${esc(CBY[r].title)}</button>`).join('')}</div>
    <details style="margin-top:12px"><summary>All ${k.atoms.length} facts in this concept</summary><ul class="atoms">${k.atoms.map(a=>{const x=ATOM[a];return `<li><span class="badge">${esc(x.kind)}</span> ${esc(x.claim)} <span class="small mut">${x.refs.map(esc).join(', ')}</span> <a class="small" href="${esc(x.url)}" target="_blank" rel="noopener">${x.status==='verified'?'✓ verified':'AWS doc'}</a></li>`}).join('')}</ul></details></section>
   </div>
   ${idx===rc.length-1?`<div class="row" style="margin-top:16px"><button class="pri" id="rquiz">Start room quiz</button></div>`:''}${learnFoot(k.id)}
  </article></div>`;
  bindTheory(k,w,f);if(!gated){drawLesson(false);if(thRO){thRO.disconnect();thRO.observe($('#dg'))}}
}
function fadedWords(f){const words=[];f.stem.replace(/\S+/g,(x,i)=>{words.push({w:x,s:i,e:i+x.length})});
  const R=f.cons.map(k=>{const s=f.stem.indexOf(k.p);return[s,s+k.p.length]});TS.fw=words.map(w=>R.findIndex(([s,e])=>s>=0&&w.s<e&&w.e>s));
  return words.map((w,i)=>{const con=TS.fw[i],p=TS.faded.has(i);const cls=TS.fadedChecked?(con>=0?(p?'hit':'miss'):(p?'extra':'')):'';return `<button class="w ${cls}" data-fw="${i}" aria-pressed="${p}" ${TS.fadedChecked?'disabled':''}><span>${esc(w.w)}</span></button>`}).join(' ')}
function fadedResult(f){const got=f.cons.filter((k,ci)=>TS.fw.some((c,i)=>c===ci&&TS.faded.has(i))).length;
  return `<p><b>You caught ${got} of ${f.cons.length}.</b></p><ol class="clist">${f.cons.map(c=>`<li><mark class="hlw">${esc(c.p)}</mark> → ${c.kills.length?'eliminates '+c.kills.map(x=>L[x]).join(', '):'sets the scene'}</li>`).join('')}</ol><p>Answer: <b style="color:var(--ind)">${esc(f.answer)}</b> <span class="small mut">(trap: ${esc(f.trap)})</span></p>`}
function bindTheory(k,w,f){const t=ensureTheory();bindSide();bindFoot(k.id);
  $$('#p-learn [data-pre]').forEach(b=>b.onclick=()=>{TS.pre=+b.dataset.pre;renderTheory()});
  const sk=$('#preskip');if(sk)sk.onclick=()=>{TS.skip=true;renderTheory()};
  const dn=$('#dnext');if(dn){dn.onclick=()=>stepTo(TS.step+1);$('#dprev').onclick=()=>stepTo(TS.step-1);$('#dall').onclick=()=>{TS.step=k.diagram.c.length-1;drawLesson(false)}}
  const we=$('#welim');if(we)we.onclick=()=>{TS.elim++;renderTheory();const c=w.cons[TS.elim-1];
    $$('#wopts li').forEach((li,j)=>{if(c&&c.kills.includes(j))anim(li,[{opacity:1},{opacity:.55}],{duration:350},'FEEDBACK')}); /* JOB: FEEDBACK — the learner’s click strikes the options this constraint rules out */
    const b=$('#welim');(b||$('#wopts')).focus&&(b||$('#wopts')).focus()};
  $$('#fscan .w').forEach(b=>b.onclick=()=>{const i=+b.dataset.fw;TS.faded.has(i)?TS.faded.delete(i):TS.faded.add(i);b.setAttribute('aria-pressed',TS.faded.has(i))});
  const fc=$('#fcheck');if(fc)fc.onclick=()=>{TS.fadedChecked=true;renderTheory();anim($('#fres'),[{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:400},'FEEDBACK')}; /* JOB: FEEDBACK — result appears only after the learner checks */
  $$('#p-learn [data-qc]').forEach(b=>b.onclick=()=>{const ref=b.dataset.qc,q=Q(ref);t.checks[ref]=!!q.options[+b.dataset.j].correct;
    if(k.lesson.checks.every(r=>t.checks[r]!==undefined))t.done[k.id]=true;save();renderTheory();renderToday()});
  $('#practise').onclick=()=>startCustom(k.cards.map(id=>BY[id]),`Practice: ${k.title}`);
  const rq=$('#rquiz');if(rq)rq.onclick=()=>startCustom(shuffle(CARDS.filter(c=>c.room===k.room)).slice(0,12),`Room quiz: ${RBY[k.room].name}`);
}
document.addEventListener('keydown',e=>{if(TAB!=='learn'||e.metaKey||e.ctrlKey||e.altKey)return;if(e.target.matches&&e.target.matches('input,textarea,select'))return;
  const o=ensureTheory().open;if(e.key==='ArrowRight'&&$('#dg')){e.preventDefault();stepTo(TS.step+1)}else if(e.key==='ArrowLeft'&&$('#dg')){e.preventDefault();stepTo(TS.step-1)}
  else if(e.key==='n'||e.key==='N'){e.preventDefault();openConcept(LORDER[Math.min(LORDER.length-1,LORDER.indexOf(o)+1)])}});
window.PALACE.THEORY={CON,ATOM,CARD2CON,dg,wrap,openConcept,renderTheory,renderLearn,drawLesson,LORDER,get TS(){return TS}};

/* ---------- WHY ladder: each click asks one more "why?" using only dump explanations + theory facts ---------- */
const WS={}; /* cardId -> levels opened */
const LET='ABCDEFGH';
const sent=(t,n)=>{const m=String(t).match(/[^.!?]+[.!?]+(\s|$)/g)||[String(t)];return m.slice(0,n).join('').trim()};
function whyLevels(c){
  const ok=c.options.findIndex(o=>o.correct),L=[];
  L.push({q:'Why is this the answer?',h:`<p>${esc((c.options[ok]&&c.options[ok].why)||c.explanation)}</p>`});
  const dec=c.cons.filter(k=>k.kills.length),soft=c.cons.filter(k=>!k.kills.length);
  L.push({q:'Why do these keywords point there?',h:`<ul class="wl">${dec.map(k=>{const j=k.kills[0];return `<li><b>“${esc(k.p)}”</b> removes option${k.kills.length>1?'s':''} ${k.kills.map(x=>LET[x]).join(' and ')}. <span class="mut">${k.n?esc(k.n):c.options[j]&&c.options[j].why?'Option '+LET[j]+': '+esc(sent(c.options[j].why,2)):''}</span></li>`}).join('')}${soft.map(k=>`<li><b>“${esc(k.p)}”</b> removes no option by itself. <span class="mut">The answer still has to meet it.</span></li>`).join('')}</ul>`});
  const tv=c.options[c.trapIdx];
  L.push({q:'Why is the trap wrong?',h:`<p><b>${esc(c.trapWhy)}</b></p>${tv&&tv.why&&tv.why!==c.trapWhy?`<p class="small mut">Source (option ${LET[c.trapIdx]}): ${esc(tv.why)}</p>`:''}`});
  const at=TH.atoms.filter(a=>!a.fromWrong&&a.cardIds.includes(c.id)).slice(0,4);
  if(at.length)L.push({q:'Why does AWS work this way?',h:`<ul class="wl">${at.map(a=>`<li>${esc(a.claim)} <a class="small" href="${esc(a.url)}" target="_blank" rel="noopener">AWS doc</a></li>`).join('')}</ul>`});
  const rest=c.options.map((o,i)=>[o,i]).filter(([o,i])=>!o.correct&&i!==c.trapIdx&&o.why);
  if(rest.length)L.push({q:'Why do the other options fail?',h:`<ul class="wl">${rest.map(([o,i])=>`<li><b>Option ${LET[i]}:</b> ${esc(o.text)}<br><span class="mut">${esc(o.why)}</span></li>`).join('')}</ul>`});
  return L;
}
function whyBlock(c){
  const L=whyLevels(c),n=Math.min(WS[c.id]||0,L.length);
  return `<div class="why" data-wc="${esc(c.id)}"><div class="lbl">Ask WHY</div>
   ${n===0?'<p class="small mut">Say your own reason out loud first. Then open the first level and compare.</p>':''}
   ${L.slice(0,n).map((l,i)=>`<div class="wlev${i===n-1?' wnew':''}"><span class="wn">${i+1}</span><div><b class="wq">${esc(l.q)}</b>${l.h}</div></div>`).join('')}
   ${n<L.length?`<button class="pri" data-why="${esc(c.id)}">Why? ▸ <span class="small">level ${n+1} of ${L.length}</span></button>`:`<span class="mut small">All ${L.length} levels opened.</span>`}</div>`;
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-why]');if(!b)return;
  const id=b.dataset.why,c=BY[id];if(!c)return;WS[id]=(WS[id]||0)+1;
  const host=b.closest('.why');host.outerHTML=whyBlock(c);
  const el=document.querySelector(`.why[data-wc="${CSS.escape(id)}"] .wnew`);
  /* JOB: MECHANISM — the next link of the cause chain drops into place */
  anim(el,[{opacity:0,transform:'translateY(-8px)'},{opacity:1,transform:'none'}],{duration:350},'MECHANISM');
  const nb=document.querySelector(`.why[data-wc="${CSS.escape(id)}"] [data-why]`);if(nb)nb.focus();else if(el)el.scrollIntoView({block:'nearest'});
});
window.PALACE.WHY={whyLevels,WS};

/* ---------- map ---------- */
const MAPF={q:'',hy:false,room:''};
function renderMap(){const P=$('#p-map');
  P.innerHTML=`<div class="tools"><input id="mq" type="search" placeholder="Search triggers, answers, refs" value="${esc(MAPF.q)}" aria-label="Search the map" style="flex:1 1 240px"><select id="mr" aria-label="Room"><option value="">All rooms</option>${ROOMS.map(r=>`<option value="${r.id}" ${MAPF.room===r.id?'selected':''}>${esc(r.name)}</option>`).join('')}</select><label class="row small" style="min-height:44px;cursor:pointer"><input type="checkbox" id="mh" ${MAPF.hy?'checked':''} style="min-height:22px;width:22px"> High-yield only</label></div><div id="mtab"></div>`;
  const draw=()=>{const q=MAPF.q.toLowerCase();let n=0;
    const rows=ROOMS.filter(r=>!MAPF.room||r.id===MAPF.room).map(r=>{const cs=CARDS.filter(c=>c.room===r.id&&(!MAPF.hy||c.yield>1)&&(!q||[c.trigger,c.answer,c.trap,c.refs.join(' ')].join(' ').toLowerCase().includes(q)));n+=cs.length;
      return cs.length?`<tr class="grp" style="--rc:${r.color}"><th colspan="${CON.length?7:6}">${esc(r.name)}${r.task?' · Task '+r.task:''}</th></tr>`+cs.map(c=>`<tr><td>${esc(c.trigger)}</td><td><b>${esc(c.answer)}</b></td><td class="no">${esc(c.trap)}</td><td>${c.refs.map(esc).join(', ')}</td><td>${c.yield>1?`<span class="badge hy">${c.yield}</span>`:'1'}</td><td>${c.keynote?'⚠ '+esc(c.keynote.lvl):''}</td>${CON.length?`<td>${(CARD2CON[c.id]||[]).map(k=>`<button class="linkb" data-learn="${k}">${esc(CBY[k].title)}</button>`).join(' ')}</td>`:''}</tr>`).join(''):''}).join('');
    $('#mtab').innerHTML=n?`<p class="small mut">${n} cards</p><table class="stack"><thead><tr><th>Trigger</th><th>Answer</th><th>Not this</th><th>Refs</th><th>Yield</th><th>⚠</th>${CON.length?'<th>Theory</th>':''}</tr></thead><tbody>${rows}</tbody></table>`:'<div class="empty">No cards match. Clear the search or the filters.</div>';$$('#mtab [data-learn]').forEach(b=>b.onclick=()=>openConcept(b.dataset.learn,true))};
  draw();$('#mq').oninput=e=>{MAPF.q=e.target.value;draw()};$('#mr').onchange=e=>{MAPF.room=e.target.value;draw()};$('#mh').onchange=e=>{MAPF.hy=e.target.checked;draw()};
}

/* ---------- progress ---------- */
let RESET=0;
function renderProgress(){const P=$('#p-progress'),day=today();
  const boxOf=c=>S.cards[c.id]?.box||0,col=['var(--grey)','#f2b84b','#e89a2c','#c97a12','#7b6cf0','var(--indf)'];
  const rbars=ROOMS.map(r=>{const cs=CARDS.filter(c=>c.room===r.id),cnt=[0,0,0,0,0,0];cs.forEach(c=>cnt[boxOf(c)]++);const m=cnt[4]+cnt[5];
    return `<div class="bar"><span>${esc(r.short)}</span><span class="tr" role="img" aria-label="${esc(r.name)}: ${m} of ${cs.length} mastered">${cnt.map((n,b)=>n?`<i style="width:${n/cs.length*100}%;background:${col[b]}"></i>`:'').join('')}</span><span class="v">${m}/${cs.length}</span></div>`}).join('');
  const bc=[0,0,0,0,0,0];CARDS.forEach(c=>bc[boxOf(c)]++);const mx=Math.max(...bc,1);
  const boxes=bc.map((n,b)=>`<div class="bar"><span>${b?'Box '+b+' · '+IV[b]+'d':'New'}</span><span class="tr"><i style="width:${n/mx*100}%;background:${col[b]}"></i></span><span class="v">${n}</span></div>`).join('');
  const cal=[...Array(14)].map((_,i)=>{const d=addDays(day,i-13),n=S.days[d]||0;return `<div class="${n?'on':''}"><b>${+d.slice(8)}</b>${n?n+' done':'—'}</div>`}).join('');
  const kn=CARDS.filter(c=>c.keynote);
  P.innerHTML=`<div class="grid2"><div><h3>Rooms</h3><div class="bars" style="margin:10px 0 22px">${rbars}</div><h3>Boxes</h3><p class="small mut">Right moves a card up one box; wrong sends it to box 1. Box 1 returns the same day, then 1, 3, 7 and 16 days.</p><div class="bars">${boxes}</div>
  <h3 style="margin-top:22px">Learn coverage</h3><p class="small mut">Primers and concept lessons finished (all checks answered) per room.</p><div class="bars">${ROOMS.map(r=>{const cs=['P:'+r.id,...CON.filter(k=>k.room===r.id).map(k=>k.id)].map(id=>({id})),dn=cs.filter(k=>ensureTheory().done[k.id]).length;return `<div class="bar"><span>${esc(r.short)}</span><span class="tr" role="img" aria-label="${esc(r.name)}: ${dn} of ${cs.length} lessons"><i style="width:${cs.length?dn/cs.length*100:0}%;background:var(--indf)"></i></span><span class="v">${dn}/${cs.length}</span></div>`}).join('')}</div></div>
  <div><h3>Last 14 days</h3><p class="small mut">Streak: ${streak(S)} day${streak(S)===1?'':'s'}</p><div class="cal">${cal}</div>
  <h3 style="margin-top:22px">Keynotes met: ${S.kn.length} of ${kn.length}</h3><ul class="small">${kn.map(c=>`<li>${S.kn.includes(c.id)?'✓':'○'} ${esc(c.id)} (${esc(c.keynote.lvl)}): ${esc(c.trigger)}</li>`).join('')}</ul>
  <h3 style="margin-top:22px">Back up or move your progress</h3><p class="small mut">Progress lives in this browser only. Copy the JSON to keep it; paste it back to restore.</p>
  <textarea id="exp" aria-label="Progress JSON">${esc(JSON.stringify(S))}</textarea><div class="row"><button id="copy">Copy</button><button id="imp">Import pasted JSON</button><span id="impmsg" class="small" role="status"></span></div>
  <h3 style="margin-top:22px">Reset</h3><button id="reset" style="${RESET?'border-color:var(--red);color:var(--red)':''}">${RESET?'Tap again to erase all progress':'Reset progress'}</button></div></div>`;
  $('#copy').onclick=async()=>{const t=$('#exp');try{await navigator.clipboard.writeText(t.value);$('#impmsg').textContent='Copied.'}catch(e){t.select();$('#impmsg').textContent='Selected — press Ctrl/Cmd+C.'}};
  $('#imp').onclick=()=>{try{const o=JSON.parse($('#exp').value);if(!o||typeof o.cards!=='object')throw 0;S=Object.assign(blank(),o);save();renderAll();$('#impmsg').textContent='Imported.'}catch(e){$('#impmsg').textContent='That is not progress JSON from this trainer.'}};
  $('#reset').onclick=()=>{if(!RESET){RESET=1;renderProgress();setTimeout(()=>{RESET=0;if(TAB==='progress')renderProgress()},4000);return}RESET=0;S=blank();save();SES=null;renderAll()};
}

function renderAll(){renderToday();renderPlan();show(TAB)}
$('#srcline').textContent=`${CARDS.length} cards merged from ${META.questions} practice questions in ${META.files} files; ${CARDS.filter(c=>c.yield>1).length} appear in two or more files.`;
const h=location.hash.slice(1).replace(/^theory$/,'learn');if(TABS.some(x=>x[0]===h))TAB=h;
renderAll();
}
