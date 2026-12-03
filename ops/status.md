# Status — SpannerScore
_Updated 2026-12-04_

## Done
- Overture extraction live: ~4.9k UAE automotive businesses, 2.5k Dubai. Stage 1 = 437 indexable URLs (Dubai only).
- Expense sheet in Drive: SpannerScore - Spese
- Repo scaffold: static generator, Overture extraction workflow, DataForSEO keyword workflow, project rules (CLAUDE.md).

- Domain: www→apex 301 redirect rule, Always Use HTTPS on, all 4 variants resolve to https://spannerscore.com
- GSC meta verification tag deployed (owner to click Verify)
- Keyword sheet in Drive: SpannerScore - Ricerca parole chiave UAE
- Insight: 'near me' + '[service] dubai' carry the volume; area x service queries ~0 volume -> keep area pages for long tail/AI, prioritise city x service pages

## Waiting on owner
- [x] Domain spannerscore.com registered at VHosting (23 EUR) — DNS to point to Cloudflare
- [x] Cloudflare Pages project "spannerscore" live (spannerscore.pages.dev), custom domain spannerscore.com initializing
- [x] DataForSEO secrets set; first run OK (800 kw, cost $0.09)

## Next (Claude)
0. Implement owner SEO rules (.claude/skills/seo-page-standards): unique descriptions (Editor), nofollow all outbound, website check job, Google Maps links + 'Take me there' mobile button. Ask owner for Maps Embed API key only if embeds are wanted.
1. Check Overture run output (data/overture_summary.json); tune include/exclude filters; QA 50 listings.
2. Run keyword job once secrets exist; map volumes to page templates; pick first 500 indexable URLs.
3. Price-guide pages (car AC regas, tyres, service) — first-party data via garage outreach.
4. Search Console + sitemap once domain live.
