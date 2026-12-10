import json, re, sys, collections
from cramdef import IDEAS, REASSIGN, TBS, TRAPS, HEADER, GROUPBY

ORIG = open('/mnt/project-files/AIP D1 80_20 cram guide.html').read()
SHELL_HEAD = ORIG[:ORIG.index('<script>\nconst D=') if '<script>\nconst D=' in ORIG else ORIG.rfind('<script')]
JS = open('/tmp/w/d1cram.js').read().split('\n', 2)[2]  # drop the empty line and the D1 data line


def fileof(r): return re.match(r'[A-Z]\d+', r).group(0)


def twhy(c):
    w = (c.get('trapWhy') or '').strip()
    if len(w) > 25: return w
    try: o = c['options'][c['trapIdx']]['why']
    except Exception: o = ''
    o = (o or '').strip()
    if o.lower().startswith('incorrect.'): o = o[10:].strip()
    return (o.split('. ')[0].rstrip('.') + '.') if o else w


def build(n):
    d = json.load(open(f'/tmp/w/{n}_v2.json'))
    ra = REASSIGN.get(n, {})
    groups = collections.defaultdict(list)
    for c in d['cards']:
        a = ra.get(c['id'], c[GROUPBY.get(n, 'anchor')])
        groups[a].append(c)
    assert set(groups) == set(IDEAS[n]), set(groups) ^ set(IDEAS[n])
    Z = len({r for c in d['cards'] for r in c['refs']})
    ideas = []
    for a, cs in groups.items():
        cs = sorted(cs, key=lambda c: (-len(c['refs']), c['id']))
        title, rule = IDEAS[n][a]
        refs = list(dict.fromkeys(r for c in cs for r in c['refs']))
        room = collections.Counter(c['room'] for c in cs).most_common(1)[0][0]
        top = cs[0]
        cor = [o['text'] for o in top['options'] if o['correct']]
        exp = [o['why'] for o in top['options'] if o['correct']]
        dg = None
        if len(cs) >= 2:
            rows = cs[:6]
            dg = dict(t='tree', q=[[c['trigger'], c['answer'], 'ok', i + 1] for i, c in enumerate(rows)],
                      c=['Read down: the first row whose cues match the stem wins.'] +
                        [f"{c['refs'][0]}: not “{c['trap']}”. {twhy(c)}" for c in rows])
        ideas.append(dict(id=a, room=room, title=title, rule=rule, plain=re.sub(r'\[\[|\]\]', '', rule),
                          n=len(refs), files=len({fileof(r) for r in refs}), refs=refs,
                          kws=[x['p'] for x in top['cons']][:3], ans=top['answer'], trap=top['trap'], why=twhy(top),
                          also=[dict(kws=[x['p'] for x in c['cons']][:2], ans=c['answer'], ref=c['refs'][0]) for c in cs[1:5]],
                          dg=dg, expl=dict(ref=top['refs'][0], opt=' / '.join(cor), why=' '.join(exp), overall=top['explanation']),
                          kn=next((c['keynote'] for c in cs if c.get('keynote')), None), _cards=cs))
    ideas.sort(key=lambda x: (-x['n'], -x['files'], x['title']))
    cov, curve, X = set(), [], None
    for i, x in enumerate(ideas):
        x['rank'] = i + 1
        cov |= set(x['refs']); cum = len(cov)
        curve.append(round(100 * cum / Z, 1))
        x['in'] = X is None
        if X is None and cum / Z >= 0.8: X, Y = i + 1, cum
    # tie-breakers
    tbs = []
    tbq = set()
    for tid, phrase, rx, pts, ro, cav in TBS[n]:
        R = re.compile(rx, re.I)
        app, dec = set(), []
        for c in d['cards']:
            if R.search(c['stem']):
                app |= set(c['refs'])
                if any(R.search(x['p']) for x in c['cons']): dec += [r for r in c['refs'] if r not in dec]
        app = len(app)
        tbq |= set(dec)
        tbs.append(dict(id=tid, phrase=phrase, points=pts, rules_out=ro, caveat=cav, appears=app, decides=len(dec), refs=dec))
    tbs = [t for t in tbs if t['decides'] >= 3]
    tbq = {r for t in tbs for r in t['refs']}
    tbs.sort(key=lambda t: -t['decides'])
    # trap families
    traps = []
    trq = set()
    for tid, label, rx, kill, why in TRAPS[n]:
        R = re.compile(rx, re.I)
        hit, ex = [], None
        for c in sorted(d['cards'], key=lambda c: -len(c['refs'])):
            if any(R.search(o['text']) for o in c['options'] if o['correct']): continue
            wrong = [i for i, o in enumerate(c['options']) if not o['correct'] and R.search(o['text'])]
            if wrong:
                hit += [r for r in c['refs'] if r not in hit]
                if ex is None and c['trapIdx'] in wrong: ex = dict(ref=c['refs'][0], trap=c['trap'], ans=c['answer'])
        if ex is None and hit:
            c = next(c for c in d['cards'] if c['refs'][0] == hit[0]); ex = dict(ref=hit[0], trap=c['trap'], ans=c['answer'])
        trq |= set(hit)
        traps.append(dict(id=tid, label=label, kill=kill, why=why, n=len(hit), refs=hit, ex=ex))
    traps = [t for t in traps if t['n'] >= 2]
    trq = {r for t in traps for r in t['refs']}
    traps.sort(key=lambda t: -t['n'])
    # pairs from the palace
    pairs = [dict(id=p['id'], t=p['t'], m=[m[:2] for m in p['m']], cues=p.get('cues') or []) for p in d['pairs']]
    # self-test: top card of the top 20 ideas, interleaved by room
    picks, used, k = [], set(), 0
    while len(picks) < 20 and k < 6:
        for x in ideas:
            if len(picks) >= 20: break
            if k < len(x['_cards']) and x['_cards'][k]['refs'][0] not in used:
                picks.append((x, x['_cards'][k])); used.add(x['_cards'][k]['refs'][0])
        k += 1
    byroom = collections.defaultdict(list)
    for x, c in picks: byroom[x['room']].append((x, c))
    order = []
    while any(byroom.values()):
        for r in [r['id'] for r in d['rooms']]:
            if byroom[r]: order.append(byroom[r].pop(0))
    test = []
    for x, c in order:
        test.append(dict(ref=c['refs'][0], idea=x['id'], room=x['room'], stem=c['stem'],
                         type=c['type'], options=c['options'], hl=[k['p'] for k in c['cons'] if k['p'] in c['stem']], expl=c['explanation']))
    for x in ideas: del x['_cards']
    files = len({fileof(r) for c in d['cards'] for r in c['refs']})
    top10, top20p = curve[min(9, len(curve) - 1)], curve[min(19, len(curve) - 1)]
    dn = d['meta']['domain']
    note = (f"<b>Read this first.</b> Domain {dn} is not a steep 80/20: reaching 80% takes {X} of {len(ideas)} ideas. "
            f"The top 10 cover {top10}% and the top 20 cover {top20p}%. The cross-cutting layers help most: "
            f"<b>{len(tbs)} tie-breaker phrases decide {len(tbq)} questions</b> and <b>{len(traps)} trap families appear in {len(trq)}</b>. "
            f"Learn those two sections first, then the core ideas in order.")
    meta = dict(Z=Z, X=X, Y=Y, P=round(100 * Y / Z, 1), ideas=len(ideas), top10=top10, top20=top20p,
                tb_union=len(tbq), trap_union=len(trq), files=files, key=f'aip-d{dn}-8020-v1', note=note)
    rooms = [dict(id=r['id'], name=r['name'], task=r['task']) for r in d['rooms']]
    D = dict(meta=meta, rooms=rooms, ideas=ideas, tbs=tbs, traps=traps, pairs=pairs, test=test, curve=curve)
    js = JS.replace("const KEY='aip-d1-8020-v1';", "const KEY=D.meta.key;")
    js = js.replace("function meter(){const n=[...seen].reduce((s,id)=>s+IDEA[id].n,0),", "function meter(){const n=new Set([...seen].flatMap(id=>IDEA[id].refs)).size,")
    assert 'flatMap(id=>IDEA[id].refs)' in js
    js = js.replace('<details><summary class="small">Real cues (${p.cues.length})</summary>', '${p.cues.length?`<details><summary class="small">Real cues (${p.cues.length})</summary>')
    js = js.replace('</li>`).join(\'\')}</ul></details></div>`).join(\'\');', '</li>`).join(\'\')}</ul></details>`:\'\'}</div>`).join(\'\');',1)
    js = re.sub(r"\$\('#flat'\)\.innerHTML=`.*?`;", "$('#flat').innerHTML=M.note;", js, count=1, flags=re.S)
    assert 'aip-d1' not in js and 'Domain 1' not in js
    head = SHELL_HEAD.replace(
        'AWS Certified Generative AI Developer – Professional (AIP-C01) · Domain 1: Foundation Model Integration, Data Management, and Compliance', HEADER[n])
    head = re.sub(r'<title>.*?</title>', f'<title>AIP-C01 Domain {dn} · 80/20 cram guide</title>', head, count=1)
    head = head.replace('<p class="mut">20 real questions, one per top idea, mixed across themes', f'<p class="mut">{len(test)} real questions from the top ideas, mixed across themes').replace('<p class="mut">20 real questions, one per top idea', f'<p class="mut">{len(test)} real questions, one per top idea')
    data = json.dumps(D, ensure_ascii=False).replace('</', '<\\/')
    html = head + '<script>\nconst D=' + data + ';\n' + js
    if not html.rstrip().endswith('</html>'): html += '\n</script>\n</body>\n</html>\n'
    return html, D


if __name__ == '__main__':
    for n in sys.argv[1:]:
        html, D = build(n)
        open(f'/tmp/w/out/{n}cram.html', 'w').write(html)
        M = D['meta']
        print(n, {k: v for k, v in M.items() if k != 'note'})
        print('  tbs', [(t['id'], t['appears'], t['decides']) for t in D['tbs']])
        print('  traps', [(t['id'], t['n'], bool(t['ex'])) for t in D['traps']])
        print('  pairs', len(D['pairs']), 'test', len(D['test']), [len(q['hl']) for q in D['test']])
