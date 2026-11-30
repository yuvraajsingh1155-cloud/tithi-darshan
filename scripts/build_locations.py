#!/usr/bin/env python3
"""Build searchable India populated-place catalog from GeoNames-derived CC BY 4.0 source.

Data is an open populated-place gazetteer, NOT an official census towns list.
Always show the source and keep the authoritative 85-city calculated Panchang separate.
"""
from __future__ import annotations
import json, os, urllib.request, unicodedata
from pathlib import Path
SOURCE="https://raw.githubusercontent.com/lmfmaier/cities-json/master/cities500.json"
ROOT=Path(__file__).resolve().parent.parent
STATES=json.loads((ROOT/"data/states.json").read_text(encoding="utf8"))
REGIONS={r["english"].lower():r["code"] for r in STATES}
ALIASES={
"national capital territory of delhi":"DL","delhi nct":"DL","nct of delhi":"DL",
"orissa":"OD","uttaranchal":"UK","pondicherry":"PY",
"andaman and nicobar":"AN","andaman and nicobar islands":"AN",
"dadra and nagar haveli":"DN","daman and diu":"DN","dadra & nagar haveli":"DN",
"jammu and kashmir":"JK","jammu & kashmir":"JK",
"telangana":"TS","chhattisgarh":"CG","ladakh":"LA",
}
REGIONS.update(ALIASES)
def main():
    output=ROOT/"dist"/"india-locations.json"
    output.parent.mkdir(parents=True,exist_ok=True)
    try:
        req=urllib.request.Request(SOURCE,headers={"User-Agent":"TithiDarshan/1.0 (GeoNames Attribution)"})
        with urllib.request.urlopen(req,timeout=80) as response:
            raw=response.read(40*1024*1024+1)
        if len(raw)>40*1024*1024:raise ValueError("Dataset unexpectedly large")
        places=json.loads(raw)
        records=[]
        missing={}
        for row in places:
            if row.get("country")!="IN":continue
            state=str(row.get("admin1") or "").strip().casefold()
            state=unicodedata.normalize("NFKC",state)
            code=REGIONS.get(state)
            if not code:
                missing[state]=missing.get(state,0)+1
                continue
            try:lat=float(row["lat"]);lon=float(row["lon"])
            except (KeyError,TypeError,ValueError):continue
            if not (6<=lat<=38 and 68<=lon<=98):continue
            name=str(row.get("name") or "").strip()
            if not name or len(name)>120:continue
            records.append([str(row["id"]),name,code,round(lat,5),round(lon,5),str(row.get("admin2") or "")[:80]])
        records.sort(key=lambda row:(row[2],row[1].casefold(),row[0]))
        if len(records)<1000:raise ValueError(f"Only {len(records)} places: check state-name mapping {missing}")
        payload={"source":"GeoNames-derived cities500.json (lmfmaier/cities-json), CC BY 4.0","source_url":"https://github.com/lmfmaier/cities-json","type":"populated places with population >=500, not official Census towns","count":len(records),"excluded_unmapped_states":missing,"places":records}
        output.write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':')),encoding="utf8")
        print(f"Built searchable catalog of {len(records)} Indian places, excluded {sum(missing.values())} unmapped records")
    except Exception as error:
        if output.exists() and output.stat().st_size>1000:
            print(f"Location source unavailable; keeping last published catalog: {error}")
        else:
            print(f"Location catalog not available on this build: {error}")
if __name__=="__main__":main()
