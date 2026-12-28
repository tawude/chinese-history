#!/usr/bin/env python3
"""Turn the spreadsheets in content/ into site/core.json and site/rulers.json.

    python3 build.py           check every table, then write both files
    python3 build.py --check   check only

Needs Python 3.9 or later and nothing else.
"""
import csv
import datetime
import json
import re
import sys
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent
CONTENT = ROOT / "content"
OUTPUT = ROOT / "site" / "core.json"
RULERS = ROOT / "site" / "rulers.json"
EXTRAS = ROOT / "site" / "extras.json"
LINE = re.compile(r"!\[(.*?)\]\((\w+)\)$")

# The order matters: catalogue files refer to a type by its position here.
# Add new types at the end, and give each a Chinese name in site/i18n.js.
TYPES = [
    "Documents", "Books and texts", "Newspapers and periodicals", "Maps", "Paintings",
    "Calligraphy and rubbings", "Prints", "Photographs", "Ceramics", "Bronze and metalwork",
    "Jade and hardstone", "Sculpture", "Textiles and dress", "Lacquer, wood and furniture",
    "Jewelry and personal objects", "Glass and enamel", "Other objects", "Scholarship",
    "People", "Events",
]
KINDS = {"object": 0, "archive": 1, "book": 2, "database": 3, "scholarship": 4, "event": 5, "person": 6}

# Table name -> columns, in order. "*" marks a column that must be filled in.
TABLES = {
    "dynasties": "key* name_en* name_zh* short_en* short_zh* start* end*",
    "reigns": "dynasty* name_en* name_zh* start* end*",
    "periods": "dynasty* capitals_en* capitals_zh* story_en* story_zh* why_en* why_zh* people_en* people_zh*",
    "events": "start* end* title_en* title_zh* theme* text_en* text_zh* link",
    "texts": "title_en* title_zh* author_en author_zh date_en date_zh start* end* type* note_en note_zh link",
    "databases": "title_en* title_zh holder_en holder_zh start* end* type* note_en note_zh link* access",
    "scholarship": "title* author* year publisher start* end* theme note_en note_zh link",
    "guide_entries": "title_en* title_zh date start end type* holder note_en note_zh link kind* dynasties sheet access",
    "checks": "where* says_en says_zh finding_en* finding_zh* source status_en status_zh",
    "terms": "english* chinese*",
    "paintings": "place* file* museum_en* museum_zh* note_en note_zh",
    "houses": "key* dynasty* name_en* name_zh* capital_en capital_zh start end note_en note_zh",
    "rulers": "id* house* name_en* name_zh* personal_en personal_zh title_zh start end reign born died eras_en eras_zh "
              "tomb_en tomb_zh note_en* note_zh* dynasty wiki wiki_zh image image_page image_credit",
    "ruler_sources": "ruler* site* ref* label_en label_zh",
    "daily": "month* day* year* text_en* text_zh* link",
    "poems": "title_en* title_zh* author_en* author_zh* text_zh* sense_en*",
    "places": "name_en* name_zh* latitude* longitude* kind* start end note_en* note_zh* dynasties*",
    "routes": "key* name_en* name_zh* start end dynasties* note_en* note_zh* points*",
    "story_images": "key* image* image_page* image_credit*",
    "my_people": "name_en* name_zh born died dynasty note_en note_zh link",
    "my_objects": "title_en* title_zh date start end type* holder note_en note_zh link image",
}
YEAR_COLUMNS = {"start", "end", "born", "died", "year"}
# Where a ruler can be read about. For "book", ref is a title and chapter in the library: 明史|本纪 · 卷一.
# For "web" it is a full address, with label_en and label_zh. The rest are pages on the sites named in site/emperors.js.
RULER_SOURCES = {"book", "chinaknowledge", "chinaknowledge_list", "britannica", "cbdb", "ctext", "web"}
PLACE_KINDS = {"capital", "city", "battle", "site"}


class ContentError(Exception):
    """Holds every problem found, so they can all be fixed in one go."""

    def __init__(self, problems):
        super().__init__("\n".join(problems))
        self.problems = problems


def columns(table):
    return [name.rstrip("*") for name in TABLES[table].split()]


def read_table(table, folder=CONTENT):
    path = Path(folder) / f"{table}.csv"
    with open(path, newline="", encoding="utf-8-sig") as handle:
        reader = csv.DictReader(handle)
        missing = [c for c in columns(table) if c not in (reader.fieldnames or [])]
        if missing:
            raise ContentError([f"{table}.csv: missing column {', '.join(missing)}"])
        return [{c: (row.get(c) or "").strip() for c in columns(table)} for row in reader]


def check_table(table, rows, dynasty_keys):
    """Return a list of problems. Row numbers match the spreadsheet (row 1 is the heading)."""
    problems = []
    required = [c.rstrip("*") for c in TABLES[table].split() if c.endswith("*")]
    for number, row in enumerate(rows, 2):
        where = f"{table}.csv row {number}"
        for column in required:
            if not row[column]:
                problems.append(f"{where}: {column} is empty")
        for column in YEAR_COLUMNS & row.keys():
            if row[column] and not re.fullmatch(r"-?\d{1,5}", row[column]):
                problems.append(f"{where}: {column} must be a whole year such as 1644 or -221, not {row[column]!r}")
        for first, last in (("start", "end"), ("born", "died")):
            a, b = row.get(first), row.get(last)
            if a and b and re.fullmatch(r"-?\d+", a) and re.fullmatch(r"-?\d+", b) and int(a) > int(b):
                problems.append(f"{where}: {first} {a} is later than {last} {b}")
        for column in ("link", "image", "source", "image_page"):
            # A ruler's portrait may also be a file in site/, such as rulers/tang-2.jpg.
            if table in ("rulers", "story_images") and column == "image" and (ROOT / "site" / row["image"]).is_file():
                continue
            if row.get(column) and not re.match(r"https?://", row[column]):
                problems.append(f"{where}: {column} must begin with http:// or https://")
        if row.get("type") and row["type"] not in TYPES:
            problems.append(f"{where}: unknown type {row['type']!r}")
        if table == "guide_entries" and row["kind"] and row["kind"] not in KINDS:
            problems.append(f"{where}: unknown kind {row['kind']!r}")
        if table == "paintings" and row["file"] and not (ROOT / "site" / row["file"]).is_file():
            problems.append(f"{where}: site/{row['file']} does not exist")
        if table == "daily" and not problems:
            try:
                datetime.date(2024, int(row["month"]), int(row["day"]))
            except ValueError:
                problems.append(f"{where}: {row['month']}-{row['day']} is not a day of the year")
        if table == "places":
            if row["kind"] not in PLACE_KINDS:
                problems.append(f"{where}: kind must be one of {', '.join(sorted(PLACE_KINDS))}")
            try:
                if not (-90 <= float(row["latitude"]) <= 90 and -180 <= float(row["longitude"]) <= 180):
                    raise ValueError
            except ValueError:
                problems.append(f"{where}: latitude and longitude must be numbers such as 34.27 and 108.90")
        if table == "routes" and not re.fullmatch(r"(-?[\d.]+,-?[\d.]+;?){2,}", row["points"]):
            problems.append(f"{where}: points must look like 34.3,108.9;36.1,103.8")
        named = [row["dynasty"]] if row.get("dynasty") else [k for k in row.get("dynasties", "").split(";") if k]
        for key in named:
            if key not in dynasty_keys:
                problems.append(f"{where}: unknown dynasty {key!r}")
    return problems


def check_rulers(data):
    problems, houses, seen = [], {row["key"] for row in data["houses"]}, set()
    for number, row in enumerate(data["rulers"], 2):
        if row["house"] not in houses:
            problems.append(f"rulers.csv row {number}: unknown house {row['house']!r}")
        if row["id"] in seen:
            problems.append(f"rulers.csv row {number}: id {row['id']!r} is used twice")
        seen.add(row["id"])
    return problems


def library_chapters():
    """Every chapter in the library, as {(title, chapter): (book, its number in that book)}, counting from 0."""
    chapters = {}
    for b, book in enumerate(json.loads((ROOT / "site" / "lib.json").read_text(encoding="utf-8"))):
        names = [name for part in book[5] for name in part[2]]
        for c, name in enumerate(names):
            chapters.setdefault((book[1], name), (b, c))
    return chapters


def check_ruler_sources(data):
    problems, ids, chapters = [], {row["id"] for row in data["rulers"]}, library_chapters()
    for number, row in enumerate(data["ruler_sources"], 2):
        where = f"ruler_sources.csv row {number}"
        if row["ruler"] not in ids:
            problems.append(f"{where}: unknown ruler {row['ruler']!r}")
        if row["site"] not in RULER_SOURCES:
            problems.append(f"{where}: site must be one of {', '.join(sorted(RULER_SOURCES))}")
        elif row["site"] == "book" and tuple(row["ref"].split("|")) not in chapters:
            problems.append(f"{where}: the library has no chapter {row['ref']!r}")
        elif row["site"] == "web" and not (re.match(r"https?://", row["ref"]) and row["label_en"] and row["label_zh"]):
            problems.append(f"{where}: a web source needs an address in ref, and label_en and label_zh")
    return problems


def read_stories(folder, images, rulers):
    """Stories are text files: name.en.md and name.zh.md. README.md explains the few marks they may use."""
    stories, problems = {}, []
    for path in sorted(folder.glob("*.md")):
        key, language = path.name.split(".")[:2]
        head, _, body = path.read_text(encoding="utf-8-sig").replace("\r\n", "\n").partition("\n\n")
        fields = dict(line.split(": ", 1) for line in head.splitlines() if ": " in line)
        blocks = []
        for block in filter(None, (b.strip() for b in re.split(r"\n\s*\n", body))):
            picture = LINE.match(block)
            if picture:
                blocks.append(["image", picture[1], picture[2]])
                if picture[2] not in images:
                    problems.append(f"stories/{path.name}: picture {picture[2]!r} is not in story_images.csv")
            elif block.startswith("## "):
                blocks.append(["h", block[3:]])
            elif block.startswith("- "):
                blocks.append(["list", [line[2:] for line in block.splitlines()]])
            else:
                blocks.append(["p", " ".join(block.splitlines())])
        for name in ("title", "intro", "years", "image"):
            if not fields.get(name):
                problems.append(f"stories/{path.name}: the line '{name}: ...' is missing at the top")
        if fields.get("banner") and not (ROOT / "site" / "art" / f"{fields['banner']}.webp").is_file():
            problems.append(f"stories/{path.name}: there is no painting called {fields['banner']!r}")
        problems += [f"stories/{path.name}: unknown ruler {r!r}" for r in fields.get("rulers", "").split() if r not in rulers]
        stories.setdefault(key, {})[language] = fields | {"blocks": blocks}
    problems += [f"stories/{key}: needs both .en.md and .zh.md" for key, both in stories.items() if set(both) != {"en", "zh"}]
    if problems:
        raise ContentError(problems)
    return stories


def load_all(folder=CONTENT):
    data = {table: read_table(table, folder) for table in TABLES}
    keys = {row["key"] for row in data["dynasties"]}
    problems = [p for table, rows in data.items() for p in check_table(table, rows, keys)]
    problems += check_rulers(data) + check_ruler_sources(data)
    try:
        data["stories"] = read_stories(Path(folder) / "stories", {r["key"] for r in data["story_images"]}, {r["id"] for r in data["rulers"]})
    except ContentError as error:
        problems += error.problems
    if problems:
        raise ContentError(problems)
    return data


def year(text):
    return int(text) if text else None


def build(data, folder=CONTENT):
    dynasties = [[d["key"], d["name_en"], d["name_zh"], int(d["start"]), int(d["end"]), d["short_en"], d["short_zh"]]
                 for d in data["dynasties"]]
    position = {d[0]: i for i, d in enumerate(dynasties)}

    def overlapping(start, end, strict=True):
        """Dynasties a span of years belongs to. A strict match ignores a slight overlap."""
        if start is None or end is None:
            return []
        found = []
        for i, d in enumerate(dynasties):
            first, last = max(start, d[3]), min(end, d[4])
            if last >= first and (not strict or last - first >= min(10, (end - start) * 0.5)):
                found.append(i)
        return found

    records = []

    def add(kind, title, chinese="", start=None, end=None, date="", type_="Documents", holder="", note="", link="",
            image=0, by="", dynasty=None, source="n", access="", zh=("", "", "", "")):
        """One record. The field order is documented in README.md."""
        records.append([title, chinese, start, end, date, TYPES.index(type_), holder, note, link, image, KINDS[kind], by,
                        overlapping(start, end) if dynasty is None else dynasty, source, access, list(zh)])

    for r in data["guide_entries"]:
        add(r["kind"], r["title_en"], r["title_zh"], year(r["start"]), year(r["end"]), r["date"], r["type"], r["holder"],
            r["note_en"], r["link"], dynasty=[position[k] for k in r["dynasties"].split(";") if k],
            source="s:" + r["sheet"], access=r["access"], zh=(r["note_zh"], "", "", ""))
    for r in data["texts"]:
        add("book", r["title_en"], r["title_zh"], int(r["start"]), int(r["end"]), r["date_en"], r["type"], "", r["note_en"],
            r["link"], by=r["author_en"], access="Free online", zh=(r["note_zh"], r["author_zh"], r["date_zh"], ""))
    for r in data["databases"]:
        add("database", r["title_en"], r["title_zh"], int(r["start"]), int(r["end"]), "", r["type"], r["holder_en"],
            r["note_en"], r["link"], access=r["access"], zh=(r["note_zh"], "", "", r["holder_zh"]))
    for r in data["scholarship"]:
        link = r["link"] or "https://search.worldcat.org/search?q=" + quote(f"{r['title']} {r['author']}")
        add("scholarship", r["title"], "", int(r["start"]), int(r["end"]), r["year"], "Scholarship", r["publisher"],
            f"{r['theme']}. {r['note_en']}", link, by=r["author"], access="Library or purchase", zh=(r["note_zh"], "", "", ""))
    for r in data["events"]:
        start, end = int(r["start"]), int(r["end"])
        link = r["link"] or "https://en.wikipedia.org/w/index.php?search=" + quote(r["title_en"] + " China")
        add("event", r["title_en"], r["title_zh"], start, end, "", "Events", "", r["text_en"], link, by=r["theme"],
            dynasty=overlapping(start, end, strict=False), zh=(r["text_zh"], "", "", ""))
    for r in data["my_people"]:
        born, died = year(r["born"]), year(r["died"])
        start = born if born is not None else died - 60 if died is not None else None
        end = died if died is not None else born + 60 if born is not None else None
        add("person", r["name_en"], r["name_zh"], start, end, "", "People", "", r["note_en"], r["link"],
            dynasty=[position[r["dynasty"]]] if r["dynasty"] else None, zh=(r["note_zh"], "", "", ""))
        records[-1].append([born, died, None])
    for r in data["my_objects"]:
        add("object", r["title_en"], r["title_zh"], year(r["start"]), year(r["end"]), r["date"], r["type"], r["holder"],
            r["note_en"], r["link"], image=r["image"] or 0, zh=(r["note_zh"], "", "", ""))

    reigns = {}
    for r in data["reigns"]:
        reigns.setdefault(r["dynasty"], []).append([r["name_en"], r["name_zh"], int(r["start"]), int(r["end"])])
    characters = json.loads((Path(folder) / "characters.json").read_text(encoding="utf-8"))
    return {
        "dyn": dynasties,
        "reign": reigns,
        "types": TYPES,
        "t2s": [characters["traditional"], characters["simplified"]],
        "terms": {r["english"].lower(): r["chinese"] for r in data["terms"]},
        "guide": {r["dynasty"]: {k: r[k] for k in r if k != "dynasty"} for r in data["periods"]},
        "checks": data["checks"],
        "art": {r["place"]: {k: r[k] for k in r if k != "place"} for r in data["paintings"]},
        "n": json.loads((Path(folder) / "library_counts.json").read_text(encoding="utf-8")),
        "rows": records,
    }


def build_rulers(data):
    """site/rulers.json: the ruling houses, each with its rulers in order. Field names are the column names."""
    position = {d["key"]: i for i, d in enumerate(data["dynasties"])}
    chapters, sources = library_chapters(), {}
    for s in data["ruler_sources"]:
        entry = {"book": lambda: list(chapters[tuple(s["ref"].split("|"))]), "web": lambda: [s["ref"], s["label_en"], s["label_zh"]]}.get(s["site"], lambda: s["ref"])()
        sources.setdefault(s["ruler"], {}).setdefault(s["site"], []).append(entry)
    houses = []
    for h in data["houses"]:
        rulers = []
        for r in data["rulers"]:
            if r["house"] == h["key"]:
                kept = {k: (int(v) if k in YEAR_COLUMNS else v) for k, v in r.items() if v and k not in ("house", "dynasty")}
                rulers.append(kept | {"dyn": position[r["dynasty"] or h["dynasty"]], "sources": sources.get(r["id"], {})})
        house = {k: (int(v) if k in YEAR_COLUMNS else v) for k, v in h.items() if v and k != "dynasty"}
        houses.append(house | {"dyn": position[h["dynasty"]], "rulers": rulers})
    return houses


def build_extras(data):
    """site/extras.json: the daily page, the map's places and routes, and the stories."""
    position = {d["key"]: i for i, d in enumerate(data["dynasties"])}
    numbers = YEAR_COLUMNS | {"month", "day"}

    def tidy(row):
        kept = {k: int(v) if k in numbers else float(v) if k in ("latitude", "longitude") else v for k, v in row.items() if v}
        if "dynasties" in kept:
            kept["dynasties"] = [position[k] for k in kept["dynasties"].split(";")]
        return kept

    extras = {name: [tidy(r) for r in data[name]] for name in ("daily", "poems", "places", "routes")}
    extras["images"] = {r["key"]: r for r in data["story_images"]}
    extras["stories"] = data["stories"]
    return extras


def write_all(data):
    """Write every file the site reads."""
    result = build(data)
    write(result, OUTPUT)
    write(build_rulers(data), RULERS)
    write(build_extras(data), EXTRAS)
    return result


def write(result, path=OUTPUT):
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    temporary.replace(path)


def main():
    try:
        data = load_all()
    except ContentError as error:
        print("Please fix these before building:")
        for problem in error.problems:
            print("  " + problem)
        return 1
    result = build(data)
    if "--check" in sys.argv:
        print(f"All tables are fine: {len(result['rows'])} records.")
        return 0
    write_all(data)
    print(f"Wrote {OUTPUT.relative_to(ROOT)} with {len(result['rows'])} records and {RULERS.relative_to(ROOT)} with {len(data['rulers'])} rulers, and {EXTRAS.relative_to(ROOT)}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
