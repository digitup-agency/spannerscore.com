// SpannerScore static site generator — no dependencies.
// Cloudflare Pages: build command `node build.mjs`, output directory `dist`.
import fs from "node:fs";
import path from "node:path";

const SITE = (process.env.SITE_URL || "https://spannerscore.com").replace(/\/$/, "");
const OUT = "dist";
// Pre-launch: everything noindex until SITE_LIVE=1 is set on Cloudflare Pages (owner request 2026-12-04)
const LIVE = process.env.SITE_LIVE === "1";
const TODAY = new Date().toISOString().slice(0, 10);
const garages = fs.existsSync("data/garages.json") ? JSON.parse(fs.readFileSync("data/garages.json", "utf8")) : [];

// ---------- taxonomy ----------
const SERVICES = [
  { slug: "car-repair", name: "Car repair garages", short: "car repair", re: /repair|mechanic|garage|auto_?service|car_?service|automotive$/i },
  { slug: "car-ac-repair", name: "Car AC repair", short: "car AC repair", re: /\bac\b|air_?con|a\/c/i },
  { slug: "tyres", name: "Tyre shops", short: "tyres", re: /tire|tyre|wheel|alignment/i },
  { slug: "body-shop", name: "Car body shops", short: "body shop", re: /body_?shop|collision|paint|dent/i },
  { slug: "car-wash", name: "Car wash", short: "car wash", re: /car_?wash|wash/i },
  { slug: "car-detailing", name: "Car detailing", short: "detailing", re: /detail|polish|ceramic|coating|ppf/i },
  { slug: "car-tinting", name: "Window tinting", short: "tinting", re: /tint/i },
  { slug: "auto-glass", name: "Auto glass & windscreens", short: "auto glass", re: /glass|windshield|windscreen/i },
  { slug: "oil-change", name: "Oil change", short: "oil change", re: /oil/i },
  { slug: "auto-electrician", name: "Auto electricians & batteries", short: "auto electrician", re: /electric|battery/i },
  { slug: "auto-parts", name: "Auto parts shops", short: "auto parts", re: /parts|spare/i },
];
const servicesOf = (g) => {
  const hay = [g.cat_text, ...(g.alt_categories || []), g.name].join(" ");
  const s = SERVICES.filter((x) => x.re.test(hay)).map((x) => x.slug);
  return s.length ? s : ["car-repair"];
};

// Stage 1: only Dubai is indexable (see CLAUDE.md stage gates)
const STAGE_CITIES = (process.env.STAGE_CITIES || "dubai").split(",");
const EMIRATES = { "دبي": "Dubai", "أبو ظبي": "Abu Dhabi", "ابوظبي": "Abu Dhabi", "الشارقة": "Sharjah", "إمارة عجمان": "Ajman", "عجمان": "Ajman", "رأس الخيمة": "Ras Al Khaimah", "الفجيرة": "Fujairah", "أم القيوين": "Umm Al Quwain" };
const slug = (s) => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const cityName = (g) => {
  const e = EMIRATES[(g.emirate || "").trim()] || (g.emirate || "").replace(/^(emirate of)\s+/i, "").replace(/\s+emirate$/i, "").replace("Ras al-Khaimah", "Ras Al Khaimah").replace("Umm al-Quwain", "Umm Al Quwain").trim();
  return /^[\x00-\x7F]+$/.test(e) && e ? e : "UAE";
};

for (const g of garages) {
  g.services = servicesOf(g);
  g.cityName = cityName(g);
  g.citySlug = slug(g.cityName);
  if (g.area && !/[a-z]/i.test(g.area)) g.area = null; // non-Latin area name: drop until we have English
  g.areaSlug = g.area ? slug(g.area) : null;
  g.indexable = Boolean(g.area && (g.phones?.length || g.websites?.length) && (g.confidence ?? 0) >= 0.6 && STAGE_CITIES.includes(g.citySlug));
}

// ---------- layout ----------
const CSS = `:root{--ink:#14181f;--muted:#5b6473;--line:#e3e6ea;--accent:#e85d04;--bg:#fafafa}
*{box-sizing:border-box}body{margin:0;font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--ink);background:var(--bg)}
a{color:inherit}header,footer{background:#fff;border-bottom:1px solid var(--line)}footer{border-top:1px solid var(--line);border-bottom:0;margin-top:48px}
.wrap{max-width:1040px;margin:0 auto;padding:0 20px}.bar{display:flex;gap:20px;align-items:center;height:60px}
.logo{font-weight:800;text-decoration:none;font-size:20px}.logo span{color:var(--accent)}nav a{color:var(--muted);text-decoration:none;margin-right:16px;font-size:15px}
h1{font-size:30px;line-height:1.2;margin:28px 0 8px}h2{font-size:21px;margin:32px 0 12px}.lead{color:var(--muted);margin:0 0 20px}
.crumbs{font-size:14px;color:var(--muted);margin-top:18px}.crumbs a{color:var(--muted)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
.card{background:#fff;border:1px solid var(--line);border-radius:10px;padding:14px 16px}.card h3{margin:0 0 4px;font-size:17px}.card p{margin:2px 0;color:var(--muted);font-size:14px}
.pill{display:inline-block;font-size:12px;border:1px solid var(--line);border-radius:99px;padding:2px 9px;margin:2px 4px 2px 0;color:var(--muted);text-decoration:none;background:#fff}
dl{display:grid;grid-template-columns:140px 1fr;gap:6px 16px;background:#fff;border:1px solid var(--line);border-radius:10px;padding:16px}dt{color:var(--muted)}dd{margin:0}
.note{font-size:14px;color:var(--muted);background:#fff;border-left:3px solid var(--accent);padding:10px 14px;margin:20px 0}
footer p{font-size:14px;color:var(--muted)}`;

function page({ url, title, desc, body, index = true, crumbs = [], jsonld = [] }) {
  const canon = SITE + url;
  const bc = crumbs.length
    ? {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c[0], item: SITE + c[1] })),
      }
    : null;
  const ld = [...jsonld, bc].filter(Boolean).map((j) => `<script type="application/ld+json">${JSON.stringify(j)}</script>`).join("");
  const crumbHtml = crumbs.length
    ? `<div class="crumbs">${crumbs.map((c, i) => (i < crumbs.length - 1 ? `<a href="${c[1]}">${esc(c[0])}</a>` : esc(c[0]))).join(" › ")}</div>`
    : "";
  return `<!doctype html><html lang="en-AE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="google-site-verification" content="T7P9BtFZC-WtzLg00yMenWgH9cVu4n0ETaJ80M61Lz0"><meta name="msvalidate.01" content="B87512540BACD551B6DC3ADD5D23F1D8">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${canon}">
<meta name="robots" content="${index && LIVE ? "index,follow" : "noindex,follow"}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${canon}"><meta property="og:site_name" content="SpannerScore">
<style>${CSS}</style>${ld}</head><body>
<header><div class="wrap bar"><a class="logo" href="/">Spanner<span>Score</span></a><nav><a href="/dubai/">Dubai</a><a href="/abu-dhabi/">Abu Dhabi</a><a href="/for-garages/">For garages</a></nav></div></header>
<main class="wrap">${crumbHtml}${body}</main>
<footer><div class="wrap"><p>SpannerScore — independent directory of garages and car services in the UAE. Listings are compiled from open map data and checked by our team; always call the garage to confirm prices and opening hours.</p>
<p><a href="/about/">About</a> · <a href="/how-we-list/">How we list garages</a> · <a href="/for-garages/">Claim or correct a listing</a> · <a href="/privacy/">Privacy</a> · <a href="/data-sources/">Data sources</a></p></div></footer></body></html>`;
}

const written = [];
function write(url, html, index) {
  const file = path.join(OUT, url, "index.html");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  if (index) written.push(url);
}

// Stage cap: keep only the most complete listings indexable (CLAUDE.md: 500 URLs per stage)
const CAP = Number(process.env.INDEX_CAP || 380);
const score = (g) => (g.phones?.length ? 2 : 0) + (g.websites?.length ? 2 : 0) + (g.address ? 1 : 0) + (g.confidence || 0) * 2;
garages.filter((g) => g.indexable).sort((a, b) => score(b) - score(a)).forEach((g, i) => { if (i >= CAP) g.indexable = false; });

const card = (g) => `<div class="card"><h3><a href="/garage/${g.slug}/">${esc(g.name)}</a></h3>
<p>${esc(g.area || g.cityName)}${g.category ? " · " + esc(String(g.category).replace(/_/g, " ")) : ""}</p>
${g.phones?.[0] ? `<p>☎ ${esc(g.phones[0])}</p>` : ""}</div>`;

const groupBy = (arr, fn) => arr.reduce((m, x) => ((m[fn(x)] ||= []).push(x), m), {});
const MIN_LIST = 3;

// ---------- build ----------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const byCity = groupBy(garages, (g) => g.citySlug);

// garage pages
for (const g of garages) {
  const svc = g.services.map((s) => SERVICES.find((x) => x.slug === s));
  const rows = [
    ["Area", g.area ? `<a href="/${g.citySlug}/${g.areaSlug}/">${esc(g.area)}</a>, ${esc(g.cityName)}` : esc(g.cityName)],
    ["Address", esc(g.address || "—")],
    ["Phone", g.phones?.length ? g.phones.map((p) => `<a href="tel:${esc(p)}">${esc(p)}</a>`).join(", ") : "—"],
    ["Website", g.websites?.length ? g.websites.map((w) => `<a href="${esc(w)}" rel="nofollow noopener" target="_blank">${esc(w.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))}</a>`).join("<br>") : "—"],
    ["Services", svc.map((s) => `<a class="pill" href="/${g.citySlug}/${g.areaSlug ? g.areaSlug + "/" : ""}${s.slug}/">${esc(s.short)}</a>`).join("")],
    ["Map", `<a href="https://www.openstreetmap.org/?mlat=${g.lat}&mlon=${g.lon}#map=17/${g.lat}/${g.lon}" rel="nofollow" target="_blank">View location</a>`],
  ];
  const nearby = (byCity[g.citySlug] || []).filter((x) => x !== g && x.areaSlug === g.areaSlug && x.indexable).slice(0, 6);
  const body = `<h1>${esc(g.name)}</h1><p class="lead">${esc(svc.map((s) => s.short).join(", "))} in ${esc(g.area ? g.area + ", " : "")}${esc(g.cityName)}</p>
<dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
<div class="note">No customer reviews yet. Been here? Reviews open soon. Owner of this garage? <a href="/for-garages/">Claim the listing</a> to add prices, hours and services.</div>
${nearby.length ? `<h2>Other garages in ${esc(g.area)}</h2><div class="grid">${nearby.map(card).join("")}</div>` : ""}
<p class="lead" style="font-size:13px">Listing data last refreshed ${TODAY}. Source: open map data.</p>`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "AutoRepair",
    name: g.name,
    url: `${SITE}/garage/${g.slug}/`,
    geo: { "@type": "GeoCoordinates", latitude: g.lat, longitude: g.lon },
    address: { "@type": "PostalAddress", streetAddress: g.address || undefined, addressLocality: g.area || g.cityName, addressRegion: g.cityName, addressCountry: "AE" },
    telephone: g.phones?.[0],
    sameAs: g.websites?.length ? g.websites : undefined,
  };
  write(
    `/garage/${g.slug}/`,
    page({
      url: `/garage/${g.slug}/`,
      title: `${g.name} – ${g.area ? g.area + ", " : ""}${g.cityName} | SpannerScore`,
      desc: `${g.name}: ${svc.map((s) => s.short).join(", ")} in ${g.area ? g.area + ", " : ""}${g.cityName}. Phone, location and services.`,
      body,
      index: g.indexable,
      crumbs: [["Home", "/"], [g.cityName, `/${g.citySlug}/`], ...(g.area ? [[g.area, `/${g.citySlug}/${g.areaSlug}/`]] : []), [g.name, `/garage/${g.slug}/`]],
      jsonld: [ld],
    }),
    g.indexable
  );
}

function listPage(url, h1, lead, list, crumbs, extra = "") {
  const shown = list.filter((g) => g.indexable).concat(list.filter((g) => !g.indexable)).slice(0, 60);
  const ld = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    numberOfItems: shown.length,
    itemListElement: shown.slice(0, 30).map((g, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/garage/${g.slug}/`, name: g.name })),
  };
  const index = list.filter((g) => g.indexable).length >= MIN_LIST;
  write(url, page({ url, title: `${h1} | SpannerScore`, desc: lead.slice(0, 155), body: `<h1>${esc(h1)}</h1><p class="lead">${esc(lead)}</p>${extra}<div class="grid">${shown.map(card).join("")}</div>`, index, crumbs, jsonld: [ld] }), index);
}

const cityLinks = [];
for (const [cSlug, list] of Object.entries(byCity)) {
  const city = list[0].cityName;
  const byArea = groupBy(list.filter((g) => g.areaSlug), (g) => g.areaSlug);
  const bySvc = groupBy(list.flatMap((g) => g.services.map((s) => [s, g])), (x) => x[0]);
  // city × service
  for (const [s, pairs] of Object.entries(bySvc)) {
    const svc = SERVICES.find((x) => x.slug === s);
    const l = pairs.map((p) => p[1]);
    if (l.length < MIN_LIST) continue;
    listPage(`/${cSlug}/${s}/`, `${svc.name} in ${city}`, `${l.length} ${svc.short} businesses in ${city}, with phone numbers, locations and areas. Updated ${TODAY}.`, l, [["Home", "/"], [city, `/${cSlug}/`], [svc.name, `/${cSlug}/${s}/`]]);
  }
  // area hubs + area × service
  const areaCards = [];
  for (const [aSlug, al] of Object.entries(byArea).sort((a, b) => b[1].length - a[1].length)) {
    const area = al[0].area;
    if (al.length < MIN_LIST) continue;
    const svcIn = groupBy(al.flatMap((g) => g.services.map((s) => [s, g])), (x) => x[0]);
    const pills = Object.entries(svcIn)
      .filter(([, p]) => p.length >= MIN_LIST)
      .map(([s, p]) => `<a class="pill" href="/${cSlug}/${aSlug}/${s}/">${esc(SERVICES.find((x) => x.slug === s).short)} (${p.length})</a>`)
      .join("");
    listPage(`/${cSlug}/${aSlug}/`, `Garages & car services in ${area}, ${city}`, `${al.length} garages and car service businesses in ${area}, ${city}: repair, AC, tyres, body work and more.`, al, [["Home", "/"], [city, `/${cSlug}/`], [area, `/${cSlug}/${aSlug}/`]], pills ? `<p>${pills}</p>` : "");
    for (const [s, p] of Object.entries(svcIn)) {
      if (p.length < MIN_LIST) continue;
      const svc = SERVICES.find((x) => x.slug === s);
      listPage(`/${cSlug}/${aSlug}/${s}/`, `${svc.name} in ${area}, ${city}`, `${p.length} ${svc.short} businesses in ${area}, ${city}. Compare locations and contact details.`, p.map((x) => x[1]), [["Home", "/"], [city, `/${cSlug}/`], [area, `/${cSlug}/${aSlug}/`], [svc.name, `/${cSlug}/${aSlug}/${s}/`]]);
    }
    areaCards.push(`<a class="pill" href="/${cSlug}/${aSlug}/">${esc(area)} (${al.length})</a>`);
  }
  const svcPills = Object.entries(bySvc)
    .filter(([, p]) => p.length >= MIN_LIST)
    .map(([s, p]) => `<a class="pill" href="/${cSlug}/${s}/">${esc(SERVICES.find((x) => x.slug === s).name)} (${p.length})</a>`)
    .join("");
  listPage(`/${cSlug}/`, `Garages & car services in ${city}`, `${list.length} garages, tyre shops, car AC specialists, body shops and car washes in ${city}, organised by area.`, list, [["Home", "/"], [city, `/${cSlug}/`]], `<h2>By service</h2><p>${svcPills}</p><h2>By area</h2><p>${areaCards.join("")}</p><h2>Listings</h2>`);
  cityLinks.push([cSlug, city, list.length]);
}

// static pages
const statics = {
  "/about/": ["About SpannerScore", "SpannerScore is an independent directory that helps UAE drivers find garages, tyre shops, car AC specialists and body shops near them. We are not owned by any garage, dealer or insurer."],
  "/how-we-list/": ["How we list garages", "Listings start from open map data (Overture Maps). We only publish a listing as a full page when it has a confirmed area and at least one way to contact the business. We do not copy reviews from other platforms and we never sell higher ratings. Order on list pages reflects data completeness, not payment; any sponsored placement will always be labelled."],
  "/for-garages/": ["For garages: claim or correct your listing", "Own or manage a garage in the UAE? Email listings@spannerscore.com with your business name and a way to verify you are the owner. You can correct details, add services, prices and opening hours, or ask us to remove a listing."],
  "/privacy/": ["Privacy", "We use privacy-friendly analytics and, once enabled, advertising cookies from Google. We do not sell personal data. Contact privacy@spannerscore.com for any request."],
  "/data-sources/": ["Data sources", "Business locations and categories: Overture Maps Foundation, released under CDLA-Permissive-2.0, Apache-2.0 (Foursquare-derived records) and CC0 licences. Administrative areas: Overture Maps divisions. Map links: OpenStreetMap."],
};
for (const [url, [h, t]] of Object.entries(statics)) write(url, page({ url, title: `${h} | SpannerScore`, desc: t.slice(0, 155), body: `<h1>${esc(h)}</h1><p>${esc(t)}</p>`, crumbs: [["Home", "/"], [h, url]] }), true);

// home
cityLinks.sort((a, b) => b[2] - a[2]);
write(
  "/",
  page({
    url: "/",
    title: "SpannerScore – Find garages & car services in the UAE",
    desc: "Find garages, car AC repair, tyre shops, body shops and car washes across Dubai, Abu Dhabi and Sharjah, by area.",
    body: `<h1>Find a garage near you in the UAE</h1><p class="lead">${garages.length.toLocaleString("en")} garages and car service businesses, organised by emirate, area and service.</p>
<h2>Browse by emirate</h2><p>${cityLinks.map(([s, c, n]) => `<a class="pill" href="/${s}/">${esc(c)} (${n})</a>`).join("")}</p>
<h2>Popular services</h2><p>${SERVICES.map((s) => `<a class="pill" href="/dubai/${s.slug}/">${esc(s.name)} in Dubai</a>`).join("")}</p>`,
    jsonld: [{ "@context": "https://schema.org", "@type": "WebSite", name: "SpannerScore", url: SITE }],
  }),
  true
);

fs.writeFileSync(path.join(OUT, "404.html"), page({ url: "/404/", title: "Not found | SpannerScore", desc: "Page not found", body: `<h1>Page not found</h1><p><a href="/">Back to home</a></p>`, index: false }));
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
fs.writeFileSync(
  path.join(OUT, "_headers"),
  `https://:project.pages.dev/*\n  X-Robots-Tag: noindex\nhttps://:version.:project.pages.dev/*\n  X-Robots-Tag: noindex\n${LIVE ? "" : "/*\n  X-Robots-Tag: noindex\n"}`
);
if (LIVE) fs.writeFileSync(
  path.join(OUT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${written.map((u) => `<url><loc>${SITE}${u}</loc><lastmod>${TODAY}</lastmod></url>`).join("")}</urlset>`
);
fs.writeFileSync(
  path.join(OUT, "llms.txt"),
  `# SpannerScore\n> Independent directory of garages and car services in the UAE (Dubai, Abu Dhabi, Sharjah and more), organised by emirate, area and service.\n\n## Key pages\n${cityLinks.map(([s, c]) => `- [Garages in ${c}](${SITE}/${s}/)`).join("\n")}\n- [How we list garages](${SITE}/how-we-list/)\n- [Data sources](${SITE}/data-sources/)\n`
);
console.log(`LIVE=${LIVE} built ${garages.length} garages, ${written.length} indexable URLs`);
