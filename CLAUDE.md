# SpannerScore — project rules for Claude sessions

Directory of garages & car services in the UAE (start: Dubai). Owner: Digitup (d.venturini@digitup.agency). The owner does not review work: Claude runs the project and reports in chat + Drive.

## Stack
- Static generator `build.mjs` (no deps) → `dist/`. Cloudflare Pages: build `node build.mjs`, output `dist`, env `SITE_URL=https://spannerscore.com`.
- Data jobs run in GitHub Actions (the Claude sandbox cannot reach external APIs):
  - `overture.yml` → `data/garages.json`, `data/overture_summary.json`
  - `keywords.yml` → `data/keywords.json` (needs secrets DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD)
- Reports go to Google Drive folder `1CwEpVeTCcEb3JhfLAFlXos36Xq-9qQ5x`.

## Hard rules
- PRE-LAUNCH: all pages noindex (meta + X-Robots-Tag) and no sitemap until owner confirms go-live; then set Pages env SITE_LIVE=1. pages.dev is always noindex.
- Never scrape or copy Google Maps / Google reviews or any platform's reviews. Open data, official registries, business websites, own users only.
- No fake reviews, no fake "verified" claims, no aggregateRating schema until we hold real first-party reviews.
- No health/medical verticals (UAE health-ad licensing).
- Quality gate: garage page indexable only with area + phone/website + confidence ≥ 0.6; list pages only with ≥ 3 indexable garages. Scale in stages (500 → 2k → 5k indexable URLs) only if ≥ 60% of submitted URLs get indexed.
- Paid placement, when added, must be labelled.
- UAE defamation law is strict: reviews (when opened) are pre-moderated, owners get right of reply.

## Agent roles (one session = one "meeting")
Founder (priorities, stage gates) · Market researcher · Data engineer · SEO · Log analyst · QA (50 random pages/session: wrong area, duplicates, closed businesses) · Editor (price guides) · Outreach.
Each session: read `ops/status.md`, do the top items, update `ops/status.md`, post a 5-line summary to the owner.
