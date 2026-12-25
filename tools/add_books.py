#!/usr/bin/env python3
"""Add whole books to the reading room.

    python3 tools/add_books.py folder

The folder holds one JSON file per book:
{"title": "册府元龟", "english": "...", "dynasty": "song", "author": "王钦若", "script": "s", "chapters": [["chapter name", "text"], ...]}
script is "s" for simplified and "t" for traditional characters. A book with a title that is already there replaces the old one.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE, TEXTS = ROOT / "site", ROOT / "site" / "t"
LIMIT = 4_200_000  # bytes in one file, so that opening a chapter stays quick


def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    sys.path.insert(0, str(ROOT))
    import build
    order = [row["key"] for row in build.read_table("dynasties")]
    library = json.loads((SITE / "lib.json").read_text(encoding="utf-8"))
    number = max(int(p.stem) for p in TEXTS.glob("*.json"))
    bundle, size = [], 0

    def close():
        nonlocal bundle, size
        if bundle:
            save(TEXTS / f"{number:03d}.json", bundle)
        bundle, size = [], 0

    number += 1
    for path in sorted(Path(sys.argv[1]).glob("*.json")):
        book = json.loads(path.read_text(encoding="utf-8"))
        replaced = set(book.get("replaces", [])) | {book["title"]}
        library = [b for b in library if b[1] not in replaced]
        parts = []
        for name, text in book["chapters"]:
            length = len(text.encode())
            if bundle and size + length > LIMIT:
                close()
                number += 1
            if not parts or parts[-1][0] != number:
                parts.append([number, len(bundle), []])
            parts[-1][2].append(name)
            bundle.append([name, text])
            size += length
        taken = {b[0] for b in library}
        key = next(f"b{n:03d}" for n in range(1, 10_000) if f"b{n:03d}" not in taken)
        library.append([key, book["title"], book["english"], order.index(book["dynasty"]), book["author"], parts, book["script"],
                        sum(len(text) for _, text in book["chapters"])])
        print(f"{book['title']}: {len(book['chapters'])} chapters, {library[-1][7]:,} characters")
    close()
    library = [b for b in library if b[5]]  # a book without chapters cannot be opened
    used = {part[0] for book in library for part in book[5]}
    for path in TEXTS.glob("*.json"):
        if int(path.stem) not in used:
            path.unlink()
    save(SITE / "lib.json", library)
    counts_path = ROOT / "content" / "library_counts.json"
    counts = json.loads(counts_path.read_text(encoding="utf-8"))
    counts |= {"bun": len(used), "books": len(library), "chap": sum(len(p[2]) for b in library for p in b[5]), "chars": sum(b[7] for b in library)}
    save(counts_path, counts)
    print(f"{len(library)} books, {counts['chars']:,} characters. Now run python3 build.py.")


if __name__ == "__main__":
    main()
