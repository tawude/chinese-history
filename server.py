#!/usr/bin/env python3
"""A small back end: serves the site, an editing page, and a JSON API.

    python3 server.py                 http://127.0.0.1:8000
    python3 server.py --port 9000

Reading is open. Writing needs the token printed at start, or your own in the
ARCHIVE_TOKEN environment variable. The server listens on this computer only,
unless you pass --host. Put it behind HTTPS before exposing it to the internet.
"""
import argparse
import csv
import hashlib
import hmac
import io
import json
import os
import secrets
import shutil
import threading
import time
from functools import lru_cache
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import build

SITE = build.ROOT / "site"
ADMIN = build.ROOT / "admin" / "index.html"
BACKUPS = build.ROOT / "backups"
MAX_BODY = 20 * 1024 * 1024
LOCK = threading.Lock()


def table_path(table):
    return build.CONTENT / f"{table}.csv"


def version(table):
    return hashlib.sha256(table_path(table).read_bytes()).hexdigest()[:16]


def save_table(table, rows, expected):
    """Check the whole site with the new rows, back up the old file, then write and rebuild."""
    names = build.columns(table)
    clean = [{c: str(row.get(c) or "").strip() for c in names} for row in rows]
    with LOCK:
        if expected != version(table):
            return 409, {"error": "Someone else changed this table. Reload it and make your change again."}
        data = {t: build.read_table(t) for t in build.TABLES}
        images = {row["key"] for row in (clean if table == "story_images" else data["story_images"])}
        rulers = {row["id"] for row in (clean if table == "rulers" else data["rulers"])}
        data[table] = clean
        keys = {row["key"] for row in data["dynasties"]}
        problems = [p for t, r in data.items() for p in build.check_table(t, r, keys)] + build.check_rulers(data)
        try:
            data["stories"] = build.read_stories(build.CONTENT / "stories", images, rulers)
        except build.ContentError as error:
            problems += error.problems
        if problems:
            return 422, {"error": "Not saved. Fix these first.", "problems": problems[:50]}
        BACKUPS.mkdir(exist_ok=True)
        shutil.copy2(table_path(table), BACKUPS / f"{table}-{time.strftime('%Y%m%d-%H%M%S')}-{secrets.token_hex(2)}.csv")
        text = io.StringIO()
        writer = csv.DictWriter(text, names, lineterminator="\n")
        writer.writeheader()
        writer.writerows(clean)
        temporary = table_path(table).with_suffix(".tmp")
        temporary.write_text(text.getvalue(), encoding="utf-8-sig", newline="")
        temporary.replace(table_path(table))
        build.write_all(data)
        catalogue.cache_clear()
        return 200, {"saved": len(clean), "version": version(table)}


HOLDERS = {"M": "Metropolitan Museum of Art", "C": "Cleveland Museum of Art", "A": "Minneapolis Institute of Art",
           "H": "Cooper Hewitt", "W": "Walters Art Museum", "N": "National Gallery of Art, Washington"}


@lru_cache(maxsize=1)
def catalogue():
    """Every searchable record as (haystack, record), read once and kept until the next save."""
    load = lambda name: json.loads((SITE / name).read_text(encoding="utf-8"))
    core = load("core.json")
    simplify = str.maketrans(*core["t2s"])
    names = [d[1] for d in core["dyn"]]
    out = []

    def add(kind, title, chinese, start, end, dynasty, note, by="", holder="", link=""):
        text = " ".join(str(x) for x in (title, chinese, note, by, holder)).lower().translate(simplify)
        out.append((text, {"kind": kind, "title": title, "title_zh": chinese, "from": start, "to": end,
                           "dynasties": [names[i] for i in dynasty], "note": note, "by": by, "holder": holder, "link": link}))

    kinds = {number: name for name, number in build.KINDS.items()}
    objects = [r for f in ("met.json", "cma.json", "mia.json", "more.json") if (SITE / f).exists() for r in load(f)]
    for r in core["rows"] + objects:
        add(kinds[r[10]], r[0], r[1], r[2], r[3], r[12], r[7], r[11], HOLDERS.get(r[6], r[6]),
            r[8] if str(r[8]).startswith("http") else "")
    for path in sorted(SITE.glob("p[0-9]*.json")) + [SITE / "b0.json"]:
        for _, chinese, pinyin, born, died, floruit, dynasty, note in load(path.name) if path.exists() else []:
            add("person", pinyin or chinese, chinese, born if born is not None else floruit, died,
                [dynasty] if dynasty >= 0 else [], note)
    for _, title, pinyin, _, author, extent, start, end, dynasty, category in load("k.json") if (SITE / "k.json").exists() else []:
        add("book", title, title, start, end, [dynasty] if dynasty >= 0 else [], f"{category} {extent} {pinyin}", author)
    return simplify, out


def search(query):
    one = lambda name, default="": query.get(name, [default])[0]
    simplify, records = catalogue()
    words = one("q").lower().translate(simplify).split()
    first, last = one("from"), one("to")
    a = int(first) if first else None
    b = int(last) if last else a
    limit = max(1, min(int(one("limit", "50")), 500))
    offset = max(0, int(one("offset", "0")))
    matches = []
    for text, record in records:
        if one("kind") and record["kind"] != one("kind"):
            continue
        if one("dynasty") and one("dynasty").lower() not in (d.lower() for d in record["dynasties"]):
            continue
        if a is not None or b is not None:
            start, end = record["from"], record["to"] if record["to"] is not None else record["from"]
            if start is None or (b is not None and start > b) or (a is not None and end < a):
                continue
        if all(word in text for word in words):
            matches.append(record)
    return {"total": len(matches), "offset": offset, "results": matches[offset:offset + limit]}


class Handler(SimpleHTTPRequestHandler):
    token = ""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(SITE), **kwargs)

    def reply(self, status, body):
        data = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def table_name(self, path):
        name = path.removeprefix("/api/tables/")
        return name if name in build.TABLES else None

    def do_GET(self):
        url = urlparse(self.path)
        if url.path in ("/admin", "/admin/"):
            page = ADMIN.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(page)))
            self.end_headers()
            self.wfile.write(page)
        elif url.path == "/api/tables":
            self.reply(200, {"types": build.TYPES, "tables": {t: {"columns": spec.split(), "rows": len(build.read_table(t))}
                                                               for t, spec in build.TABLES.items()}})
        elif url.path.startswith("/api/tables/"):
            table = self.table_name(url.path)
            if not table:
                return self.reply(404, {"error": "No such table."})
            with LOCK:
                self.reply(200, {"version": version(table), "rows": build.read_table(table)})
        elif url.path == "/api/search":
            try:
                self.reply(200, search(parse_qs(url.query)))
            except ValueError:
                self.reply(400, {"error": "from, to, limit and offset must be whole numbers."})
        elif url.path.startswith("/api/"):
            self.reply(404, {"error": "No such address."})
        else:
            super().do_GET()

    def do_PUT(self):
        # The body is always read, so that the browser sees the answer and not a broken connection.
        length = int(self.headers.get("Content-Length") or 0)
        if length > MAX_BODY:
            self.close_connection = True
            return self.reply(413, {"error": "That is too large."})
        body = self.rfile.read(length)
        if not hmac.compare_digest(self.headers.get("X-Archive-Token", "").encode(), self.token.encode()):
            return self.reply(401, {"error": "The editing token is missing or wrong."})
        table = self.table_name(urlparse(self.path).path)
        if not table:
            return self.reply(404, {"error": "No such table."})
        try:
            request = json.loads(body)
            rows, expected = request["rows"], request["version"]
            if not isinstance(rows, list) or not all(isinstance(r, dict) for r in rows):
                raise ValueError
        except (ValueError, KeyError, TypeError):
            return self.reply(400, {"error": 'Send {"version": "...", "rows": [{...}]}.'})
        self.reply(*save_table(table, rows, expected))


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    options = parser.parse_args()
    Handler.token = os.environ.get("ARCHIVE_TOKEN") or secrets.token_urlsafe(18)
    server = ThreadingHTTPServer((options.host, options.port), Handler)
    base = f"http://{options.host}:{options.port}"
    print(f"Site:  {base}/\nEdit:  {base}/admin#{Handler.token}\nAPI:   {base}/api/search?q=su+shi\nPress Ctrl+C to stop.", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
