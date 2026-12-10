import json, sys, html

ENG = '/tmp/w/engine/'

def build(data, out):
    css = open(ENG + 'palace.css', encoding='utf-8').read()
    js = open(ENG + 'palace.js', encoding='utf-8').read()
    m = data['meta']
    payload = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    doc = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(m['title'])}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
<style>{css}</style>
</head>
<body>
<div class="wrap">
<header>
<p class="small mut" style="margin:0 0 4px">AIP-C01 memory palace · template v2 · Domain {m['domain']} of 5</p>
<h1>{html.escape(m['h1'])}</h1>
<p>AWS Certified Generative AI Developer – Professional (AIP-C01) · {html.escape(m['subtitle'])} · {m['weight']}% of scored content. <span id="srcline"></span></p>
</header>

<div class="top">
  <div class="panel today" id="today" aria-live="polite"></div>
  <div class="panel plan">
    <div class="row" style="justify-content:space-between"><h3>Floor plan</h3><span class="small mut">Walk order: top left, snake down · tap a room for its primer</span></div>
    <div id="plan"></div>
    <div class="legend"><span><i style="background:var(--grey)"></i>New</span><span><i style="background:var(--amber)"></i>Learning</span><span><i style="background:var(--indf)"></i>Mastered (box 4–5)</span><span>● You are here</span></div>
  </div>
</div>

<nav class="tabs" role="tablist" aria-label="Trainer sections" id="tabs"></nav>

<section role="tabpanel" id="p-session" aria-label="Session"></section>
<section role="tabpanel" id="p-learn" aria-label="Learn" hidden></section>
<section role="tabpanel" id="p-stem-scan" aria-label="Stem scan" hidden></section>
<section role="tabpanel" id="p-palace-walk" aria-label="Palace walk" hidden></section>
<section role="tabpanel" id="p-contrast" aria-label="Contrast drill" hidden></section>
<section role="tabpanel" id="p-mechanisms" aria-label="Mechanisms" hidden></section>
<section role="tabpanel" id="p-map" aria-label="Map" hidden></section>
<section role="tabpanel" id="p-progress" aria-label="Progress" hidden></section>
</div>
<script type="application/json" id="palace-data">{payload}</script>
<script>
{js}
</script>
</body>
</html>
'''
    open(out, 'w', encoding='utf-8').write(doc)
    return len(doc)

if __name__ == '__main__':
    d = json.load(open(sys.argv[1], encoding='utf-8'))
    print(build(d, sys.argv[2]))
