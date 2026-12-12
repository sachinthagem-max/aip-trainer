import json, os, re, shutil
PF = '/mnt/project-files/'
OUT = '/tmp/site/out'
W = '/tmp/w/out/'
# id, domain, kind, title, source, storage key, current?, blurb
CAT = [
 ('d1-palace', 1, 'palace', 'Memory palace', W + 'd1.html', 'aip-d1-palace-v1', True, '121 cards in 12 rooms, with spaced review, room primers and lessons.'),
 ('d1-cram', 1, 'cram', '80/20 cram guide', PF + 'AIP D1 80_20 cram guide.html', 'aip-d1-8020-v1', True, 'The ideas that decide most questions, tie-breakers, traps and a 20-question test.'),
 ('d1-recall', 1, 'recall', 'Quick recall drills', PF + 'AIP D1 quick recall.html', 'aip-d1-recall-v1', True, 'Fast pick and reject rounds that keep your best score.'),
 ('d2-palace', 2, 'palace', 'Memory palace', W + 'd2.html', 'aip-d2-palace-v1', True, '112 cards in 12 rooms, with spaced review, room primers and why ladders.'),
 ('d2-cram', 2, 'cram', '80/20 cram guide', W + 'd2cram.html', 'aip-d2-8020-v1', True, '17 ideas cover 81% of the questions, plus tie-breakers, traps and a test.'),
 ('d2-cue', 2, 'cue', 'Cue sheet', PF + 'AIP-C01 Domain 2 cue sheet.html', None, True, 'See these words, pick this answer, reject that one. Searchable.'),
 ('d3-palace', 3, 'palace', 'Memory palace', W + 'd3.html', 'aip-d3-palace-v2', True, '70 cards in 10 rooms, with spaced review, primers and lane mechanisms.'),
 ('d3-cram', 3, 'cram', '80/20 cram guide', W + 'd3cram.html', 'aip-d3-8020-v1', True, '15 ideas cover 81% of the questions, plus tie-breakers, traps and a test.'),
 ('d3-cue', 3, 'cue', 'Cue sheet', PF + 'AIP-C01 Domain 3 cue sheet.html', None, True, 'See these words, pick this answer, reject that one. Searchable.'),
 ('d3-crash', 3, 'study', 'Crash guide', PF + 'AIP-C01 Domain 3 crash guide.html', None, True, 'The whole domain on one long page.'),
 ('d4-palace', 4, 'palace', 'Memory palace', W + 'd4.html', 'aip-d4-palace-v2', True, '45 cards in 12 rooms, with spaced review, primers and 30 contrast pairs.'),
 ('d4-cram', 4, 'cram', '80/20 cram guide', W + 'd4cram.html', 'aip-d4-8020-v1', True, '9 ideas cover 81% of the questions, plus tie-breakers, traps and a test.'),
 ('d4-cue', 4, 'cue', 'Cue sheet', W + 'd4cue.html', None, True, 'Every question as a cue row: words to spot, answer, trap.'),
 ('d5-palace', 5, 'palace', 'Memory palace', W + 'd5.html', 'aip-d5-palace-v1', True, '48 cards in 13 rooms, with spaced review, primers and lane mechanisms.'),
 ('d5-cram', 5, 'cram', '80/20 cram guide', W + 'd5cram.html', 'aip-d5-8020-v1', True, '9 ideas cover 81% of the questions, plus tie-breakers, traps and a test.'),
 ('d5-cue', 5, 'cue', 'Cue sheet', W + 'd5cue.html', None, True, 'Every question as a cue row: words to spot, answer, trap.'),
 ('d5-study', 5, 'study', 'Study guide and quiz', PF + 'aip-d5-study-guide.html', None, True, 'All 48 questions as a quiz, keywords, traps and flashcards.'),
 ('d1-palace-orig', 1, 'palace', 'Original memory palace', PF + 'AIP D1 memory palace.html', 'aip-d1-palace-orig', False, 'The first version, kept as it was.'),
 ('d2-palace-orig', 2, 'palace', 'Original memory palace', PF + 'AIP-C01 Domain 2 memory palace.html', 'aip-d2-palace-orig', False, 'The first version, kept as it was.'),
 ('d3-palace-orig', 3, 'palace', 'Original memory palace', PF + 'AIP-C01 Domain 3 memory palace.html', 'aip-d3-palace-orig', False, 'The first version, kept as it was.'),
 ('d4-palace-orig', 4, 'palace', 'Original memory palace', PF + 'AIP-C01 Domain 4 Palace.html', 'aip-d4-palace-orig', False, 'The first version, kept as it was.'),
 ('d4-8020-orig', 4, 'cram', 'Original 80/20 guide', PF + 'AIP-C01 Domain 4_ 80_20 Guide.html', 'aip-d4-80-20', False, 'The first 80/20 guide, in its own style.'),
 ('d5-8020-orig', 5, 'cram', 'Original 80/20 guide', PF + 'aip-d5-80-20-guide.html', None, False, 'The 13-rule guide, in its own style.'),
]
T = '/tmp/site/tools/out/'
CAT += [
 ('mock', 0, 'mock', 'Mock exam', T + 'mock.html', 'aip-mock-v1', True, '75 questions in 180 minutes with a scaled score, or 20-question drills by domain or weak spot.'),
 ('review', 0, 'review', 'Review queue', T + 'review.html', 'aip-review-v1', True, 'Every due palace card in one queue, new cards each day, and every question you missed with one-click retry.'),
 ('spotter', 0, 'spot', 'Answer Spotter', PF + 'practice-site/src/spotter/out/spotter.html', 'aip-spotter-v1', True, 'All 396 questions with the deciding words marked: study the marks, spot them yourself, or drill one rule at a time.'),
 ('decoder', 0, 'decode', 'Keyword Decoder', PF + 'practice-site/src/decoder/out/decoder.html', 'aip-decoder-v1', True, 'Stem keywords mapped to the answer they point to, with honest hit rates from all 396 questions, combos, trap words, look-alikes and three drills.'),
 ('coverage', 0, 'map', 'Coverage map', T + 'coverage.html', None, True, 'All 98 official skills, checked against your questions, with notes on the thin ones.'),
]
KEYS = {'review': ['aip-review-v1', 'aip-missed-v1', 'aip-d1-palace-v1', 'aip-d2-palace-v1', 'aip-d3-palace-v2', 'aip-d4-palace-v2', 'aip-d5-palace-v1']}
RENAME = {'d1-palace-orig': ('aip-d1-palace-v1', 'aip-d1-palace-orig'), 'd2-palace-orig': ('aip-d2-palace-v1', 'aip-d2-palace-orig'),
          'd3-palace-orig': ('aip-d3-palace-v1', 'aip-d3-palace-orig'), 'd4-palace-orig': ('aip-d4-palace-v1', 'aip-d4-palace-orig')}
BRIDGE = ('<script>/* practice-site bridge: reports saves and activity to the dashboard */(function(){try{var H=window.parent!==window&&window.parent.__aipHub;'
          'if(!H)return;var P=Storage.prototype,si=P.setItem,ri=P.removeItem;'
          'P.setItem=function(k,v){si.call(this,k,v);try{if(this===window.localStorage)H.saved(String(k),String(v))}catch(e){}};'
          'P.removeItem=function(k){ri.call(this,k);try{if(this===window.localStorage)H.saved(String(k),null)}catch(e){}};'
          '["pointerdown","keydown","wheel","touchstart","scroll","input"].forEach(function(t){addEventListener(t,function(){try{H.ping()}catch(e){}},{passive:true,capture:true})});'
          'addEventListener("keydown",function(e){if(e.key==="Escape"&&e.altKey){try{H.home()}catch(x){}}});}catch(e){}})();</script>')
CARDS = {}
for n in range(1, 6):
    d = json.load(open(f'/tmp/w/d{n}_v2.json'))
    CARDS[n] = len(d['cards'])

def main():
    if os.path.exists(OUT): shutil.rmtree(OUT)
    os.makedirs(OUT + '/g')
    cat = []
    for gid, dom, kind, title, src, key, cur, blurb in CAT:
        s = open(src, encoding='utf-8').read()
        if gid in RENAME:
            a, b = RENAME[gid]
            assert s.count(a) == 1, (gid, s.count(a))
            s = s.replace(a, b)
        m = re.search(r'<head[^>]*>', s)
        assert m, gid
        s = s[:m.end()] + BRIDGE + s[m.end():]
        open(f'{OUT}/g/{gid}.html', 'w', encoding='utf-8').write(s)
        e = dict(id=gid, d=dom, kind=kind, title=title, key=key, cur=cur, blurb=blurb, size=len(s.encode()))
        if gid in KEYS: e['keys'] = KEYS[gid]
        cat.append(e)
    shutil.copy('/tmp/site/tools/out/bank.js', OUT + '/g/bank.js')
    cov = re.search(r'const C=(\{.*?\});\nconst DN', open(T + 'coverage.html', encoding='utf-8').read(), re.S)
    sk = json.loads(cov.group(1))['skills']
    hub = open('/tmp/site/hub.html', encoding='utf-8').read()
    data = json.dumps(dict(cat=cat, cards=CARDS, cov=[sum(x['st'] == 'covered' for x in sk), len(sk)]), ensure_ascii=False).replace('<', '\\u003c')
    hub = hub.replace('/*CATALOG*/{}', data)
    assert data in hub
    open(f'{OUT}/index.html', 'w', encoding='utf-8').write(hub)
    os.system(f'chmod -R a+rX {OUT}')
    print('pages', len(cat), 'total MB', round(sum(c['size'] for c in cat) / 1e6, 2))

if __name__ == '__main__':
    main()
