"""Extract UAE automotive businesses from Overture Maps (open data, CDLA-Permissive-2.0 / Apache-2.0 / CC0).

Runs in GitHub Actions. Output:
  data/garages.json        – normalised automotive places with emirate/area
  data/overture_summary.json – counts for the weekly report
No Google data, no review scraping.
"""
import json, re, subprocess, sys, hashlib, datetime, pathlib
import duckdb

OUT = pathlib.Path("data")
OUT.mkdir(exist_ok=True)
BUCKET = "s3://overturemaps-us-west-2/release/"

# UAE bounding box
XMIN, XMAX, YMIN, YMAX = 51.4, 56.5, 22.5, 26.3

INCLUDE = re.compile(
    r"auto(motive)?[_ ]?(repair|service|body|glass|electric|detail|parts|care|shop|garage|wash)|car[_ ]?(repair|service|wash|care|detail)|"
    r"body[_ ]?shop|tire|tyre|oil[_ ]?change|mechanic|garage|window[_ ]?tint|car[_ ]?ac|smog|vehicle[_ ]?(repair|inspection|service)|"
    r"automotive|motorcycle[_ ]?repair|auto[_ ]?glass|transmission|brake|muffler|wheel[_ ]?alignment",
    re.I,
)
OK_BASIC = {"automotive_service", "vehicle_service", "vehicle_parts_store", "automotive_repair", "car_wash"}
NAME_EXCLUDE = re.compile(r"boat|marine|ship|yacht|rent[ -]?a[ -]?car|car rental|rental|leasing|showroom|used cars|motors trading|real estate|cargo|shipping|freight", re.I)
EXCLUDE = re.compile(
    r"boat|marine|parking|rental|rent[_ ]a|car[_ ]?dealer|dealership|used[_ ]?car|gas[_ ]?station|fuel|petrol|driving[_ ]?school|taxi|limo|"
    r"car[_ ]?sharing|charging[_ ]?station|ev[_ ]?charg|insurance|bank|hotel|restaurant|cafe",
    re.I,
)


def latest_release():
    out = subprocess.check_output(["aws", "s3", "ls", "--no-sign-request", BUCKET]).decode()
    rels = sorted(re.findall(r"(\d{4}-\d{2}-\d{2}\.\d+)/", out))
    if not rels:
        sys.exit("no Overture release found")
    return rels[-1]


def slugify(s):
    s = re.sub(r"[^a-z0-9]+", "-", (s or "").lower()).strip("-")
    return s[:70] or "garage"


def main():
    rel = latest_release()
    print("Overture release", rel)
    con = duckdb.connect()
    for ext in ("httpfs", "spatial"):
        con.execute(f"INSTALL {ext}; LOAD {ext};")
    con.execute("SET s3_region='us-west-2';")

    places = f"{BUCKET}{rel}/theme=places/type=place/*"
    con.execute(f"""
        CREATE TABLE p AS
        SELECT * EXCLUDE (geometry), bbox.xmin AS lon, bbox.ymin AS lat
        FROM read_parquet('{places}', hive_partitioning=1)
        WHERE bbox.xmin > {XMIN} AND bbox.xmax < {XMAX} AND bbox.ymin > {YMIN} AND bbox.ymax < {YMAX}
    """)
    total = con.execute("SELECT count(*) FROM p").fetchone()[0]
    print("UAE places in bbox:", total)

    rows = con.execute("SELECT id, lon, lat, to_json(p) FROM p").fetchall()
    keep = []
    for pid, lon, lat, j in rows:
        d = json.loads(j)
        cat_txt = json.dumps({k: d.get(k) for k in ("categories", "basic_category", "taxonomy") if k in d})
        name = ((d.get("names") or {}).get("primary") or "").strip()
        hay = cat_txt + " " + name
        basic = (d.get("basic_category") or "").lower()
        if not name or EXCLUDE.search(cat_txt) or NAME_EXCLUDE.search(name):
            continue
        if basic:
            if basic not in OK_BASIC:
                continue
        elif not INCLUDE.search(hay):
            continue
        # country guard (bbox also covers bits of Oman / Saudi / Qatar)
        addrs = d.get("addresses") or []
        countries = {(a or {}).get("country") for a in addrs if a}
        if countries and "AE" not in countries:
            continue
        keep.append((pid, lon, lat, d, name))
    print("automotive candidates:", len(keep))

    # Admin areas (emirate / city / neighbourhood) via Overture divisions
    divs = f"{BUCKET}{rel}/theme=divisions/type=division_area/*"
    con.execute(f"""
        CREATE TABLE d AS
        SELECT coalesce(map_extract(names.common,'en')[1], names.primary) AS name, names.primary AS name_local, subtype, geometry
        FROM read_parquet('{divs}', hive_partitioning=1)
        WHERE country = 'AE' AND subtype IN ('region','county','locality','macrohood','neighborhood','microhood')
    """)
    gtype = con.execute("SELECT typeof(geometry) FROM d LIMIT 1").fetchone()[0]
    geom = "geometry" if gtype.upper().startswith("GEOMETRY") else "ST_GeomFromWKB(geometry)"
    con.execute("CREATE TABLE g (id VARCHAR, lon DOUBLE, lat DOUBLE)")
    con.executemany("INSERT INTO g VALUES (?,?,?)", [(k[0], k[1], k[2]) for k in keep])
    hits = con.execute(f"""
        SELECT g.id, d.subtype, d.name FROM g JOIN d ON ST_Contains({geom}, ST_Point(g.lon, g.lat))
    """).fetchall()
    admin = {}
    for gid, sub, nm in hits:
        admin.setdefault(gid, {})[sub] = nm

    out, seen = [], {}
    for pid, lon, lat, d, name in keep:
        a = admin.get(pid, {})
        area = a.get("microhood") or a.get("neighborhood") or a.get("macrohood")
        city = a.get("locality") or a.get("county") or a.get("region")
        emirate = a.get("region")
        cats = d.get("categories") or {}
        cat_txt = json.dumps({k: d.get(k) for k in ("categories", "basic_category", "taxonomy") if k in d})
        base = slugify(name) + ("-" + slugify(area) if area else "")
        if base in seen:
            base += "-" + hashlib.md5(pid.encode()).hexdigest()[:5]
        seen[base] = 1
        out.append({
            "id": pid,
            "slug": base,
            "name": name,
            "lat": round(lat, 6),
            "lon": round(lon, 6),
            "emirate": emirate,
            "city": city,
            "area": area,
            "category": cats.get("primary") or d.get("basic_category"),
            "cat_text": " ".join(re.findall(r"[a-z_]{3,}", cat_txt.lower()))[:400],
            "alt_categories": cats.get("alternate") or [],
            "websites": d.get("websites") or [],
            "phones": d.get("phones") or [],
            "socials": d.get("socials") or [],
            "address": ((d.get("addresses") or [{}])[0] or {}).get("freeform"),
            "brand": ((d.get("brand") or {}).get("names") or {}).get("primary"),
            "confidence": round(d.get("confidence") or 0, 3),
            "sources": sorted({(s or {}).get("dataset") for s in (d.get("sources") or []) if s} - {None}),
        })

    out.sort(key=lambda x: (x["emirate"] or "", x["area"] or "", -x["confidence"]))
    (OUT / "garages.json").write_text(json.dumps(out, ensure_ascii=False, indent=0))

    def count(key):
        c = {}
        for r in out:
            c[r[key] or "(unknown)"] = c.get(r[key] or "(unknown)", 0) + 1
        return dict(sorted(c.items(), key=lambda kv: -kv[1]))

    summary = {
        "generated": datetime.datetime.utcnow().isoformat() + "Z",
        "overture_release": rel,
        "uae_places_in_bbox": total,
        "automotive": len(out),
        "with_phone": sum(1 for r in out if r["phones"]),
        "with_website": sum(1 for r in out if r["websites"]),
        "with_area": sum(1 for r in out if r["area"]),
        "by_emirate": count("emirate"),
        "by_category": dict(list(count("category").items())[:40]),
        "top_areas": dict(list(count("area").items())[:60]),
    }
    (OUT / "overture_summary.json").write_text(json.dumps(summary, indent=1))
    print(json.dumps(summary, indent=1)[:3000])


if __name__ == "__main__":
    main()
