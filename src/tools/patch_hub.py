p='/tmp/site/hub.html';s=open(p,encoding='utf-8').read()
def R(old,new,cnt=1):
    global s
    assert s.count(old)==cnt,(old[:60],s.count(old)); s=s.replace(old,new)
R(".g .prog{font-size:14px;font-weight:600}",".g .prog{font-size:14px;font-weight:600}\n.tools .g{border-color:color-mix(in srgb,var(--ind) 40%,var(--line))}.tools .g h3{font-size:19px}\n.acc{display:grid;grid-template-columns:minmax(0,1fr) 92px 56px;gap:6px 12px;align-items:center;margin-top:12px;font-size:15px}\n.acc .b{height:10px;border-radius:99px;background:var(--bg3);overflow:hidden}.acc .b span{display:block;height:100%;border-radius:99px}\n.acc .v{text-align:right;font-variant-numeric:tabular-nums;font-weight:600}.acc .n{grid-column:1/-1;margin:-4px 0 4px;font-size:12px;color:var(--mut)}")
A=' <section class="band" style="padding-top:0"><div class="wrap two">\n  <div class="panel"><div class="planhd" style="margin-bottom:12px"><h2>Practice calendar'
R(A,""" <section class="band" style="padding-top:0" id="toolsband"><div class="wrap">
  <h2>Exam tools</h2><p class="note" style="margin-top:6px">Mixed questions from every domain at exam pace, one review queue for all five palaces, and a map of the official skills.</p>
  <div class="grid tools" id="tools" style="margin-top:12px"></div>
 </div></section>

 <section class="band" style="padding-top:0"><div class="wrap two">
  <div class="panel"><div class="planhd" style="margin-bottom:2px"><h2>Accuracy by domain</h2><span class="tiny mut">palace answers + mock exams</span></div><div id="wdom"><p class="mut small" style="margin-top:10px">Loading…</p></div></div>
  <div class="panel"><div class="planhd" style="margin-bottom:2px"><h2>Weak spots</h2><span class="tiny mut">by service</span></div><div id="wsvc"><p class="mut small" style="margin-top:10px">Loading…</p></div></div>
 </div></section>

"""+A)
R("const KIND={palace:'Memory palace',cram:'80/20 cram',cue:'Cue sheet',recall:'Quick recall',study:'Study guide'};",
  "const KIND={palace:'Memory palace',cram:'80/20 cram',cue:'Cue sheet',recall:'Quick recall',study:'Study guide',mock:'Timed exam',review:'Spaced repetition',map:'Official exam guide'};")
R("const ICON={palace:","const ICON={mock:'<circle cx=\"12\" cy=\"13\" r=\"8\"/><path d=\"M12 9v4l2.5 2.5M9 2h6\"/>',review:'<rect x=\"3\" y=\"6\" width=\"14\" height=\"14\" rx=\"2\"/><path d=\"M7 3h12a2 2 0 0 1 2 2v12\"/>',map:'<path d=\"M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z\"/><path d=\"M9 4v14M15 6v14\"/>',palace:")
R("const $=s=>document.querySelector(s);","const $=s=>document.querySelector(s);\nconst where=g=>g.d?`Domain ${g.d} · ${DOM[g.d-1].name}`:'Exam tools';\nconst short=g=>g.d?`Domain ${g.d} ${g.title.toLowerCase()}`:g.title.toLowerCase();")
R("function guideProg(g){if(!g.key)return '';let o=null;try{o=JSON.parse(LS.get(g.key)||'null')}catch(e){}if(!o)return '';",
  "function guideProg(g){if(g.kind==='map')return C.cov?`${C.cov[0]} of ${C.cov[1]} official skills covered`:'';if(g.kind==='review'){const n=[1,2,3,4,5].reduce((a,n)=>a+readiness(n,palaceState(n)).due,0);let m=0;try{const o=JSON.parse(LS.get('aip-missed-v1')||'null');if(o&&o.items)m=Object.values(o.items).filter(x=>x&&x.open).length}catch(e){}return (n?`${n} card${n===1?'':'s'} due now`:'Nothing due now')+(m?` · ${m} missed to retry`:'')}\n if(!g.key)return '';let o=null;try{o=JSON.parse(LS.get(g.key)||'null')}catch(e){}if(!o)return '';\n if(g.kind==='mock'){const L=Array.isArray(o.hist)?o.hist:[];if(o.cur)return 'Attempt in progress';if(!L.length)return '';const F=L.filter(x=>x.mode==='full');return `Last ${L[L.length-1].scaled}${F.length?` · best full mock ${Math.max(...F.map(x=>x.scaled))}`:''} · ${L.length} taken`}")
R("""if(due.length)cta+=`<button data-open="d${due[0].n}-palace"${last?'':' class="pri"'}>Review ${due[0].r.due} due in Domain ${due[0].n}</button>`;""",
  """const dueAll=due.reduce((a,x)=>a+x.r.due,0);if(dueAll)cta+=`<button data-open="review"${last?'':' class="pri"'}>Review ${dueAll} due card${dueAll===1?'':'s'}</button>`;""")
R("""cta+=`<button class="pri" data-open="${esc(last.id)}">Continue: Domain ${last.d} ${esc(last.title.toLowerCase())}</button>`;""",
  """cta+=`<button class="pri" data-open="${esc(last.id)}">Continue: ${esc(short(last))}</button>`;""")
R("""$('#cta').innerHTML=cta;""","""if(last&&!H.opened.mock)cta+=`<button data-open="mock">Take a mock exam</button>`;$('#cta').innerHTML=cta;
 $('#tools').innerHTML=CAT.filter(g=>!g.d).map(card).join('');renderWeak();""")
R("""return `<li><span><b>Domain ${g.d} · ${esc(g.title)}</b></span>""","""return `<li><span><b>${g.d?`Domain ${g.d} · `:''}${esc(g.title)}</b></span>""")
R("""$('#rttl').innerHTML=`${esc(g.title)}<small>Domain ${g.d} · ${esc(DOM[g.d-1].name)}</small>`;""","""$('#rttl').innerHTML=`${esc(g.title)}<small>${esc(where(g))}</small>`;""")
R("""frame.title=`Domain ${g.d} ${g.title}`;""","""frame.title=g.d?`Domain ${g.d} ${g.title}`:g.title;""")
R("""document.title=`D${g.d} ${g.title} · AIP-C01 practice`;""","""document.title=`${g.d?`D${g.d} `:''}${g.title} · AIP-C01 practice`;""")
R("if(cur&&BY[cur].key===k)reload=true","if(cur&&(BY[cur].keys||[BY[cur].key]).includes(k))reload=true")
R("/* ---------- routing ---------- */","""/* ---------- weak spots (needs the question bank) ---------- */
let BANK=null;
function loadBank(){if(BANK||document.getElementById('bankjs'))return;const sc=document.createElement('script');sc.id='bankjs';sc.src='g/bank.js';
 sc.onload=()=>{BANK=window.AIPBANK||null;if(!cur)renderWeak()};sc.onerror=()=>{$('#wdom').innerHTML=$('#wsvc').innerHTML='<p class="mut small" style="margin-top:10px">Could not load the question bank. Reload the page to try again.</p>'};document.head.appendChild(sc)}
const accCol=a=>a<0.6?'var(--red)':a<0.72?'#d08a00':'var(--ok)';
function renderWeak(){if(!BANK){loadBank();return}const st=BANK.h.stats();
 const doms=DOM.map(D=>{const x=st.dom[D.n]||{r:0,w:0,pr:0,pw:0,mr:0,mw:0};return {D,x,t:x.r+x.w,a:x.r+x.w?x.r/(x.r+x.w):null}});
 $('#wdom').innerHTML=doms.some(d=>d.t)?`<div class="acc">${doms.map(({D,x,t,a})=>`<span>D${D.n} · ${esc(D.short)}</span><span class="b">${a===null?'':`<span style="width:${(a*100).toFixed(0)}%;background:${accCol(a)}"></span>`}</span><span class="v">${a===null?'—':Math.round(a*100)+'%'}</span><span class="n">${t?`${t} answers${x.pr+x.pw?` · palace ${Math.round(100*x.pr/(x.pr+x.pw))}%`:''}${x.mr+x.mw?` · mock ${Math.round(100*x.mr/(x.mr+x.mw))}%`:''}`:'No answers yet'}</span>`).join('')}</div><p class="tiny mut" style="margin-top:8px">The pass mark works out to about 72% right.</p>`
  :'<p class="mut small" style="margin-top:10px">Review palace cards or take a mock exam, and your accuracy per domain shows here.</p>';
 const sv=st.svc.filter(s=>s.r+s.w>=4&&s.name!=='Other').map(s=>({n:s.name,t:s.r+s.w,a:s.r/(s.r+s.w)})).sort((a,b)=>a.a-b.a||b.t-a.t).slice(0,8);
 $('#wsvc').innerHTML=sv.length?`<div class="acc">${sv.map(s=>`<span>${esc(s.n)}</span><span class="b"><span style="width:${(s.a*100).toFixed(0)}%;background:${accCol(s.a)}"></span></span><span class="v">${Math.round(s.a*100)}%</span><span class="n">${s.t} answers</span>`).join('')}</div><div class="row" style="margin-top:12px"><button data-open="review">Drill weak spots in the review queue</button></div>`
  :'<p class="mut small" style="margin-top:10px">Services show here once you have at least 4 answers on questions about them.</p>'}

/* ---------- routing ---------- */""")
open(p,'w',encoding='utf-8').write(s)
print('ok')
s=open(p,encoding='utf-8').read()
R("""<button id="bload">Restore from text</button>""","""<button id="bload">Restore from text</button><button id="bsave">Download backup file</button><label class="filebtn"><input type="file" id="bfile" accept=".json,application/json,text/plain">Load backup file</label>""")
R(".g .prog{font-size:14px;font-weight:600}",".g .prog{font-size:14px;font-weight:600}\n.filebtn{display:inline-flex;align-items:center;min-height:44px;border-radius:10px;border:1px solid var(--line);padding:8px 14px;font-weight:600;cursor:pointer}.filebtn:hover{border-color:var(--ind)}.filebtn:focus-within{outline:3px solid var(--focus);outline-offset:2px}.filebtn input{position:absolute;opacity:0;width:1px;height:1px}")
R("let arm=false;","""$('#bsave').onclick=()=>{try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([backup()],{type:'application/json'}));a.download='aip-practice-backup-'+today()+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);$('#bmsg').textContent='Backup file saved to your downloads.'}catch(e){$('#bmsg').textContent='Could not save a file here. Use Copy backup instead.'}};
$('#bfile').onchange=e=>{const f=e.target.files&&e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{$('#btext').value=String(r.result||'');e.target.value='';$('#bmsg').textContent='Backup loaded below. Press Restore from text to use it.'};r.readAsText(f)};
let arm=false;""")
R("$('#bsave').onclick=","if(window.claude||(()=>{try{return window.top!==window}catch(e){return true}})())$('#bsave').hidden=true;/* the Claude viewer does not allow downloads; Copy backup works there */\n$('#bsave').onclick=")
R("async function startSync(){let tries=0;","async function startSync(){let tries=0;let embedded=true;try{embedded=window.top!==window}catch(e){}if(!embedded&&!window.claude)return setSync('local','Progress is saved in this browser. To move it to another device, download a backup file and load it there.');")
open(p,'w',encoding='utf-8').write(s)
print('ok2')
