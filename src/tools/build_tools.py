#!/usr/bin/env python3
"""Builds the exam tools for the practice site: g/bank.js (question bank + shared helpers),
coverage.html, mock.html and review.html (written to /tmp/site/tools/out)."""
import json, re, os, sys
sys.path.insert(0, '/tmp/site/tools'); sys.path.insert(0, '/tmp/w')
from svc import SVC
from skills import SK
from notes import NOTES, EXAM_URL

OUT = '/tmp/site/tools/out'
os.makedirs(OUT, exist_ok=True)
KEYS = {1: 'aip-d1-palace-v1', 2: 'aip-d2-palace-v1', 3: 'aip-d3-palace-v2', 4: 'aip-d4-palace-v2', 5: 'aip-d5-palace-v1'}
MIGR = {3: 'aip-d3-palace-v1', 4: 'aip-d4-palace-v1'}
SVCN = [s for s, _ in SVC] + ['Other']

def jdump(o):
    return json.dumps(o, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')

cards, rooms, alltxt = [], {}, []
for n in range(1, 6):
    d = json.load(open(f'/tmp/w/d{n}_v2.json'))
    rooms[n] = {r['id']: r['name'] for r in d['rooms']}
    for c in d['cards']:
        corr = ' '.join(o['text'] for o in c['options'] if o['correct'])
        t = (c['answer'] + ' ' + c['trigger'] + ' ' + corr).lower()
        tags = [i for i, (s, r) in enumerate(SVC) if re.search(r, t)] or [len(SVC)]
        k = sum(1 for o in c['options'] if o['correct'])
        cards.append(dict(g=f"{n}:{c['id']}", d=n, id=c['id'], t=c['task'], r=c['room'], s=c['stem'],
                          o=[[o['text'], 1 if o['correct'] else 0, o.get('why', '')] for o in c['options']],
                          k=k, x=c.get('explanation', ''), f=c['refs'], v=tags, y=c.get('yield', 1), a=c['answer'], tr=c.get('trap', ''), tw=c.get('trapWhy', '')))
        alltxt.append((n, c['task'], c['refs'], (c['stem'] + ' ' + ' '.join(o['text'] + ' ' + o.get('why', '') for o in c['options']) + ' ' + c.get('explanation', '') + ' ' + c['answer'] + ' ' + c['trigger']).lower()))

BANK = dict(keys=KEYS, migr=MIGR, svc=SVCN, rooms=rooms, cards=cards)
HELP = r"""
(function(){var B=window.AIPBANK,BY={};B.cards.forEach(function(c){BY[c.g]=c});B.by=BY;
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function today(){return iso(new Date())}
function addDays(s,n){var d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return iso(d)}
var IV=[0,0,1,3,7,16];
function get(k){try{return localStorage.getItem(k)}catch(e){return null}}
function put(k,v){try{localStorage.setItem(k,v);return true}catch(e){return false}}
/* palace state for a domain; null when an older trainer's progress is waiting to be carried over by the palace itself */
function load(n){var t=get(B.keys[n]);if(t){try{var o=JSON.parse(t);if(o&&typeof o.cards==='object'&&o.cards)return o}catch(e){}}
  if(B.migr[n]&&get(B.migr[n]))return null;return {v:1,cards:{},days:{}}}
function save(n,st){return put(B.keys[n],JSON.stringify(st))}
/* the palaces' own Leitner step: boxes 1-5 at 0/1/3/7/16 days */
function review(st,id,right,day){var c=st.cards[id]||{box:0,seen:0,right:0,wrong:0};var b=Math.max(1,c.box||0),nb=right?Math.min(5,b+1):1;
  st.cards[id]={box:nb,due:addDays(day,IV[nb]),seen:(c.seen||0)+1,right:(c.right||0)+(right?1:0),wrong:(c.wrong||0)+(right?0:1),last:day};
  if(!st.days||typeof st.days!=='object')st.days={};st.days[day]=(st.days[day]||0)+1;return st.cards[id]}
/* re-read, change, write: never overwrite a save made in between */
function apply(n,fn){var st=load(n);if(!st)return false;fn(st);return save(n,st)}
function mock(){var o=null;try{o=JSON.parse(get('aip-mock-v1')||'null')}catch(e){}if(!o||o.v!==1)o={v:1,cur:null,hist:[],seen:{}};o.hist=o.hist||[];o.seen=o.seen||{};return o}
/* accuracy from palace answers and mock answers */
function stats(){var card={},dom={},svc=B.svc.map(function(n){return {name:n,r:0,w:0}});
  function addc(g,r,w){var c=BY[g];if(!c||!(r+w))return;var x=card[g]||(card[g]={r:0,w:0});x.r+=r;x.w+=w;var D=dom[c.d]||(dom[c.d]={r:0,w:0,pr:0,pw:0,mr:0,mw:0});D.r+=r;D.w+=w;c.v.forEach(function(i){svc[i].r+=r;svc[i].w+=w})}
  for(var n=1;n<=5;n++){var st=load(n);if(!st)continue;for(var id in st.cards){var s=st.cards[id];addc(n+':'+id,s.right||0,s.wrong||0);var D=dom[n];if(D){D.pr+=s.right||0;D.pw+=s.wrong||0}}}
  mock().hist.forEach(function(h){(h.res||[]).forEach(function(x){addc(x[0],x[1]?1:0,x[1]?0:1);var c=BY[x[0]];if(c&&dom[c.d]){if(x[1])dom[c.d].mr++;else dom[c.d].mw++}})});
  return {card:card,dom:dom,svc:svc}}
var MKEY='aip-missed-v1';
function missLog(){var o=null;try{o=JSON.parse(get(MKEY)||'null')}catch(e){}if(!o||o.v!==1||typeof o.items!=='object'||!o.items)o={v:1,items:{}};return o}
/* record an answer in the shared missed-question log: a miss opens the entry, a later right answer closes it */
function logAns(g,ok,yours,from){var o=missLog(),x=o.items[g],d=today();
  if(!ok)o.items[g]={n:(x?x.n||0:0)+1,first:x&&x.first||d,last:d,yours:String(yours||'').slice(0,400),from:from,open:1};
  else if(x&&x.open){x.open=0;x.fixed=d}else return;put(MKEY,JSON.stringify(o))}
B.h={missLog:missLog,logAns:logAns,iso:iso,today:today,addDays:addDays,load:load,save:save,review:review,apply:apply,mock:mock,stats:stats,get:get,put:put};
})();
"""
open(f'{OUT}/bank.js', 'w', encoding='utf-8').write('/* AIP-C01 practice: question bank built from the six practice files, plus shared helpers */\nwindow.AIPBANK=' + jdump(BANK) + ';\n' + HELP)

# ---------- coverage ----------
cov = []
for sid, name, rx in SK:
    task = '.'.join(sid.split('.')[:2]); r = re.compile(rx, re.I)
    own = [x for x in alltxt if x[1] == task and r.search(x[3])]
    oth = [x for x in alltxt if x[1] != task and r.search(x[3])]
    st = 'covered' if len(own) >= 3 else 'thin' if (own or len(oth) >= 2) else 'gap'
    refs = []
    for x in own + oth:
        for f in x[2]:
            if f not in refs: refs.append(f)
    cov.append(dict(id=sid, name=name, st=st, own=len(own), oth=len(oth), refs=refs[:5], note=NOTES.get(sid)))
missing = [s for s in cov if s['st'] != 'covered' and not s['note']]
assert not missing, [s['id'] for s in missing]
TASKS = json.load(open('/tmp/site/tools/tasks.json'))
COV = dict(skills=cov, tasks=TASKS, exam=EXAM_URL, cards={t: sum(1 for x in alltxt if x[1] == t) for t in TASKS})

def page(name, data_tag):
    s = open(f'/tmp/site/tools/{name}.src.html', encoding='utf-8').read()
    css = open('/tmp/site/tools/common.css', encoding='utf-8').read()
    s = s.replace('/*COMMON*/', css)
    if data_tag: s = s.replace('/*DATA*/null', data_tag)
    open(f'{OUT}/{name}.html', 'w', encoding='utf-8').write(s)

page('coverage', jdump(COV))
page('mock', None)
page('review', None)
print('cards', len(cards), 'bank KB', os.path.getsize(f'{OUT}/bank.js') // 1024,
      'covered', sum(s['st'] == 'covered' for s in cov), 'thin', [s['id'] for s in cov if s['st'] == 'thin'], 'gap', [s['id'] for s in cov if s['st'] == 'gap'])
