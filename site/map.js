// The map: capitals, cities, battles and routes on a physical map without borders, because borders moved with every dynasty.
// site/map.json holds the land, lakes and rivers (Natural Earth). Places and routes come from content/places.csv and content/routes.csv.
"use strict";

let ground = null;                                    // map.json
const mapState = { dyn: 8, kinds: new Set(["capital", "city", "battle", "site"]), chosen: null, routes: true };
const VIEWS = { china: [590, -545, 540, 380], roads: [255, -575, 890, 640] };
let view = [...VIEWS.china];                          // left, top, width, height in map units

const STRETCH = 8.2;                                  // map units for one degree of longitude; a degree of latitude is 10
const toMap = (latitude, longitude) => [longitude * STRETCH, -latitude * 10];
// Ranges as [English, Chinese, peaks as latitude,longitude], and names of waters and deserts as [English, Chinese, latitude, longitude].
const RANGES = [["Himalaya", "喜马拉雅山", "30.5,79 29.5,81.5 28.6,84 28,87 28.2,90 28.6,93"], ["Kunlun", "昆仑山", "36,79 36.2,82 36.4,85 36,89 35.8,93 35.4,97"],
  ["Tianshan", "天山", "41.6,77 42.3,80 43,83 43.4,86 43.2,89.5"], ["Altai", "阿尔泰山", "49,87.5 47.8,90 46.6,92.6"], ["Qilian", "祁连山", "38.9,97.3 38.2,99.4 37.5,101.4"],
  ["Qinling", "秦岭", "33.9,105.6 33.7,107.4 33.6,109.6"], ["Taihang", "太行山", "39.2,113.9 37.6,113.5 36.2,113.4"], ["Hengduan", "横断山", "31.5,99 29.7,99.3 27.8,99.2"],
  ["Greater Khingan", "大兴安岭", "50.5,121.7 48.2,120.6 46,119.4"], ["Nanling", "南岭", "25,111.6 24.9,113.6 24.8,115.4"]];
const NAMES = [["Yellow River", "黄河", 40.75, 109.3], ["Yangtze", "长江", 29.1, 108.6], ["Gobi", "戈壁", 43.6, 104.5], ["Taklamakan", "塔克拉玛干", 38.9, 82.6], ["Tibetan Plateau", "青藏高原", 33, 88],
  ["Yellow Sea", "黄海", 35.6, 122.9], ["East China Sea", "东海", 28.6, 125], ["South China Sea", "南海", 15.8, 114.8], ["Bay of Bengal", "孟加拉湾", 14.5, 88.2], ["Arabian Sea", "阿拉伯海", 15.5, 64.5], ["Indian Ocean", "印度洋", -4.5, 74]];

const shownPlaces = () => extras.places.map((p, i) => [p, i]).filter(([p]) => mapState.kinds.has(p.kind) && (mapState.dyn === "" || p.dynasties.includes(mapState.dyn)));
const shownRoutes = () => mapState.routes ? extras.routes.filter(r => mapState.dyn === "" || r.dynasties.includes(mapState.dyn)) : [];
const placeYears = p => p.start == null ? "" : p.end == null ? t("sinceYear", t("year", p.start)) : p.start === p.end ? t("year", p.start) : t("reignSpan", p.start, p.end);

function markShape(kind) {
  if (kind === "capital") return '<path d="M0 -8L8 0L0 8L-8 0Z"/><circle r="2.4" class="dot"/>';
  if (kind === "battle") return '<path d="M-6 -6L6 6M6 -6L-6 6" class="cross"/>';
  if (kind === "city") return '<circle r="5"/>';
  return '<path d="M0 -7L6.5 5H-6.5Z"/>';
}

function drawMapPage() {
  if (state.kind !== "map") return;
  if (!extras || !ground) { $("map").innerHTML = `<p>${t("loading")}</p>`; return; }
  const word = pair => pair[isChinese() ? 1 : 0];
  $("map").innerHTML = `<h2>${t("mapTitle")}</h2><p class="lead">${t("mapIntro")}</p>` +
    `<div class="mapdyn" role="group" aria-label="${t("period")}">${[["", t("allPeriods")], ...core.dyn.map((d, i) => [i, shortName(i)])].map(([i, name]) =>
      `<button type="button" data-dyn="${i}" aria-pressed="${mapState.dyn === i}">${esc(name)}</button>`).join("")}</div>` +
    `<div class="mapbox"><svg id="chart" role="img" aria-label="${t("mapTitle")}" tabindex="0">` +
    `<g class="ground"><path class="land" d="${ground.land}"/><path class="river" d="${ground.rivers}"/><path class="lake" d="${ground.lakes}"/></g>` +
    `<g class="ranges">${RANGES.map(r => r[2].split(" ").map((p, i) => { const [x, y] = toMap(...p.split(",").map(Number)), h = 9 + (i * 7) % 4; return `<path d="M${x - h} ${y + 5}Q${x - 3} ${y - 2} ${x} ${y - h}Q${x + 3} ${y - 3} ${x + h} ${y + 5}"/><path d="M${x + h * .4} ${y + 6}Q${x + h * .8} ${y - 1} ${x + h} ${y - h * .5}Q${x + h * 1.2} ${y} ${x + h * 1.7} ${y + 6}"/>`; }).join("")).join("")}</g>` +
    `<g class="names">${[...NAMES.map(n => [word(n), n[2], n[3], ""]), ...RANGES.map(r => { const m = r[2].split(" ")[r[2].split(" ").length >> 1].split(",").map(Number); return [word(r), m[0] - 1.4, m[1], "hill"]; })]
      .map(([name, a, b, kind]) => { const [x, y] = toMap(a, b); return `<g class="fixed ${kind}" data-x="${x}" data-y="${y}"><text text-anchor="middle">${esc(name)}</text></g>`; }).join("")}</g>` +
    '<g id="routes"></g><g id="marks"></g></svg>' +
    `<div class="mapbuttons"><button type="button" data-zoom="0.7" aria-label="${t("zoomIn")}">+</button><button type="button" data-zoom="1.43" aria-label="${t("zoomOut")}">−</button>` +
    `<button type="button" data-view="china">${t("viewChina")}</button><button type="button" data-view="roads">${t("viewRoads")}</button></div><div id="mapcard" role="status" hidden></div></div>` +
    `<div class="legend">${[["capital", "kindCapital"], ["city", "kindCity"], ["battle", "kindBattle"], ["site", "kindSite"]].map(([kind, name]) =>
      `<label><input type="checkbox" data-kind="${kind}" ${mapState.kinds.has(kind) ? "checked" : ""}><svg viewBox="-10 -10 20 20" class="mark ${kind}" aria-hidden="true">${markShape(kind)}</svg>${t(name)}</label>`).join("")}` +
    `<label><input type="checkbox" data-kind="routes" ${mapState.routes ? "checked" : ""}><svg viewBox="-10 -10 20 20" class="mark" aria-hidden="true"><path class="route" d="M-9 5Q0 -9 9 0"/></svg>${t("kindRoute")}</label></div>` +
    `<div id="maplist"></div><p class="small">${t("mapNote")}</p>`;
  connectChart();
  drawMarks();
}

function drawMarks() {
  $("routes").innerHTML = shownRoutes().map(r => {
    const d = `M${r.points.split(";").map(p => toMap(...p.split(",").map(Number)).map(v => v.toFixed(1)).join(" ")).join("L")}`;
    return `<g data-route="${r.key}" class="${mapState.chosen === r.key ? "chosen" : ""}"><path class="route" d="${d}"/><path class="hit" d="${d}"><title>${esc(said(r, "name"))}</title></path></g>`;
  }).join("");
  $("marks").innerHTML = shownPlaces().map(([p, i]) => {
    const [x, y] = toMap(p.latitude, p.longitude);
    return `<g class="fixed mark ${p.kind}${mapState.chosen === i ? " chosen" : ""}" data-x="${x}" data-y="${y}" data-mark="${i}"><circle class="hit" r="13"/>${markShape(p.kind)}<text>${esc(said(p, "name").replace(/ ?[（(].*/, ""))}</text></g>`;
  }).join("");
  const listed = (title, items) => items.length ? `<section><h3>${title}</h3><div>${items.join("")}</div></section>` : "";
  $("maplist").innerHTML = listed(t("placesListed"), shownPlaces().sort(([a], [b]) => (a.start ?? -1e6) - (b.start ?? -1e6)).map(([p, i]) => `<button type="button" data-mark="${i}">${esc(said(p, "name"))} <span>${esc(placeYears(p))}</span></button>`)) +
    listed(t("kindRoute"), shownRoutes().map(r => `<button type="button" data-route="${r.key}">${esc(said(r, "name"))} <span>${esc(placeYears(r))}</span></button>`));
  setView();
  drawCard();
}

/** Show the part of the map in view. Marks and words keep their size, and words that would touch are left out. */
function setView() {
  const chart = $("chart"), box = chart.getBoundingClientRect();
  if (!box.width) return;
  const middle = [view[0] + view[2] / 2, view[1] + view[3] / 2];
  view[2] = Math.min(980, Math.max(60, view[2]));
  view[3] = view[2] * box.height / box.width;
  view[0] = Math.min(1246 - view[2] / 2, Math.max(180 - view[2] / 2, middle[0] - view[2] / 2));
  view[1] = Math.min(140 - view[3] / 2, Math.max(-600 - view[3] / 2, middle[1] - view[3] / 2));
  chart.setAttribute("viewBox", view.join(" "));
  const unit = view[2] / box.width, taken = [];
  chart.style.setProperty("--unit", unit);
  const free = (x, y, w, h) => { const b = [x, y, x + w, y + h]; if (taken.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) return false; taken.push(b); return true; };
  const place = node => { const x = Number(node.dataset.x), y = Number(node.dataset.y); node.setAttribute("transform", `translate(${x} ${y}) scale(${unit})`); return [(x - view[0]) / unit, (y - view[1]) / unit]; };
  const width = (text, size) => [...text].reduce((n, c) => n + (c > "\u2e80" ? size : size * .54), 0);
  const marks = [...chart.querySelectorAll("#marks .fixed")];
  for (const node of marks) { const [x, y] = place(node); taken.push([x - 7, y - 7, x + 7, y + 7]); }
  const rank = node => node.classList.contains("chosen") ? 0 : node.classList.contains("capital") ? 1 : node.classList.contains("battle") ? 3 : 2;
  for (const node of marks.sort((a, b) => rank(a) - rank(b))) {
    const text = node.querySelector("text"), x = (node.dataset.x - view[0]) / unit, y = (node.dataset.y - view[1]) / unit, w = width(text.textContent, 15) + 4;
    const spot = [[11, 5, "start", x + 10, y - 9], [-11, 5, "end", x - 10 - w, y - 9], [0, -13, "middle", x - w / 2, y - 27], [0, 23, "middle", x - w / 2, y + 9]].find(([, , , a, b]) => free(a, b, w, 18));
    text.style.display = spot ? "" : "none";
    if (spot) { text.setAttribute("x", spot[0]); text.setAttribute("y", spot[1]); text.setAttribute("text-anchor", spot[2]); }
  }
  for (const node of chart.querySelectorAll(".names .fixed")) {
    const [x, y] = place(node), w = width(node.textContent, 14);
    node.style.display = free(x - w / 2, y - 13, w, 17) ? "" : "none";
  }
}

function drawCard() {
  const chosen = mapState.chosen, item = typeof chosen === "number" ? extras.places[chosen] : extras.routes.find(r => r.key === chosen);
  $("mapcard").hidden = !item;
  if (!item) return;
  $("mapcard").innerHTML = `<button type="button" data-close="1" aria-label="${t("close")}">×</button><h3>${esc(said(item, "name"))}</h3><p class="when">${esc(placeYears(item))}</p><p>${esc(said(item, "note"))}</p>` +
    `<a href="#${LANG}-home" data-try="${esc(item.name_zh.replace(/[（：].*/, "").replace(/^郑和下西洋$/, "郑和"))}">${t("searchForThis")}</a>`;
}

function choose(what, move) {
  mapState.chosen = what;
  if (move && typeof what === "number") {
    const [x, y] = toMap(extras.places[what].latitude, extras.places[what].longitude);
    if (view[2] > 420) { view[2] = 420; view[3] = 300; }
    view[0] = x - view[2] / 2; view[1] = y - view[3] / 2;
  } else if (move) {
    const points = extras.routes.find(r => r.key === what).points.split(";").map(p => toMap(...p.split(",").map(Number)));
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]), box = $("chart").getBoundingClientRect(), shape = box.width / box.height;
    const w = Math.max((Math.max(...xs) - Math.min(...xs)) * 1.2, (Math.max(...ys) - Math.min(...ys)) * 1.25 * shape), h = w / shape;
    view = [(Math.max(...xs) + Math.min(...xs) - w) / 2, (Math.max(...ys) + Math.min(...ys) - h) / 2, w, h];
  }
  drawMarks();
}

function zoom(by, at) {
  const [x, y] = at || [view[0] + view[2] / 2, view[1] + view[3] / 2], w = Math.min(980, Math.max(60, view[2] * by)), k = w / view[2];
  view = [x - (x - view[0]) * k, y - (y - view[1]) * k, w, view[3] * k];
  setView();
}

function connectChart() {
  const chart = $("chart"), fingers = new Map();
  let moved = 0, spread = 0, waiting = false;
  const redraw = () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; if ($("chart")) setView(); }); } };
  const at = event => { const b = chart.getBoundingClientRect(); return [view[0] + (event.clientX - b.left) / b.width * view[2], view[1] + (event.clientY - b.top) / b.height * view[3]]; };
  chart.addEventListener("wheel", event => { event.preventDefault(); zoom(event.deltaY > 0 ? 1.18 : .85, at(event)); }, { passive: false });
  chart.addEventListener("pointerdown", event => { fingers.set(event.pointerId, [event.clientX, event.clientY]); moved = 0; spread = 0; });
  chart.addEventListener("pointermove", event => {
    const last = fingers.get(event.pointerId);
    if (!last) return;
    const dx = event.clientX - last[0], dy = event.clientY - last[1];
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 6 && !chart.hasPointerCapture(event.pointerId)) chart.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, [event.clientX, event.clientY]);
    const unit = view[2] / chart.getBoundingClientRect().width;
    if (fingers.size === 1) { view[0] -= dx * unit; view[1] -= dy * unit; } else {
      const [a, b] = [...fingers.values()], now = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (spread) zoom(spread / now, at({ clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2 }));
      spread = now;
    }
    redraw();
  });
  const lift = event => { fingers.delete(event.pointerId); spread = 0; };
  chart.addEventListener("pointerup", lift);
  chart.addEventListener("pointercancel", lift);
  chart.addEventListener("click", event => {
    if (moved > 6) return;
    const { mark, route } = event.target.closest("[data-mark], [data-route]")?.dataset || {};
    choose(mark != null ? Number(mark) : route || null);
  });
  chart.addEventListener("keydown", event => {
    const step = view[2] / 8, move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (move) { view[0] += move[0]; view[1] += move[1]; setView(); } else if (event.key === "+" || event.key === "=") zoom(.7); else if (event.key === "-") zoom(1.43); else return;
    event.preventDefault();
  });
}

function connectMap() {
  $("map").addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    const { dyn, zoom: by, view: name, mark, route, close } = button.dataset;
    if (dyn != null) {
      mapState.dyn = dyn === "" ? "" : Number(dyn);
      mapState.chosen = null;
      for (const b of $("map").querySelectorAll("[data-dyn]")) b.setAttribute("aria-pressed", String(b.dataset.dyn === dyn));
      drawMarks();
      writeAddress();
    } else if (by) zoom(Number(by));
    else if (name) { view = [...VIEWS[name]]; setView(); }
    else if (close) choose(null);
    else if (mark != null || route) { choose(mark != null ? Number(mark) : route, true); $("chart").scrollIntoView({ block: "center" }); }
  });
  $("map").addEventListener("change", event => {
    const kind = event.target.dataset.kind;
    if (!kind) return;
    if (kind === "routes") mapState.routes = event.target.checked;
    else if (event.target.checked) mapState.kinds.add(kind); else mapState.kinds.delete(kind);
    drawMarks();
  });
  addEventListener("resize", () => { if ($("chart")) setView(); });
}

/** Open the map at a place or routes named in a story. */
function openMapAt(name, routes) {
  const i = extras.places.findIndex(p => p.name_en === name), first = routes?.split(" ")[0];
  mapState.dyn = (first ? extras.routes.find(r => r.key === first) : extras.places[i])?.dynasties[0] ?? "";
  mapState.chosen = null;
  drawMapPage();
  if (first) choose(first, true); else if (i >= 0) choose(i, true);
}
