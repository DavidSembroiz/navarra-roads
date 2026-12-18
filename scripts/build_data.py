"""Build data/navarra.js for the web app.

Sources:
  - Official PDF: Catálogo de Carreteras de Navarra + Inventario de Travesías 2023 (BON 27/03/2023)
  - IDENA WFS (Gobierno de Navarra, CC BY 4.0): road axes, PK posts, population entities,
    traffic counts (IMD) and the Navarra boundary.

Usage:  python scripts/build_data.py [path/to/catalogo.pdf]
Needs `pdftotext` (poppler) on PATH. IDENA downloads are cached in .cache/.
"""
import json, math, re, subprocess, sys, unicodedata, urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache"
PDF = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "sources" / "catalogo-carreteras-navarra-2023.pdf"
WFS = "https://idena.navarra.es/ogc/wfs?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326"

# Roads with 1-3 digit numbers: A-1, AP-15, AP-15-R, NA-121, N-121-A ...
REF_RE = re.compile(r"(?<![A-Z])(?:AP|A|PA|NA|N)-\d{1,3}(?!\d)(?:-[A-Z])?")
CLASSES = {  # PDF section header -> class key
    "AUTOPISTAS": "AP", "AUTOVÍAS": "A", "VÍAS DESDOBLADAS": "VD",
    "CARRETERAS DE ALTAS PRESTACIONES": "CAP", "CARRETERAS DE INTERÉS GENERAL": "IG",
    "CARRETERAS DE INTERÉS DE LA COMUNIDAD FORAL": "ICF", "CARRETERAS LOCALES": "L",
}
NUM = r"(\d+,\d+)"


def num(s):
    return float(s.replace(".", "").replace(",", "."))


def norm(s):
    s = unicodedata.normalize("NFD", s.upper())
    return re.sub(r"\s+", " ", "".join(c for c in s if unicodedata.category(c) != "Mn")).strip()


def fetch(layer):
    path = CACHE / f"{layer}.json"
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))["features"]
    feats, start = {}, 0
    while True:
        url = f"{WFS}&typeNames=IDENA:{layer}&count=1000&startIndex={start}"
        with urllib.request.urlopen(url, timeout=300) as r:
            page = json.load(r)
        for f in page["features"]:
            feats[f["id"]] = f
        start += 1000
        if start >= page["totalFeatures"]:
            break
    assert len(feats) == page["totalFeatures"], f"{layer}: paging lost features"
    CACHE.mkdir(exist_ok=True)
    path.write_text(json.dumps({"features": list(feats.values())}), encoding="utf-8")
    return list(feats.values())


# ---------- PDF ----------
def parse_pdf():
    text = subprocess.run(["pdftotext", "-raw", "-enc", "UTF-8", str(PDF), "-"],
                          capture_output=True, check=True).stdout.decode("utf-8")
    lines = [l.strip() for l in text.splitlines()]
    cat_re = re.compile(rf"^(AP|A|PA|NA|N) (\S+)(?: (\d))? (.+?) {NUM} {NUM} {NUM} (.+?) {NUM} {NUM} {NUM} (.+) {NUM}$")
    trav_re = re.compile(rf"^(?:\d+ )?(.+) ((?:AP|A|PA|NA|N)-[\dA-Z-]+) (APR|IG|ICF|L) {NUM} {NUM} {NUM}$")
    tramos, travesias, totals, sums = [], [], {}, defaultdict(float)
    cls, in_trav = None, False
    for l in lines:
        if l.startswith("INVENTARIO DE TRAVESÍAS DE NAVARRA 2023"):
            in_trav = True
        if l in CLASSES:
            cls = CLASSES[l]
        elif m := re.match(r"^TOTAL (.+) ([\d.]+,\d+)$", l):
            totals[m[1]] = num(m[2])
        elif not in_trav and (m := cat_re.match(l)):
            t = dict(ref=f"{m[1]}-{m[2]}", tramo=int(m[3] or 0), name=m[4], pkIni=num(m[5]), origen=m[8],
                     pkFin=num(m[9]), final=m[12], km=num(m[13]), cls=cls)
            tramos.append(t)
            sums[cls] += t["km"]
        elif in_trav and (m := trav_re.match(l)):
            travesias.append(dict(text=m[1], ref=m[2], red=m[3], pkIni=num(m[4]), pkFin=num(m[5]), km=num(m[6])))
    # Self-check: parsed rows must add up to the PDF's own totals.
    for name, key in CLASSES.items():
        assert abs(sums[key] - totals[name]) < 0.02, (name, sums[key], totals[name])
    assert abs(sum(t["km"] for t in travesias) - 217.57) < 0.02, sum(t["km"] for t in travesias)
    return tramos, travesias


# ---------- geometry helpers ----------
def simplify(pts, tol):
    """Douglas-Peucker on [lon,lat] points, tol in degrees."""
    if len(pts) < 3:
        return pts
    if pts[0] == pts[-1]:  # closed ring: baseline has zero length, so simplify the two halves
        mid = len(pts) // 2
        return simplify(pts[:mid + 1], tol) + simplify(pts[mid:], tol)[1:]
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        dx, dy = x2 - x1, y2 - y1
        L = math.hypot(dx, dy) or 1e-12
        best, idx = 0, None
        for i in range(a + 1, b):
            d = abs(dy * (pts[i][0] - x1) - dx * (pts[i][1] - y1)) / L
            if d > best:
                best, idx = d, i
        if idx is not None and best > tol:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [p for p, k in zip(pts, keep) if k]


def chain(lines):
    """Join line pieces that share endpoints, so simplification works on long runs."""
    key = lambda p: (round(p[0], 6), round(p[1], 6))
    lines = [list(l) for l in lines if len(l) > 1]
    ends = defaultdict(list)
    for i, l in enumerate(lines):
        ends[key(l[0])].append(i)
        ends[key(l[-1])].append(i)
    used, out = set(), []
    for i in range(len(lines)):
        if i in used:
            continue
        used.add(i)
        cur = lines[i]
        for forward in (True, False):
            while True:
                k = key(cur[-1] if forward else cur[0])
                nxt = next((j for j in ends[k] if j not in used and len(ends[k]) == 2), None)
                if nxt is None:
                    break
                used.add(nxt)
                l = lines[nxt]
                if forward:
                    cur = cur + (l[1:] if key(l[0]) == k else l[::-1][1:])
                else:
                    cur = (l[:-1] if key(l[-1]) == k else l[::-1][:-1]) + cur
        out.append(cur)
    return out


def dist_km(a, b):
    kx = 111.32 * math.cos(math.radians(42.7))
    return math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * 110.57)


def seg_dist_km(p, a, b):
    """Distance from p to segment a-b (all [lon,lat]) in km, and the closest point."""
    kx, ky = 111.32 * math.cos(math.radians(42.7)), 110.57
    ax, ay, bx, by, px, py = a[0] * kx, a[1] * ky, b[0] * kx, b[1] * ky, p[0] * kx, p[1] * ky
    dx, dy = bx - ax, by - ay
    t = 0.0 if dx == dy == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    cx, cy = ax + t * dx, ay + t * dy
    return math.hypot(px - cx, py - cy), (cx / kx, cy / ky)


def pip(pt, ring):
    x, y, inside = pt[0], pt[1], False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi, xj, yj = ring[i][0], ring[i][1], ring[j][0], ring[j][1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def latlon(line, nd=5):
    return [[round(p[1], nd), round(p[0], nd)] for p in line]


# ---------- build ----------
def main():
    tramos, travesias = parse_pdf()
    axes, pks = fetch("INFRAE_Lin_CtraEje"), fetch("INFRAE_Sym_CtraPK")
    ents, aforos, nav = fetch("ESTADI_Pol_EntidadPob"), fetch("INFRAE_Lin_AforoTrafico_DT"), fetch("REFERE_Pol_Navarra")

    # Towns (population entities)
    towns, grid = [], defaultdict(list)
    for f in ents:
        p, polys = f["properties"], f["geometry"]["coordinates"]
        if f["geometry"]["type"] == "Polygon":
            polys = [polys]
        outer = max((poly[0] for poly in polys), key=len)
        lon = sum(q[0] for q in outer) / len(outer)
        lat = sum(q[1] for q in outer) / len(outer)
        t = dict(name=p["ENTIDAD"], mun=p["MUNICIPIO"], pop=p.get("HABIT2025") or 0, lon=lon, lat=lat,
                 rings=[poly[0] for poly in polys])
        xs = [q[0] for r in t["rings"] for q in r]
        ys = [q[1] for r in t["rings"] for q in r]
        t["bbox"] = (min(xs), min(ys), max(xs), max(ys))
        towns.append(t)
        for gx in range(int(t["bbox"][0] * 100), int(t["bbox"][2] * 100) + 1):
            for gy in range(int(t["bbox"][1] * 100), int(t["bbox"][3] * 100) + 1):
                grid[gx, gy].append(t)
    towns_by_name = defaultdict(list)  # several entities share a name (e.g. two Oteiza)
    for t in towns:
        towns_by_name[norm(t["name"])].append(t)
    municipios = {norm(t["mun"]) for t in towns}

    lines_by_ref, idena_tramos = defaultdict(list), defaultdict(dict)
    for f in axes:
        p = f["properties"]
        if REF_RE.fullmatch(p["DCARRETERA"]):
            g = f["geometry"]
            lines_by_ref[p["DCARRETERA"]] += g["coordinates"] if g["type"] == "MultiLineString" else [g["coordinates"]]
            idena_tramos[p["DCARRETERA"]][p["TRAMO"]] = p
    pk_by_ref = defaultdict(list)
    for f in pks:
        if REF_RE.fullmatch(f["properties"]["DCARRETERA"]):
            pk_by_ref[f["properties"]["DCARRETERA"]].append((f["properties"]["PK"], f["geometry"]["coordinates"]))
    imd_by_ref = defaultdict(list)
    for f in aforos:
        imd_by_ref[f["properties"]["CARRETERA"]].append(f["properties"])

    cat_by_ref = defaultdict(list)
    for t in tramos:
        cat_by_ref[t["ref"]].append(t)
    trav_by_ref = defaultdict(list)
    for t in travesias:
        words, loc, mun = t["text"].split(" "), t["text"], ""
        for i in range(1, len(words)):  # split "LOCALIDAD MUNICIPIO" on a known municipality name
            if norm(" ".join(words[i:])) in municipios:
                loc, mun = " ".join(words[:i]), " ".join(words[i:])
                break
        trav_by_ref[t["ref"]].append(dict(loc=loc, mun=mun, pkIni=t["pkIni"], pkFin=t["pkFin"], km=t["km"]))

    # Junctions: IDENA axes are a topological network, so connected roads share an exact vertex. Crossings without a
    # shared vertex are bridges (e.g. AP-15-R over AP-68) and are not junctions.
    vkey = lambda p: (round(p[0], 5), round(p[1], 5))
    verts = {r: {vkey(p) for l in ls for p in l} for r, ls in lines_by_ref.items()}
    owners = defaultdict(set)
    for r, vs in verts.items():
        for v in vs:
            owners[v].add(r)
    joins = defaultdict(set)
    for rs in owners.values():
        for r in rs:
            joins[r] |= rs - {r}

    refs = sorted(lines_by_ref)
    missing = [r for r in cat_by_ref if REF_RE.fullmatch(r) and r not in lines_by_ref]
    assert not missing, f"catalogue roads without geometry: {missing}"

    roads = []
    for ref in refs:
        raw_lines = lines_by_ref[ref]
        cat = sorted(cat_by_ref.get(ref, []), key=lambda t: (t["tramo"], t["pkIni"]))
        for t in cat:  # "PK 83.13" -> "PK 83,13" like the rest of the catalogue
            t["origen"], t["final"] = (re.sub(r"(\d)\.(\d)", r"\1,\2", t[k]) for k in ("origen", "final"))
        if not cat:  # e.g. AP-68: state road, in IDENA but not in the foral catalogue
            cat = [dict(ref=ref, tramo=k, name=p["CARRETERA"], pkIni=p["PKORIGEN"], pkFin=p["PKFINAL"],
                        origen=p["ORIGEN"], final=p["FINAL"], km=round(p["PKFINAL"] - p["PKORIGEN"], 2),
                        cls=p["IDTIPO"]) for k, p in sorted(idena_tramos[ref].items())]
        km_by_cls = defaultdict(float)
        for t in cat:
            km_by_cls[t["cls"]] += t["km"]
        pkpts = sorted(pk_by_ref[ref])

        def nearest_pk(pt):
            return min(pkpts, key=lambda q: dist_km(q[1], pt))[0] if pkpts else None

        segs = [(a, b) for line in raw_lines for a, b in zip(line, line[1:])]
        xs, ys = [p[0] for l in raw_lines for p in l], [p[1] for l in raw_lines for p in l]
        rb = (min(xs) - 0.03, min(ys) - 0.03, max(xs) + 0.03, max(ys) + 0.03)

        def to_road(t):  # (km from town centre to the axis, closest axis point)
            return min((seg_dist_km((t["lon"], t["lat"]), a, b) for a, b in segs), key=lambda d: d[0])

        def entry(t, pk, **kw):
            return dict(name=t["name"], mun=t["mun"], pop=t["pop"], pk=pk, lat=round(t["lat"], 5), lon=round(t["lon"], 5),
                        trav=None, **kw)

        # Towns whose núcleo polygon the road axis passes through (keyed by the entity itself, not its name)
        found = {}
        for line in raw_lines:
            for pt in line:
                for t in grid.get((int(pt[0] * 100), int(pt[1] * 100)), ()):
                    if id(t) in found:
                        continue
                    b = t["bbox"]
                    if b[0] <= pt[0] <= b[2] and b[1] <= pt[1] <= b[3] and any(pip(pt, r) for r in t["rings"]):
                        found[id(t)] = (t, pt)
        crossed = {id(t): entry(t, nearest_pk(pt)) for t, pt in found.values()}
        for tv in trav_by_ref.get(ref, []):
            cands = towns_by_name.get(norm(tv["loc"]), [])
            same_mun = [t for t in cands if tv["mun"] and norm(t["mun"]) == norm(tv["mun"])]
            t = min(same_mun or cands, key=lambda t: to_road(t)[0]) if cands else None
            item = crossed.setdefault(id(t) if t else ("trav", tv["loc"]), entry(t, tv["pkIni"]) if t else dict(
                name=tv["loc"].title(), mun=tv["mun"].title(), pop=None, pk=tv["pkIni"], trav=None, lat=None, lon=None))
            item["pk"] = tv["pkIni"] if item["trav"] is None else min(item["pk"], tv["pkIni"])
            item["trav"] = round((item["trav"] or 0) + tv["km"], 2)
        # Towns the road passes close to without entering (motorways bypass almost everything). Roads under 2 km
        # (city accesses) skip this: every suburb would be "near" a 260 m slip road.
        road_km = sum(t["km"] for t in cat)
        for t in towns:
            if road_km < 2 or id(t) in crossed or t["pop"] < 300 or not (rb[0] <= t["lon"] <= rb[2] and rb[1] <= t["lat"] <= rb[3]):
                continue
            d, cp = to_road(t)
            if d <= 1.5:
                crossed[id(t)] = entry(t, nearest_pk(cp), near=round(d, 1))
        if road_km < 2 and not crossed:  # a short access still says where it is: its single nearest locality
            t = min((t for t in towns if t["pop"] >= 300), key=lambda t: to_road(t)[0])
            d, cp = to_road(t)
            crossed[id(t)] = entry(t, nearest_pk(cp), near=round(d, 1))
        # Towns named in the official route ("PAMPLONA - AOIZ - LUMBIER") always appear, even a few km off the axis
        named = {norm(re.sub(r"\(.*?\)", "", p).replace('"', "")) for nm in {t["name"] for t in cat} for p in nm.split(" - ")}
        for t in towns:
            if id(t) not in crossed and norm(t["name"]) in named:
                d, cp = to_road(t)
                if d <= 5:
                    crossed[id(t)] = entry(t, nearest_pk(cp), near=round(d, 1))
        towns_list = sorted(crossed.values(), key=lambda x: (x["pk"] is None, x["pk"] or 0))
        for x in towns_list:  # self-check: a wrong same-name match lands tens of km away; official travesías can sit ~5 km off the IDENA axis
            if x["lat"] is not None:
                d = to_road(dict(lon=x["lon"], lat=x["lat"]))[0]
                assert d < 8, f"{ref}: {x['name']} ({x['mun']}) is {d:.1f} km from the road"

        # Simplified geometry + label points every ~25 km
        parts = [simplify(l, 0.00008) for l in chain(raw_lines)]
        labels, acc = [], 0.0
        for l in sorted(parts, key=lambda l: -sum(dist_km(a, b) for a, b in zip(l, l[1:]))):
            for a, b in zip(l, l[1:]):
                acc += dist_km(a, b)
                if acc >= 12.5 if not labels else acc >= 25:
                    labels.append([round(b[1], 5), round(b[0], 5)])
                    acc = 0.0
        if not labels:
            l = max(parts, key=len)
            labels.append(latlon([l[len(l) // 2]])[0])

        imd = imd_by_ref.get(ref, [])
        imd_info = None
        if imd:
            L = sum(i["LONGITUD"] for i in imd) or 1
            busiest = max(imd, key=lambda i: i["IMDTOTAL"])
            imd_info = dict(min=min(i["IMDTOTAL"] for i in imd), max=busiest["IMDTOTAL"],
                            avg=round(sum(i["IMDTOTAL"] * i["LONGITUD"] for i in imd) / L),
                            heavyPct=round(100 * sum(i["IMDPESADOS"] * i["LONGITUD"] for i in imd)
                                           / max(1, sum(i["IMDTOTAL"] * i["LONGITUD"] for i in imd)), 1),
                            busiest=f'{busiest["LUGARINI"]} → {busiest["LUGARFIN"]}', stations=len(imd),
                            year=max(i["FECHADATE"][:4] for i in imd))

        route = [norm(re.sub(r"\(.*?\)", "", p).replace('"', "")) for p in cat[0]["name"].split(" - ")] if " - " in cat[0]["name"] else []

        def end_town(pt, named):
            # the town the official name puts at this end wins when it is within 4 km (NA-132 starts at Estella-Lizarra,
            # whose centre is farther than Villatuerta's); otherwise the nearest town
            cands = [t for t in towns_by_name.get(named, []) if dist_km((t["lon"], t["lat"]), pt) <= 4] if named else []
            t = min(cands or towns, key=lambda t: dist_km((t["lon"], t["lat"]), pt))
            return dict(name=t["name"], km=round(dist_km((t["lon"], t["lat"]), pt), 1))

        ends = [p for line in raw_lines for p in (line[0], line[-1])]
        start_pt = pkpts[0][1] if pkpts else ends[0]
        end_pt = pkpts[-1][1] if pkpts else ends[-1]

        roads.append(dict(startTown=end_town(start_pt, route[0] if route else None), endTown=end_town(end_pt, route[-1] if route else None),
            ref=ref, name=" · ".join(dict.fromkeys(t["name"] for t in cat)), cls=max(km_by_cls, key=km_by_cls.get), inCatalog=ref in cat_by_ref,
            km=round(sum(t["km"] for t in cat), 2), tramos=cat, towns=towns_list, imd=imd_info,
            links=sorted(({r for t in cat for r in REF_RE.findall(t["origen"] + " " + t["final"])} | joins[ref]) - {ref}),
            pks=[[pk, round(c[1], 5), round(c[0], 5)] for pk, c in pkpts],
            lines=[latlon(l) for l in parts], labels=labels))

    # Roads that start/end on another road also count as links from that road
    by_ref = {r["ref"]: r for r in roads}
    for r in roads:
        for other in r["links"]:
            if other in by_ref and r["ref"] not in by_ref[other]["links"]:
                by_ref[other]["links"].append(r["ref"])
    for r in roads:
        r["links"].sort()

    g = nav[0]["geometry"]
    boundary = [latlon(simplify(poly[0], 0.0005), 4) for poly in g["coordinates"]]
    town_labels = sorted(([t["name"], round(t["lat"], 5), round(t["lon"], 5), t["pop"]] for t in towns), key=lambda t: -t[3])

    out = dict(roads=roads, towns=town_labels, boundary=boundary,
               sources=["Catálogo de Carreteras de Navarra e Inventario de Travesías 2023 (OF 7/2023, BON 27/03/2023)",
                        "IDENA – Gobierno de Navarra (CC BY 4.0): ejes de carreteras, PK, entidades de población, aforos IMD, límite"])
    js = "window.NAVARRA = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
    (ROOT / "data").mkdir(exist_ok=True)
    (ROOT / "data" / "navarra.js").write_text(js, encoding="utf-8")
    print(f"{len(roads)} roads, {len(town_labels)} towns, {len(js) / 1e6:.2f} MB")
    for r in roads:
        print(f'{r["ref"]:9} {r["cls"]:4} {r["km"]:7.2f} km  tramos={len(r["tramos"])} towns={len(r["towns"])} '
              f'trav={sum(1 for t in r["towns"] if t["trav"])} near={sum(1 for t in r["towns"] if t.get("near") is not None)} imd={"y" if r["imd"] else "-"} pks={len(r["pks"])} links={",".join(r["links"])}')


if __name__ == "__main__":
    main()
