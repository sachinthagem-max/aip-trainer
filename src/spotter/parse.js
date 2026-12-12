// parses ann/*.txt into annotations and validates them against bank.js
const fs=require('fs');global.window={};require(process.argv[2]||'/tmp/w/bank.js');const B=window.AIPBANK;
const dir=__dirname+'/ann/';const A={},errs=[];
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.txt')).sort()){
 const blocks=fs.readFileSync(dir+f,'utf8').split(/\n(?=@)/);
 for(const b of blocks){const L=b.split('\n').map(s=>s.trimEnd()).filter(Boolean);if(!L.length)continue;
  const h=L[0].match(/^@(\S+)\s*(.*)$/);if(!h){errs.push(f+' bad head '+L[0]);continue}
  const g=h[1],pats=(h[2].match(/#[\w-]+/g)||[]).map(s=>s.slice(1));const c=B.cards.find(x=>x.g===g);
  if(!c){errs.push(f+' unknown '+g);continue}if(A[g])errs.push('dup '+g);
  const a={c:[],m:[],w:{},p:pats};A[g]=a;const E=m=>errs.push(g+': '+m);
  if(!pats.length)E('no pattern');
  for(const l of L.slice(1)){
   let m;
   if(m=l.match(/^([KRB]) (.+)$/)){const t=m[2];const i=c.s.indexOf(t);if(i<0)E('cue not in stem: '+t);a.c.push([t,m[1].toLowerCase()]);}
   else if(m=l.match(/^\+([A-E]) (.+?)(?: >(\d+))?$/)){const j='ABCDE'.indexOf(m[1]);const o=c.o[j];if(!o){E('no opt '+m[1]);continue}
     if(!o[1])E('+ on wrong opt '+m[1]);if(o[0].indexOf(m[2])<0)E('mark not in '+m[1]+': '+m[2]);
     const k=m[3]==null?-1:+m[3];if(k>=a.c.length)E('bad link '+l);a.m.push([j,m[2],k]);}
   else if(m=l.match(/^-([A-E]) (.+?)(?: >(\d+))? :: (.+)$/)){const j='ABCDE'.indexOf(m[1]);const o=c.o[j];if(!o){E('no opt '+m[1]);continue}
     if(o[1])E('- on right opt '+m[1]);if(o[0].indexOf(m[2])<0)E('kill not in '+m[1]+': '+m[2]);if(a.w[j])E('dup kill '+m[1]);
     const k=m[3]==null?-1:+m[3];if(k>=a.c.length)E('bad link '+l);a.w[j]=[m[2],m[4],k];}
   else E('bad line '+l);}
  c.o.forEach((o,j)=>{if(o[1]&&!a.m.some(x=>x[0]===j&&x[2]>=0))E('right opt '+'ABCDE'[j]+' has no linked mark');if(!o[1]&&!a.w[j])E('wrong opt '+'ABCDE'[j]+' has no kill')});
  if(!a.c.some(x=>x[1]!=='b'))E('no K/R cue');
 }}
module.exports={A,errs,B};
if(require.main===module){console.log(errs.join('\n')||'no errors');console.log('annotated',Object.keys(A).length,'of',B.cards.length);
 const P={};for(const g in A)A[g].p.forEach(p=>P[p]=(P[p]||0)+1);console.log(Object.entries(P).sort((a,b)=>b[1]-a[1]).map(x=>x[0]+':'+x[1]).join(' '));}
