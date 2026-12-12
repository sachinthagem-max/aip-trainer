const fs=require('fs');const {ev,C,A}=require('./ev.js');const defs=require('./defs.js');const ANS=require('./ans.js');
const BY={};C.forEach(c=>BY[c.g]=c);
const used=new Set();
function lbq(c,m){const a=A[c.g];const i=m.index,e=i+m[0].length;const linked=new Set();a.m.forEach(x=>{if(x[2]>=0)linked.add(x[2])});for(const j in a.w)if(a.w[j][2]>=0)linked.add(a.w[j][2]);let l=0;a.c.forEach((cu,k)=>{if(cu[1]==='b')return;const p=c.s.indexOf(cu[0]);if(p>=0&&p<e&&p+cu[0].length>i&&linked.has(k))l=1});return l}
// ---- cues
const cues=[];for(const d of defs){const S=new RegExp(d.s,'i'),P=new RegExp(d.p,'i');const qs=[];let wo=0,wp=0;
 for(const c of C){const m=c.s.match(S);if(!m)continue;const R=c.o.filter(o=>o[1]),W=c.o.filter(o=>!o[1]);let hit,dec;
  if(d.neg){hit=R.every(o=>!P.test(o[0]));dec=hit&&W.some(o=>P.test(o[0]))}else{hit=R.some(o=>P.test(o[0]));dec=hit&&!W.some(o=>P.test(o[0]))}
  W.forEach(o=>{wo++;if(P.test(o[0]))wp++});qs.push({g:c.g,m:m[0],at:m.index,hit:hit?1:0,dec:dec?1:0,lk:lbq(c,m)})}
 const n=qs.length;if(n<4)continue;const pc=k=>Math.round(100*qs.filter(q=>q[k]).length/n);
 const hit=pc('hit'),dec=pc('dec'),lk=pc('lk'),ws=Math.round(100*wp/Math.max(1,wo));
 let v;if(d.id==='real-time')v='ctx';else if(hit>=80&&(d.neg?dec>=40:ws<50))v='rel';else if(hit>=75)v='nec';else if(lk<30)v='ctx';else if(hit<50)v='weak';else v='use';
 const sc=q=>q.dec*4+q.lk*2+q.hit;const proof=qs.filter(q=>q.hit).sort((a,b)=>sc(b)-sc(a)).slice(0,3);const counter=qs.filter(q=>!q.hit).slice(0,2);
 proof.concat(counter).forEach(q=>used.add(q.g));
 cues.push({id:d.id,fam:d.fam,label:d.label,ans:ANS[d.id],points:d.points,neg:d.neg?1:0,s:d.s,n,hit,dec,lk,ws,v,proof:proof.map(q=>[q.g,q.m]),counter:counter.map(q=>[q.g,q.m]),qs:qs.map(q=>[q.g,q.hit,q.dec,q.lk,q.at,q.m.length])})}
// ---- named but rare/absent
const named=[['cheapest','cheapest|cheap'],['least expensive','least expensive'],['without retraining','without retrain|retrain'],['Kendra','Kendra'],['Amazon Q Business','Q Business'],['encryption / KMS','encrypt|KMS|customer managed key'],['frequently changing','frequently (chang|updat)'],['hallucination (the word)','hallucinat'],['fine-tune (the word)','fine[- ]tun'],['Provisioned Throughput (the words)','Provisioned Throughput'],['real-time','real[- ]time']];
const rare=named.map(([l,r])=>{const R=new RegExp(r,'i');const g=C.filter(c=>R.test(c.s)).map(c=>c.g);g.slice(0,2).forEach(x=>used.add(x));return [l,g.length,g.slice(0,3)]});
// ---- combos
const CD=require('./combodefs.js');const CT=require('./combotext.js');
const combos=CD.map(k=>{const a=new RegExp(k.a,'i'),b=new RegExp(k.b,'i'),P=new RegExp(k.p,'i');let both=0,bh=0,ao=0,ah=0;const hits=[],miss=[];
 for(const c of C){if(!a.test(c.s))continue;const h=c.o.some(o=>o[1]&&P.test(o[0]));if(b.test(c.s)){both++;if(h){bh++;hits.push(c.g)}else miss.push(c.g)}else{ao++;if(h)ah++}}
 hits.slice(0,3).concat(miss.slice(0,2)).forEach(x=>used.add(x));const t=CT[k.id];return {id:k.id,a:t[0],b:t[1],rule:t[2],ptr:t[3],both,bh,ao,ah,hits:hits.slice(0,3),miss:miss.slice(0,2)}}).filter(x=>x.both>=4);
// ---- traps
const TD=require('./trapdefs.js');let tot=0,wr=0;C.forEach(c=>c.o.forEach(o=>{tot++;if(!o[1])wr++}));
const traps=TD.map(t=>{const R=new RegExp(t.r,'i');let n=0,w=0;const ex=[],wrong=[];
 for(const c of C)c.o.forEach((o,j)=>{const m=o[0].match(R);if(!m)return;n++;if(!o[1]){w++;const k=A[c.g].w[j];wrong.push([c.g,j,m[0],k?k[1]:''])}else ex.push([c.g,j,m[0]])});
 const wsort=wrong.filter(x=>x[3]).slice(0,3);wsort.forEach(x=>used.add(x[0]));ex.slice(0,3).forEach(x=>used.add(x[0]));
 return {id:t.id,label:t.label,r:t.r,rescue:t.rescue,n,w,rate:n?Math.round(100*w/n):0,ex:ex.slice(0,3),wr:wsort}}).filter(t=>t.n>=8);
// ---- splits
const SD=require('./splitdefs.js');const ST=require('./splittext.js');
const splits=SD.map(p=>{const X=new RegExp(p.x,'i'),Y=new RegExp(p.y,'i');const r={n:0,xw:0,yw:0,both:0,none:0};const qs=[];
 for(const c of C){if(!(c.o.some(o=>X.test(o[0]))&&c.o.some(o=>Y.test(o[0]))))continue;r.n++;const rx=c.o.some(o=>o[1]&&X.test(o[0])),ry=c.o.some(o=>o[1]&&Y.test(o[0]));const w=rx&&!ry?'x':ry&&!rx?'y':rx&&ry?'both':'none';r[w==='x'?'xw':w==='y'?'yw':w]++;
  const tx=!!(p.tx&&new RegExp(p.tx,'i').test(c.s)),ty=!!(p.ty&&new RegExp(p.ty,'i').test(c.s));qs.push([c.g,w,tx?1:0,ty?1:0])}
 let tn=0,tok=0;qs.forEach(q=>{if(q[1]!=='x'&&q[1]!=='y')return;if(q[2]===q[3])return;tn++;if((q[2]&&q[1]==='x')||(q[3]&&q[1]==='y'))tok++});
 const pick=qs.filter(q=>q[1]==='x'||q[1]==='y').sort((a,b)=>(b[2]+b[3])-(a[2]+a[3])).slice(0,3).concat(qs.filter(q=>q[1]==='both').slice(0,1));pick.forEach(q=>used.add(q[0]));
 const t=ST[p.id];return {id:p.id,x:t[0],y:t[1],tx:t[2],ty:t[3],note:t[4],...r,tn,tok,qs:pick}});
// ---- method
const MQ=['1:F4.Q1','1:F4.Q73','1:F5.Q49','2:F6.Q19','2:F4.Q44','2:F5.Q67','3:F6.Q11','3:F3.Q52','4:c30','5:E5·Q26'];MQ.forEach(g=>used.add(g));
// ---- questions: all (drills need them)
const Q={};for(const c of C){const a=A[c.g];
 const cu=a.c.map(([t,k])=>{const i=c.s.indexOf(t);return [i,i+t.length,k]}).filter(x=>x[0]>=0);
 const kills={};for(const j in a.w){const [ph,why,k]=a.w[j];const i=c.o[j][0].indexOf(ph);kills[j]=[i,i+ph.length,why]}
 const marks=a.m.map(m=>{const i=c.o[m[0]][0].indexOf(m[1]);return [m[0],i,i+m[1].length]});
 Q[c.g]=[c.d,c.s,c.o.map(o=>[o[0],o[1]]),c.k,c.a||'',cu,kills,marks,(c.x||'').slice(0,700)]}
const tot2={cues:cues.length,q:C.length,opts:tot,wrongBase:Math.round(100*wr/tot)};
const data={meta:tot2,cues,rare,combos,traps,splits,method:MQ,Q};
fs.writeFileSync(__dirname+'/data.json',JSON.stringify(data));
console.log('cues',cues.length,'combos',combos.length,'traps',traps.length,'splits',splits.length,'bytes',JSON.stringify(data).length);
console.log(cues.map(c=>c.id+':'+c.v).join(' '));
