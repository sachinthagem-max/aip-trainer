// Builds the Answer Spotter: node build.js [bank.js path] -> out/spotter.html (standalone single file)
const fs=require('fs'),path=require('path');
const bankPath=process.argv[2]||path.join(__dirname,'../../g/bank.js');
process.argv[2]=bankPath;
const {A,errs,B}=require('./parse.js');
if(errs.length){console.error(errs.join('\n'));process.exit(1)}
const P={},FAM=[];
fs.readFileSync(__dirname+'/patterns.txt','utf8').split('\n').filter(l=>l.trim()&&!l.startsWith('#')).forEach(l=>{
  const [id,f,r]=l.split(' | ').map(s=>s.trim());let fi=FAM.indexOf(f);if(fi<0){FAM.push(f);fi=FAM.length-1}P[id]=[fi,r]});
const L='ABCDE';let warn=0;
function place(text,phrases){ // phrases: [{s:string,...}] -> ranges, first free occurrence, trimmed on overlap
  const taken=[];return phrases.map(p=>{let from=0,st=-1;
    while(true){const i=text.indexOf(p,from);if(i<0)break;const e=i+p.length;if(!taken.some(([a,b])=>i<b&&e>a)){st=i;break}from=i+1}
    if(st<0){st=text.indexOf(p);let e=st+p.length;for(const [a,b] of taken){if(st<b&&e>a){if(st>=a)st=Math.min(b,e);else e=Math.min(e,a)}}warn++;
      if(e<=st)return null;taken.push([st,e]);return [st,e]}
    taken.push([st,st+p.length]);return [st,st+p.length]})}
const Q=[];
for(const c of B.cards){const a=A[c.g];
  const cr=place(c.s,a.c.map(x=>x[0]));
  const cues=a.c.map((x,i)=>cr[i]?[cr[i][0],cr[i][1],x[1]]:null);
  const byOpt={};a.m.forEach(m=>{(byOpt[m[0]]=byOpt[m[0]]||[]).push(m)});
  const marks=[];for(const j in byOpt){const ms=byOpt[j],t=c.o[j][0],r=place(t,ms.map(m=>m[1]));ms.forEach((m,i)=>{if(r[i])marks.push([+j,r[i][0],r[i][1],m[2]==null?-1:m[2]])})}
  const kills=[];for(const j in a.w){const [ph,why,k]=a.w[j];const t=c.o[j][0],i=t.indexOf(ph);kills.push([+j,i,i+ph.length,why,k==null?-1:k])}
  Q.push([c.g,c.d,c.f.join(' · '),c.t,c.s,c.o.map(o=>[o[0],o[1]]),c.k,c.x||'',cues,marks,kills,a.p])}
const used=new Set();Q.forEach(q=>q[11].forEach(p=>used.add(p)));
const PAT={};for(const id of used){if(!P[id])throw 'no rule '+id;PAT[id]=P[id]}
const data={fam:FAM,pat:PAT,q:Q};
const js=JSON.stringify(data).replace(/</g,'\\u003c').split(String.fromCharCode(0x2028)).join('\\u2028').split(String.fromCharCode(0x2029)).join('\\u2029');
const css=fs.readFileSync(path.join(__dirname,'../tools/common.css'),'utf8');
let h=fs.readFileSync(__dirname+'/spotter.src.html','utf8');
h=h.replace('/*COMMON*/',()=>css).replace('/*DATA*/null',()=>js);
fs.mkdirSync(__dirname+'/out',{recursive:true});fs.writeFileSync(__dirname+'/out/spotter.html',h);
console.log('questions',Q.length,'rules',used.size,'families',FAM.length,'overlap fixes',warn,'bytes',h.length);
