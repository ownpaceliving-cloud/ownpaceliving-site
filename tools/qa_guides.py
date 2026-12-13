#!/usr/bin/env python3
"""QA gate for Own Pace Living buying guides.

Usage:  python3 tools/qa_guides.py [slug ...]        check guides (all if none given)
        python3 tools/qa_guides.py --publish slug     check, and mark published only if it passes

Exit code 1 if any guide has a FAIL. WARN items need a human look but don't block.
Checks: structure, sourcing, quote matching, made-up-claim phrases, AI-sounding phrases,
readability, and affiliate disclosure. See .claude/skills/write-guide/SKILL.md for the full pipeline.
"""
import json, glob, os, re, sys, html, datetime, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CITE = re.compile(r"\[\[([a-z0-9-]+)\]\]")
TODAY = datetime.date.today()
MAX_SOURCE_AGE_DAYS = 180

# Phrases that read as machine-written. FAIL = never allowed, WARN = reconsider.
AI_FAIL = ["delve", "tapestry", "testament to", "in today's fast-paced", "in today's world", "it's important to note",
           "it is important to note", "it's worth noting", "navigate the", "navigating the", "landscape of", "realm",
           "unlock", "elevate your", "game-changer", "game changer", "look no further", "seamless", "seamlessly",
           "embark", "whether you're a", "in conclusion", "furthermore", "moreover", "ultimately,", "rest assured",
           "when it comes to", "a myriad", "plethora", "cutting-edge", "revolutionize", "holistic", "robust",
           "meticulous", "boasts", "nestled", "vibrant", "comprehensive guide", "ever-evolving", "—"]
AI_WARN = ["peace of mind", "additionally", "crucial", "essential", "perfect for", "empower", "enhance",
           "ensure", "top-notch", "hassle-free", "a must-have", "must-have", "not only", "dive into", "journey",
           "!", "truly", "really", "very "]
# Claims we can't back up as a small site that hasn't tested products hands-on.
MADE_UP_FAIL = ["we tested", "we've tested", "our testing", "we tried", "hands-on", "in our experience", "i've used",
                "i tested", "customers love", "bestselling", "best-selling", "#1", "number one", "doctor recommended",
                "doctor-recommended", "clinically proven", "fda approved", "fda-approved", "guaranteed", "studies show",
                "research shows", "experts agree", "proven to", "award-winning"]
# Words that signal a factual claim; a sentence containing one needs a [[source]].
CLAIM_TRIGGERS = [r"\d+\s?%", r"\bpercent\b", r"\bmillion\b", r"\bbillion\b", r"\beach year\b", r"\bevery year\b",
                  r"\bMedicare\b", r"\bMedicaid\b", r"\bCDC\b", r"\bNational Institute\b", r"\bstudy\b", r"\bstudies\b",
                  r"\bresearch\b", r"\bmost (?:people|seniors|older|falls|adults|plans|programs)\b", r"\bone in \w+\b",
                  r"\bout of \w+\b", r"\brecommends?\b", r"\binsurance\b", r"\blaw\b", r"\brequired\b"]
# Sentences that only tell the reader to go check are fine without a source.
ADVICE_OK = re.compile(r"^(call|check|ask|talk|see)\b", re.I)

def text_of(s):
    s = re.sub(r"<[^>]+>", " ", s)
    return html.unescape(re.sub(r"\s+", " ", s)).strip()

def sentences(t):
    return [x.strip() for x in re.split(r"(?<=[.?!])\s+(?=[A-Z\"])", t) if x.strip()]

def syllables(w):
    w = w.lower().strip(".,;:!?\"'()")
    if not w: return 0
    groups = re.findall(r"[aeiouy]+", w)
    n = len(groups) - (1 if w.endswith("e") and len(groups) > 1 else 0)
    return max(1, n)

def fk_grade(t):
    sents = sentences(t); words = re.findall(r"[A-Za-z']+", t)
    if not sents or not words: return 0
    syl = sum(syllables(w) for w in words)
    return 0.39 * len(words) / len(sents) + 11.8 * syl / len(words) - 15.59

def fetch(url):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (guide QA)"})
        with urllib.request.urlopen(req, timeout=15) as r:
            return text_of(r.read().decode("utf-8", "ignore"))
    except Exception as e:
        return None

def norm(s):
    s = s.lower().replace("’", "'").replace("“", '"').replace("”", '"')
    return re.sub(r"[^a-z0-9%' ]+", " ", re.sub(r"\s+", " ", s)).strip()

def all_text(g):
    """(where, text) pairs for every reader-facing string."""
    out = [("title", g["h1"]), ("desc", g["desc"]), ("answer", g["answer"])]
    for i, p in enumerate(g["picks"]):
        out.append((f"pick {i+1} why", p["why"]))
        out += [(f"pick {i+1} look", x) for x in p["look"]]
    out += [(f"section '{s['h']}'", s["html"]) for s in g["sections"]]
    for f in g["faq"]:
        out += [("faq q", f["q"]), (f"faq '{f['q'][:30]}'", f["a"])]
    return out

def check(g, live=True):
    R = []
    add = lambda lvl, msg: R.append((lvl, msg))
    for k in ["slug", "title", "h1", "desc", "answer", "picks", "sections", "faq", "sources", "published", "updated"]:
        if k not in g: add("FAIL", f"missing field '{k}'")
    if R: return R
    # Structure and answer-engine basics
    aw = len(text_of(CITE.sub("", g["answer"])).split())
    if not 35 <= aw <= 80: add("FAIL", f"quick answer is {aw} words; keep it 35-80 so search and AI tools can quote it")
    if len(g["faq"]) < 3: add("FAIL", "needs at least 3 FAQ entries")
    if not 50 <= len(g["desc"]) <= 165: add("WARN", f"meta description is {len(g['desc'])} characters; aim for 50-165")
    if len(g["title"]) > 90: add("WARN", "title tag is long; Google cuts titles near 60 characters")
    for i, p in enumerate(g["picks"]):
        if not (p.get("own") or p.get("quiz") or p.get("q") or p.get("url")): add("FAIL", f"pick {i+1} has no link")
        if len(p["look"]) < 2: add("FAIL", f"pick {i+1} needs at least 2 'what to look for' points")
    # Sourcing
    src = {s["id"]: s for s in g["sources"]}
    cited = set()
    for where, t in all_text(g):
        cited |= set(CITE.findall(t))
        for cid in CITE.findall(t):
            if cid not in src: add("FAIL", f"{where}: cites [[{cid}]] but there is no source with that id")
        for s in sentences(text_of(t)):
            plain = CITE.sub("", s)
            if plain.rstrip().endswith("?"): continue  # questions aren't claims
            if any(re.search(p, plain, re.I) for p in CLAIM_TRIGGERS) and not CITE.search(s) and not ADVICE_OK.match(plain):
                add("FAIL", f"{where}: factual-sounding sentence has no source: \"{plain[:110]}\"")
    for sid, s in src.items():
        if sid not in cited: add("WARN", f"source [[{sid}]] is listed but never cited")
        for k in ["url", "title", "publisher", "quote"]:
            if not s.get(k): add("FAIL", f"source [[{sid}]] missing '{k}'")
        v = s.get("verified") or {}
        if not v.get("date"): add("FAIL", f"source [[{sid}]] has never been verified by opening the page")
        else:
            age = (TODAY - datetime.date.fromisoformat(v["date"])).days
            if age > MAX_SOURCE_AGE_DAYS: add("FAIL", f"source [[{sid}]] last verified {age} days ago; re-check it")
        if live and s.get("url") and s.get("quote"):
            page = fetch(s["url"])
            if page is None:
                add("WARN", f"source [[{sid}]] couldn't be fetched from here; relying on the manual check dated {v.get('date')}")
            elif norm(s["quote"]) not in norm(page):
                add("FAIL", f"source [[{sid}]]: the saved quote is not on the page any more. Re-verify or replace it")
    # Voice and honesty
    for where, t in all_text(g):
        low = text_of(t).lower()
        for p in MADE_UP_FAIL:
            if (p in low if not p[0].isalpha() else re.search(r"\b" + re.escape(p) + r"\b", low)): add("FAIL", f"{where}: claims something we can't back up: '{p}'")
        for p in AI_FAIL:
            if p in low or (p == "—" and "—" in t): add("FAIL", f"{where}: AI-sounding phrase '{p if p != chr(8212) else 'em dash'}'")
        for p in AI_WARN:
            if (p in low if not p[0].isalpha() else re.search(r"\b" + re.escape(p.strip()) + r"\b", low)): add("WARN", f"{where}: consider rewording '{p.strip()}'")
    pieces = []
    for _, t in all_text(g):
        t = re.sub(r"</(li|p|h\d|div)>", ". ", CITE.sub("", t))
        pieces += [x for x in sentences(text_of(t)) if len(x.split()) > 1]
    body = " ".join(pieces)
    sl = [len(s.split()) for s in pieces]
    long_s = [s for s in pieces if len(s.split()) > 30]
    for s in long_s: add("FAIL", f"sentence over 30 words: \"{s[:90]}...\"")
    grade = fk_grade(body)
    if grade > 9: add("FAIL", f"reading grade {grade:.1f}; aim for 8 or lower so it reads like a person talking")
    elif grade > 8: add("WARN", f"reading grade {grade:.1f}; aim for 8 or lower")
    if sl and max(sl) - min(sl) < 8: add("WARN", "sentence lengths are too uniform; vary short and long sentences")
    starts = [s.split()[0].lower() for s in pieces]
    for w in set(starts):
        if starts.count(w) >= 5 and w not in ("a", "the"): add("WARN", f"{starts.count(w)} sentences start with '{w}'")
    return R

def main():
    args = sys.argv[1:]
    publish = "--publish" in args
    live = "--offline" not in args
    slugs = [a for a in args if not a.startswith("--")]
    files = sorted(glob.glob(os.path.join(ROOT, "content", "guides", "*.json")))
    if slugs: files = [f for f in files if os.path.basename(f)[:-5] in slugs]
    bad = 0
    lines = [f"# Guide QA report ({TODAY.isoformat()})", ""]
    for f in files:
        g = json.load(open(f))
        res = check(g, live)
        fails = [m for l, m in res if l == "FAIL"]; warns = [m for l, m in res if l == "WARN"]
        status = "PASS" if not fails else "FAIL"
        bad += bool(fails)
        lines.append(f"## {g.get('slug')}: {status} ({len(fails)} fail, {len(warns)} warn)")
        lines += [f"- FAIL: {m}" for m in fails] + [f"- WARN: {m}" for m in warns] + [""]
        if publish and not fails:
            g["status"] = "published"; g["qa"] = {"date": TODAY.isoformat(), "warnings": len(warns)}
            json.dump(g, open(f, "w"), indent=2, ensure_ascii=False)
    report = "\n".join(lines)
    print(report)
    open(os.path.join(ROOT, "content", "qa-report.md"), "w").write(report + "\n")
    sys.exit(1 if bad else 0)

if __name__ == "__main__":
    main()
