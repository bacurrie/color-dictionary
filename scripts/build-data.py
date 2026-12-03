#!/usr/bin/env python3
"""Build js/data.js from the downloaded colorcombinations.org CSVs
and the mattdesl CMYK/Lab values (hex-identical for 157/159 names;
Eugenia Red A/B is only a naming difference)."""

from __future__ import annotations

import csv
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "source-data"


def slugify(name: str) -> str:
    s = name.lower()
    s = s.replace("'", "").replace("'", "")
    s = re.sub(r"[^a-z0-9]+", "-", s)
    return s.strip("-")


def main() -> None:
    with (SRC / "palettes.csv").open(newline="", encoding="utf-8") as f:
        palettes = list(csv.DictReader(f))
    with (SRC / "colors.csv").open(newline="", encoding="utf-8") as f:
        colors_csv = list(csv.DictReader(f))
    matt = json.loads((SRC / "colors-mattdesl.json").read_text(encoding="utf-8"))

    wada = [r for r in palettes if r["slug"].startswith("wada-")]
    if len(wada) != 348:
        raise SystemExit(f"expected 348 Wada palettes, got {len(wada)}")

    used_names: list[str] = []
    for r in wada:
        for i in range(1, 5):
            n = r[f"color_{i}"]
            if n:
                used_names.append(n)
    unique_names = list(dict.fromkeys(used_names))  # first-seen order, not final
    if len(set(unique_names)) != 159:
        raise SystemExit(f"expected 159 unique Wada colors, got {len(set(unique_names))}")

    csv_by_name = {c["name"]: c for c in colors_csv}
    matt_by_name = {c["name"].lower(): c for c in matt}

    def matt_for(name: str):
        key = name.lower()
        if key in matt_by_name:
            return matt_by_name[key]
        aliases = {
            "eugenia red a": "eugenia red | a",
            "eugenia red b": "eugenia red | b",
        }
        alt = aliases.get(key)
        return matt_by_name[alt] if alt else None

    csv_by_name_ci = {c["name"].lower(): c["name"] for c in colors_csv}

    def canonical_name(matt_name: str) -> str:
        key = matt_name.lower()
        if key in csv_by_name_ci:
            return csv_by_name_ci[key]
        aliases = {
            "eugenia red | a": "eugenia red a",
            "eugenia red | b": "eugenia red b",
        }
        alt = aliases.get(key)
        if alt and alt in csv_by_name_ci:
            return csv_by_name_ci[alt]
        raise SystemExit(f"no colors.csv name for mattdesl {matt_name!r}")

    # Book order follows mattdesl (the 6 swatch volumes).
    book_order: list[str] = [canonical_name(m["name"]) for m in matt]

    colors_out = []
    name_to_id = {}
    for i, name in enumerate(book_order, start=1):
        c = csv_by_name[name]
        m = matt_for(name)
        if not m:
            raise SystemExit(f"no mattdesl record for {name}")
        if c["hex"].lower() != m["hex"].lower():
            raise SystemExit(f"hex mismatch for {name}: {c['hex']} vs {m['hex']}")
        rec = {
            "id": i,
            "slug": c["slug"] or slugify(name),
            "name": name,
            "hex": c["hex"].lower(),
            "rgb": [int(c["rgb_r"]), int(c["rgb_g"]), int(c["rgb_b"])],
            "cmyk": [int(x) for x in m["cmyk"]],
            "lab": [round(float(x), 4) for x in m["lab"]],
            "hue": c["hue"],
            "volume": int(m["swatch"]) + 1,
        }
        colors_out.append(rec)
        name_to_id[name] = i

    combos_out = []
    for r in wada:
        m = re.match(r"wada-(\d+)-", r["slug"])
        if not m:
            raise SystemExit(f"unnumbered slug {r['slug']}")
        cid = int(m.group(1))
        color_ids = []
        for i in range(1, 5):
            n = r[f"color_{i}"]
            if not n:
                continue
            if n not in name_to_id:
                raise SystemExit(f"{r['slug']} unknown color {n}")
            color_ids.append(name_to_id[n])
        moods = [x for x in r["moods"].split("|") if x]
        combos_out.append(
            {
                "id": cid,
                "slug": r["slug"],
                "title": r["title"],
                "summary": r["summary"],
                "colors": color_ids,
                "dominantHue": r["dominant_hue"],
                "moods": moods,
            }
        )
    combos_out.sort(key=lambda x: x["id"])
    if [c["id"] for c in combos_out] != list(range(1, 349)):
        raise SystemExit("combination ids are not 1..348")

    # Attach combination ids to each color, in plate order.
    for col in colors_out:
        col["combinations"] = [
            c["id"] for c in combos_out if col["id"] in c["colors"]
        ]

    data = {
        "meta": {
            "title": "A Dictionary of Color Combinations",
            "author": "Sanzo Wada",
            "year": 1933,
            "colorCount": len(colors_out),
            "combinationCount": len(combos_out),
            "volumeCount": 6,
            "sources": [
                {
                    "name": "colorcombinations.org",
                    "url": "https://colorcombinations.org/data/",
                    "files": ["palettes.csv", "colors.csv"],
                    "license": "CC BY 4.0",
                    "note": "348 Wada plates and 159 named colours (hex, RGB, hue).",
                },
                {
                    "name": "mattdesl/dictionary-of-colour-combinations",
                    "url": "https://github.com/mattdesl/dictionary-of-colour-combinations",
                    "files": ["colors.json"],
                    "license": "MIT",
                    "note": "Book CMYK, Lab (D50), and volume/swatch order. Hex values match colorcombinations.org.",
                },
            ],
        },
        "colors": colors_out,
        "combinations": combos_out,
    }

    out = ROOT / "js" / "data.js"
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    out.write_text(
        "/* Generated by scripts/build-data.py — do not edit by hand. */\n"
        "window.COLOR_DICTIONARY = "
        + payload
        + ";\n",
        encoding="utf-8",
    )
    print(f"wrote {out} ({out.stat().st_size} bytes)")
    print(f"colors={len(colors_out)} combinations={len(combos_out)}")


if __name__ == "__main__":
    main()
