# Builds guides/make-money-with-ai.html: our build-in-public story (real numbers only, no income claims).
# Reuses the header/footer of an existing guide page so it matches the site. Run: python3 tools/build_ai_story.py .
import os, re, sys, json
ROOT = sys.argv[1] if len(sys.argv) > 1 else "."
SITE = "https://ownpaceliving.com"
PATH = "/guides/make-money-with-ai.html"
DATE = "December 13, 2026"
TITLE = "How we're using AI to build this shop from $0, in public"
SEO = "How to Make Money with AI: Our Real Build From $0 | Own Pace Living"
DESC = "We built an online gift shop with AI in 5 days and $0 on ads. Every step, free tool and copy-paste prompt, with the real numbers, including the zeros."

SRC = [
 ("ftc-ai", "FTC Announces Crackdown on Deceptive AI Claims and Schemes", "Federal Trade Commission, Sept. 2024", "https://www.ftc.gov/news-events/news/press-releases/2024/09/ftc-announces-crackdown-deceptive-ai-claims-schemes", "the scheme has defrauded consumers of at least $25 million."),
 ("ftc-ai2", "FTC Announces Crackdown on Deceptive AI Claims and Schemes", "Federal Trade Commission, Sept. 2024", "https://www.ftc.gov/news-events/news/press-releases/2024/09/ftc-announces-crackdown-deceptive-ai-claims-schemes", "AI-powered tools would help consumers quickly earn thousands of dollars a month in passive income"),
 ("ftc-earn", "FTC Proposes Rule Changes and New Rule to Deter Deceptive Earnings Claims", "Federal Trade Commission, Jan. 2025", "https://ftc.gov/news-events/news/press-releases/2025/01/ftc-proposes-rule-changes-new-rule-deter-deceptive-earnings-claims-multilevel-marketers-money-making", "Phony claims about likely earnings lure people looking for honest income into spending thousands"),
]
IDX = {k: i+1 for i, (k, *_) in enumerate(SRC)}
def c(k): return f'<sup class="cite"><a href="#src-{k}">[{IDX[k]}]</a></sup>'

def shot(f, alt, cap):
    return f'<figure class="ai-shot"><img src="/assets/build/{f}.jpg" alt="{alt}" width="1280" height="800" loading="lazy"><figcaption>{cap}</figcaption></figure>'

def signup(i):
    return f'''<div class="ai-signup">
<p class="pick-label">The Friday build log</p>
<h3>Follow the build, week by week.</h3>
<p>One email a week: what we built, what it cost, and what sold, zeros included. Plus that week's best AI prompt, ready to paste. Free. Unsubscribe any time.</p>
<form class="form" data-form="build-log" novalidate>
<label for="bl{i}">Your email</label>
<input id="bl{i}" name="email" type="email" autocomplete="email" required placeholder="name@example.com">
<input type="hidden" name="list" value="build-log">
<button class="btn btn-primary" type="submit">Send me the build log</button>
</form></div>'''

FAQ = [
 ("Can you really make money with AI?", "AI can build the pieces of a business: websites, product pages, guides, scripts. The money still comes from real customers buying something they want. We're five days in with $0 in sales, and we're sharing the journey as it happens."),
 ("How much does it cost to start?", "For us: a domain name and an AI subscription. Hosting, signups, payments and print-on-demand were free to set up. Those services take a fee when something sells."),
 ("Do I need to know how to code?", "No. We describe what we want in plain English and the AI writes the code. You do need patience to test it and fix what breaks."),
 ("Are you selling a course?", "No. This page and the build log are free. Own Pace Living makes money from the gifts we sell and from affiliate links in our guides."),
]

BODY = f'''<article class="bg-white guide">
<div class="wrap prose">
<p class="crumbs"><a href="/guides/">Guides</a> &rsaquo; Behind the scenes</p>
<h1>{TITLE}</h1>
<p class="byline">By the Own Pace Living team &middot; {DATE}</p>
<p class="aff-note">We may earn a commission from some links on our site, at no extra cost to you. <a href="/disclosure.html">How we make money</a>.</p>
<div class="quick-answer"><p class="pick-label">Quick answer</p><p>We're building Own Pace Living, the gift shop you're on right now, with AI tools, and showing every step. Five days in, it's live with real checkout, we've spent $0 on ads, and we haven't made a sale yet. Below is exactly what we built, which free tools did it, and the prompts we used, so you can start your own this week instead of watching from the sidelines.</p></div>

<h2>Why we're showing you the $0 part</h2>
<p>Most "make money with AI" content shows you a screenshot of a big number and sells you a course. The FTC has been suing those sellers. One scheme promised "AI-powered tools" would help people "quickly earn thousands of dollars a month in passive income"{c("ftc-ai2")}. The FTC says it took at least $25 million from people{c("ftc-ai")}. As one FTC official put it: "Phony claims about likely earnings lure people looking for honest income into spending thousands"{c("ftc-earn")}.</p>
<p>So we're doing the opposite. No course. No promises. Just a real build, starting from zero. If it works, you'll see it happen. If something flops, you'll see that too, and skip our mistake.</p>

<h2>Day by day: what AI built in five days</h2>
<ol class="ai-days">
<li><strong>Day 1: A name, a domain and a website.</strong> We picked the name Own Pace Living, bought the domain, and had AI write the whole website in plain code. It's hosted free on GitHub Pages. We tried Wix and Squarespace first and switched away from both, so you can skip that detour.</li>
<li><strong>Day 2: Email signups and a money plan.</strong> Free email signups that land in a Google Sheet. We joined free affiliate programs and started writing buying guides for older adults, checking every fact against a source.</li>
<li><strong>Day 3: Our own products, no inventory.</strong> We connected Printful (print on demand) and Stripe (payments). A customer uploads a family photo and sees a real preview of their blanket, mug or ornament before paying. Printful prints and ships it. We never touch a box.</li>
<li><strong>Day 4: Live checkout and a YouTube channel.</strong> Real payments switched on, and our YouTube Shorts channel posted its first video.</li>
<li><strong>Day 5: Write, publish, repeat.</strong> More guides, seasonal gift pages, and this story.</li>
</ol>
{shot("opl-home", "Own Pace Living home page", "Own Pace Living. AI wrote the code from a free design, and hosting is free.")}

<h2>4 ways to make money with AI, and our real example of each</h2>
<p>None of these ideas are new. What's new is that AI does most of the building, so one person can run all four. For each one you'll see what AI actually did, what you still have to do, and where we are with it today.</p>

<h3>1. Print-on-demand gifts</h3>
<p><strong>Our example:</strong> <a href="/photo-blanket.html">family photo blankets</a>, <a href="/photo-mug.html">mugs</a> and <a href="/photo-ornament.html">ornaments</a>. The customer uploads a photo, sees the real product and pays. Printful makes and ships it.</p>
<p><strong>What AI did:</strong> wrote the product pages, the photo preview and the checkout code, and set prices using simple pricing psychology.<br><strong>What you still do:</strong> pick products people already want, and approve each order.<br><strong>Cost to start:</strong> $0. Printful and Stripe are free to join, and they take their cut when something sells.<br><strong>Our status:</strong> live checkout, no orders yet.</p>
{shot("opl-blanket", "Family photo blanket product page", "Our photo blanket page. The customer sees their own photo on a real Printful preview before paying.")}

<h3>2. Affiliate buying guides</h3>
<p><strong>Our example:</strong> our <a href="/guides/">buying guides</a>, like <a href="/guides/gifts-for-aging-parents.html">gifts for aging parents</a> and <a href="/guides/best-reacher-grabber-for-seniors.html">the best reacher grabbers</a>. When a reader buys through a link, the store pays us a small commission.</p>
<p><strong>What AI did:</strong> researched, wrote and fact-checked each guide, with sources.<br><strong>What you still do:</strong> choose topics people search for, and keep it honest. Recommend real products and say how you get paid.<br><strong>Cost to start:</strong> $0.<br><strong>Our status:</strong> the guides are live. Amazon needs 3 sales in 180 days to keep an account open, and we're at 0 of 3.</p>
{shot("opl-guide", "A buying guide titled Practical gifts for aging parents", "One of our guides. Every guide says up front how we make money.")}

<h3>3. A free tool that brings people in</h3>
<p><strong>Our example:</strong> a free <a href="/send-a-smile.html">"send a smile to the grandkids" photo card maker</a>.</p>
<p><strong>What AI did:</strong> built the tool from a one-paragraph description.<br><strong>What you still do:</strong> pick a tool your future customers would actually use, then point them to what you sell.<br><strong>Cost to start:</strong> $0. It runs in the visitor's browser, so there's no server bill.</p>
{shot("opl-card", "Free photo card maker page", "Free tools get shared, and shared tools bring visitors you didn't pay for.")}

<h3>4. Faceless short videos</h3>
<p><strong>Our example:</strong> the Own Pace Living YouTube Shorts channel. These are short product stories made from free stock clips in Canva, with the link and a disclosure in the description.</p>
<p><strong>What AI did:</strong> wrote the scripts and the descriptions.<br><strong>What you still do:</strong> check every video tells a clear story in 30 to 60 seconds, and post on a schedule.<br><strong>Cost to start:</strong> $0.</p>

{signup(1)}

<h2>The free tools we actually use</h2>
<ul>
<li><strong>An AI assistant</strong> to write code, pages, guides and scripts. This is our one paid subscription.</li>
<li><strong>GitHub Pages</strong> to host the website for free.</li>
<li><strong>Google Sheets and Apps Script</strong> for email signups and to connect the shop, free.</li>
<li><strong>Printful</strong> to print and ship products, free to join.</li>
<li><strong>Stripe</strong> for payments, with no monthly fee.</li>
<li><strong>Canva</strong> (free plan) and <strong>Pexels</strong> (free stock video) for Shorts.</li>
</ul>
<p>The only other cost is the domain name. Our rule: no paid tools and no paid ads until sales can pay for them.</p>

<h2>Copy-paste prompts to start today</h2>
<p>These are close to what we typed. Swap in your own idea.</p>
<ol>
<li><strong>Find the idea:</strong> "I want to sell to [who]. List 10 everyday problems they have that a gift or product could fix, and say which ones people already search for."</li>
<li><strong>Build the site:</strong> "Build me a simple website in plain HTML and CSS for [business name]. Large text, high contrast, easy to read. Pages: home, shop, about, help, privacy. Make it work on phones."</li>
<li><strong>Write a guide:</strong> "Write a buying guide on [topic] for [who]. Every fact needs a source link. Plain words, short sentences. Say up front that we may earn a commission."</li>
<li><strong>Add a signup:</strong> "Add an email signup that saves to a Google Sheet using a free Apps Script. Give me the script and step-by-step setup."</li>
<li><strong>Plan a Short:</strong> "Write a 40-second YouTube Short script about [product]. Hook in the first 2 seconds, one clear story, a soft call to action."</li>
</ol>

<h2>The mistakes, so you can skip them</h2>
<ul>
<li><strong>We switched platforms twice</strong> (Wix, then Squarespace, then plain code) in the first two days. Pick one and go.</li>
<li><strong>We almost used AI-made product photos.</strong> We don't. Shoppers want to see the real thing, so we only use real photos from our print partner and real screenshots like the ones on this page.</li>
<li><strong>We pasted secret keys into a chat</strong> while connecting the shop, then had to replace them. Keep keys in one safe place.</li>
<li><strong>We wanted to run ads on day 2.</strong> We made a rule instead: free promotion first, and ads only on what already works.</li>
</ul>

<h2>Why start now</h2>
<p>Not because of a countdown timer. Because the calendar is real. Gift shops live on holidays, and the next ones are Valentine's Day on February 14 and Mother's Day in May. A site you start this week has time to get found before then. One you start in April mostly doesn't.</p>
<p>It's also cheap to try. Everything above cost us a domain name and an AI subscription. The worst case is that you learn a lot and lose very little.</p>

<h2>What we can't promise</h2>
<p>We haven't made money from this yet, so we can't tell you what you'll make. Nobody honestly can. Most small online businesses earn little or nothing at first. If anyone shows you guaranteed income from "AI", walk away{c("ftc-ai")}. What we can promise: we'll keep sharing the real numbers, good or bad.</p>
<p>Run a business that sells to people over 55? Our sister studio, <a href="https://boomermktg.com">Boomer Marketing</a>, takes what works here and does it for brands.</p>

{signup(2)}

<h2>Questions</h2>
''' + "".join(f"<h3>{q}</h3>\n<p>{a}</p>\n" for q, a in FAQ) + '''
<h2>Sources</h2>
<ol class="sources">''' + "".join(f'<li id="src-{k}"><a href="{u}" rel="noopener">{t}</a>, {p}. Quote: "{q}" <em>Checked {DATE}.</em></li>' for k, t, p, u, q in SRC) + '''</ol>
</div>
</article>
<style>
.ai-shot{margin:24px 0;border:1px solid var(--cream-2);border-radius:14px;overflow:hidden;background:#fff}
.ai-shot img{display:block;width:100%;height:auto}
.ai-shot figcaption{font-size:1rem;color:var(--muted);padding:10px 16px}
.ai-days li{margin-bottom:14px}
.ai-signup{background:var(--cream);border-left:6px solid var(--green);border-radius:12px;padding:22px 24px;margin:32px 0}
.ai-signup h3{margin:4px 0 8px}
</style>'''

tpl = open(os.path.join(ROOT, "guides", "gifts-for-aging-parents.html")).read()
head, rest = tpl.split('<main id="main">', 1)
foot = rest.split('</main>', 1)[1]
esc = lambda s: s.replace('"', '&quot;')
head = re.sub(r"<title>.*?</title>", f"<title>{SEO}</title>", head)
head = re.sub(r'(<meta name="description" content=")[^"]*', lambda m: m.group(1) + esc(DESC), head)
head = re.sub(r'(<meta property="og:description" content=")[^"]*', lambda m: m.group(1) + esc(DESC), head)
head = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m.group(1) + esc(SEO), head)
head = head.replace("/guides/gifts-for-aging-parents.html", PATH)
head = re.sub(r'(<meta property="og:image" content=")[^"]*', lambda m: m.group(1) + SITE + "/assets/build/opl-home.jpg", head)
schema = {"@context": "https://schema.org", "@graph": [
  {"@type": "Article", "headline": TITLE, "description": DESC, "datePublished": "2026-12-13", "dateModified": "2026-12-13",
   "author": {"@type": "Organization", "name": "Own Pace Living"}, "publisher": {"@type": "Organization", "name": "Own Pace Living"},
   "mainEntityOfPage": SITE + PATH, "image": SITE + "/assets/build/opl-home.jpg"},
  {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ]}]}
head = re.sub(r'<script type="application/ld\+json">.*?</script>', lambda m: '<script type="application/ld+json">' + json.dumps(schema) + '</script>', head, count=1, flags=re.S)
open(os.path.join(ROOT, PATH.lstrip("/")), "w").write(head + '<main id="main">\n' + BODY + '\n</main>' + foot)
print("built", PATH)
