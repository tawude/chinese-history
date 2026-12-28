# 中国历史资料库

中英双语的中国历史检索网站。[English](README.md)

这是一个不依赖任何框架的普通网站，另带一个可选的小型后端。只需要 Python 3.9 或更新版本，无需安装其他软件。

## 启动

```
python3 server.py
```

程序会显示三个地址：网站、编辑页面和接口。编辑地址末尾带有保存所需的口令，请勿外传。

## 修改内容

内容都在 `content/` 文件夹，是 CSV 格式的表格。有两种修改方法：

1. **在编辑页面修改。** 选择表格，修改，保存。服务器会检查内容，把旧文件存入 `backups/`，然后重建网站。
2. **用任何编辑器或表格软件修改。** 保存为 UTF-8 编码的 CSV，再运行 `python3 build.py`。如有错误，会逐条列出所在行；全部改正之前不会写入任何文件。

| 表格 | 内容 |
|---|---|
| `events.csv` | 大事年表 |
| `periods.csv` | 各时期简史 |
| `texts.csv`、`databases.csv`、`scholarship.csv` | 原始史料、档案与数据库、现代研究 |
| `guide_entries.csv` | Daud 原指南的条目 |
| `my_people.csv`、`my_objects.csv` | 空表，用来添加您自己的人物和文物 |
| `dynasties.csv`、`reigns.csv` | 朝代与年号。新朝代只能加在末尾，因为其他文件按位置引用 |
| `site/pages.js` | 不是表格：菜单，以及“网站介绍”“使用指南”“联系与参与”三页的文字 |
| `daily.csv`、`poems.csv` | “今日历史”：有确切日期的事件（`month` 月、`day` 日、`year` 年），以及轮流显示的诗 |
| `places.csv`、`routes.csv` | 地图：带经纬度的地点，以及由坐标点组成的路线。`kind` 为 capital、city、battle 或 site |
| `stories/`、`story_images.csv` | 历史故事及其图片 |
| `houses.csv`、`rulers.csv` | “历代帝王”栏目：各王朝，以及每位君主的姓名、年代、年号、陵墓与画像。`wiki`、`wiki_zh` 是英文和中文维基百科条目名（没有则填 `-`），`image` 是画像 |
| `ruler_sources.csv` | 每位君主的阅读来源，一行一条。`book` 的 `ref` 是本站书库的书名与篇名，如 `明史\|本纪 · 卷一`；`web` 的 `ref` 可填任何网址，并填写 `label_en` 和 `label_zh` |
| `terms.csv` | 常见文物名称与材质的中文译名 |
| `paintings.csv` | 各时期所配的画。图片放在 `site/art/` |
| `checks.csv` | 原指南中存疑之处 |

### 添加故事

在 `content/stories/` 新建两个文件，例如 `marco-polo.en.md` 与 `marco-polo.zh.md`。开头几行写 `title`、`intro`、`years`（起止年份，公元前用负数）、`image`，还可写 `banner`（某时期的画作）、`rulers`、`search`、`place`、`route`。空一行后写正文，段落之间空行。`## ` 为小标题，`- ` 为列表，`*文字*` 为斜体，`[文字](https://网址)` 为链接，`![说明](key)` 显示 `story_images.csv` 中的图片。

### 添加书籍

`python3 tools/add_books.py 文件夹` 可把整部书加入书库，格式见该文件开头。

### 访问统计

`site/counter.js` 在页面底部显示访问量，使用第三方服务 Vercount；离线版与测试版不会启用。

### 图片

帝王画像与故事图片默认由读者的浏览器从维基共享资源加载。若要存到本站，请打开 Actions > Save pictures > Run workflow，或运行 `python3 tools/fetch_portraits.py`。

年份为整数，公元前用负数（`-221`）。`type` 必须是 `build.py` 中 `TYPES` 所列的名称之一。`guide_entries` 的 `note_zh`（中文说明）大多还是空的，很适合作为第一次参与的工作。

## 修改网站

| 文件 | 作用 |
|---|---|
| `site/i18n.js` | 页面上的全部文字，中英两种语言 |
| `site/style.css` | 颜色与版式，颜色在文件开头 |
| `site/app.js` | 加载、搜索、时间轴、记录窗口 |
| `site/reader.js` | 全文书库与全文检索 |
| `build.py` | 检查 CSV 并生成 `site/core.json` |
| `server.py`、`admin/` | 后端与编辑页面 |

`site/core.json` 由 `build.py` 生成，请勿直接修改。其他数据文件的格式见英文版 README。

## 接口

```
GET /api/search?q=苏轼&kind=person&dynasty=Song&from=1000&to=1100
GET /api/tables/events
PUT /api/tables/events      请求头 X-Archive-Token，内容 {"version": "...", "rows": [...]}
```

`PUT` 会替换整张表。请附上 `GET` 时得到的 `version`；如果期间有人保存过，服务器会返回 409，不作任何改动。

## 测试与发布

```
python3 -m unittest discover tests
```

- **任何网站空间：** 上传 `site/` 文件夹即可。只供阅读时不需要后端。
- **GitHub Pages：** 把项目推送到 GitHub，在 Settings > Pages > Source 中选择 GitHub Actions，之后会自动检查并发布。
- **单个文件：** `python3 tools/make_single_file.py` 可生成无需服务器即可打开的版本，不含全文书库。

服务器默认只允许本机访问。用 `--host` 向他人开放之前，请先配置 HTTPS，并设置自己的 `ARCHIVE_TOKEN`。所有编辑者共用这一个口令。

## 许可

见 [LICENSES.md](LICENSES.md)。受数据许可限制，整个资料库仅供非商业使用。
