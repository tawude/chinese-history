// Catalogue: loading, searching, the timeline and the record window.
// The full-text reader is in reader.js, the emperors are in emperors.js, the menu and the written pages in pages.js,
// and the daily page, the stories and the map in today.js, stories.js and map.js. the page's words are in i18n.js.
"use strict";

const $ = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const num = n => n.toLocaleString("en-US");
/** True in the single-file copy, which carries its data inside the page and may show pictures from museums. */
const OFFLINE = Boolean(window.ARCHIVE_DATA);

// ---------- Records
// A record is an array. The order is the same in core.json, met.json, cma.json, mia.json and more.json.
const TITLE = 0, CHINESE_TITLE = 1, START = 2, END = 3, DATE = 4, TYPE = 5, HOLDER = 6, NOTE = 7, LINK = 8, IMAGE = 9,
  KIND = 10, BY = 11, DYNASTIES = 12, SOURCE = 13, ACCESS = 14, ZH = 15, LIFE = 16;
// record[ZH] is [note, author, date, holder] in Chinese. record[LIFE] is [born, died, estimated birth].
const OBJECT = 0, ARCHIVE = 1, BOOK = 2, DATABASE = 3, SCHOLARSHIP = 4, EVENT = 5, PERSON = 6;
const TAB_ORDER = [EVENT, PERSON, BOOK, ARCHIVE, DATABASE, SCHOLARSHIP, OBJECT];
const SEALS = ["物", "檔", "書", "庫", "論", "事", "人"]; // by kind: the character on its seal
const RANK = [6, 1, 0, 2, 4, 3, 5]; // by kind: which comes first when two records match equally well

// Holders that appear as one letter in the data files, with the address of a record's page.
const SOURCES = {
  M: ["Metropolitan Museum of Art", id => `https://www.metmuseum.org/art/collection/search/${id}`],
  C: ["Cleveland Museum of Art", id => `https://clevelandart.org/art/${id}`],
  A: ["Minneapolis Institute of Art", id => `https://collections.artsmia.org/art/${id}`],
  H: ["Cooper Hewitt, Smithsonian Design Museum", id => `https://collection.cooperhewitt.org/objects/${id}`],
  W: ["Walters Art Museum", id => `https://purl.thewalters.org/art/${id}`],
  N: ["National Gallery of Art, Washington", id => `https://www.nga.gov/collection/art-object-page.${id}.html`],
  P: ["China Biographical Database", id => `https://cbdb.fas.harvard.edu/cbdbapi/person.php?id=${id}`],
  B: ["DILA Buddhist Person Authority", id => `https://authority.dila.edu.tw/person/?fromInner=${id}`],
  K: ["Kanseki Repository", id => `https://www.kanripo.org/text/${id}`],
};
const CREDITS = {
  cbdb: "https://cbdb.hsites.harvard.edu/", dila: "https://authority.dila.edu.tw/", kanripo: "https://github.com/kanripo/KR-Catalog",
  niutrans: "https://github.com/NiuTrans/Classical-Modern", poetry: "https://github.com/chinese-poetry/chinese-poetry",
  licence: "https://creativecommons.org/licenses/by-nc/4.0/",
};

let core;                 // core.json: dynasties, reigns, period histories and the hand-made records
const rows = [];          // every record
const haystacks = [];     // for each record: [title text, all other text], ready to search
const simplified = {};    // traditional character -> simplified
let results = [];         // indexes into rows, best first
let shown = 60;
let loading = true;
let failedParts = 0;
let counts = { dynasty: [], kind: [], saved: 0 };
let saved = new Set();
try { saved = new Set(JSON.parse(localStorage.getItem("cha-saved") || "[]")); } catch { /* storage is off */ }

const emptyState = () => ({ q: "", y1: null, y2: null, dyn: [], reign: "", kind: "all", ty: "", ho: "", so: "r", im: false, mi: false });
const state = emptyState();

// ---------- Text helpers
const simplify = text => String(text ?? "").replace(/[\u3400-\u9fff]/g, c => simplified[c] || c);
/** Chinese text as the reader should see it: simplified in the Chinese version, as the source has it in English. */
const han = text => isChinese() ? simplify(text) : text;
/** Lower case, no accents, simplified characters, so that any spelling finds any other. */
function normalise(text) {
  let s = text.toLowerCase();
  if (/[\u0080-\u2fff’']/.test(s)) s = s.normalize("NFD").replace(/[\u0300-\u036f’']/g, "");
  return simplify(s);
}
const recordKey = r => `${r[HOLDER]}|${r[LINK]}|${r[TITLE]}`;
const holderName = r => SOURCES[r[HOLDER]]?.[0] || r[HOLDER];
const dynastyName = i => isChinese() ? core.dyn[i][2] : core.dyn[i][1];
const shortName = i => isChinese() ? core.dyn[i][6] : core.dyn[i][5];
const isCatalogueTitle = r => r[ACCESS] === "Catalogue";

function link(r) {
  if (SOURCES[r[HOLDER]]) return SOURCES[r[HOLDER]][1](r[LINK]);
  return /^https?:\/\//.test(r[LINK]) ? r[LINK] : "";
}
function picture(r) {
  if (!OFFLINE || !r[IMAGE]) return "";
  if (r[HOLDER] === "C") return `https://openaccess-cdn.clevelandart.org/${r[LINK]}/${r[LINK]}_web.jpg`;
  if (r[HOLDER] === "A") return `https://1.api.artsmia.org/400/${r[LINK]}.jpg`;
  return /^https:/.test(r[IMAGE]) ? r[IMAGE] : "";
}

// ---------- What a record says in the current language
function title(r) {
  if (!isChinese()) return r[TITLE];
  if (isCatalogueTitle(r)) return simplify(r[TITLE]);
  if (r[CHINESE_TITLE]) return simplify(r[CHINESE_TITLE]);
  if (r[KIND] === OBJECT) return objectTerm(r[TITLE]) || r[TITLE];
  return simplify(r[TITLE].replace(/^Unidentified manuscript, /, "未鉴定写本 "));
}
/** The other language's title, shown beside or under the first. */
function otherTitle(r) {
  if (isChinese()) return title(r) === simplify(r[TITLE]) || r[KIND] === EVENT ? "" : r[TITLE];
  return r[CHINESE_TITLE] && !r[TITLE].includes(r[CHINESE_TITLE]) ? r[CHINESE_TITLE] : "";
}
/** "Vase, one of a pair" -> 瓶, using content/terms.csv. */
function objectTerm(text) {
  const lower = text.trim().toLowerCase();
  return core.terms[lower] || core.terms[lower.split(/, | with | \(/)[0]] || "";
}
const yearSpan = r => r[START] == null ? "" : r[START] === r[END] ? t("year", r[START]) : t("span", t("year", Math.max(r[START], -10000)), t("year", r[END]));
function date(r) {
  if (r[KIND] === PERSON) {
    const [born, died, about] = r[LIFE] || [];
    if (born != null && died != null) return t("span", t("year", born), t("year", died));
    if (born != null) return t("born", t("year", born));
    if (died != null) return t("died", t("year", died));
    if (about != null) return t("bornAbout", t("year", about));
    return r[DYNASTIES].map(dynastyName).join(", ");
  }
  if (r[KIND] === EVENT) return yearSpan(r);
  if (r[KIND] === DATABASE && !r[DATE]) return r[START] == null ? "" : t("covers", yearSpan(r));
  if (r[KIND] === SCHOLARSHIP && r[SOURCE] === "n") return t("published", r[DATE]);
  if (!isChinese()) return r[DATE];
  return r[ZH]?.[2] || yearSpan(r) || simplify(r[DATE]);
}
function note(r) {
  if (!isChinese()) return r[NOTE];
  if (r[ZH]?.[0]) return r[ZH][0];
  if (r.book != null && r[ACCESS] === "Read here") return t("characters", num(library[r.book][7]));
  if (r[KIND] === PERSON) return simplify(r[NOTE].replace(/\([^)]*\)/g, "").replace(/woman /g, "").replace(/[A-Za-z' -]+(?=[\u3400-\u9fff])/g, " ").replace(/ +;/g, "；").replace(/\. +/g, "。").trim());
  if (r[KIND] === OBJECT) {
    const first = r[NOTE].split(/[.;,(]/)[0].trim(), term = core.terms[first.toLowerCase()];
    if (term) return term + r[NOTE].slice(first.length).replace(/^[.,;] */, "，");
  }
  return simplify(r[NOTE]);
}
function author(r) {
  if (!isChinese()) return r[BY];
  if (r[KIND] === EVENT) return CHINESE.themes[r[BY]] || r[BY];
  if (isCatalogueTitle(r)) return simplify(r[BY]).replace(/ [A-Za-z ]+$/, "");
  return r[ZH]?.[1] || simplify(r[BY]);
}
function holder(r) {
  const name = holderName(r);
  return isChinese() ? r[ZH]?.[3] || CHINESE.holders[name] || name : name;
}
const typeName = i => isChinese() ? CHINESE.types[i] || core.types[i] : core.types[i];
const accessName = r => isChinese() ? CHINESE.access[r[ACCESS]] || r[ACCESS] : r[ACCESS];

// ---------- Loading
/** Add records in short bursts, so that the page stays responsive. */
async function addRecords(list) {
  let began = performance.now();
  for (const r of list) {
    rows.push(r);
    const term = r[KIND] === OBJECT ? objectTerm(r[TITLE]) : "";
    haystacks.push([
      normalise(`${r[TITLE]} ${r[CHINESE_TITLE]} ${term}`),
      normalise([r[DATE], r[NOTE], r[BY], holderName(r), r[SOURCE], core.types[r[TYPE]], CHINESE.types[r[TYPE]], r[ACCESS], ...(r[ZH] || []),
        ...r[DYNASTIES].map(i => `${core.dyn[i][1]} ${core.dyn[i][2]}`)].join(" ")),
    ]);
    if (performance.now() - began > 14) {
      await new Promise(resume => setTimeout(resume));
      began = performance.now();
    }
  }
}
const loadFile = async name => OFFLINE ? window.ARCHIVE_DATA[name] : (await fetch(`${name}.json`)).json();

/** People files hold [id, Chinese name, pinyin, born, died, estimated birth, dynasty, note]. */
const personRecord = source => ([id, chinese, pinyin, born, died, about, dynasty, text]) => {
  const start = born ?? (died != null ? died - 60 : about);
  const end = died ?? (start != null ? start + 60 : null);
  return [pinyin || chinese, chinese, start, end, "", 18, source, text, id, 0, PERSON, "", dynasty < 0 ? [] : [dynasty], "n", "", null, [born, died, about]];
};
/** k.json holds [id, title, pinyin, dynasty, author, extent, start, end, dynasty number, category]. */
const catalogueRecord = ([id, name, pinyin, dynastyText, by, extent, start, end, dynasty, category]) =>
  [name, pinyin, start, end, dynastyText, 1, "K", [category, extent].filter(Boolean).join(", "), id, 0, BOOK, by, dynasty < 0 ? [] : [dynasty], "n", "Catalogue"];

async function loadEverything() {
  const load = async (name, convert) => {
    try {
      const data = await loadFile(name);
      await addRecords(convert ? convert(data) : data);
      if (!onOwnPage()) run(true);
    } catch { failedParts++; }
  };
  await load("rulers", prepareRulers);
  await load("extras", data => { extras = data; return []; });
  drawMenu();
  drawOwnPage();
  loadFile("map").then(data => { ground = data; drawMapPage(); }).catch(() => { failedParts++; });
  if (state.kind === "emperors") drawEmperors();
  if (openRulerAtStart) openRuler(openRulerAtStart);
  if (!OFFLINE) { await load("lib", prepareLibrary); libraryArrived(); }
  if (state.kind === "read") openText(...reading);
  await load("cma");
  await load("more");
  await load("p0", d => d.map(personRecord("P")));
  await load("met");
  await load("mia");
  await load("k", d => d.map(catalogueRecord));
  for (let i = 1; i < core.n.npeople; i++) await load(`p${i}`, d => d.map(personRecord("P")));
  await load("b0", d => d.map(personRecord("B")));
  loading = false;
  drawPage(); // again, with the final numbers
  fillFilters();
  run(true);
}

// ---------- Searching
/** Read a year typed as 1650, -221, 221 BCE or 221 BC. */
function parseYear(text) {
  const m = text.trim().match(/^(-?)(\d{1,5})\s*(bce?|ce|ad)?$/i);
  if (!m || !Number(m[2])) return null;
  return m[1] || /^b/i.test(m[3] || "") ? -m[2] : Number(m[2]);
}

/** How well one record fits the words, or -1 if it does not. */
function score(r, [titleText, otherText], words, phrase) {
  let total = 0;
  for (const [word, asYear] of words) {
    if (titleText.includes(word)) total += titleText.startsWith(word) ? 12 : 8;
    else if (otherText.includes(word)) total += 3;
    else if (asYear && r[START] != null && r[START] <= asYear && r[END] >= asYear) total += Math.max(1, 6 - (r[END] - r[START]) / 40);
    else return -1;
  }
  if (words.length && (titleText === phrase || titleText.startsWith(`${phrase} `) || titleText.trimEnd().endsWith(` ${phrase}`))) total += 9;
  return total;
}

function findMatches() {
  const phrase = normalise(state.q).trim();
  const words = phrase.split(/[\s,，、]+/).filter(Boolean).map(w => [w, /^\d{3,4}$/.test(w) ? Number(w) : null]);
  let from = state.y1, to = state.y2;
  if (from == null && to != null) from = -1e5;
  if (to == null && from != null) to = $("y2").value.trim() ? 1e5 : from;

  counts = { dynasty: core.dyn.map(() => 0), kind: RANK.map(() => 0), saved: 0 };
  const found = [];
  rows.forEach((r, i) => {
    if (from != null && (r[START] == null || r[START] > to || r[END] < from)) return;
    if (state.ty !== "" && r[TYPE] !== Number(state.ty)) return;
    if (state.ho && holderName(r) !== state.ho) return;
    if (state.im && !r[IMAGE]) return;
    if (state.mi && r[SOURCE][0] !== "s") return;
    let points = score(r, haystacks[i], words, phrase);
    if (points < 0) return;

    const isSaved = saved.size > 0 && saved.has(recordKey(r));
    const kindFits = state.kind === "all" || (state.kind === "saved" ? isSaved : r[KIND] === state.kind);
    const dynastyFits = !state.dyn.length || r[DYNASTIES].some(d => state.dyn.includes(d));
    if (kindFits) for (const d of r[DYNASTIES]) counts.dynasty[d]++;
    if (dynastyFits) { counts.kind[r[KIND]]++; if (isSaved) counts.saved++; }
    if (!kindFits || !dynastyFits) return;

    if (r.ruler) points += 3;
    else if (r[KIND] !== OBJECT && r[KIND] !== PERSON) points += 1.5;
    if (r[ACCESS] === "Unidentified") points -= 5;
    if (isCatalogueTitle(r)) points -= 6;
    found.push([i, points]);
  });
  return found;
}

/** The reader, the emperors and the written pages are pages of their own, without the list of records. */
const onOwnPage = () => OWN_PAGES.includes(state.kind);

/** Search again and redraw. keep = true leaves the number of records on show as it is. */
function run(keep) {
  if (!core) return;
  if (onOwnPage()) {
    const kind = state.kind;
    state.kind = "all"; // count everything for the timeline and the tabs
    findMatches();
    state.kind = kind;
    drawControls();
    return;
  }
  if (!keep) shown = 60;
  const found = findMatches();
  // Each match becomes one number, sort key first and row number last, because numbers sort fast.
  const ROOM = 2 ** 18, hasYears = state.y1 != null || state.y2 != null;
  const width = r => r[START] == null ? 16383 : Math.min(16382, r[END] - r[START]);
  const sortKey = {
    r: (r, points) => (Math.round((90 - Math.min(80, points)) * 10) * 16384 + (hasYears ? width(r) : 0)) * 8 + RANK[r[KIND]],
    p: r => width(r),
    o: r => r[START] == null ? 40000 : r[START] + 12000,
    n: r => r[END] == null ? 40000 : 3000 - r[END],
  }[state.so];
  const keys = new Float64Array(found.length);
  found.forEach(([i, points], n) => { keys[n] = sortKey(rows[i], points) * ROOM + i; });
  results = Array.from(keys.sort(), key => key % ROOM);
  drawControls();
  drawResults();
}

// ---------- Drawing
function drawControls() {
  const inReader = onOwnPage(); // no list, filters or period guide
  document.body.classList.toggle("inner", inReader); // first, because the timeline measures itself
  drawTimeline();
  const tabs = [
    ["all", t("everything"), counts.kind.reduce((a, b) => a + b, 0)],
    ["emperors", t("emperorsTab"), null],
    ...TAB_ORDER.map(k => [k, t("kind")[k], counts.kind[k]]),
    ["saved", t("saved"), counts.saved],
  ];
  if (!OFFLINE) tabs.push(["read", t("readTab"), null]);
  $("tabs").innerHTML = tabs.map(([value, label, n]) =>
    `<button type="button" data-k="${value}" aria-pressed="${String(state.kind) === String(value)}">${label}${n == null ? "" : ` ${num(n || 0)}`}</button>`).join("");
  for (const id of ["tabs", "bar", "msg", "list"]) $(id).hidden = inReader;
  if (inReader) $("more").hidden = true;
  $("read").hidden = state.kind !== "read";
  $("emperors").hidden = state.kind !== "emperors";
  $("page").hidden = !PAGES.includes(state.kind);
  for (const id of ["today", "stories", "map"]) $(id).hidden = state.kind !== id;
  drawMenu();

  const reigns = !inReader && state.dyn.length === 1 && core.reign[core.dyn[state.dyn[0]][0]];
  $("reigns").hidden = !reigns;
  if (reigns) $("reigns").innerHTML = reigns.map(([name, chinese, a, b]) =>
    `<button type="button" data-a="${a}" data-b="${b}" data-r="${esc(name)}" aria-pressed="${state.reign === name + a}">${isChinese() ? "" : `${esc(name)} `}<span class="zh">${esc(chinese)}</span> ${a === b ? a : `${a}-${b}`}</button>`).join("");

  const year = state.y1 ?? (/^\d{3,4}$/.test(state.q.trim()) ? Number(state.q) : null);
  const single = !inReader && year != null && (state.y2 == null || state.y2 === year);
  $("yinfo").hidden = !single;
  if (single) $("yinfo").innerHTML = describeYear(year);
  drawGuide(inReader);
  hangPainting(state.kind === "read" ? "book" : state.kind === "emperors" ? "qing" : inReader ? "home" : state.dyn.length === 1 ? core.dyn[state.dyn[0]][0] : "home");
}

function dynastyYears([, , , start, end], i) {
  if (i === 0) return isChinese() ? "前1600年以前" : "to 1600 BCE";
  if (i === core.dyn.length - 1) return isChinese() ? "1949年至今" : "1949 on";
  if (isChinese()) return `${start < 0 ? "前" : ""}${Math.abs(start)}-${end < 0 ? "前" : ""}${Math.abs(end)}`;
  if (end < 0) return `${-start}-${-end} BCE`;
  return start < 0 ? `${-start} BCE-${end}` : `${start}-${end}`;
}

function drawTimeline() {
  const scrolled = $("tl").scrollLeft;
  $("tl").innerHTML = core.dyn.map((d, i) =>
    `<button type="button" data-d="${i}" aria-pressed="${state.dyn.includes(i)}"><span class="n">${num(counts.dynasty[i] || 0)}</span>` +
    `<span class="zh">${esc(d[6])}</span><span class="w">${isChinese() ? "" : `${esc(d[5])}<br>`}${dynastyYears(d, i)}</span></button>`).join("");
  $("tl").scrollLeft = scrolled;
  drawHills();
}

/** The timeline as ink mountains: the more records a period has, the higher its peak. */
function drawHills() {
  const width = $("tl").scrollWidth, height = 190, step = width / core.dyn.length;
  const most = Math.max(1, ...counts.dynasty);
  const peak = i => 18 + Math.sqrt((counts.dynasty[i] || 0) / most) * (height - 48);
  // Each mountain leans a little, always the same way, so that the range looks drawn and does not jump about.
  const mountain = (i, scale, spread) => {
    const middle = (i + 0.5) * step + Math.sin(i * 2.7) * step * 0.12, h = peak(i) * scale, w = step * spread, top = height - h;
    const shoulder = h * (0.42 + 0.1 * Math.sin(i * 1.9));
    return `M${middle - w} ${height}C${middle - w * 0.6} ${height - shoulder * 0.35} ${middle - w * 0.42} ${height - shoulder} ${middle - w * 0.24} ${height - shoulder * 1.25}` +
      `S${middle - w * 0.08} ${top} ${middle} ${top}S${middle + w * 0.14} ${top + h * 0.3} ${middle + w * 0.3} ${height - shoulder}S${middle + w * 0.7} ${height - shoulder * 0.2} ${middle + w} ${height}Z`;
  };
  $("hills").setAttribute("viewBox", `0 0 ${width} ${height}`);
  $("hills").style.width = `${width}px`;
  $("hills").style.transform = `translateX(${-$("tl").scrollLeft}px)`;
  $("hills").innerHTML = '<defs><linearGradient id="ink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--hill)"/><stop offset="1" stop-color="var(--hill)" stop-opacity=".04"/></linearGradient>' +
    '<linearGradient id="lit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--seal)"/><stop offset="1" stop-color="var(--seal)" stop-opacity=".1"/></linearGradient></defs>' +
    core.dyn.map((_, i) => `<path d="${mountain(i, 0.72, 1.7)}" fill="url(#ink)" opacity=".3"/>`).join("") +
    core.dyn.map((_, i) => `<path d="${mountain(i, 1, 0.95)}" fill="url(#${state.dyn.includes(i) ? "lit" : "ink"})" opacity="${state.dyn.includes(i) ? 0.95 : 0.8}"/>`).join("");
}

// ---------- Paintings
const artAddress = place => (OFFLINE && window.ARCHIVE_ART?.[core.art[place]?.file]) || core.art[place]?.file || "";
const smallArt = place => {
  const file = core.art[place]?.file.replace(/\.webp$/, "-small.webp");
  return (OFFLINE && window.ARCHIVE_ART?.[file]) || file;
};
let hung = "";
/** Unroll the painting for a place behind the title. The old one fades out under it. */
function hangPainting(place) {
  if (!core.art[place]) place = "home";
  $("caption").textContent = t("paintingBy", core.art[place][`note_${LANG}`], core.art[place][`museum_${LANG}`]);
  if (place === hung) return;
  hung = place;
  const image = new Image();
  image.alt = "";
  image.src = artAddress(place);
  image.onload = () => {
    if (hung !== place) return;
    const old = [...$("scroll").children];
    $("scroll").append(image);
    // A handscroll is read from right to left, so it starts at its right end.
    image.style.setProperty("--time", `${Math.max(60, image.naturalWidth / 24)}s`);
    requestAnimationFrame(() => image.classList.add("seen"));
    setTimeout(() => old.forEach(node => node.remove()), 1300);
  };
}

/** The sixty-year cycle name, the zodiac animal, and who reigned. */
function describeYear(y) {
  const place = (((y < 0 ? y + 1 : y) - 4) % 60 + 60) % 60;
  const stem = "甲乙丙丁戊己庚辛壬癸"[place % 10] + "子丑寅卯辰巳午未申酉戌亥"[place % 12];
  const reigning = core.dyn.map((d, i) => [d, i]).filter(([d]) => d[3] <= y && d[4] >= y).map(([d, i]) => {
    const reigns = (core.reign[d[0]] || []).filter(r => r[2] <= y && r[3] >= y).map(([name, chinese, start]) =>
      (isChinese() ? esc(chinese) : `${esc(name)} <span class="zh">${esc(chinese)}</span>`) + (d[0] === "ming" || d[0] === "qing" ? t("reignYear", y - start + 1) : ""));
    return esc(dynastyName(i)) + (reigns.length ? t("colon") + reigns.join(t("or")) : "");
  });
  return t("yearInfo", t("year", y), t("animals")[place % 12], stem, reigning.join(t("semicolon")));
}

let guideDrawn = "";
function drawGuide(inReader) {
  const show = !inReader && !state.q.trim() && state.y1 == null && state.y2 == null && state.kind !== "saved" && state.dyn.length < 2;
  const d = state.dyn[0], key = show ? `${LANG}-${d ?? "start"}` : "";
  $("guide").hidden = !show;
  if (!show || key === guideDrawn) return;
  guideDrawn = key;
  if (d == null) {
    const doors = [["about", "引", "menuAbout", "doorAbout"], ["stories", "話", "menuStories", "doorStories"], ["map", "圖", "menuMap", "doorMap"], ["history", "史", "menuHistory", "doorHistory"], ["emperors", "帝", "menuEmperors", "doorEmperors"],
      ["read", "書", "menuBooks", "doorBooks"], ["search", "尋", "menuSearch", "doorSearch"], ["help", "導", "menuHelp", "doorHelp"], ["contact", "信", "menuContact", "doorContact"]].filter(([place]) => place !== "read" || !OFFLINE);
    $("guide").innerHTML = `<div class="doors">${doors.map(([place, sign, name, text]) =>
      `<a href="#${LANG}-${place}"><span class="seal" aria-hidden="true">${sign}</span><span><b>${t(name)}</b>${t(text, num(core.n.books))}</span></a>`).join("")}</div><section id="hometoday"></section><div class="walk" id="walk"><h2>${t("walk")}</h2><div class="nav"><button type="button" data-go="0">${t("beginning")}</button><button type="button" data-emperors="">${t("emperorsTitle")}</button>` +
      `${OFFLINE ? "" : `<button type="button" data-read="1">${t("openLibrary")}</button>`}</div></div><div class="gallery" tabindex="0">` +
      core.dyn.map((d, i) => `<button type="button" data-go="${i}"><img alt="" width="300" height="300" loading="lazy" src="${esc(smallArt(d[0]))}"><span class="zh">${esc(d[6])}</span>` +
        `<span class="w">${isChinese() ? "" : `${esc(d[5])}, `}${dynastyYears(d, i)}</span></button>`).join("") + "</div>";
    drawToday();
    return;
  }
  const part = name => core.guide[core.dyn[d][0]]?.[`${name}_${LANG}`] || "";
  const events = rows.map((r, i) => [r, i]).filter(([r]) => r[KIND] === EVENT && r[DYNASTIES].includes(d)).sort(([a], [b]) => a[START] - b[START]);
  const people = part("people").split(isChinese() ? /、/ : /, (?=[A-Z])/);
  // The first period's figures are known from legend only, so they are words and not links.
  const peopleHtml = d === 0 ? esc(part("people")) : people.map(p => `<button type="button" data-p="${esc((p.match(/[\u3400-\u9fff·]+/) || [p])[0])}">${esc(p)}</button>`).join("");
  $("guide").innerHTML =
    `<div class="story"><div class="glyph zh" aria-hidden="true">${esc(core.dyn[d][6])}</div><div class="g"><div>` +
    `<h2>${esc(dynastyName(d))}</h2><p class="when">${dynastyYears(core.dyn[d], d)}</p>` +
    `<p>${esc(part("story"))}</p><p><b>${t("whyItMatters")}</b> ${esc(part("why"))}</p><p><b>${t("capitals")}</b> ${esc(part("capitals"))}</p>` +
    `<div class="pp">${peopleHtml}</div><div class="nav">` +
    (d < core.dyn.length - 1 ? `<button type="button" data-emperors="${d}">${t("rulersOfPeriod")}</button>` : "") +
    `<a href="#${LANG}-map-${core.dyn[d][0]}">${t("mapOfPeriod")}</a>` +
    (d > 0 ? `<button type="button" data-go="${d - 1}">${esc(t("back", shortName(d - 1)))}</button>` : "") +
    (d < core.dyn.length - 1 ? `<button type="button" data-go="${d + 1}">${esc(t("next", shortName(d + 1)))}</button>` : "") +
    `</div></div><ol aria-label="${t("events")}" tabindex="0">` +
    events.map(([r, i]) => `<li><span>${esc(yearSpan(r))}</span><button type="button" data-i="${i}">${esc(title(r))}</button></li>`).join("") + "</ol></div></div>";
}

function drawResults() {
  const n = results.length;
  let message = `<b>${num(n)}</b> ${t("records", n)}`;
  if (loading) message += isChinese() ? `，${t("stillLoading")}` : `, ${t("stillLoading")}`;
  else if (!n) message = state.kind === "saved" ? t("noneSaved") : t("noneFound");
  if (state.dyn.length && (state.kind === "all" || state.kind === DATABASE)) message += `${isChinese() ? "。" : ". "}${t("undatedNote")}`;
  if (!loading && failedParts) message += ` ${t("failedParts", failedParts)}`;
  $("msg").innerHTML = message;
  $("list").innerHTML = results.slice(0, shown).map(i => {
    const r = rows[i], image = picture(r), other = otherTitle(r), text = note(r);
    const facts = [author(r), typeName(r[TYPE]), r[KIND] === PERSON ? "" : holder(r), r[IMAGE] ? t("pictureOnline") : "", r.book != null && !OFFLINE ? t("fullTextHere") : ""];
    return `<li data-kind="${r[KIND]}">${image ? `<img loading="lazy" alt="" src="${esc(image)}">` : `<span class="seal" aria-hidden="true">${SEALS[r[KIND]]}</span>`}<div>` +
      `<h3><button type="button" data-i="${i}">${esc(title(r))}${other && !isChinese() ? ` <span class="zh">${esc(other)}</span>` : ""}</button></h3>` +
      (other && isChinese() ? `<p class="o">${esc(other)}</p>` : "") +
      `<p class="d">${esc(date(r) || t("noDate"))}</p><p>${esc(facts.filter(Boolean).join(" · "))}</p>` +
      (text ? `<p>${esc(text.length > 130 ? `${text.slice(0, 130)}…` : text)}</p>` : "") + "</div></li>";
  }).join("");
  $("more").hidden = n <= shown;
}

// ---------- One record
function openRecord(i) {
  if (rows[i].ruler) { openRuler(rows[i].ruler); return; }
  $("dt").onclick = null;
  const r = rows[i], address = link(r), image = picture(r), isBookWeAdded = r[KIND] === SCHOLARSHIP && r[SOURCE] === "n";
  const facts = [
    [t("original"), isChinese() ? otherTitle(r) : ""], [t("date"), date(r)], [t("period"), r[DYNASTIES].map(dynastyName).join(isChinese() ? "、" : ", ")],
    [t("yearsUsed"), r[KIND] === EVENT ? "" : yearSpan(r)], [t("by"), author(r)], [t("type"), typeName(r[TYPE])],
    [r[KIND] === PERSON ? t("fromSource") : t("heldBy"), isBookWeAdded ? "" : holder(r)], [t("publisher"), isBookWeAdded ? holder(r) : ""],
    [t("number"), r[KIND] === OBJECT ? r[ACCESS] : ""], [t("access"), r[KIND] === OBJECT || r[KIND] === PERSON ? "" : accessName(r)], [t("notes"), note(r)],
    [t("source"), r[SOURCE] === "n" ? t(SOURCES[r[HOLDER]] ? "openData" : "addedHere") : t("fromGuide") + r[SOURCE].slice(2)],
  ];
  const linkText = isBookWeAdded ? t("findInLibrary") : r[KIND] === PERSON ? t("fullBiography") : r[KIND] === EVENT ? t("readMore") : r[IMAGE] ? t("seePicture") : t("openSource");
  const other = otherTitle(r);
  $("dlg").setAttribute("aria-label", title(r));
  $("dt").innerHTML = `<h2>${esc(title(r))}</h2>${other && !isChinese() ? `<div class="zh">${esc(other)}</div>` : ""}${image ? `<img alt="${esc(title(r))}" src="${esc(image)}">` : ""}` +
    `<dl>${facts.filter(f => f[1]).map(([name, value]) => `<dt>${name}</dt><dd>${esc(value)}</dd>`).join("")}</dl><div class="row">` +
    (address ? `<a class="go" href="${esc(address)}" target="_blank" rel="noopener">${linkText}</a>` : "") +
    (r.book != null && !OFFLINE ? `<button type="button" id="rb">${t("readHere")}</button>` : "") +
    `<button type="button" id="sv">${t(saved.has(recordKey(r)) ? "unsave" : "save")}</button><button type="button" id="cp">${t("cite")}</button>` +
    (r[START] != null ? `<button type="button" id="nr">${t("sameYears")}</button>` : "") + "</div>";

  $("sv").onclick = () => {
    const key = recordKey(r);
    if (saved.has(key)) saved.delete(key); else saved.add(key);
    try { localStorage.setItem("cha-saved", JSON.stringify([...saved])); } catch { /* storage is off */ }
    $("sv").textContent = t(saved.has(key) ? "unsave" : "save");
    run(true);
  };
  $("cp").onclick = async event => {
    const citation = [r[BY], [r[TITLE], r[CHINESE_TITLE] && !r[TITLE].includes(r[CHINESE_TITLE]) ? r[CHINESE_TITLE] : ""].filter(Boolean).join(" "),
      date(r), holderName(r), r[KIND] === OBJECT ? r[ACCESS] : "", address].filter(Boolean).join(". ").replace(/\.\. /g, ". ");
    try { await navigator.clipboard.writeText(citation); event.target.textContent = t("copied"); } catch { event.target.textContent = citation; }
  };
  if ($("rb")) $("rb").onclick = () => { $("dlg").close(); openText(r.book, 0); };
  if ($("nr")) $("nr").onclick = () => {
    Object.assign(state, emptyState(), { y1: r[START], y2: r[END], so: "p" });
    $("dlg").close();
    showState();
    run();
    scrollTo(0, 0);
  };
  if (!$("dlg").open) $("dlg").showModal();
  $("dlg").scrollTop = 0;
}

// ---------- Language, address and filters
function setLanguage(language) {
  LANG = language;
  document.documentElement.lang = language;
  for (const node of document.querySelectorAll("[data-t]")) node.textContent = t(node.dataset.t);
  for (const node of document.querySelectorAll("[data-ph]")) node.placeholder = t(node.dataset.ph);
  for (const node of document.querySelectorAll("[data-al]")) node.setAttribute("aria-label", t(node.dataset.al));
  $("lang").textContent = t("otherLanguage");
  $("lang").lang = language === "zh" ? "en" : "zh";
  $("so").innerHTML = [["r", "sortBest"], ["p", "sortExact"], ["o", "sortOldest"], ["n", "sortNewest"]].map(([v, k]) => `<option value="${v}">${t(k)}</option>`).join("");
  if (core) { fillFilters(); fillBookMenus(); }
}

function fillFilters() {
  const types = core.types.map(() => 0), kinds = RANK.map(() => 0), holders = {};
  let undated = 0, fromGuide = 0, pictures = 0;
  for (const r of rows) {
    types[r[TYPE]]++;
    kinds[r[KIND]]++;
    if (r[HOLDER]) (holders[holderName(r)] ??= [0, holder(r)])[0]++;
    if (r[START] == null) undated++;
    if (r[SOURCE][0] === "s") fromGuide++;
    if (r[IMAGE]) pictures++;
  }
  $("ty").innerHTML = `<option value="">${t("allTypes")}</option>` + types.map((n, i) => `<option value="${i}">${esc(typeName(i))} (${num(n)})</option>`).join("");
  $("ho").innerHTML = `<option value="">${t("allHolders")}</option>` + Object.entries(holders).filter(([, [n]]) => n > 1).sort(([, a], [, b]) => b[0] - a[0])
    .map(([value, [n, name]]) => `<option value="${esc(value)}">${esc(name)} (${num(n)})</option>`).join("");
  const credit = (key, text) => `<a href="${CREDITS[key]}" target="_blank" rel="noopener">${text}</a>`;
  $("src").innerHTML = t("contents", {
    guide: num(fromGuide), events: num(kinds[EVENT]), people: num(kinds[PERSON]), cbdb: num(core.n.cbdb), dila: num(core.n.dila), titles: num(core.n.kan),
    rulers: num(rulerList.length), books: num(core.n.books), millions: Math.round(core.n.chars / 1e6), objects: num(kinds[OBJECT]), pictures: num(pictures),
  }, credit).map(line => `<li>${line}</li>`).join("");
  $("cav").textContent = t("caution", num(undated));
  $("credit").innerHTML = `${t("credit", credit)}<br><br>${t("paintings")}`;
  $("chk").innerHTML = core.checks.map(c => `<li><b>${esc(c.where)}</b>${isChinese() ? `（${esc(c.status_zh)}）` : ` (${esc(c.status_en.toLowerCase())}). `}${esc(c[`finding_${LANG}`])}` +
    `${c.source ? ` <a href="${esc(c.source)}" target="_blank" rel="noopener">${t("sourceLink")}</a>` : ""}</li>`).join("");
  showState();
}

/** Put the state into the controls. */
function showState() {
  $("q").value = state.q;
  $("y1").value = state.y1 ?? "";
  $("y2").value = state.y2 ?? "";
  $("ty").value = state.ty;
  $("ho").value = state.ho;
  $("so").value = state.so;
  $("im").checked = state.im;
  $("mi").checked = state.mi;
}

/** Addresses look like #dynasty-tang, #read, #emperors, #emperor-tang-2, and #zh-dynasty-tang or #zh-read for the Chinese version. */
function writeAddress(ruler) {
  const place = state.kind === "read" ? "read" : state.kind === "emperors" ? (ruler ? `emperor-${ruler}` : "emperors") : onOwnPage() ? ownAddress() : state.dyn.length === 1 ? `dynasty-${core.dyn[state.dyn[0]][0]}` : "home";
  try { history.replaceState(null, "", `#${LANG}-${place}`); } catch { /* not allowed here */ }
}
function readAddress() {
  const m = location.hash.match(/^#(?:(zh|en)(?:-|$))?(.*)$/);
  if (!m) return {};
  const dynasty = core.dyn.findIndex(d => `dynasty-${d[0]}` === m[2]);
  return { language: m[1], dynasty, read: m[2] === "read" && !OFFLINE, page: [...PAGES, "home", "history", "search", "all"].find(p => p === m[2]), emperors: /^emperors?(-|$)/.test(m[2]), place: m[2], ruler: m[2].match(/^emperor-(.+)/)?.[1] };
}
function followAddress() {
  const { dynasty, read, emperors, ruler, page, place } = readAddress();
  if (place && openOwnPlace(place)) return;
  if (PAGES.includes(page)) state.kind = page;
  else if (page) Object.assign(state, emptyState());
  else if (read) state.kind = "read";
  else if (emperors) { state.kind = "emperors"; openRulerAtStart = ruler || ""; }
  else if (dynasty >= 0) { state.dyn = [dynasty]; if (onOwnPage()) state.kind = "all"; }
}
/** The address decides, then the reader's last choice, then the browser's language. */
function chooseLanguage() {
  const inAddress = location.hash.match(/^#(zh|en)(-|$)/);
  if (inAddress) return inAddress[1];
  try { const last = localStorage.getItem("cha-lang"); if (last === "en" || last === "zh") return last; } catch { /* storage is off */ }
  return navigator.language?.toLowerCase().startsWith("zh") ? "zh" : "en";
}

// ---------- Controls
function connectControls() {
  let timer;
  const later = () => { clearTimeout(timer); timer = setTimeout(run, 160); };
  /** Handle clicks on buttons inside a box, keeping the box scrolled where it was. */
  const onButton = (id, action) => $(id).addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button || !core) return;
    const scrolled = $(id).scrollLeft;
    action(button.dataset);
    if (id !== "guide") $(id).scrollLeft = scrolled;
  });

  $("lang").onclick = () => {
    setLanguage(isChinese() ? "en" : "zh");
    try { localStorage.setItem("cha-lang", LANG); } catch { /* storage is off */ }
    if (!core) return;
    writeAddress();
    run(true);
    if (state.kind === "read") openText(...reading);
    if (state.kind === "emperors") drawEmperors();
    drawOwnPage();
  };
  $("sf").onsubmit = event => { event.preventDefault(); clearTimeout(timer); run(); $("tabs").scrollIntoView(); };
  $("q").oninput = () => { state.q = $("q").value; if (onOwnPage()) state.kind = "all"; later(); };
  for (const id of ["y1", "y2"]) $(id).oninput = () => { state[id] = parseYear($(id).value); state.reign = ""; later(); };
  for (const id of ["ty", "ho", "so"]) $(id).onchange = () => { state[id] = $(id).value; run(); };
  for (const id of ["im", "mi"]) $(id).onchange = () => { state[id] = $(id).checked; run(); };
  $("clear").onclick = () => { Object.assign(state, emptyState()); showState(); writeAddress(); run(); };

  onButton("tl", ({ d }) => {
    const i = Number(d);
    state.dyn = state.dyn.includes(i) ? state.dyn.filter(x => x !== i) : [...state.dyn, i];
    if (onOwnPage()) state.kind = "all";
    if (state.reign) Object.assign(state, { reign: "", y1: null, y2: null });
    showState();
    writeAddress();
    run();
    $("tl").querySelector(`[data-d="${d}"]`).focus({ preventScroll: true });
  });
  onButton("reigns", ({ a, b, r }) => {
    if (state.reign === r + a) Object.assign(state, { reign: "", y1: null, y2: null });
    else Object.assign(state, { reign: r + a, y1: Number(a), y2: Number(b), so: "p" });
    showState();
    run();
  });
  onButton("tabs", ({ k }) => {
    if (k === "read" || k === "emperors") { goTo(k); writeAddress(); return; }
    state.kind = /^\d$/.test(k) ? Number(k) : k;
    run();
    writeAddress();
  });
  onButton("guide", ({ i, go, p, read, emperors }) => {
    if (emperors != null) { openEmperors(emperors); scrollTo(0, 0); }
    else if (i) openRecord(Number(i));
    else if (read) { openText(...reading); writeAddress(); scrollTo(0, 0); }
    else if (go != null) {
      state.dyn = [Number(go)];
      writeAddress();
      run();
      $("tl").querySelector("[aria-pressed=true]").scrollIntoView({ block: "nearest", inline: "center" });
      $("guide").scrollIntoView({ block: "start" });
    } else if (p) {
      Object.assign(state, emptyState(), { q: p });
      showState();
      run();
      scrollTo(0, 0);
    }
  });
  onButton("list", ({ i }) => { if (i) openRecord(Number(i)); });

  $("tl").addEventListener("scroll", () => { $("hills").style.transform = `translateX(${-$("tl").scrollLeft}px)`; }, { passive: true });
  let resizing;
  addEventListener("resize", () => { clearTimeout(resizing); resizing = setTimeout(() => core && drawHills(), 120); });
  $("still").onclick = () => {
    const stopped = $("scroll").classList.toggle("stopped");
    $("still").dataset.t = stopped ? "play" : "pause";
    $("still").textContent = t($("still").dataset.t);
  };
  $("more").onclick = () => { shown += 60; drawResults(); };
  $("x").onclick = () => $("dlg").close();
  $("dlg").onclick = event => { if (event.target === $("dlg")) $("dlg").close(); };
  document.addEventListener("error", event => { if (event.target.tagName === "IMG") event.target.remove(); }, true);
  addEventListener("hashchange", () => {
    if (!core) return;
    const { language } = readAddress();
    if (language && language !== LANG) setLanguage(language);
    followAddress();
    if ($("dlg").open) $("dlg").close();
    showState();
    if (state.kind === "read") openText(...reading); else run();
    drawOwnPage();
    scrollTo(0, 0);
    if (readAddress().page === "history") $("walk")?.scrollIntoView();
    if (state.kind === "emperors") { drawEmperors(); if (openRulerAtStart) openRuler(openRulerAtStart); }
  });
  connectExport();
}

function connectExport() {
  // Inside Claude, files are saved through its downloads feature. Anywhere else a normal download works.
  const save = async (filename, data) => {
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(new Blob([data], { type: "text/csv" }));
    anchor.download = filename;
    anchor.click();
  };
  let saveFile = save;
  if (window.claude?.use) window.claude.use("downloads").then(d => { $("csv").hidden = !d; saveFile = (filename, data) => d.save({ filename, data }); });
  else $("csv").hidden = false;
  $("csv").onclick = async () => {
    // A leading apostrophe stops spreadsheets from running a cell as a formula.
    const cell = v => `"${String(v ?? "").replace(/^(?=[=+@])/, "'").replace(/"/g, '""')}"`;
    const lines = [["Title", "Chinese", "From", "To", "Date", "Type", "By", "Holder", "Notes", "Link"],
      ...results.map(i => rows[i]).map(r => [r[TITLE], r[CHINESE_TITLE], r[START], r[END], date(r), typeName(r[TYPE]), author(r), holder(r), note(r), link(r)])];
    try { await saveFile("chinese-history-results.csv", `\ufeff${lines.map(l => l.map(cell).join(",")).join("\r\n")}`); } catch { /* the reader said no */ }
  };
}

// ---------- Start
async function startArchive() {
  setLanguage(chooseLanguage());
  connectControls();
  connectReader();
  connectEmperors();
  connectPages();
  connectToday();
  connectStories();
  connectMap();
  countVisit(); // at once, so that a reader on a slow line is counted too
  const hot = window.claude?.hot;
  hot?.snapshot(() => ({ state }));
  const begin = async kept => {
    try {
      core = await loadFile("core");
      const [traditional, simple] = core.t2s.map(s => [...s]);
      traditional.forEach((c, i) => { simplified[c] = simple[i]; });
      await addRecords(core.rows);
      if (kept?.state) Object.assign(state, kept.state); else followAddress();
      fillFilters();
      run();
      drawOwnPage();
      if (readAddress().page === "history") $("walk")?.scrollIntoView();
      $("tl").querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest", inline: "center" });
    } catch (error) {
      console.error(error);
      $("msg").textContent = t("failed");
      return;
    }
    await loadEverything();
  };
  if (hot?.ready) hot.ready(begin); else begin(hot?.data);
}
