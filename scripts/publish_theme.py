#!/usr/bin/env python3
"""Safely apply shared WCAG contrast stylesheet to all static Tithi Darshan pages.

Runs after code update, without recomputing expensive Swiss Ephemeris Panchang.
Idempotent: stylesheet link appears once per page. Does not touch page data.
"""
from __future__ import annotations
import argparse
from pathlib import Path
import re
import shutil

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
SOURCE = ROOT / "assets" / "theme-consistency.css"
PUBLIC_ASSET = DIST / "assets" / SOURCE.name
STYLESHEET = "/assets/theme-consistency.css?v=20261130"
MARKUP = '  <link rel="stylesheet" href="' + STYLESHEET + '">\n'
HTML_TAG = re.compile(r"</head\s*>", re.IGNORECASE)

def apply(*, check:bool=False) -> tuple[int,int,int]:
    if not SOURCE.exists():
        raise FileNotFoundError(SOURCE)
    if not DIST.is_dir():
        raise FileNotFoundError(DIST)
    if not check:
        PUBLIC_ASSET.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(SOURCE, PUBLIC_ASSET)
    if not PUBLIC_ASSET.exists() or SOURCE.read_bytes()!=PUBLIC_ASSET.read_bytes():
        raise AssertionError("Published stylesheet is missing or out of sync")
    scanned=0
    updated=0
    missing=0
    for page in sorted(DIST.rglob("*.html")):
        data=page.read_text(encoding="utf-8")
        if not HTML_TAG.search(data):
            continue
        scanned+=1
        if STYLESHEET in data:
            continue
        missing+=1
        if check:
            continue
        patched=HTML_TAG.sub(lambda match: MARKUP+match.group(0), data, count=1)
        if patched==data or patched.count(STYLESHEET)!=1:
            raise ValueError("Could not safely add stylesheet to "+str(page))
        page.write_text(patched,encoding="utf-8")
        updated+=1
    if scanned < 100:
        raise AssertionError("Generated HTML directory unexpectedly small")
    if check and missing:
        raise AssertionError(f"{missing} of {scanned} pages still lack shared theme CSS")
    print(f"Scanned {scanned} HTML pages; updated {updated}; missing {missing}; check={check}")
    return scanned,updated,missing

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--check",action="store_true")
    args=parser.parse_args()
    apply(check=args.check)
