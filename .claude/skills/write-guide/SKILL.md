---
name: write-guide
description: Write, fact-check and publish an Own Pace Living buying guide (or a Boomer Marketing article) through the sourced, human-voice QA pipeline.
---

# Write a buying guide

Every guide goes through the same 7 steps. A guide is published only when the automated QA passes **and** the two review passes are done. Nothing is published straight from a draft.

Files:
- `content/guides/<slug>.json` holds the guide (one file per guide). Copy an existing one as the template.
- `tools/qa_guides.py` runs the automated checks. `tools/build_guides.py` turns published guides into HTML, the sitemap and `llms.txt`.

## 1. Brief (money first)
Write 5 lines before any drafting:
- **Search question** the guide answers, in the reader's words ("best reacher for seniors", "medical alert without landline").
- **Reader**: an older adult or their adult child.
- **How it earns**: our own product, the medical alert quiz, or Amazon (needs `amazonTag` in `assets/config.js`). No earning path, no guide.
- **3 to 5 picks**, each a product type, not a made-up brand or model.
- **Season or trigger** if any (holidays, winter, post-surgery).

## 2. Research: open every source
- Use primary or trusted sources: CDC, NIH/NIA, Medicare.gov, CMS, NCOA, FDA, ADA, peer-reviewed studies, the manufacturer's own spec page.
- Open the page itself. A search snippet is not a source.
- For each fact, copy **one exact sentence** from the page into the guide's `sources` list as `quote`, with `url`, `title`, `publisher`, and `verified: {date, method}`.
- If you can't find a source for a claim, cut the claim or turn it into advice the reader can check ("measure from your hand to the floor").

## 3. Draft in the house voice
- Write like a helpful neighbor who knows the products, not a brand. Short sentences, mixed with a few longer ones. Contractions are fine.
- Grade 8 reading level or lower. No sentence over 30 words.
- Quick answer: 35 to 80 words that answer the search question outright. This is what Google and AI assistants quote.
- Mark every fact with `[[source-id]]` right after it.
- Never claim we tested, tried or used a product. Never invent reviews, ratings, prices, statistics, expert quotes or brand names. Say "what to look for", not "the best one we tried".
- No "doctor recommended", "clinically proven", "#1", "guaranteed" or similar.
- Talk about independence and daily life, not age or illness.

## 4. Automated QA
Run `python3 tools/qa_guides.py <slug>`. It fails the guide on:
- a factual-sounding sentence (numbers, %, Medicare, "most people", "recommends", research) with no `[[source]]`
- a citation with no matching source, or a source missing its URL, quote or verification date, or verified more than 180 days ago
- a saved quote that is no longer on the live page (when the page can be fetched)
- made-up-claim phrases ("we tested", "customers love", "clinically proven"...)
- AI-sounding phrases ("delve", "seamless", "in today's world", em dashes...)
- sentences over 30 words, reading grade over 9, a quick answer outside 35 to 80 words, fewer than 3 FAQs

Fix every FAIL. Read every WARN and fix it unless there's a reason not to. Re-run until it passes.

## 5. Independent fact-check (a second pass, not the writer)
Use a fresh agent or a different person who did not write the draft. For each `[[source]]`:
1. Open the URL.
2. Confirm the quote is on the page word for word.
3. Confirm the guide's sentence says what the quote says, no stronger. "Some plans may cover" must not become "plans cover".
4. Confirm the source is the right kind for the claim (a government page for Medicare rules, not a seller's blog).
Also read the whole guide once for any claim the script missed (it only catches common patterns). Record the result in the source's `verified` field with today's date.

## 6. Human voice pass (owner)
Read the guide out loud. Anything you wouldn't say to a friend's mom over coffee, rewrite. Check that every product link goes where it says.

## 7. Publish
- `python3 tools/qa_guides.py --publish <slug>` (marks it published only if it passes)
- `python3 tools/build_guides.py`
- Open the page in a browser, check it on a phone width, then commit and open a PR.
- After it's live: submit the sitemap in Google Search Console once, and add the guide to the next Facebook post.

## Re-checks
Every 90 days, re-run step 4 on all guides and step 5 on any source the script couldn't fetch. Update `updated` when content changes.
