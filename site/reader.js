// The full-text library: choosing a book, reading a chapter, and searching inside the books.
"use strict";

// lib.json holds one entry per book:
// [id, title, English title, dynasty number, author, parts, "s" simplified or "t" traditional, characters]
// Each part is [file number, position of its first chapter in that file, [chapter titles]].
// A file such as t/011.json is a list of [chapter title, text].
let library = [];
let reading = [0, 0]; // book, chapter
let request = 0;      // so that a slow chapter never replaces a newer one
let searchRun = 0;    // goes up with every search, and with Stop, which ends the one before
const variants = {};  // simplified character -> its traditional forms
const files = new Map();
const STANDARD_HISTORIES = new Set(("史记 汉书 后汉书 三国志 晋书 宋书 南齐书 梁书 陈书 魏书 北齐书 周书 南史 北史 隋书 旧唐书 新唐书 " +
  "旧五代史 新五代史 宋史 辽史 金史 元史 明史 清史稿 资治通鉴 续资治通鉴").split(" "));

const textAddress = n => `t/${String(n).padStart(3, "0")}.json`;
/** Some texts came with pieces of web page code in them. */
const withoutCode = text => text.replace(/<br\s*\/?>/gi, "\n").replace(/<\/?(strong|span|a|em)\b[^<>]*>/gi, "");
async function textFile(n) {
  if (files.has(n)) return files.get(n);
  const response = await fetch(textAddress(n));
  if (!response.ok) throw new Error(response.status);
  const data = await response.json();
  if (files.size > 5) files.delete(files.keys().next().value); // keep only a few in memory
  files.set(n, data);
  return data;
}
const chaptersOf = b => library[b][5].flatMap(([file, first, titles]) => titles.map((name, i) => ({ file, place: first + i, name })));
const bookName = book => isChinese() ? simplify(book[1]) : `${book[1]} ${book[2]}`;

/** A pattern that matches a word in simplified or traditional characters. */
const pattern = words => new RegExp([...words].map(c => {
  const simple = simplified[c] || c;
  return variants[simple] ? `[${simple}${variants[simple]}]` : c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}).join(""), "g");

/** Called once with lib.json. Links books to catalogue records and returns records for the rest. */
function prepareLibrary(data) {
  library = data;
  for (const [traditional, simple] of Object.entries(simplified)) variants[simple] = (variants[simple] || "") + traditional;
  const shiji = library.findIndex(book => book[1] === "史记");
  if (shiji > 0) reading = [shiji, 0];
  const known = {};
  rows.forEach((r, i) => { if (r[KIND] === BOOK && r[CHINESE_TITLE]) known[normalise(r[CHINESE_TITLE])] ??= i; });
  const extra = [];
  library.forEach((book, b) => {
    const i = known[normalise(book[1])];
    if (i != null) { rows[i].book = b; return; }
    const dynasty = core.dyn[book[3]];
    const r = [book[2], book[1], dynasty?.[3] ?? null, dynasty?.[4] ?? null, dynasty?.[1] || "", 1, "", `Full text, ${num(book[7])} characters.`, "", 0, BOOK, book[4],
      dynasty ? [book[3]] : [], "n", "Read here"];
    r.book = b;
    extra.push(r);
  });
  fillBookMenus();
  return extra;
}

function fillBookMenus() {
  if (!library.length) return;
  const chosen = $("fb").value;
  const groups = prefix => core.dyn.map((d, k) => {
    const books = library.map((book, b) => [book, b]).filter(([book]) => book[3] === k);
    return books.length ? `<optgroup label="${esc(dynastyName(k))}">${books.map(([book, b]) => `<option value="${prefix}${b}">${esc(bookName(book))}</option>`).join("")}</optgroup>` : "";
  }).join("");
  $("bk").innerHTML = groups("");
  $("bk").value = reading[0];
  $("fb").innerHTML = `<option value="h">${t("histories")}</option><option value="all">${t("allBooks", num(library.length))}</option>` +
    core.dyn.map((d, k) => library.some(book => book[3] === k) ? `<option value="d${k}">${esc(t("booksOf", dynastyName(k)))}</option>` : "").join("") + groups("b");
  $("fb").value = chosen || "h";
}

/** Show one chapter. words, if given, are marked in the text. */
let listedBook = -1;
/** The chapters of the open book, or those that match the box above them. Very long lists show the part around the open chapter. */
function listChapters() {
  const [b, c] = reading, all = chaptersOf(b).map((x, i) => [x.name, i]), word = normalise($("cf").value).trim(), MOST = 600;
  let rows = word ? all.filter(([name]) => normalise(name).includes(word)) : all;
  const more = rows.length - MOST;
  if (more > 0) { const first = word ? 0 : Math.max(0, Math.min(c - MOST / 2, more)); rows = rows.slice(first, first + MOST); }
  $("ch").innerHTML = rows.map(([name, i]) => `<li><button type="button" data-c="${i}" aria-current="${i === c}">${esc(han(name))}</button></li>`).join("") +
    (more > 0 ? `<li class="small">${t("moreChapters", num(more))}</li>` : "") + (rows.length ? "" : `<li class="small">${t("noChapters")}</li>`);
}

async function openText(b, c, words) {
  state.kind = "read";
  reading = [b, c];
  run();
  if (!library.length) { $("tx").textContent = t("loadingLibrary"); return; }
  const book = library[b], chapters = chaptersOf(b), chapter = chapters[c];
  $("bk").value = b;
  if (listedBook !== b) { listedBook = b; $("cf").value = ""; }
  $("cf").hidden = chapters.length < 12;
  listChapters();
  const current = $("ch").querySelector("[aria-current=true]");
  if (current) $("ch").scrollTop = current.offsetTop - $("ch").offsetTop - 60;

  const mine = ++request;
  $("tx").innerHTML = `<small>${t("loading")}</small>`;
  let text;
  try { text = (await textFile(chapter.file))[chapter.place][1]; text = withoutCode(text); } catch {
    if (mine === request) $("tx").innerHTML = `<small>${t("chapterFailed")}</small>`;
    return;
  }
  if (mine !== request) return;
  const mark = s => words ? esc(s).replace(pattern(esc(words)), m => `<mark>${m}</mark>`) : esc(s);
  $("tx").innerHTML = `<h2>${esc(book[1])}</h2><small>${esc([isChinese() ? "" : book[2], book[4], chapter.name].filter(Boolean).join(" · "))}</small>` +
    text.split(/\n{2,}|\n(?=【)/).map(p => `<p>${mark(p)}</p>`).join("") +
    (c + 1 < chapters.length ? `<div class="nav"><button type="button" id="nx">${t("nextChapter")}</button></div>` : "");
  if ($("nx")) $("nx").onclick = () => { openText(b, c + 1); $("rd").scrollIntoView(); };
  $("tx").querySelector("mark")?.scrollIntoView({ block: "center" });
}

async function searchTexts(words) {
  const mine = ++searchRun;
  $("stop").hidden = false;
  $("hits").innerHTML = "";
  $("hits").dataset.words = words;
  $("fmsg").textContent = t("searching");

  const scope = $("fb").value;
  const wanted = (book, b) => scope === "all" || (scope === "h" && STANDARD_HISTORIES.has(book[1])) || scope === `b${b}` || scope === `d${book[3]}`;
  const chaptersByFile = new Map();
  library.forEach((book, b) => {
    if (!wanted(book, b)) return;
    chaptersOf(b).forEach((chapter, c) => {
      if (!chaptersByFile.has(chapter.file)) chaptersByFile.set(chapter.file, []);
      chaptersByFile.get(chapter.file).push({ b, c, ...chapter });
    });
  });

  const queue = [...chaptersByFile.keys()], total = queue.length, find = pattern(words);
  let done = 0, matches = 0, listed = 0, failed = 0;
  const worker = async () => {
    while (queue.length && mine === searchRun) {
      const n = queue.shift();
      let data;
      try {
        // Not kept in memory: a search of everything reads far more than a phone can hold.
        const response = files.has(n) ? null : await fetch(textAddress(n));
        data = response ? await response.json() : files.get(n);
      } catch { failed++; continue; }
      if (mine !== searchRun) return;
      let html = "";
      for (const { b, c, place, name } of chaptersByFile.get(n)) {
        const text = withoutCode(data[place][1]), found = [...text.matchAll(find)];
        if (!found.length) continue;
        matches += found.length;
        if (listed++ >= 300) continue;
        const at = found[0].index, word = found[0][0];
        html += `<li><button type="button" data-b="${b}" data-c="${c}"><b class="zh">${esc(library[b][1])}</b> ${esc(name)}, ${t("found", num(found.length))}<br>` +
          `<span class="zh">…${esc(text.slice(Math.max(0, at - 18), at))}<mark>${esc(word)}</mark>${esc(text.slice(at + word.length, at + 40))}…</span></button></li>`;
      }
      done++;
      $("hits").insertAdjacentHTML("beforeend", html);
      $("fmsg").textContent = t("progress", done, total, num(matches));
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  if (mine !== searchRun) return;
  $("stop").hidden = true;
  $("fmsg").textContent = [t("matches", num(matches), words), listed > 300 ? t("first300") : "",
    failed ? t("partsFailed", failed) : "", !matches && /[a-z]/i.test(words) ? t("useChinese") : ""].filter(Boolean).join(isChinese() ? "" : " ");
}

function connectReader() {
  $("bk").onchange = () => openText(Number($("bk").value), 0);
  let waiting;
  $("cf").oninput = () => { clearTimeout(waiting); waiting = setTimeout(listChapters, 150); };
  $("ch").onclick = event => {
    const button = event.target.closest("[data-c]");
    if (!button) return;
    openText(reading[0], Number(button.dataset.c));
    if (innerWidth < 760) $("tx").scrollIntoView();
  };
  $("hits").onclick = event => {
    const button = event.target.closest("[data-b]");
    if (button) openText(Number(button.dataset.b), Number(button.dataset.c), $("hits").dataset.words);
  };
  $("stop").onclick = () => { searchRun++; $("stop").hidden = true; $("fmsg").textContent += ` ${t("stopped")}`; };
  $("ff").onsubmit = event => {
    event.preventDefault();
    const words = $("fq").value.trim();
    if (words && library.length) searchTexts(words);
  };
}
