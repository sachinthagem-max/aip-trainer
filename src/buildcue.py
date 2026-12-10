import json, re, sys
sys.path.insert(0, '/tmp/w')
from buildcram import build as buildcram, twhy
SRC = open('/tmp/w/cue2.html').read()
TASKS = {'d4': [['4.1', 'Implement cost optimization and resource efficiency strategies'], ['4.2', 'Optimize application performance'], ['4.3', 'Implement monitoring systems for GenAI applications']],
         'd5': [['5.1', 'Implement evaluation systems for GenAI'], ['5.2', 'Troubleshoot GenAI applications']]}
SUB = {'d4': 'Operational efficiency and optimization', 'd5': 'Testing, validation and troubleshooting'}
def fileof(r): return re.match(r'[A-Z]\d+', r).group(0)
def build(n):
    d = json.load(open(f'/tmp/w/{n}_v2.json'))
    _, C = buildcram(n)
    rows = []
    for c in d['cards']:
        task = c['task'].split(' ')[0] if c.get('task') else next(r['task'] for r in d['rooms'] if r['id'] == c['room']).split(' ')[0]
        files = sorted({fileof(r) for r in c['refs']})
        kn = c.get('keynote')
        rows.append(dict(id=c['id'].replace(' ', '_').replace('·', '_'), task=task, title=c['trigger'], refs=c['refs'], files=files, y=len(files),
                         green=[x['p'] for x in c['cons']][:4], answer=c['answer'], red=[dict(p=c['trap'], w=twhy(c))],
                         warn=[dict(t=kn['note'], u=kn['url'])] if kn and kn.get('lvl') != 'expl' and kn.get('url', '').startswith('https://') else []))
    rows.sort(key=lambda r: (r['task'], -len(r['refs'])))
    tasks = [t for t in TASKS[n] if any(r['task'] == t[0] for r in rows)]
    reject = [dict(p=t['label'], w=t['why'], x='—') for t in C['traps']]
    look = [dict(a=p['m'][0][0], b=p['m'][1][0], wa=p['m'][0][1], wb=p['m'][1][1]) for p in d['pairs'] if len(p['m']) >= 2]
    data = dict(tasks=tasks, rows=rows, reject=reject, look=look)
    dn = n[1]
    s = SRC
    i = s.index('id="cue-data">') + len('id="cue-data">'); j = s.index('</script>', i)
    s = s[:i] + json.dumps(data, ensure_ascii=False).replace('</', '<\\/') + s[j:]
    s = s.replace('AIP-C01 Domain 2 cue sheet', f'AIP-C01 Domain {dn} cue sheet').replace('Domain 2 cue sheet', f'Domain {dn} cue sheet')
    s = s.replace('AIP-C01 · Implementation and integration', f'AIP-C01 · {SUB[n]}').replace('(Domain 2)', f'(Domain {dn})').replace('Domain 2 question', f'Domain {dn} question')
    s = s.replace('Search: callback, STREAM, 256 KiB, F3.Q47…', 'Search: ' + ('max_tokens, ModelId, cachePoint, E2 Q16…' if n == 'd4' else 'retrieve-only, CORS, 1,000 prompts, E3·Q42…'))
    s = s.replace('Options with these phrases were wrong in almost every', 'Options with these patterns were wrong in the')
    assert 'Domain 2' not in s, [m.start() for m in re.finditer('Domain 2', s)]
    open(f'/tmp/w/out/{n}cue.html', 'w').write(s)
    print(n, len(rows), len(tasks), len(reject), len(look))
for n in sys.argv[1:]: build(n)
