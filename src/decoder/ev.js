global.window={};
const _av=process.argv.slice();process.argv=[_av[0],_av[1],require('path').join(__dirname,'../../g/bank.js')];
const {A,B}=require('../spotter/parse.js');
process.argv=_av;
const C=B.cards;
function lb(c,m){ // matched text lies in a Spotter K/R cue that some right mark or kill links to
 const a=A[c.g];const i=m.index,e=i+m[0].length;const linked=new Set();a.m.forEach(x=>{if(x[2]>=0)linked.add(x[2])});for(const j in a.w)if(a.w[j][2]>=0)linked.add(a.w[j][2]);
 let flagged=0,link=0;a.c.forEach((cu,k)=>{if(cu[1]==='b')return;let p=c.s.indexOf(cu[0]);if(p<0)return;if(p<e&&p+cu[0].length>i){flagged=1;if(linked.has(k))link=1}});return [flagged,link]}
function ev(d){const S=new RegExp(d.s,'i'),P=new RegExp(d.p,'i');const res={n:0,hit:0,dec:0,fl:0,lk:0,wrongShare:0,wo:0,miss:[],hits:[],decs:[]};
 for(const c of C){const m=c.s.match(S);if(!m)continue;if(d.x&&new RegExp(d.x,'i').test(c.s))continue;res.n++;const R=c.o.filter(o=>o[1]),W=c.o.filter(o=>!o[1]);
  const [f,l]=lb(c,m);res.fl+=f;res.lk+=l;
  let hit,dec;if(d.neg){hit=R.every(o=>!P.test(o[0]));dec=hit&&W.some(o=>P.test(o[0]))}else{hit=R.some(o=>P.test(o[0]));dec=hit&&!W.some(o=>P.test(o[0]))}
  W.forEach(o=>{res.wo++;if(P.test(o[0]))res.wrongShare++});
  if(hit)res.hit++;if(dec){res.dec++;res.decs.push(c.g)}else if(hit)res.hits.push(c.g);else res.miss.push(c.g)}return res}
module.exports={ev,C,A};
if(require.main===module){const defs=require('./defs.js');const only=process.argv[2];for(const d of defs){if(only&&d.id!==only)continue;const r=ev(d);const pc=x=>Math.round(100*x/r.n)+'%';
 console.log(d.id.padEnd(16),'n',String(r.n).padEnd(3),'hit',pc(r.hit).padEnd(5),'dec',pc(r.dec).padEnd(5),'flag',pc(r.fl).padEnd(5),'link',pc(r.lk).padEnd(5),'wrongOptsWithPtr',Math.round(100*r.wrongShare/r.wo)+'%', only?'\n miss '+r.miss.join(' ')+'\n hitnd '+r.hits.join(' ')+'\n dec '+r.decs.join(' '):'')}}
