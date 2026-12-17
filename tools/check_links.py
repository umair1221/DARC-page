#!/usr/bin/env python3
"""Check that every local file referenced by index.html, css/style.css, js/app.js and assets/data/data.js exists,
and report asset sizes. Usage: python tools/check_links.py"""
import json, re, sys
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
refs = set()
html = (SITE / "index.html").read_text()
refs |= set(re.findall(r'(?:src|href|poster|data-src)="([^"#:]+?)"', html))
refs = {r.split("?")[0] for r in refs}   # drop the ?v= version numbers
refs |= set(re.findall(r'url\(["\']?([^)"\':]+)["\']?\)', (SITE / "css/style.css").read_text()))
data = json.loads((SITE / "assets/data/data.js").read_text().split("=", 1)[1].rstrip().rstrip(";"))
for k in data["clips"]:
    refs |= {f"assets/videos/{k}.mp4", f"assets/posters/{k}.webp"}
missing = sorted(r for r in refs if r and not (SITE / r).exists())
print(f"{len(refs)} local references, {len(missing)} missing")
for m in missing:
    print("  MISSING", m)
vids = sorted((SITE / "assets/videos").glob("*.mp4"))
total = sum(f.stat().st_size for f in SITE.rglob("*") if f.is_file() and not {"tools", ".git"} & set(f.parts))
print(f"{len(vids)} videos, largest {max(v.stat().st_size for v in vids) / 1e6:.1f} MB")
print(f"site size: {total / 1e6:.1f} MB")
sys.exit(1 if missing else 0)
