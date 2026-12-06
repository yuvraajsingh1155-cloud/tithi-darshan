#!/usr/bin/env python3
"""Generate sharded all-India populated-place catalog using GeoNames' India country dump.

One JSON file per state/UT; entire country is never loaded by the browser.
GeoNames is a CC BY 4.0 gazetteer, not an exhaustive official census registry.
Each row: [geonameid, name, district, latitude, longitude, featurecode, hindi_name, population].
"""
from __future__ import annotations
import io
import json
import os
import re
import shutil
import tempfile
import urllib.request
import zipfile
from collections import Counter
from datetime import datetime, timezone, date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
STATES = json.loads((ROOT / "data/states.json").read_text(encoding="utf-8"))
# Map GeoNames admin1 codes to state/UT abbreviations in data/states.json.
# Source: GeoNames admin1CodesASCII.txt, country IN, checked 2026-11.
REGION_CODES = {
    "01":"AN","02":"AP","03":"AS","05":"CH","07":"DL","09":"GJ",
    "10":"HR","11":"HP","12":"JK","13":"KL","14":"LD","16":"MH",
    "17":"MN","18":"ML","19":"KA","20":"NL","21":"OD","22":"PY",
    "23":"PB","24":"RJ","25":"TN","26":"TR","28":"WB","29":"SK",
    "30":"AR","31":"MZ","33":"GA","34":"BR","35":"MP","36":"UP",
    "37":"CG","38":"JH","39":"UK","40":"TS","41":"LA","52":"DN",
}
GEO_ZIP = "https://download.geonames.org/export/dump/IN.zip"
ADMIN2 = "https://download.geonames.org/export/dump/admin2Codes.txt"
OBSOLETE = {"PPLH","PPLQ","PPLW","PPLCH"}
DEVANAGARI = re.compile(r"[\u0900-\u097f]")
MAX_ARCHIVE = 120 * 1024 * 1024
MIN_COUNT = 20000

def download(url: str, destination: Path, max_bytes: int) -> None:
    request = urllib.request.Request(url, headers={"User-Agent":"TithiDarshan-IndiaLocationBuilder/1.1 (contact via project Github)"})
    total = 0
    with urllib.request.urlopen(request, timeout=130) as response, destination.open("wb") as output:
        while chunk := response.read(1024*1024):
            total += len(chunk)
            if total > max_bytes:
                raise ValueError("Unexpectedly large GeoNames download")
            output.write(chunk)
    if total == 0:
        raise ValueError("Empty GeoNames download")

def load_admin2(path: Path) -> dict[str,str]:
    result = {}
    if not path.exists():
        return result
    with path.open(encoding="utf-8") as f:
        for line in f:
            if not line.startswith("IN."):
                continue
            cols = line.rstrip("\n").split("\t")
            if len(cols) >= 2 and len(cols[1]) <= 100:
                result[cols[0]] = cols[1]
    return result

def parse_row(parts: list[str], districts: dict[str,str]) -> tuple[str,list] | None:
    if len(parts) < 19 or parts[8] != "IN" or parts[6] != "P":
        return None
    if parts[7] in OBSOLETE:
        return None
    state = REGION_CODES.get(parts[10])
    if not state:
        return None
    try:
        lat,lon = float(parts[4]),float(parts[5])
        pop = max(0,int(parts[14] or "0"))
        if not (5.0 <= lat <= 38.5 and 67 <= lon <= 99):
            return None
    except (ValueError,TypeError):
        return None
    name = parts[1].strip()
    ident = parts[0].strip()
    if not name or len(name) > 110 or not ident.isdigit():
        return None
    district = districts.get("IN."+parts[10]+"."+parts[11], "") if parts[11] else ""
    if not district:
        district = ""  # Unknown district is not guessed from the town name.
    alt = ""
    for candidate in parts[3].split(","):
        if DEVANAGARI.search(candidate) and len(candidate) <= 65:
            alt = candidate
            break
    return state,[ident,name,district,round(lat,5),round(lon,5),parts[7],alt,pop]

def summarize(records: dict[str,list], source_date: str, excluded: Counter) -> dict:
    counts = {code:len(records[code]) for code in sorted(records)}
    if len(records)!=36 or sum(counts.values())<MIN_COUNT:
        raise ValueError("Gazetteer coverage too small to publish: "+repr(counts))
    if len([c for c in counts.values() if c>0])<34:
        raise ValueError("Too many states/UTs have no populated places")
    return {
        "version":2,
        "source":"GeoNames India country gazetteer (IN.zip), CC BY 4.0",
        "source_url":"https://www.geonames.org/export/",
        "download_url":GEO_ZIP,
        "not_census":True,
        "description":"GeoNames populated places; excludes abandoned/historical place codes. Not guaranteed complete.",
        "retrieved_utc":source_date,
        "counts":counts,
        "total":sum(counts.values()),
        "excluded":dict(excluded),
        "format":"[id,name,district,lat,lon,featureCode,hindiName,population]"
    }

def publish_catalog(zipfile_path: Path, district_path: Path, *, now: str) -> dict:
    districts = load_admin2(district_path)
    grouped = {s["code"]:[] for s in STATES}
    seen = set()
    excluded: Counter = Counter()
    with zipfile.ZipFile(zipfile_path) as archive:
        with archive.open("IN.txt") as zipped:
            for raw in io.TextIOWrapper(zipped,encoding="utf-8",errors="replace"):
                parts = raw.rstrip("\r\n").split("\t")
                record = parse_row(parts,districts)
                if not record:
                    if len(parts)>=11 and parts[8]=="IN" and parts[6]=="P":
                        excluded["unmapped_or_obsolete"]+=1
                    continue
                state,place = record
                if place[0] in seen:
                    excluded["duplicate_ids"]+=1
                    continue
                seen.add(place[0])
                grouped[state].append(place)
    # Sort by population, then name; the first rows are useful before a search.
    for values in grouped.values():
        values.sort(key=lambda r:(-r[7],r[1].casefold(),r[0]))
    index=summarize(grouped,now,excluded)
    dest=DIST/"india-locations"
    dest.mkdir(parents=True,exist_ok=True)
    # Write shards first, manifest last. This ensures the new index never
    # points to a state file that was not generated yet.
    for state,places in grouped.items():
        payload={"version":2,"state":state,"count":len(places),"places":places}
        target=dest/(state+".json")
        temporary=dest/(state+".json.new")
        temporary.write_text(json.dumps(payload,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
        temporary.replace(target)
    temporary=dest/"index.json.new"
    temporary.write_text(json.dumps(index,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    temporary.replace(dest/"index.json")
    print("Indexed",index["total"],"places in",len(grouped),"state/UT catalogs")
    return index

def generate_tithis() -> None:
    # Compute lunar Tithi interval data independently of the large per-city
    # Panchang builder; this needs pyswisseph, installed by requirements.txt.
    from panchang import civil_tithi_segments
    from zoneinfo import ZoneInfo
    today=datetime.now(ZoneInfo("Asia/Kolkata")).date()
    result={str(today+timedelta(days=n)):civil_tithi_segments(today+timedelta(days=n)) for n in range(-2,63)}
    output=DIST/"tithi-global.json"
    output.write_text(json.dumps(result,ensure_ascii=False,separators=(",",":")),encoding="utf-8")

def refresh_templates() -> None:
    # Do not depend on the slow 85-city astronomical build to publish the
    # new directory pages and site assets.
    from jinja2 import Environment,FileSystemLoader,select_autoescape
    env=Environment(loader=FileSystemLoader(str(ROOT/"templates")),autoescape=select_autoescape(["html"]))
    states=STATES
    weekday_guide=json.loads((ROOT/"data/weekday_traditions.json").read_text(encoding="utf-8"))["days"]
    festivals=json.loads((ROOT/"data/festivals.json").read_text(encoding="utf-8"))
    cities=json.loads((ROOT/"data/cities.json").read_text(encoding="utf-8"))
    detailed_city_slugs={city["slug"] for city in cities if (DIST/"shehar"/city["slug"]/"index.html").exists()}
    now=datetime.now(timezone.utc)
    shared={"states":states,"detailed_city_slugs":detailed_city_slugs,"title":"भारत के सभी राज्यों के शहर, कस्बे और गाँव | तिथि दर्शन",
        "description":"राज्य और जिला चुनकर भारत के हजारों स्थान खोजें, स्थान-आधारित पंचांग के संदर्भ समय देखें।",
        "canonical":"https://hindu-tithi-darshan.pages.dev/shehar/","page_type":"cities",
        "robots_policy":"index,follow,max-image-preview:large",
        "selected_city":"","selected_date":"","build_year":now.year,
        "built_at_utc":now.isoformat(),"schemas":[]}
    pages=[("cities.html",DIST/"shehar"/"index.html",{**shared,"cities":cities}),
        ("place.html",DIST/"sthan"/"index.html",{**shared,
            "title":"भारत में स्थान की तिथि और समय | तिथि दर्शन",
            "canonical":"https://hindu-tithi-darshan.pages.dev/sthan/",
            "robots_policy":"noindex,follow","page_type":"location",
            "weekday_guide":weekday_guide,"festivals":festivals})]
    for template,out,ctx in pages:
        out.parent.mkdir(parents=True,exist_ok=True)
        out.write_text(env.get_template(template).render(**ctx),encoding="utf-8")
    for fname in ("places.js","state-city.js","state-city.css","status-card.js"):
        (DIST/"assets").mkdir(parents=True,exist_ok=True)
        shutil.copy2(ROOT/"assets"/fname,DIST/"assets"/fname)

def main() -> None:
    if len(REGION_CODES)!=36 or {s["code"] for s in STATES}!=set(REGION_CODES.values()):
        raise ValueError("State/UT mapping must cover every one of 36 regions")
    DIST.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="tithi-geonames-") as workspace:
        folder=Path(workspace)
        geo=folder/"IN.zip"
        adm=folder/"admin2Codes.txt"
        download(GEO_ZIP,geo,MAX_ARCHIVE)
        try: download(ADMIN2,adm,32*1024*1024)
        except Exception as e:
            print("District labels missing, city/state search still available:",e)
        index=publish_catalog(geo,adm,now=datetime.now(timezone.utc).isoformat(timespec="seconds"))
    refresh_templates()
    generate_tithis()
    print("Published",index["total"],"places; verified date pages:",len(json.loads((DIST/"tithi-global.json").read_text())))

if __name__=="__main__":
    main()
