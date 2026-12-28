#!/usr/bin/env python3
"""Pack the site into one HTML file that opens without a server (the full texts are left out).

    python3 tools/make_single_file.py chinese-history-archive.html
"""
import base64
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"


def main():
    names = ["core", "rulers", "extras", "map", "cma", "more", "met", "mia", "k", "b0"] + sorted(p.stem for p in SITE.glob("p[0-9]*.json"))
    read = lambda name: (SITE / name).read_text(encoding="utf-8")
    data = ",".join(f'"{n}":{read(n + ".json")}' for n in names).replace("<", "\\u003c")
    art = ",".join(f'"art/{p.name}":"data:image/webp;base64,{base64.b64encode(p.read_bytes()).decode()}"' for p in sorted((SITE / "art").glob("*.webp")))
    faces = ",".join(f'"{p.parent.name}/{p.name}":"data:image/{p.suffix[1:].replace("jpg", "jpeg")};base64,{base64.b64encode(p.read_bytes()).decode()}"' for p in sorted([*(SITE / "rulers").glob("*.[jpw]*"), *(SITE / "stories").glob("*.[jpw]*")]))
    art += "," + faces if faces else ""
    css = read("style.css")
    for name in ("mist", "book"):
        css = css.replace(f"art/{name}.webp", "data:image/webp;base64," + base64.b64encode((SITE / "art" / f"{name}.webp").read_bytes()).decode())
    page = read("index.html").replace("<!--DATA-->", f"<script>window.ARCHIVE_DATA={{{data}}};window.ARCHIVE_ART={{{art}}}</script>")
    page = page.replace('<link rel="stylesheet" href="style.css">', f"<style>\n{css}</style>")
    for script in ("i18n.js", "app.js", "reader.js", "emperors.js", "today.js", "stories.js", "map.js", "pages.js", "counter.js"):
        page = page.replace(f'<script src="{script}"></script>', f"<script>\n{read(script)}</script>")
    target = Path(sys.argv[1] if len(sys.argv) > 1 else "chinese-history-archive.html")
    target.write_text(page, encoding="utf-8")
    print(f"Wrote {target} ({target.stat().st_size / 1e6:.0f} MB)")


if __name__ == "__main__":
    main()
