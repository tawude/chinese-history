// The emperors: every ruler by house, with portraits, and a window for each one.
// The data is site/rulers.json, made by build.py from content/houses.csv and content/rulers.csv.
"use strict";

let houses = [];               // each house has its rulers in order
const rulerList = [];          // every ruler, earliest house first
const rulerById = {};
const rulerFilter = { q: "", dyn: "" };
let openRulerAtStart = "";     // a ruler named in the address, shown once the data is here
let portraitsAsked = false;

const said = (item, field) => item[`${field}_${LANG}`] || "";
/** Years between two dates. There is no year 0. */
const yearsBetween = (a, b) => b - a - (a < 0 && b > 0 ? 1 : 0);

/** Fill the list, and give the catalogue one record for each ruler so that a search finds them. */
function prepareRulers(data) {
  houses = data;
  return houses.flatMap(house => house.rulers.map(ruler => {
    ruler.houseOf = house;
    ruler.place = rulerList.push(ruler) - 1;
    rulerById[ruler.id] = ruler;
    const record = [
      ruler.personal_en ? `${ruler.name_en}, ${ruler.personal_en}` : ruler.name_en,
      ruler.personal_zh ? `${ruler.name_zh} ${ruler.personal_zh}` : ruler.name_zh,
      ruler.start ?? null, ruler.end ?? null, "", 18, "", `${house.name_en}. ${ruler.note_en}`, wikipedia(ruler, "en"), 0, PERSON,
      [ruler.eras_en, ruler.eras_zh?.replace(/、/g, " "), ruler.title_zh].filter(Boolean).join(" "), [ruler.dyn], "n", "",
      [`${house.name_zh}。${ruler.note_zh}`, "", "", ""], [ruler.born ?? null, ruler.died ?? null, null],
    ];
    record.ruler = ruler.id;
    return record;
  }));
}

const wikipedia = (ruler, language) => language === "zh"
  ? `https://zh.wikipedia.org/w/index.php?search=${encodeURIComponent(ruler.personal_zh?.split("·").pop() && ruler.name_zh.length < 3 ? `${ruler.name_zh} ${ruler.personal_zh}` : ruler.name_zh)}`
  : `https://en.wikipedia.org/wiki/${encodeURIComponent((ruler.wiki || ruler.name_en).replace(/ /g, "_"))}`;

function reignText(ruler) {
  if (ruler.reign) return isChinese() ? `${ruler.reign.replace(/, /g, "，")}年` : ruler.reign;
  if (ruler.start == null) return t("noDate");
  return ruler.start === ruler.end ? t("year", ruler.start) : t("reignSpan", ruler.start, ruler.end);
}

// ---------- Portraits
// A picture kept in site/rulers/ comes first. Otherwise Wikipedia is asked for the main picture of each ruler's article.
const NOT_A_PORTRAIT = /\b(map|maps|tomb|tombs|mausoleum|coin|coins|seal|flag|territory|location|stele|dynasty|kingdom|kingdoms|empire|states)\b|\.svg|陵|墓|通宝|通寶|地图|地圖|疆域/i;

async function askForPortraits() {
  if (portraitsAsked) return;
  portraitsAsked = true;
  const wanted = rulerList.filter(r => !r.image && r.houseOf.key !== "legend");
  for (let i = 0; i < wanted.length; i += 50) {
    const group = wanted.slice(i, i + 50), titleOf = r => (r.wiki || r.name_en);
    try {
      const query = new URLSearchParams({ action: "query", format: "json", formatversion: "2", origin: "*", redirects: "1", prop: "pageimages",
        piprop: "thumbnail|name", pithumbsize: "330", pilimit: "50", titles: group.map(titleOf).join("|") });
      const { query: answer } = await (await fetch(`https://en.wikipedia.org/w/api.php?${query}`)).json();
      const moved = {}, pages = {};
      for (const { from, to } of [...(answer.normalized || []), ...(answer.redirects || [])]) moved[from] = to;
      for (const page of answer.pages || []) pages[page.title] = page;
      for (const ruler of group) {
        let name = titleOf(ruler);
        for (let step = 0; moved[name] && step < 4; step++) name = moved[name];
        const page = pages[name];
        if (!page?.thumbnail || NOT_A_PORTRAIT.test(page.pageimage.replace(/_/g, " "))) continue;
        ruler.image = page.thumbnail.source;
        ruler.image_page = `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(page.pageimage)}`;
        const frame = document.querySelector(`[data-ruler="${ruler.id}"] .face`);
        if (frame) frame.insertAdjacentHTML("beforeend", portraitTag(ruler));
      }
    } catch { return; /* No connection to Wikipedia: the paintings stay. */ }
  }
}
const portraitAddress = ruler => (OFFLINE && window.ARCHIVE_ART?.[ruler.image]) || ruler.image;
const portraitTag = ruler => ruler.image ? `<img class="portrait" loading="lazy" alt="" src="${esc(portraitAddress(ruler))}">` : "";
/** A ruler's portrait, over a name strip on the period's painting for those who have none. */
const face = ruler => `<span class="face"><img alt="" loading="lazy" src="${esc(smallArt(core.dyn[ruler.dyn][0]))}">` +
  `<span class="strip zh" lang="zh">${esc(ruler.name_zh.replace(/（.*?）/g, ""))}</span>${portraitTag(ruler)}</span>`;

// ---------- The page
function matchesRuler(ruler, words) {
  const house = ruler.houseOf;
  const text = ruler.text ??= normalise([ruler.name_en, ruler.name_zh, ruler.personal_en, ruler.personal_zh, ruler.title_zh, ruler.eras_en, ruler.eras_zh,
    ruler.note_en, ruler.note_zh, ruler.tomb_en, ruler.tomb_zh, house.name_en, house.name_zh, core.dyn[ruler.dyn][1], core.dyn[ruler.dyn][2]].join(" "));
  return words.every(word => {
    const year = /^-?\d{2,4}$/.test(word) ? Number(word) : null;
    return text.includes(word) || (year != null && ruler.start != null && ruler.start <= year && ruler.end >= year);
  });
}

function drawEmperors() {
  if (!houses.length) { $("emsg").textContent = t(loading ? "loading" : "failed"); return; }
  const imperial = rulerList.filter(r => r.houseOf.start >= -221 && r.houseOf.key !== "rebels");
  $("eintro").textContent = t("emperorsIntro", rulerList.length, houses.length);
  $("ed").innerHTML = `<option value="">${t("allPeriods")}</option>` + core.dyn.map((d, i) => [d, i]).filter(([, i]) => rulerList.some(r => r.dyn === i))
    .map(([, i]) => `<option value="${i}">${esc(dynastyName(i))}</option>`).join("");
  $("ed").value = rulerFilter.dyn;
  $("eq").value = rulerFilter.q;

  const longest = imperial.filter(r => !r.reign && r.start != null).sort((a, b) => yearsBetween(b.start, b.end) - yearsBetween(a.start, a.end)).slice(0, 6);
  $("elong").innerHTML = `<b>${t("longestReigns")}</b> ` + longest.map(r =>
    `<button type="button" data-ruler="${r.id}">${esc(said(r, "name"))} <span>${t("yearsLong", yearsBetween(r.start, r.end))}</span></button>`).join("");

  const words = normalise(rulerFilter.q).trim().split(/[\s,，、]+/).filter(Boolean);
  let found = 0;
  $("elist").innerHTML = houses.map(house => {
    const rulers = house.rulers.filter(r => (rulerFilter.dyn === "" || r.dyn === Number(rulerFilter.dyn)) && matchesRuler(r, words));
    if (!rulers.length) return "";
    found += rulers.length;
    const years = house.start == null ? "" : t("reignSpan", house.start, house.end);
    return `<section class="house"><header><h3>${esc(said(house, "name"))}</h3><p class="when">${esc([years, said(house, "capital") && t("capitalAt", said(house, "capital"))].filter(Boolean).join(isChinese() ? "，" : ". "))}</p>` +
      `<p>${esc(said(house, "note"))}</p></header><ul class="faces">` + rulers.map(r =>
        `<li><button type="button" data-ruler="${r.id}">${face(r)}<b>${esc(said(r, "name"))}</b>` +
        `<span class="zh">${esc(isChinese() ? r.personal_zh || r.title_zh || "" : r.name_zh)}</span><span class="when">${esc(reignText(r))}</span></button></li>`).join("") + "</ul></section>";
  }).join("");
  $("emsg").innerHTML = found ? `<b>${found}</b> ${t("rulersFound", found)}` : t("noRulers");
  askForPortraits();
}

/** Show the emperors, for one period or for all. */
function openEmperors(dynasty = "") {
  Object.assign(rulerFilter, { q: "", dyn: dynasty === "" ? "" : String(dynasty) });
  state.kind = "emperors";
  run();
  drawEmperors();
  writeAddress();
}

// ---------- One ruler
function openRuler(id) {
  const ruler = rulerById[id];
  if (!ruler) return;
  const house = ruler.houseOf, chinese = isChinese();
  const age = ruler.born != null && ruler.died != null ? yearsBetween(ruler.born, ruler.died) : null;
  const length = ruler.reign || ruler.start == null || ruler.start === ruler.end ? "" : t("yearsLong", yearsBetween(ruler.start, ruler.end));
  const facts = [
    [t("house"), said(house, "name")],
    [t("personalName"), chinese ? ruler.personal_zh : [ruler.personal_en, ruler.personal_zh].filter(Boolean).join(" ")],
    [t("titleHeld"), ruler.title_zh],
    [t("reigned"), [reignText(ruler), length].filter(Boolean).join(chinese ? "，" : ", ")],
    [t("bornLabel"), ruler.born == null ? "" : t("year", ruler.born)],
    [t("diedLabel"), ruler.died == null ? "" : t("year", ruler.died) + (age == null ? "" : t("aged", age))],
    [t("eraNames"), chinese ? ruler.eras_zh : ruler.eras_en && `${ruler.eras_en} (${ruler.eras_zh})`],
    [t("tomb"), chinese ? ruler.tomb_zh : ruler.tomb_en && `${ruler.tomb_en} (${ruler.tomb_zh})`],
    [t("capitalLabel"), said(house, "capital")],
  ].filter(f => f[1]);
  const events = ruler.start == null ? [] : rows.map((r, i) => [r, i])
    .filter(([r]) => r[KIND] === EVENT && r[START] >= ruler.start && r[START] <= ruler.end && r[DYNASTIES].includes(ruler.dyn)).sort(([a], [b]) => a[START] - b[START]).slice(0, 12);
  const before = rulerList[ruler.place - 1], after = rulerList[ruler.place + 1];
  $("dlg").setAttribute("aria-label", said(ruler, "name"));
  $("dt").innerHTML = `<div class="ruler">${face(ruler)}<div><h2>${esc(said(ruler, "name"))}</h2>` +
    `<div class="${chinese ? "o" : "zh"}">${esc(chinese ? ruler.name_en : ruler.name_zh)}</div><p class="tale">${esc(said(ruler, "note"))}</p></div></div>` +
    `<dl>${facts.map(([name, value]) => `<dt>${name}</dt><dd>${esc(value)}</dd>`).join("")}</dl>` +
    (events.length ? `<h3>${t("inThisReign")}</h3><ul class="reignevents">${events.map(([r, i]) => `<li><span>${esc(yearSpan(r))}</span><button type="button" data-event="${i}">${esc(title(r))}</button></li>`).join("")}</ul>` : "") +
    `<div class="row">` +
    (ruler.start == null ? "" : `<button type="button" data-years="1">${t("allFromReign")}</button>`) +
    `<a class="go" href="${esc(wikipedia(ruler, LANG))}" target="_blank" rel="noopener">${t("onWikipedia")}</a>` +
    (ruler.image_page ? `<a class="pic" href="${esc(ruler.image_page)}" target="_blank" rel="noopener">${t("aboutPicture")}</a>` : "") + "</div>" +
    `<div class="row turn">${before ? `<button type="button" data-ruler="${before.id}">${esc(t("before", said(before, "name")))}</button>` : ""}` +
    `${after ? `<button type="button" data-ruler="${after.id}">${esc(t("after", said(after, "name")))}</button>` : ""}</div>` +
    `<p class="o">${t("portraitNote")}</p>`;
  $("dt").onclick = event => {
    const { ruler: next, event: record, years } = event.target.closest("button")?.dataset || {};
    if (next) openRuler(next);
    else if (record) openRecord(Number(record));
    else if (years) {
      Object.assign(state, emptyState(), { y1: ruler.start, y2: ruler.end, dyn: [ruler.dyn], so: "p" });
      $("dlg").close();
      showState();
      writeAddress();
      run();
      scrollTo(0, 0);
    }
  };
  if (!$("dlg").open) $("dlg").showModal();
  $("dlg").scrollTop = 0;
  if (state.kind === "emperors") writeAddress(id);
  askForPortraits();
}

function connectEmperors() {
  let timer;
  $("ef").onsubmit = event => event.preventDefault();
  $("eq").oninput = () => { clearTimeout(timer); timer = setTimeout(() => { rulerFilter.q = $("eq").value; const at = $("eq").selectionStart; drawEmperors(); $("eq").setSelectionRange(at, at); }, 180); };
  $("ed").onchange = () => { rulerFilter.dyn = $("ed").value; drawEmperors(); };
  $("emperors").addEventListener("click", event => {
    const id = event.target.closest("button")?.dataset.ruler;
    if (id) openRuler(id);
  });
  $("dlg").addEventListener("close", () => { $("dt").onclick = null; if (core && state.kind === "emperors") writeAddress(); });
}
