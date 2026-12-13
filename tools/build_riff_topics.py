"""Builds riff/topics.json: fresh headlines (news, money, tech, everyday life, games) framed as take-bait questions
for the riff recorder. Runs daily from .github/workflows/riff-topics.yml (free GitHub Actions).
Standard library only. A feed that fails is skipped; if every feed fails, the old file is kept."""
import json, re, sys, html, datetime, urllib.request
import xml.etree.ElementTree as ET

# (source, url, category). Each category gets an equal share, so no one subject takes over.
FEEDS = [
    ("NPR", "https://feeds.npr.org/1001/rss.xml", "news"),
    ("BBC", "https://feeds.bbci.co.uk/news/rss.xml", "news"),
    ("NPR Business", "https://feeds.npr.org/1006/rss.xml", "money"),
    ("CNBC", "https://www.cnbc.com/id/10001147/device/rss/rss.html", "money"),
    ("The Verge", "https://www.theverge.com/rss/index.xml", "tech"),
    ("Ars Technica", "https://feeds.arstechnica.com/arstechnica/index", "tech"),
    ("NPR Health", "https://feeds.npr.org/1128/rss.xml", "life"),
    ("BBC Entertainment", "https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml", "culture"),
    ("GamesIndustry.biz", "https://www.gamesindustry.biz/feed", "games"),
    ("Polygon", "https://www.polygon.com/rss/index.xml", "games"),
    ("PC Gamer", "https://www.pcgamer.com/rss/", "games"),
]
OUT = sys.argv[1] if len(sys.argv) > 1 else "riff/topics.json"

# keyword -> question. First match wins; order = most opinion-worthy first.
FRAMES = [
    (r"lays? off|laid off|layoffs|job cuts|cuts \d+ jobs|restructur|closes? (studio|stores|plant)|shut(s|ting)? down", "Right call for the company, or are workers and customers paying for bad decisions? Pick a side."),
    (r"price|\$\d+|\bcosts?\b|expensive|subscription|game pass|ps plus|monetiz|microtransaction|battle pass|loot box", "Fair price, or a cash grab? Where's your line, and why?"),
    (r"inflation|interest rate|the fed|\brates?\b|recession|tariff|\brent\b|housing|mortgage|grocer|wages|salary|\btax", "Who does this actually hurt or help, and what would you do about it?"),
    (r"\blaws?\b|\bbans?\b|\bbanned\b|court|ruling|congress|\bbill\b|regulat|senate", "Good rule or overreach? Make the case like you're arguing with a friend."),
    (r"\bai\b|generative|machine learning", "Is this a smart use of AI or a line crossed? Defend your answer."),
    (r"delay|delayed|pushed back|postpone", "Good call to wait, or a red flag? What does this delay really tell you?"),
    (r"acquir|acquisition|buy(s|ing)? |merger|takeover", "Good for regular people, or just more power for a few big companies?"),
    (r"live service|servers|sunset|discontinu", "Do companies owe customers more than this? What would you do instead?"),
    (r"remake|remaster|reboot|sequel", "Is this what people want, or proof Hollywood and games are out of ideas?"),
    (r"\breview|metacritic|\bscore", "Do you trust that verdict? What are reviewers missing, if anything?"),
    (r"apple|google|amazon|\bmeta\b|tesla|microsoft|nintendo|playstation|xbox|\bsteam\b|netflix|tiktok", "Smart move or a mistake? Who wins and who loses here?"),
    (r"union|strike|crunch|workers|employees", "Whose side are you on here, and why?"),
]
DEFAULT = "What's your take? Good news or bad news, and why? Give it to me in one sentence, then make the case."

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "riff-topics/1.0 (+https://ownpaceliving.com)"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read()

def items(xml_bytes):
    root = ET.fromstring(xml_bytes)
    out = []
    for it in root.iter():
        tag = it.tag.split("}")[-1]
        if tag not in ("item", "entry"):
            continue
        title = link = date = ""
        for ch in it:
            t = ch.tag.split("}")[-1]
            if t == "title": title = (ch.text or "").strip()
            elif t == "link": link = (ch.get("href") or ch.text or "").strip() or link
            elif t in ("pubDate", "published", "updated") and not date: date = (ch.text or "").strip()
        if title: out.append((html.unescape(re.sub(r"<[^>]+>", "", title)), link, date))
    return out

def frame(title):
    low = title.lower()
    for pat, q in FRAMES:
        if re.search(pat, low): return q
    return DEFAULT

def main():
    topics, seen, ok = [], set(), 0
    by_cat = {}
    for source, url, cat in FEEDS:
        try:
            got = items(fetch(url)); ok += 1
        except Exception as e:
            print("skip", source, e); continue
        for title, link, date in got[:12]:
            key = re.sub(r"\W+", " ", title.lower()).strip()[:60]
            if key in seen or len(title) < 20: continue
            seen.add(key)
            q = frame(title)
            by_cat.setdefault(cat, []).append({"headline": title, "source": source, "category": cat, "link": link, "date": date,
                           "ask": q, "spoken": f"From {source}: {title}. {q}", "hot": q != DEFAULT})
    if not ok or not by_cat:
        print("no feeds worked; keeping old file"); return
    for lst in by_cat.values(): lst.sort(key=lambda t: not t["hot"])  # opinion-worthy first
    # interleave categories: news, money, tech, life, culture, games, news, ...
    while any(by_cat.values()):
        for cat in list(by_cat):
            if by_cat[cat]: topics.append(by_cat[cat].pop(0))
    data = {"updated": datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%MZ"), "topics": topics[:80]}
    with open(OUT, "w") as f: json.dump(data, f, indent=1, ensure_ascii=False)
    print("wrote", len(data["topics"]), "topics from", ok, "feeds")

if __name__ == "__main__":
    main()
