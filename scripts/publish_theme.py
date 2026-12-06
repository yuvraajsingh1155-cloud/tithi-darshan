#!/usr/bin/env python3
"""Publish accessibility and mobile responsive CSS on every pre-generated page.

Runs without recalculating thousands of Swiss Ephemeris pages.
Adds any missing stylesheet links exactly once (idempotent).
Copies source CSS, then checks that generated assets match.
"""
from __future__ import annotations

import argparse
from pathlib import Path
import re
import shutil

ROOT=Path(__file__).resolve().parent.parent
DIST=ROOT/"dist"
STYLESHEETS=(
    ("theme-consistency.css","20261130"),
    ("mobile-responsive.css","20261130"),
)
HEAD_END=re.compile(r"</head\s*>", re.IGNORECASE)
VIEWPORT=re.compile(r'<meta\s+name="viewport"\s+content="[^"]*"\s*/?>',re.IGNORECASE)
VIEWPORT_FIXED='<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'

def apply(*, check: bool=False) -> tuple[int,int,int]:
    if not DIST.is_dir():
        raise FileNotFoundError(DIST)
    for filename,_ in STYLESHEETS:
        original=ROOT/"assets"/filename
        target=DIST/"assets"/filename
        if not original.exists():
            raise FileNotFoundError(original)
        if not check:
            target.parent.mkdir(parents=True,exist_ok=True)
            shutil.copy2(original,target)
        if not target.exists() or original.read_bytes()!=target.read_bytes():
            raise AssertionError("Published stylesheet is out of sync: "+filename)
    scanned=updated=missing=0
    for page in sorted(DIST.rglob("*.html")):
        text=page.read_text(encoding="utf-8")
        if not HEAD_END.search(text):
            continue
        scanned+=1
        expected=[]
        for filename,version in STYLESHEETS:
            href=f"/assets/{filename}?v={version}"
            # Versioned links from the generator already load the required stylesheet.
            existing = re.search(r'href="/assets/'+re.escape(filename)+r'(?:\?[^"]*)?"',text)
            if not existing:
                expected.append('  <link rel="stylesheet" href="'+href+'">\n')
        if "name=\"viewport\"" in text and "viewport-fit=cover" not in text:
            if VIEWPORT.search(text):
                text=VIEWPORT.sub(VIEWPORT_FIXED,text,count=1)
                expected.append("viewport")
        if not expected:
            continue
        missing+=1
        if check:
            continue
        if expected and expected[-1]=="viewport":
            expected.pop()
        if expected:
            text=HEAD_END.sub(lambda match:"".join(expected)+match.group(0),text,count=1)
        page.write_text(text,encoding="utf-8")
        updated+=1
    if scanned<100:
        raise AssertionError(f"Only {scanned} generated HTML pages; expected >=100")
    if check and missing:
        raise AssertionError(f"{missing}/{scanned} HTML pages missing required responsive/theme styles or viewport")
    print(f"Scanned={scanned}, updated={updated}, noncompliant={missing}, check={check}")
    return scanned,updated,missing

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--check",action="store_true")
    args=parser.parse_args()
    apply(check=args.check)
