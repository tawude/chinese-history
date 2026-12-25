#!/usr/bin/env python3
"""Keep a copy of each ruler's portrait in site/rulers/, so that the site does not depend on Wikimedia.

    python3 tools/fetch_portraits.py

Downloads every picture whose "image" in content/rulers.csv is a web address, and writes the file's name there instead.
"""
import csv
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TABLE = ROOT / "content" / "rulers.csv"
FOLDER = ROOT / "site" / "rulers"
AGENT = "ChineseHistoryArchive/1.0 (https://github.com/tawude/chinese-history)"
ENDINGS = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}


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
    saved = failed = 0
    for row in rows:
        if not row["image"].startswith("http"):
            continue
        try:
            data, kind = get(row["image"])
            file = FOLDER / (row["id"] + ENDINGS[kind])
        except (OSError, KeyError) as error:
            print(f"{row['id']}: {error}")
            failed += 1
            continue
        file.write_bytes(data)
        row["image"] = f"rulers/{file.name}"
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
