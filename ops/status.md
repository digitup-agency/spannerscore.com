# Status — SpannerScore
_Updated 2026-12-04_

## Done
- Overture extraction live: ~4.9k UAE automotive businesses, 2.5k Dubai. Stage 1 = 437 indexable URLs (Dubai only).
- Expense sheet in Drive: SpannerScore - Spese
- Repo scaffold: static generator, Overture extraction workflow, DataForSEO keyword workflow, project rules (CLAUDE.md).

## Waiting on owner
- [x] Domain spannerscore.com registered at VHosting (23 EUR) — DNS to point to Cloudflare
- [ ] Cloudflare Pages: connect repo digitup-agency/spannerscore.com (build `node build.mjs`, output `dist`, env SITE_URL)
- [ ] DataForSEO account + secrets DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD

## Next (Claude)
1. Check Overture run output (data/overture_summary.json); tune include/exclude filters; QA 50 listings.
2. Run keyword job once secrets exist; map volumes to page templates; pick first 500 indexable URLs.
3. Price-guide pages (car AC regas, tyres, service) — first-party data via garage outreach.
4. Search Console + sitemap once domain live.
