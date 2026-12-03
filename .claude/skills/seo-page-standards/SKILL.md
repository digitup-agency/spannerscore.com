---
name: seo-page-standards
description: Mandatory page rules for every SpannerScore page (owner requirements 2026-12-04). Use before changing templates, publishing pages or running QA.
---
# SEO page standards (owner rules — non-negotiable)

1. **Unique meta description on every page.** Owner: Editor/Copy agent. No two indexable pages may share a description; templated text must include page-specific data (counts, areas, services, price points). QA checks duplicates on every build.
2. **All external links `rel="nofollow noopener"`** (garage websites, maps, socials, any outbound link). Internal links stay followed.
3. **Verify every garage website before publishing it.** Data agent checks each URL (HTTP status, redirects to parked/for-sale/unrelated domain, SSL errors). Broken or unrelated → do not show the link (keep the listing only if it still passes the quality gate via phone). Re-check monthly.
4. **Use Google Maps, not OpenStreetMap,** for map links/embeds. Links via Google Maps URLs (`https://www.google.com/maps/search/?api=1&query=<lat>,<lng>`), embeds via the Maps Embed API (needs an API key from the owner). This is linking/embedding only — never copy Google Maps data or reviews into our database.
5. **Mobile "Take me there" button** (label "Portami qui" in owner's brief; on-site English: "Take me there") on every garage page, visible on mobile, opening Google Maps directions: `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>`.

## Lessons
- (add learnings here at the end of each session)
