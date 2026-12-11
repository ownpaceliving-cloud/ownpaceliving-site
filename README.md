# Own Pace Living website

Plain HTML/CSS/JS. No build step. Open `index.html` in a browser to preview.

## Pages
- `index.html` home, `reacher.html` grabber 2-pack (waitlist until a supplier is set), `medical-alert-quiz.html` 5-question quiz with email capture
- `about.html`, `help.html` (returns + shipping), `privacy.html`, `disclosure.html`, `thanks.html`

## Settings to fill in (`assets/config.js`)
- `formEndpoint`: free form at formspree.io; paste its URL so email signups are collected.
- `affiliateLinks`: paste each program's link once approved (Alert1 on Awin etc.).

## Before ads
- Paste the Meta Pixel base code where `<!-- META PIXEL -->` sits in each page's `<head>`. Events already wired: `Lead` (reacher waitlist), custom `QuizStart`, `QuizComplete`, `QuizSignup`, `AffiliateClick`. Quiz answers are never sent to Meta.
- Edit the About story and delivery window (look for `EDIT:` comments).
- Add real photos in `assets/` (see comments in index.html and reacher.html).

## Domain (Squarespace) → hosting
Point ownpaceliving.com's DNS at the host (Cloudflare Pages / Netlify / GitHub Pages) using the records the host gives you.

## Buying guides (blog)
- `guides/` holds money-first buying guides. Each has a quick answer box, FAQ and Article schema for Google and AI answers. `sitemap.xml`, `robots.txt` and `llms.txt` list them.
- Amazon buttons are search links. Paste your Amazon Associates tracking ID into `amazonTag` in `assets/config.js` and every button starts earning.
- After approval, submit `https://ownpaceliving.com/sitemap.xml` in Google Search Console and Bing Webmaster Tools.
- Guides live as JSON in `content/guides/`. Make new ones with the pipeline in `.claude/skills/write-guide/SKILL.md`: brief, sourced research, draft, `tools/qa_guides.py`, independent fact-check, Cat's read-aloud, then `tools/build_guides.py`. The latest QA report is `content/qa-report.md`.

## Products
- `shop.html` lists everything. `photo-blanket.html` is the custom photo blanket (waitlist until a print partner and checkout are set). Prices: $89 / $109, family packs 3 for $229, 5 for $339, with a 10% first-order discount built in. Confirm print + shipping cost keeps at least 50% margin after the 10% code before launch. Pricing rules: /mnt/project-files/playbook/pricing-and-signups.md (project files).
- `cats.html` is a short link for The Daily Cats HQ YouTube channel; it forwards to the cat supplies guide.
- `send-a-smile.html` is the free photo card maker (email unlocks sending; photos stay on the device). `assets/signup.js` is the site-wide "10% off your first order" slide-in; it only appears once `formEndpoint` is set, and someone has to email the code (set one up in the store's checkout first).
