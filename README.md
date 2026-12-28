# Chinese history archive

A searchable library of Chinese history in English and Chinese. [中文说明](README.zh.md)

It is a plain website with no framework, plus a small optional back end. You need Python 3.9 or later. There is nothing to install.

## Start

```
python3 server.py
```

It prints three addresses: the site, the editing page and the API. The editing address ends in a token that lets you save. Keep it private.

## Change the content

The content is in `content/`, as spreadsheets in CSV format. Edit them in one of two ways:

1. **On the editing page.** Choose a table, change it, save. The server checks everything, keeps the old file in `backups/`, and rebuilds the site.
2. **In any editor or spreadsheet.** Save as CSV UTF-8, then run `python3 build.py`. It lists every mistake with its row number, and writes nothing until all are fixed.

| Table | What it holds |
|---|---|
| `events.csv` | The chronology |
| `periods.csv` | The short history of each period |
| `texts.csv`, `databases.csv`, `scholarship.csv` | Primary texts, archives and databases, modern studies |
| `guide_entries.csv` | Entries from Daud's original guide |
| `my_people.csv`, `my_objects.csv` | Empty. Add your own people and objects here |
| `dynasties.csv`, `reigns.csv` | Dates. Add new dynasties only at the end: other files refer to them by position |
| `site/pages.js` | Not a table: the menu, and the words of Introduction, How to use and Contact |
| `daily.csv`, `poems.csv` | On this day: dated events (`month`, `day`, `year`), and the poems shown in turn |
| `places.csv`, `routes.csv` | The map: marks with latitude and longitude, and routes as a list of points. `kind` is capital, city, battle or site |
| `stories/`, `story_images.csv` | The stories, and the pictures they use |
| `houses.csv`, `rulers.csv` | The emperors section: ruling houses, and each ruler's names, dates, eras, tomb and portrait. `wiki` and `wiki_zh` are the titles of the English and Chinese Wikipedia articles (`-` for none), `image` the portrait |
| `ruler_sources.csv` | Where to read about each ruler, one source per row. For `book`, `ref` is a title and chapter in the library, such as `明史\|本纪 · 卷一`. For `web` it is any address, with `label_en` and `label_zh` |
| `terms.csv` | Chinese for common museum titles and materials |
| `paintings.csv` | Which painting hangs behind each period. Put your own pictures in `site/art/` |
| `checks.csv` | Doubtful points in the original guide |

Years are whole numbers, and years BCE are negative (`-221`). `type` must be one of the names in `TYPES` in `build.py`. Many `guide_entries` have no `note_zh` yet: filling it in is a good first contribution.

## Change the paintings

### Adding a story

Make two files in `content/stories/`, such as `marco-polo.en.md` and `marco-polo.zh.md`. Each begins with lines for `title`, `intro`, `years` (first and last year, minus for BCE) and `image`, and if you like `banner` (a period's painting, which also files the story under that period; or `period` alone), `rulers`, `search`, `place` and `route`. After an empty line comes the text, with empty lines between paragraphs. `## ` starts a heading, `- ` a list, `*words*` slants, `[words](https://address)` links, and `![caption](key)` shows a picture from `story_images.csv`.

### Adding a book

`python3 tools/add_books.py folder` adds whole books to the reading room. The top of that file shows the format.

### Visitor counter

`site/counter.js` shows visits at the foot of the page, using the outside service Vercount. It does nothing in offline or test copies.

### Pictures

Emperors' portraits and story pictures load from Wikimedia Commons in the reader's browser. To keep copies on the site, open Actions > Save pictures > Run workflow, or run `python3 tools/fetch_portraits.py`.

Each period has a wide picture, such as `site/art/tang.webp`, and a square one for the gallery, `tang-small.webp`. Replace both and correct the credit in `paintings.csv`. `home` hangs on the front page and `book` in the reading room. `mist` is the page background: change its address in `style.css` too. Use only pictures you have the right to use.

## Change the site

| File | What it does |
|---|---|
| `site/i18n.js` | Every word on the page, in both languages |
| `site/style.css` | Colours and layout. The colours are at the top |
| `site/app.js` | Loading, search, timeline, record window |
| `site/reader.js` | Full-text library and search inside books |
| `build.py` | CSV files to `site/core.json`, with checks |
| `server.py`, `admin/` | Back end and editing page |

To add a language, copy the `zh` block in `i18n.js`. The language button currently switches between two, so change that in `app.js` too.

## Data files

`site/core.json` is made by `build.py`, so do not edit it. The others can be replaced or extended:

- `met.json`, `cma.json`, `mia.json`, `more.json`: museum objects. Each is a list of records: title, Chinese title, start, end, date text, type number, holder, note, link or id, picture (0, 1 or address), kind, author, dynasty numbers, source, accession number.
- `p0.json` to `p2.json`, `b0.json`: people, as id, Chinese name, pinyin, born, died, estimated birth, dynasty number, note.
- `k.json`: book titles. `lib.json` and `t/`: the full texts. The comment at the top of `reader.js` explains the format.

To add another museum, write a file in the same record format, load it in `loadEverything()` in `app.js`, and add its letter to `SOURCES`.

## API

```
GET /api/search?q=苏轼&kind=person&dynasty=Song&from=1000&to=1100&limit=50&offset=0
GET /api/tables
GET /api/tables/events
PUT /api/tables/events      header X-Archive-Token, body {"version": "...", "rows": [...]}
```

`kind` is `object`, `archive`, `book`, `database`, `scholarship`, `event` or `person`. `PUT` replaces the whole table. Send the `version` you received from `GET`: if someone else has saved since, the server answers 409 and changes nothing.

## Test and publish

```
python3 -m unittest discover tests
```

- **Any web host:** upload the `site/` folder. The back end is not needed for reading.
- **GitHub Pages:** push the project to GitHub and choose Settings > Pages > Source > GitHub Actions. The included workflow builds, tests and publishes.
- **One file to send:** `python3 tools/make_single_file.py` makes a copy that opens without a server. It leaves out the full texts.

The server listens only on your own computer. Before you use `--host` to open it to others, put it behind HTTPS and set your own `ARCHIVE_TOKEN`. Everyone who edits shares that one token.

## Licences

See [LICENSES.md](LICENSES.md). Because of the data, the whole collection is for non-commercial use.
