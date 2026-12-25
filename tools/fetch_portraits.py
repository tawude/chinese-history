#!/usr/bin/env python3
"""Keep a copy of each ruler's portrait in site/rulers/, so that the site does not depend on Wikipedia.

    python3 tools/fetch_portraits.py

Asks English Wikipedia for the main freely licensed picture of each article named in the "wiki" column of
content/rulers.csv, saves it, and fills in the "image" and "image_page" columns. Rows with an image are left alone.
Look through the pictures afterwards: to refuse one, delete the file and put another in its place.
"""
import csv
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TABLE = ROOT / "content" / "rulers.csv"
FOLDER = ROOT / "site" / "rulers"
AGENT = "ChineseHistoryArchive/1.0 (https://github.com/tawude/chinese-history)"
# The same words as in site/emperors.js.
NOT_A_PORTRAIT = re.compile(r"\b(map|maps|tomb|tombs|mausoleum|coin|coins|seal|flag|territory|location|stele|dynasty|kingdom|kingdoms|empire|states)\b"
                            r"|\.svg|陵|墓|通宝|通寶|地图|地圖|疆域", re.I)


def get(address):
    for wait in (2, 10, 30, 0):
        try:
            with urllib.request.urlopen(urllib.request.Request(address, headers={"User-Agent": AGENT}), timeout=60) as answer:
                return answer.read(), answer.headers.get_content_type()
        except OSError as error:
            problem = error
            time.sleep(wait)
    raise problem


def main():
    with open(TABLE, newline="", encoding="utf-8-sig") as handle:
        reader = csv.DictReader(handle)
        columns, rows = reader.fieldnames, list(reader)
    FOLDER.mkdir(exist_ok=True)
    wanted = [r for r in rows if not r["image"] and r["house"] != "legend"]
    saved = failed = 0
    for start in range(0, len(wanted), 50):
        group = wanted[start:start + 50]
        query = urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": 2, "redirects": 1, "prop": "pageimages",
                                        "piprop": "thumbnail|name", "pithumbsize": 330, "pilimit": 50,
                                        "titles": "|".join(r["wiki"] or r["name_en"] for r in group)})
        answer = json.loads(get("https://en.wikipedia.org/w/api.php?" + query)[0])["query"]
        moved = {m["from"]: m["to"] for m in answer.get("normalized", []) + answer.get("redirects", [])}
        pages = {p["title"]: p for p in answer.get("pages", [])}
        for row in group:
            name = row["wiki"] or row["name_en"]
            for _ in range(4):
                name = moved.get(name, name)
            page = pages.get(name, {})
            if "thumbnail" not in page or NOT_A_PORTRAIT.search(page["pageimage"].replace("_", " ")):
                continue
            try:
                data, kind = get(page["thumbnail"]["source"])
            except OSError as error:
                print(f"{row['id']}: {error}")
                failed += 1
                continue
            file = FOLDER / f"{row['id']}{'.png' if kind == 'image/png' else '.jpg'}"
            file.write_bytes(data)
            row["image"] = f"rulers/{file.name}"
            row["image_page"] = "https://commons.wikimedia.org/wiki/File:" + urllib.parse.quote(page["pageimage"])
            saved += 1
            time.sleep(0.5)
    with open(TABLE, "w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, columns)
        writer.writeheader()
        writer.writerows(rows)
    print(f"Saved {saved} portraits; {failed} could not be downloaded.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
