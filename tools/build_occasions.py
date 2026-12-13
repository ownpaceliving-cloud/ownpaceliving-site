#!/usr/bin/env python3
"""Build the occasion gift pages (gifts.html hub + gifts-<occasion>.html).

Header and footer are copied from printables.html so the pages match the site.
Run: python3 tools/build_occasions.py   (then python3 tools/build_guides.py for the sitemap)
"""
import datetime as dt, html, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://ownpaceliving.com"
src = open(os.path.join(ROOT, "printables.html")).read()
HEAD_END = src.index("<main id=\"main\">")
FOOT = src[src.index("<footer"):]
HEAD = src[:HEAD_END]

# Make-to-order (2-5 business days) + shipping (usually 3-5) -> say "order two weeks ahead".
LEAD_DAYS = 14

PRODUCTS = {
    "blanket": ("photo-blanket.html", "shop-blanket-yourphoto.jpg", "#E3EBF1", "Our photo blanket with a square where your photo goes", "Family Photo Blanket", "From $89"),
    "memorial": ("memorial-photo-blanket.html", "shop-blanket-yourphoto.jpg", "#E3EBF1", "Our photo blanket with a square where your photo goes", "Memorial Photo Blanket", "From $89"),
    "mug": ("photo-mug.html", "shop-mug.jpg", "#E4EBE3", "Our white 11 ounce mug with a square where your photo goes", "Photo Mug", "From $24.95"),
    "ornament": ("photo-ornament.html", "shop-ornament.jpg", "#F4E4E0", "Our ceramic ornament with a square where your photo goes", "Photo Keepsake Ornament", "$19.95"),
}

GUIDES = {
    "parents": ("guides/gifts-for-aging-parents.html", "Gifts for aging parents"),
    "bigbutton": ("guides/big-button-gifts-for-low-vision.html", "Big-button gifts for low vision"),
    "audio": ("guides/audiobooks-for-tired-eyes.html", "Audiobooks for tired eyes"),
    "kitchen": ("guides/kitchen-tools-for-arthritis-hands.html", "Kitchen tools for arthritis hands"),
    "prime": ("guides/discounted-amazon-prime-for-seniors.html", "Discounted Amazon Prime"),
    "grandkids": ("guides/trending-gifts-for-grandkids.html", "Gifts for the grandkids"),
    "busy": ("guides/gifts-for-busy-parents-from-grandparents.html", "Gifts for busy parents"),
}

OCCASIONS = [
    dict(slug="mothers-day", blurb="Blankets, mugs and keepsakes with the family on them.", name="Mother's Day", date=dt.date(2027, 5, 9),
         h1="Mother's Day gifts she'll keep",
         lead="Mom has enough candles. Give her the family instead: a soft blanket with everyone on it, or her morning coffee with the grandkids' faces.",
         picks=[("blanket", "The whole family on a soft throw she can wrap up in."),
                ("mug", "Her coffee, with the grandkids looking back at her."),
                ("ornament", "Pick the heart shape for a keepsake she can hang all year."),
                ("memorial", "Missing your mom this year? A blanket with her photo, for you or your family.")],
         guides=["parents", "audio", "kitchen"]),
    dict(slug="fathers-day", blurb="Gifts for the dad who says he needs nothing.", name="Father's Day", date=dt.date(2027, 6, 20),
         h1="Father's Day gifts for the dad who says he needs nothing",
         lead="He'll say not to get him anything. A mug with the grandkids on it gets used every single morning.",
         picks=[("mug", "His coffee mug, with the people he's proudest of."),
                ("blanket", "For the recliner. The whole family on a soft throw."),
                ("ornament", "A small keepsake with a favorite photo of the two of you.")],
         guides=["parents", "bigbutton", "audio"]),
    dict(slug="grandparents-day", blurb="Photo gifts from the grandkids, on the Sunday after Labor Day.", name="Grandparents Day", date=dt.date(2027, 9, 12),
         h1="Grandparents Day gifts from the grandkids",
         lead="Grandparents Day is the Sunday after Labor Day. Most people forget it, which makes a photo gift from the grandkids land even better.",
         picks=[("blanket", "Every grandkid on one blanket. Family packs ship to each household."),
                ("mug", "Grandma's or Grandpa's mug, with the grandkids on it."),
                ("ornament", "A heart-shaped keepsake with this year's photo.")],
         guides=["bigbutton", "audio", "parents"]),
    dict(slug="valentines-day", blurb="For a spouse of fifty years, or a grandparent who lives alone.", name="Valentine's Day", date=dt.date(2027, 2, 14),
         h1="Valentine's Day gifts for the people you love most",
         lead="For a spouse of fifty years, or a grandparent who lives alone. A favorite photo says it better than a card.",
         picks=[("ornament", "Pick the heart shape with your favorite photo of the two of you."),
                ("mug", "A love note they'll see every morning."),
                ("blanket", "A wedding photo or a family photo on a soft throw.")],
         guides=["parents", "audio"]),
    dict(slug="birthday", blurb="For the parent who has everything: their family.", name="Birthdays", date=None,
         h1="Birthday gifts for Mom, Dad and the grandparents",
         lead="For the parent who has everything: their family, printed on something they'll use every day.",
         picks=[("blanket", "The whole family on a soft throw. Our most-loved gift."),
                ("mug", "Their coffee, with the grandkids' faces on it."),
                ("ornament", "A small keepsake with this year's photo.")],
         guides=["parents", "bigbutton", "audio", "kitchen", "prime"]),
    dict(slug="anniversary", blurb="Their wedding photo on something they'll keep.", name="Anniversaries", date=None,
         h1="Anniversary gifts for your parents or grandparents",
         lead="Turning 25, 40 or 50 years? Put their wedding photo, or a photo of everyone they made, on something they'll keep.",
         picks=[("blanket", "Their wedding photo on a soft throw. Siblings can share a family pack."),
                ("ornament", "Their wedding photo on a heart-shaped keepsake."),
                ("mug", "Two mugs, one for each of them.")],
         guides=["parents", "audio"]),
    dict(slug="sympathy", blurb="A favorite photo of the person they miss.", name="Sympathy and memorial", date=None,
         h1="Sympathy gifts that honor someone they lost",
         lead="When flowers feel like too little, a favorite photo of the person they miss is something they can hold onto.",
         picks=[("memorial", "A favorite photo of the person they miss, on a soft throw."),
                ("ornament", "A heart-shaped keepsake with their photo.")],
         guides=[]),
]


def e(s):
    return html.escape(s, quote=True)


def head(title, desc, current_gifts=True):
    h = HEAD
    h = re.sub(r"<title>.*?</title>", f"<title>{e(title)}</title>", h, flags=re.S)
    h = re.sub(r'<meta name="description" content=".*?">', f'<meta name="description" content="{e(desc)}">', h)
    h = re.sub(r'<meta property="og:title" content=".*?">', f'<meta property="og:title" content="{e(title)}">', h)
    h = re.sub(r'<meta property="og:description" content=".*?">', f'<meta property="og:description" content="{e(desc)}">', h)
    h = h.replace("https://ownpaceliving.com/assets/hero.jpg", "https://ownpaceliving.com/assets/products/blanket-your-photo.jpg")
    if current_gifts:
        h = h.replace('<a href="gifts.html">Gifts</a>', '<a href="gifts.html" aria-current="page">Gifts</a>')
    return h


def card(key, blurb, item_name):
    href, img, bg, alt, name, price = PRODUCTS[key]
    return (f'      <a class="pcard" href="{href}"><div class="pcard-media" style="--bg:{bg}"><img src="assets/products/{img}" alt="{e(alt)}" width="1000" height="1000" loading="lazy"></div>'
            f'<div class="pcard-body"><h2>{e(name)}</h2><p>{e(blurb)}</p><p class="pcard-status">Made to order</p><p class="pcard-price">{price}</p><span class="pcard-btn">Make one</span></div></a>\n')


def when(o):
    if not o["date"]:
        return "Made to order in 2 to 5 business days, then usually 3 to 5 days to arrive. Order about two weeks before the big day."
    d = o["date"]; by = d - dt.timedelta(days=LEAD_DAYS)
    return f"{o['name']} is {d.strftime('%A, %B')} {d.day}, {d.year}. To be safe, order by {by.strftime('%B')} {by.day}."


SIGNUP = '''<section class="band-green">
  <div class="wrap band-split">
    <div>
      <h2>Get a reminder before {name}</h2>
      <p>We'll email you once, two weeks before, so the gift arrives on time. Plus 10% off your first order.</p>
    </div>
    <form class="form" data-form="occasion-{slug}" novalidate>
      <label for="oc-em">Your email</label>
      <input id="oc-em" name="email" type="email" autocomplete="email" required placeholder="name@example.com">
      <input type="hidden" name="list" value="reminder-{slug}">
      <button class="btn btn-gold" type="submit">Remind me</button>
      <p class="form-note">No spam. Unsubscribe any time.</p>
    </form>
  </div>
</section>
'''


def page(o):
    title = f"{o['h1']} | Own Pace Living"
    desc = f"{o['name']} photo gifts made to order, with a real preview before you buy: photo blankets, mugs and keepsake ornaments. {o['lead']}"[:158].rsplit(" ", 1)[0] + "."
    out = head(title, desc)
    out += '<main id="main">\n\n<section class="bg-cream">\n  <div class="wrap">\n'
    out += f'    <p class="eyebrow"><a href="gifts.html">Gifts by occasion</a> · {e(o["name"])}</p>\n'
    out += f'    <h1>{e(o["h1"])}</h1>\n    <p class="lead">{e(o["lead"])}</p>\n'
    out += f'    <p class="form-note"><strong>{e(when(o))}</strong> Free US shipping. See a real preview with your photo before you pay.</p>\n'
    cls = "pgrid pgrid-4" if len(o["picks"]) >= 4 else "pgrid"
    out += f'    <div class="{cls}" style="margin-top:28px">\n'
    for key, blurb in o["picks"]:
        out += card(key, blurb, o["name"])
    out += '    </div>\n  </div>\n</section>\n'
    if o["guides"]:
        out += '<section class="bg-white">\n  <div class="wrap">\n    <h2>More gift ideas from our guides</h2>\n    <ul class="occ-links">\n'
        for g in o["guides"]:
            href, label = GUIDES[g]
            out += f'      <li><a href="{href}">{e(label)}</a></li>\n'
        out += '      <li><a href="printables.html">Free large-print printables</a> (tuck a word search in with the gift)</li>\n'
        out += '      <li><a href="send-a-smile.html">Send a free photo card</a></li>\n    </ul>\n  </div>\n</section>\n'
    if o["date"]:
        out += SIGNUP.format(name=e(o["name"]), slug=o["slug"])
    out += '</main>\n' + FOOT
    return out


def hub():
    title = "Gifts by Occasion for Parents and Grandparents | Own Pace Living"
    desc = "Photo gifts and gift guides for Mother's Day, Father's Day, Grandparents Day, Valentine's Day, birthdays, anniversaries and sympathy, with order-by dates."
    out = head(title, desc)
    out += '<main id="main">\n\n<section class="bg-cream">\n  <div class="wrap">\n    <p class="eyebrow">Gifts</p>\n    <h1>Gifts for every occasion</h1>\n'
    out += '    <p class="lead">Every photo gift is made to order, with a real preview of your photo before you pay. Pick the occasion to see ideas and the last safe day to order.</p>\n'
    out += '    <div class="guide-grid occ-grid">\n'
    out += '      <a class="guide-card" href="christmas.html"><p class="eyebrow">Now</p><h2>Christmas</h2><p>Photo sweatshirts, ornaments, mugs and blankets.</p><span class="more">See Christmas gifts &rsaquo;</span></a>\n'
    for o in sorted(OCCASIONS, key=lambda o: (o["date"] is None, o["date"] or dt.date.max)):
        d = o["date"]
        eb = f"{d.strftime('%B')} {d.day}, {d.year}" if d else "Any time"
        out += f'      <a class="guide-card" href="gifts-{o["slug"]}.html"><p class="eyebrow">{eb}</p><h2>{e(o["name"])}</h2><p>{e(o["blurb"])}</p><span class="more">See ideas &rsaquo;</span></a>\n'
    out += '    </div>\n  </div>\n</section>\n</main>\n' + FOOT
    return out


if __name__ == "__main__":
    for o in OCCASIONS:
        open(os.path.join(ROOT, f"gifts-{o['slug']}.html"), "w").write(page(o))
    open(os.path.join(ROOT, "gifts.html"), "w").write(hub())
    print("built", len(OCCASIONS) + 1, "gift pages")
