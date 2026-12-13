import json, os, sys, html
from urllib.parse import quote_plus
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import glob, re
SITE = "https://ownpaceliving.com"
import datetime
def human(d): return datetime.date.fromisoformat(d).strftime("%B %-d, %Y")

def amz(q):
    return "https://www.amazon.com/s?k=" + quote_plus(q)

NAV = [("/index.html","Home"),("/shop.html","Shop"),("/christmas.html","Gifts"),("/guides/","Guides"),("/send-a-smile.html","Free Card"),("/about.html","About"),("/help.html","Help")]

def head(title, desc, path, schema):
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{SITE}{path}">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:type" content="article">
<meta property="og:url" content="{SITE}{path}">
<meta property="og:image" content="{SITE}/assets/hero.jpg">
<meta name="theme-color" content="#466653">
<link rel="icon" href="/assets/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="/assets/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Gloock&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/styles.css">
<script type="application/ld+json">{json.dumps(schema, ensure_ascii=False)}</script>
<!-- META PIXEL: paste the Meta Pixel base code here once the Pixel is created (see README). -->
</head>
<body>
<a class="skip" href="#main">Skip to main content</a>
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="/index.html"><img src="/assets/logo.png" alt="Own Pace Living" width="300" height="40"></a>
    <nav class="nav" aria-label="Main">{''.join(f'<a href="{h}"' + (' aria-current="page"' if h=="/guides/" else '') + f'>{html.escape(t)}</a>' for h,t in NAV)}</nav>
  </div>
</header>
<main id="main">
"""

FOOT = """</main>
<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div>
        <h3>Own Pace Living</h3>
        <p>Everyday helpers, heartfelt gifts and honest guides for grandparents and the families who love them.</p>
        <p>Questions? Email <a href="mailto:ownpaceliving@gmail.com">ownpaceliving@gmail.com</a>. A real person replies within one business day.</p>
      </div>
      <div><h3>Shop &amp; learn</h3><ul><li><a href="/guides/">Buying Guides</a></li><li><a href="/reacher.html">Reacher &amp; Grabber</a></li><li><a href="/medical-alert-quiz.html">Medical Alert Guide</a></li><li><a href="/send-a-smile.html">Send a free card</a></li><li><a href="/printables.html">Free large-print printables</a></li><li><a href="/about.html">About Us</a></li></ul></div>
      <div><h3>Help</h3><ul><li><a href="/help.html">Shipping &amp; FAQ</a></li><li><a href="/privacy.html">Privacy Policy</a></li><li><a href="/disclosure.html">Affiliate Disclosure</a></li></ul></div>
    </div>
    <p class="disclosure">Own Pace Living may earn a commission when you buy through some links on this site, at no extra cost to you. Our guides are general information, not medical advice; talk with a doctor or occupational therapist about health and safety needs. &copy; <span id="yr">2026</span> Own Pace Living.</p>
  </div>
</footer>
<script src="/assets/config.js"></script>
<script src="/assets/guides.js"></script>
<script src="/assets/forms.js"></script>
<script src="/assets/signup.js"></script>
<script>document.getElementById('yr').textContent=new Date().getFullYear();</script>
<script src="/assets/voice.js" defer></script>
</body>
</html>
"""

CITE = re.compile(r"\s*\[\[([a-z0-9-]+)\]\]")
def cite(text, g):
    order = g["_order"]
    def rep(m):
        i = m.group(1)
        if i not in order: order.append(i)
        n = order.index(i) + 1
        return f'<sup><a class="cite" href="#src-{i}" aria-label="Source {n}">[{n}]</a></sup>'
    return CITE.sub(rep, text)

def product(p, g):
    if p.get("own"):
        btn = f'<a class="btn btn-primary" href="{p["own"]}">{p.get("cta","See ours")}</a>'
    elif p.get("url"):  # a direct affiliate link (e.g. an Amazon free-trial page); data-amz adds our tag
        btn = f'<a class="btn btn-primary" data-amz href="{p["url"]}" rel="sponsored nofollow noopener" target="_blank">{p.get("cta","See it on Amazon")}</a>'
    elif p.get("quiz"):
        btn = '<a class="btn btn-primary" href="/medical-alert-quiz.html">Take the 1-minute quiz</a>'
    else:
        btn = f'<a class="btn btn-primary" data-amz href="{amz(p["q"])}" rel="sponsored nofollow noopener" target="_blank">See options on Amazon</a>'
    look = "".join(f"<li>{cite(x, g)}</li>" for x in p["look"])
    tag = f'<span class="tag">{p["badge"]}</span>' if p.get("badge") else ""
    return f"""<div class="pick">
  {tag}<h3>{p["name"]}</h3>
  <p>{cite(p["why"], g)}</p>
  <p class="pick-label">What to look for</p>
  <ul class="checklist">{look}</ul>
  {btn}
</div>
"""

def page(g):
    g["_order"] = []
    TODAY, TODAY_H = g["updated"], human(g["updated"])
    path = f"/guides/{g['slug']}.html"
    faq = [{"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":CITE.sub("",f["a"])}} for f in g["faq"] for q in [f["q"]]]
    schema = {"@context":"https://schema.org","@graph":[
        {"@type":"Article","headline":g["h1"],"description":g["desc"],"datePublished":g["published"],"dateModified":TODAY,
         "author":{"@type":"Organization","name":"Own Pace Living"},"publisher":{"@type":"Organization","name":"Own Pace Living","logo":{"@type":"ImageObject","url":SITE+"/assets/logo.png"}},
         "mainEntityOfPage":SITE+path,"image":SITE+"/assets/hero.jpg"},
        {"@type":"FAQPage","mainEntity":faq},
        {"@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Guides","item":SITE+"/guides/"},{"@type":"ListItem","position":2,"name":g["h1"],"item":SITE+path}]}]}
    body = head(g["title"], g["desc"], path, schema)
    body += f"""<article class="bg-white guide">
  <div class="wrap prose">
    <p class="crumbs"><a href="/guides/">Guides</a> &rsaquo; {g["crumb"]}</p>
    <h1>{g["h1"]}</h1>
    <p class="byline">By the Own Pace Living team &middot; Updated {TODAY_H}</p>
    <p class="aff-note">We may earn a commission from links on this page, at no extra cost to you. <a href="/disclosure.html">How we make money</a>.</p>
    <div class="quick-answer"><p class="pick-label">Quick answer</p><p>{cite(g["answer"], g)}</p></div>
"""
    body += "<h2>Our picks</h2>\n" + "".join(product(p, g) for p in g["picks"])
    for sec in g["sections"]:
        body += f"<h2>{sec['h']}</h2>\n{cite(sec['html'], g)}\n"
    body += "<h2>Common questions</h2>\n" + "".join(f"<details><summary>{f['q']}</summary><p>{cite(f['a'], g)}</p></details>\n" for f in g["faq"])
    if g["_order"]:
        src = {x["id"]: x for x in g["sources"]}
        body += '<h2 id="sources">Sources</h2>\n<ol class="sources">' + "".join(
            f'<li id="src-{i}"><a href="{src[i]["url"]}" rel="noopener" target="_blank">{src[i]["publisher"]}: {src[i]["title"]}</a>{"" if src[i]["title"][-1] in "?.!" else "."} &ldquo;{src[i]["quote"]}{"" if src[i]["quote"][-1] in "?.!" else "."}&rdquo; Checked {human(src[i]["verified"]["date"])}.</li>' for i in g["_order"]) + "</ol>\n"
    body += """<div class="note"><p><strong>Want more guides like this?</strong> Every guide is written for adult children and for older adults themselves, in plain English. <a href="/guides/">See all guides</a>.</p></div>
  </div>
</article>
"""
    body += FOOT
    os.makedirs(os.path.join(ROOT,"guides"), exist_ok=True)
    open(os.path.join(ROOT,"guides",g["slug"]+".html"),"w").write(body)

GUIDES = [json.load(open(f)) for f in sorted(glob.glob(os.path.join(ROOT, "content", "guides", "*.json")))]
GUIDES = [g for g in GUIDES if g.get("status") == "published"]
GUIDES.sort(key=lambda g: g.get("order", 99))
for g in GUIDES: page(g)

# index
schema = {"@context":"https://schema.org","@type":"CollectionPage","name":"Buying guides for staying independent at home","url":SITE+"/guides/",
          "hasPart":[{"@type":"Article","headline":g["h1"],"url":f"{SITE}/guides/{g['slug']}.html"} for g in GUIDES]}
idx = head("Buying Guides for Aging in Place | Own Pace Living","Plain-English buying guides for older adults and their families: reachers, bathroom safety, medical alerts, dressing aids and gifts.","/guides/",schema)
idx += """<section class="bg-cream"><div class="wrap">
<h1>Buying guides</h1>
<p class="lead">Plain-English guides to the everyday tools that help parents and grandparents stay independent at home. Each one tells you what to look for and what to skip.</p>
<p>Curious how we run this shop? <a href="/guides/make-money-with-ai.html">See how we're building it with AI, from $0</a>.</p>
<div class="guide-grid">
"""
for g in GUIDES:
    idx += f'<a class="guide-card" href="/guides/{g["slug"]}.html"><p class="eyebrow">{g["crumb"]}</p><h2>{g["h1"]}</h2><p>{g["desc"]}</p><span class="more">Read the guide &rsaquo;</span></a>\n'
idx += "</div></div></section>\n" + FOOT
open(os.path.join(ROOT,"guides","index.html"),"w").write(idx)

# sitemap
pages = ["/","/guides/"]+[f"/guides/{g['slug']}.html" for g in GUIDES]+["/guides/make-money-with-ai.html","/shop.html","/send-a-smile.html","/christmas.html","/christmas-sweaters.html","/photo-blanket.html","/memorial-photo-blanket.html","/photo-mug.html","/photo-ornament.html","/gift-on-the-way.html","/printables.html","/gifts.html"]+[f"/gifts-{s}.html" for s in ["mothers-day","fathers-day","grandparents-day","valentines-day","birthday","anniversary","sympathy"]]+["/meowls.html","/reacher.html","/medical-alert-quiz.html","/how-it-helps.html","/about.html","/help.html","/disclosure.html","/privacy.html"]
sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"  <url><loc>{SITE}{p}</loc></url>\n" for p in pages) + "</urlset>\n"
open(os.path.join(ROOT,"sitemap.xml"),"w").write(sm)
open(os.path.join(ROOT,"robots.txt"),"w").write(f"User-agent: *\nAllow: /\nDisallow: /thanks.html\nDisallow: /riff/\n\nSitemap: {SITE}/sitemap.xml\n")
llms = f"# Own Pace Living\n\n> Everyday helpers, photo gifts and plain-English buying guides for older adults and their families. Written for older adults and their adult children. General information, not medical advice.\n\n## Products\n\n- [Family photo blanket]({SITE}/photo-blanket.html): A family photo on a soft throw (50x60 $89, 60x80 $109, free US shipping). See a real preview before you buy. Family packs ship to each household.\n- [Memorial photo blanket]({SITE}/memorial-photo-blanket.html): A favorite photo of someone you miss, printed on a soft throw, with the same sizes and family packs.\n- [Photo mug]({SITE}/photo-mug.html), [photo ornament]({SITE}/photo-ornament.html) and [photo sweatshirt]({SITE}/christmas-sweaters.html): made to order with a real preview first.\n\n## Buying guides\n\n" + "".join(f"- [{g['h1']}]({SITE}/guides/{g['slug']}.html): {CITE.sub('', g['answer'])}\n" for g in GUIDES) + f"\n## Tools\n\n- [Medical alert quiz]({SITE}/medical-alert-quiz.html): 5 questions that point to the right type of medical alert system.\n- [32-inch foldable reacher 2-pack]({SITE}/reacher.html): Own Pace Living's own reacher grabber.\n- [Free large-print printables]({SITE}/printables.html): Word searches, a 2027 calendar and a medicine chart in big, easy-to-read print.\n"
llms += f"\n## Behind the scenes\n\n- [How we're using AI to build this shop from $0, in public]({SITE}/guides/make-money-with-ai.html): real 5-day build log, free tools, copy-paste prompts, no income claims.\n"
open(os.path.join(ROOT,"llms.txt"),"w").write(llms)
print("built", len(GUIDES))
