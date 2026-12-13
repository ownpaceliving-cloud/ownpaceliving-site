#!/usr/bin/env python3
"""Make Pinterest pins (1000x1500) for every guide, product, occasion page and free tool.

Product pins use only our real Printful mockups (assets/products/shop-*.jpg). Guide and
occasion pins are type-only (no pictures), in the same style as the earlier pins.
Writes HTML to /tmp/pins-html, then renders PNGs into assets/pins/ with tools/render_pins.js,
and writes a Pinterest bulk-upload CSV.

Run: python3 tools/build_pins.py && node tools/render_pins.js
"""
import csv, glob, html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://ownpaceliving.com"
OUT_HTML = "/tmp/pins-html"
CSV_OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "content", "pins.csv")
os.makedirs(OUT_HTML, exist_ok=True)

BOARD_GIFTS = "Photo Gifts for Grandparents"
BOARD_HELP = "Helpful Tips for Aging Parents"
BOARD_OCC = "Gifts for Every Occasion"
BOARD_XMAS = "Christmas Gifts for Grandkids (and Cats)"

CSS = """
*{box-sizing:border-box;margin:0;padding:0}
body{width:1000px;height:1500px;background:#F5F2EC;font-family:'Atkinson Hyperlegible',sans-serif;color:#24302a;position:relative;overflow:hidden}
.pad{padding:80px 80px 0}
.tag{display:inline-block;background:#466653;color:#fff;font-weight:700;font-size:34px;padding:14px 28px;border-radius:40px}
h1{font-family:'Gloock',serif;font-weight:400;line-height:1.04;letter-spacing:-1px;margin-top:40px}
ul{list-style:none;margin-top:44px}
li{font-size:42px;line-height:1.3;padding:20px 0 20px 64px;border-bottom:3px solid #DFE5DF;position:relative}
li:before{content:'';position:absolute;left:0;top:34px;width:30px;height:30px;border-radius:50%;background:#DFA846}
.tap{font-size:34px;color:#45524a;margin-top:34px}
.foot{position:absolute;left:0;right:0;bottom:0;height:230px;background:#466653;color:#fff;padding:58px 80px}
.foot b{display:block;font-family:'Gloock',serif;font-weight:400;font-size:62px;line-height:1}
.foot span{display:block;font-weight:700;font-size:44px;margin-top:14px}
.media{height:820px;display:flex;align-items:center;justify-content:center}
.media img{width:820px;height:820px;object-fit:contain}
.prod{padding:40px 80px 0}
.prod h1{margin-top:0}
.price{font-family:'Gloock',serif;font-size:58px;margin-top:22px}
.note{font-size:36px;color:#45524a;margin-top:14px}
"""
FONTS = '<link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Gloock&display=swap" rel="stylesheet">'


def e(s):
    return html.escape(s, quote=True)


def hsize(t):
    n = len(t)
    return 104 if n <= 30 else 92 if n <= 44 else 80 if n <= 60 else 68


def page(body):
    return f"<!DOCTYPE html><html><head><meta charset='utf-8'>{FONTS}<style>{CSS}</style></head><body>{body}</body></html>"


def type_pin(tag, head, bullets, tap):
    b = "".join(f"<li>{e(x)}</li>" for x in bullets[:4])
    return page(f"<div class='pad'><span class='tag'>{e(tag)}</span><h1 style='font-size:{hsize(head)}px'>{e(head)}</h1><ul>{b}</ul><p class='tap'>{e(tap)}</p></div>"
                f"<div class='foot'><b>Own Pace Living</b><span>ownpaceliving.com</span></div>")


def product_pin(img, bg, head, price, note):
    return page(f"<div class='media' style='background:{bg}'><img src='file://{ROOT}/assets/products/{img}'></div>"
                f"<div class='prod'><h1 style='font-size:{min(hsize(head), 80)}px'>{e(head)}</h1><p class='price'>{e(price)}</p><p class='note'>{e(note)}</p></div>"
                f"<div class='foot' style='height:170px;padding:40px 80px'><b style='font-size:52px'>Own Pace Living</b></div>")


def short(name):
    name = re.sub(r"\s*\(.*?\)", "", name)
    name = re.sub(r" that meets the safety standard$", "", name)
    return name if len(name) <= 38 else name[:36].rsplit(" ", 1)[0] + "…"


pins = []  # (file, html, title, description, link, board)


def link(path, slug):
    return f"{SITE}{path}?utm_source=pinterest&utm_medium=social&utm_campaign={slug}"


# Guides
GUIDE_TAG = {"cat": "For cat lovers", "christmas": "Christmas", "trending": "Christmas", "busy": "Christmas",
             "sriracha": "A great story", "prime": "Save money", "audiobook": "Easy reading", "gifts": "Gift ideas",
             "big-button": "Gift ideas"}
for f in sorted(glob.glob(os.path.join(ROOT, "content/guides/*.json"))):
    g = json.load(open(f))
    if g.get("status") != "published":
        continue
    slug = g["slug"]
    tag = next((v for k, v in GUIDE_TAG.items() if k in slug), "Helpful guide")
    head = re.split(r":| \(", g["h1"])[0]
    bullets = [short(p["name"]) for p in g.get("picks", [])]
    if len(bullets) < 3:
        bullets += [q["q"] for q in g.get("faq", []) if len(q.get("q", "")) <= 60][: 4 - len(bullets)]
    xmas = slug in ("trending-gifts-for-grandkids", "christmas-gifts-for-teens-from-grandparents", "gifts-for-busy-parents-from-grandparents")
    board = BOARD_XMAS if xmas else (BOARD_OCC if "gift" in slug else BOARD_HELP)
    desc = re.sub(r"\[\d+\]", "", g.get("desc") or g["answer"])[:480]
    pins.append((f"guide-{slug}.png", type_pin(tag, head, bullets, "Tap for the full guide"), g["h1"][:100], desc, link(f"/guides/{slug}.html", slug), board))

# Products (real mockups only)
PRODUCTS = [
    ("blanket", "/photo-blanket.html", "shop-blanket-yourphoto.jpg", "#E3EBF1", "Your family photo on a soft blanket", "From $89 · free US shipping",
     "Upload a photo and see it on the blanket before you buy.", "Custom family photo blanket for grandparents",
     "Put the whole family on a soft throw blanket. Upload your photo, see a real preview before you pay, and we make it to order. 50x60 or 60x80, free US shipping. Family packs ship to each household."),
    ("memorial", "/memorial-photo-blanket.html", "shop-blanket-yourphoto.jpg", "#E3EBF1", "A memorial blanket with their photo", "From $89 · free US shipping",
     "A favorite photo of someone you miss, to hold onto.", "Memorial photo blanket: a sympathy gift to keep",
     "A favorite photo of someone you miss, printed on a soft throw blanket. Upload the photo, see a real preview before you pay. A sympathy gift that families keep."),
    ("mug", "/photo-mug.html", "shop-mug.jpg", "#E4EBE3", "Morning coffee with the grandkids on it", "From $24.95",
     "Upload a photo and see your mug before you buy.", "Custom photo mug for Grandma or Grandpa",
     "Their morning coffee, with the grandkids' faces on it. 11 oz or 15 oz, made to order. Upload your photo and see the real mug preview before you pay."),
    ("ornament", "/photo-ornament.html", "shop-ornament.jpg", "#F4E4E0", "A family photo keepsake ornament", "$19.95",
     "Circle, heart, star or snowflake. Made to order.", "Personalized photo ornament keepsake",
     "A family photo on a ceramic keepsake ornament. Pick a circle, heart, star or snowflake. Upload a photo and see the preview before you buy."),
    ("sweatshirt", "/christmas-sweaters.html", "shop-sweatshirt.jpg", "#F3ECE1", "Your family photo on a Christmas sweatshirt", "$44.95 · sizes S to 2XL",
     "Upload a photo and see it right away.", "Custom family photo Christmas sweatshirt",
     "Your family, or the cat, on a cozy Christmas sweatshirt. Red, green, navy or grey, sizes S to 2XL. Upload a photo and see a real preview before you buy."),
]
for slug, path, img, bg, head, price, note, title, desc in PRODUCTS:
    board = BOARD_XMAS if slug == "sweatshirt" else BOARD_GIFTS
    pins.append((f"product-{slug}.png", product_pin(img, bg, head, price, note), title, desc, link(path, slug), board))

# Occasion pages + free tools
sys.path.insert(0, os.path.join(ROOT, "tools"))
import build_occasions as bo  # noqa: E402
for o in bo.OCCASIONS:
    bullets = [bo.PRODUCTS[k][4] for k, _ in o["picks"]]
    tag = o["name"] if not o["date"] else f"{o['name']} · {o['date'].strftime('%b')} {o['date'].day}"
    pins.append((f"occasion-{o['slug']}.png", type_pin(tag, o["h1"], bullets + ["See it with your photo first"], "Tap for gift ideas"),
                 o["h1"][:100], f"{o['lead']} Photo gifts made to order with a real preview before you buy. {bo.when(o)}"[:480],
                 link(f"/gifts-{o['slug']}.html", o["slug"]), BOARD_OCC))
pins.append(("free-printables.png", type_pin("Free to print", "Free large-print printables", ["Big word searches, new every time", "A big-number 2027 calendar", "A simple medicine chart"], "Tap to print, free"),
             "Free large-print printables for seniors: word search, calendar, medicine chart",
             "Free large-print printables for older adults: a new big word search every time, a big-number 2027 calendar and a simple medicine chart. Print at home, no sign-up needed.",
             link("/printables.html", "printables"), BOARD_HELP))
pins.append(("free-gift-on-the-way.png", type_pin("Gift arriving late?", "Print a 'your gift is on its way' card", ["Pick the gift", "Add a photo and a note", "Print it and put it under the tree"], "Free, takes 1 minute"),
             "Free printable 'your gift is on its way' card for late gifts",
             "Gift won't arrive by Christmas? Make a free printable card that says it's on its way. Add a photo and a note, print it, and put it under the tree.",
             link("/gift-on-the-way.html", "gift-on-the-way"), BOARD_XMAS))

manifest = []
for fname, h, *_ in pins:
    hp = os.path.join(OUT_HTML, fname.replace(".png", ".html"))
    open(hp, "w").write(h)
    manifest.append({"html": hp, "png": os.path.join(ROOT, "assets/pins", fname)})
json.dump(manifest, open(os.path.join(OUT_HTML, "manifest.json"), "w"))

os.makedirs(os.path.dirname(CSV_OUT), exist_ok=True)
with open(CSV_OUT, "w", newline="") as fh:
    w = csv.writer(fh)
    w.writerow(["Title", "Media URL", "Pinterest board", "Thumbnail", "Description", "Link", "Publish date", "Keywords"])
    for fname, _, title, desc, lnk, board in pins:
        w.writerow([title, f"{SITE}/assets/pins/{fname}", board, "", desc, lnk, "", ""])
print("pins:", len(pins), "csv:", CSV_OUT)
