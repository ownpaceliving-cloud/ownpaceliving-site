"""Build tabular recipe cards: content/recipes/*.json -> recipes/<slug>.html.
Format: ingredients down the left; each step is a column whose cells span the ingredient rows they act on."""
import json, glob, html, os, urllib.parse
E = html.escape

def grid(r):
    n = len(r["ingredients"]); cols = r["steps"]
    rows_html = []
    for top in r.get("top", []):
        rows_html.append(f'<tr><td class="rc-top" colspan="{len(cols)+1}">{E(top)}</td></tr>')
    # map each column to row -> (start, span, text) with empty gaps merged
    plan = []
    for col in cols:
        cells = sorted(col, key=lambda c: c["rows"][0]); out = {}; r0 = 0
        for c in cells:
            a, b = c["rows"]
            if a > r0: out[r0] = (a - r0, "")
            out[a] = (b - a + 1, c["text"]); r0 = b + 1
        if r0 < n: out[r0] = (n - r0, "")
        plan.append(out)
    for i, ing in enumerate(r["ingredients"]):
        tds = [f'<td class="rc-ing">{E(ing)}</td>']
        for out in plan:
            if i in out:
                span, text = out[i]
                cls = "rc-step" if text else "rc-empty"
                tds.append(f'<td class="{cls}" rowspan="{span}">{E(text)}</td>')
        rows_html.append("<tr>" + "".join(tds) + "</tr>")
    return '<table class="rc">' + "".join(rows_html) + "</table>"

CSS = """.rc-wrap{max-width:900px;margin:0 auto;padding:28px 18px 48px}
.rc{width:100%;border-collapse:collapse;background:#fffef6;font-size:clamp(16px,2.2vw,21px);border:4px solid #466653}
.rc td{border:2px solid #466653;padding:10px 12px;vertical-align:middle}
.rc-top{text-align:center;font-weight:700}
.rc-ing{width:52%}
.rc-step{text-align:center;font-weight:700;color:#24302a}
.rc-meta{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 18px;padding:0;list-style:none}
.rc-meta li{background:#e6efe9;border-radius:999px;padding:4px 12px;font-size:16px}
.rc-tools{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin-top:10px}
.rc-tools a{display:block;background:#fff;border:1px solid #e4e0d6;border-radius:14px;padding:14px 16px;font-weight:700;text-decoration:none}
@media print{.no-print{display:none}.rc{font-size:14pt}}"""

def page(r):
    tools = "".join(f'<a data-amz href="https://www.amazon.com/s?k={urllib.parse.quote_plus(t["q"])}" rel="sponsored nofollow noopener" target="_blank">{E(t["name"])} &rarr;</a>' for t in r.get("tools", []))
    notes = "".join(f"<li>{E(x)}</li>" for x in r.get("notes", []))
    meta = "".join(f"<li>{E(x)}</li>" for x in r.get("meta", []))
    robots = '<meta name="robots" content="noindex">' if r.get("status", "").startswith("draft") else ""
    return f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(r['title'])} | Own Pace Living</title>{robots}
<meta name="description" content="{E(r['intro'])}">
<link rel="icon" href="/assets/favicon.png" type="image/png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Gloock&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/styles.css"><style>{CSS}</style></head>
<body class="bg-cream"><main class="rc-wrap">
<p class="pick-label">{E(r.get('kicker',''))}</p><h1>{E(r['title'])}</h1>
<p style="font-size:19px">{E(r['intro'])}</p><ul class="rc-meta">{meta}</ul>
{grid(r)}
<p class="form-note" style="margin-top:10px">Read it left to right: each box on the right is a step for the ingredients it sits beside.</p>
<ul>{notes}</ul>
<div class="no-print"><button class="btn btn-primary" onclick="window.print()">Print this card</button>
<h2 style="margin-top:32px">What we used</h2><p class="form-note">As an Amazon Associate we earn from qualifying purchases.</p>
<div class="rc-tools">{tools}</div></div>
</main><script src="/assets/config.js"></script><script src="/assets/guides.js"></script></body></html>
"""

if __name__ == "__main__":
    for f in sorted(glob.glob("content/recipes/*.json")):
        r = json.load(open(f)); os.makedirs("recipes", exist_ok=True)
        open(f"recipes/{r['slug']}.html", "w").write(page(r)); print("built", r["slug"])
