"""Keyword volumes for UAE (location 2784, English) via DataForSEO Google Ads search volume.
# trigger: initial UAE keyword run 2026-12-04

Seeds = services x (emirates + top areas from data/garages.json). Output data/keywords.json.
Needs secrets DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD. Exits quietly if missing.
"""
import os, json, base64, urllib.request, urllib.error, pathlib, itertools

login, pwd = os.getenv("DATAFORSEO_LOGIN"), os.getenv("DATAFORSEO_PASSWORD")
if not login or not pwd:
    print("DataForSEO secrets not set - skipping")
    raise SystemExit(0)

SERVICES = [
    "car repair", "garage", "car service", "auto repair", "car ac repair", "car ac gas refill",
    "tyre shop", "tyres", "wheel alignment", "car battery replacement", "oil change",
    "car body shop", "car denting painting", "car wash", "car detailing", "ceramic coating",
    "ppf", "car tinting", "window tinting", "windshield replacement", "brake repair",
    "gearbox repair", "car electrician", "car polish", "car service center",
]
PLACES = ["dubai", "abu dhabi", "sharjah", "ajman", "al ain", "ras al khaimah"]
try:
    g = json.loads(pathlib.Path("data/garages.json").read_text())
    counts = {}
    for r in g:
        if r.get("area") and (r.get("emirate") or "").lower().startswith("dubai"):
            counts[r["area"].lower()] = counts.get(r["area"].lower(), 0) + 1
    PLACES += [a for a, _ in sorted(counts.items(), key=lambda kv: -kv[1])[:25]]
except Exception:
    PLACES += ["al quoz", "al qusais", "deira", "jlt", "business bay", "al barsha", "jvc", "ras al khor"]

kws = sorted({f"{s} {p}" for s, p in itertools.product(SERVICES, PLACES)} | {f"{s} near me" for s in SERVICES})
print(len(kws), "keywords")

auth = base64.b64encode(f"{login}:{pwd}".encode()).decode()
results = []
for i in range(0, len(kws), 1000):
    body = json.dumps([{"keywords": kws[i:i + 1000], "location_code": 2784, "language_code": "en"}]).encode()
    req = urllib.request.Request(
        "https://api.dataforseo.com/v3/keywords_data/google_ads/search_volume/live",
        data=body, headers={"Authorization": f"Basic {auth}", "Content-Type": "application/json", "User-Agent": "spannerscore-research/1.0"},
    )
    try:
        resp = json.loads(urllib.request.urlopen(req, timeout=120).read())
    except urllib.error.HTTPError as e:
        print("HTTP", e.code, e.read()[:1000])
        raise
    for t in resp.get("tasks", []):
        print("task", t.get("status_code"), t.get("status_message"), "cost", t.get("cost"))
        for r in t.get("result") or []:
            results.append({k: r.get(k) for k in ("keyword", "search_volume", "cpc", "competition", "competition_index")})

results.sort(key=lambda r: -(r["search_volume"] or 0))
pathlib.Path("data/keywords.json").write_text(json.dumps(results, indent=0))
print("top:", results[:20])
