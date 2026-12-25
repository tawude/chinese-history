// On this day: dated events, a ruler and a poem for every day of the year.
// The data is in site/extras.json, made by build.py from content/daily.csv and content/poems.csv.
"use strict";

let extras = null;   // extras.json: daily, poems, places, routes, images, stories
let dayShown = null; // [month, day] when the reader has chosen another day, otherwise today

const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const dayNumber = (month, day) => DAYS.slice(0, month - 1).reduce((a, b) => a + b, 0) + day - 1; // 0 to 365
function dayAt(number) {
  let rest = (number + 366) % 366, month = 0;
  while (rest >= DAYS[month]) rest -= DAYS[month++];
  return [month + 1, rest + 1];
}
const todayDate = () => { const now = new Date(); return [now.getMonth() + 1, now.getDate()]; };
const chosenDay = () => dayShown || todayDate();
const dayName = ([month, day]) => isChinese() ? `${month}月${day}日`
  : new Date(2024, month - 1, day).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const eventsOn = ([month, day]) => extras.daily.filter(e => e.month === month && e.day === day).sort((a, b) => a.year - b.year);

/** Everything for one day. The same day always gives the same ruler and poem. */
function dayContent(date) {
  const n = dayNumber(...date), withFaces = rulerList.filter(r => r.image && r.houseOf.key !== "legend" && r.houseOf.key !== "xia");
  const events = eventsOn(date);
  let coming = null;
  for (let i = 1; !events.length && !coming && i < 60; i++) if (eventsOn(dayAt(n + i)).length) coming = dayAt(n + i);
  return { events, coming, ruler: withFaces[(n * 53) % (withFaces.length || 1)], poem: extras.poems[(n * 5) % extras.poems.length] };
}
const poemLines = text => text.match(/[^，。？！]+[，。？！]/g) || [text];

function dayHtml(date) {
  const { events, coming, ruler, poem } = dayContent(date);
  const n = dayNumber(...date), language = LANG;
  const listed = (list) => `<ul class="dayevents">${list.map(e => `<li><b>${esc(t("year", e.year))}</b><span>${esc(e[`text_${language}`])}</span></li>`).join("")}</ul>`;
  const address = d => `#${language}-today-${d.join("-")}`;
  return `<div class="dayhead"><div><p class="kicker">${t("onThisDay")}</p><h2>${esc(dayName(date))}</h2></div>` +
    `<div class="nav"><a href="${address(dayAt(n - 1))}">${t("dayBefore")}</a>${dayShown ? `<a href="#${language}-today">${t("todayWord")}</a>` : ""}<a href="${address(dayAt(n + 1))}">${t("dayAfter")}</a></div></div>` +
    `<div class="day"><section class="dayevent"><h3>${t("dayEvents")}</h3>` +
    (events.length ? listed(events) : `<p>${t("noEvent")}</p>${coming ? `<p class="kicker">${t("comingUp", esc(dayName(coming)))}</p>${listed(eventsOn(coming))}` : ""}`) +
    `<button type="button" class="copypost" data-post="1">${t("copyPost")}</button></section>` +
    `<section class="daypoem"><h3>${t("dayPoem")}</h3><div class="verse" lang="zh">${poemLines(poem.text_zh).map(line => `<span>${esc(line)}</span>`).join("")}</div>` +
    `<p class="by"><b>${esc(isChinese() ? `《${poem.title_zh}》` : poem.title_en)}</b> ${esc(poem[`author_${language}`])}</p>${isChinese() ? "" : `<p>${esc(poem.sense_en)}</p>`}</section>` +
    (ruler ? `<section class="dayruler"><h3>${t("dayRuler")}</h3><button type="button" data-ruler="${ruler.id}">${face(ruler)}<span><b>${esc(said(ruler, "name"))}</b><span class="when">${esc(reignText(ruler))}</span>${esc(said(ruler, "note"))}</span></button></section>` : "") + "</div>";
}

/** A short text to paste into Douyin, Xiaohongshu, WeChat or anywhere else. */
function dayPost(date) {
  const { events, ruler, poem } = dayContent(date), site = "https://tawude.github.io/chinese-history/";
  const lines = events.map(e => `${t("year", e.year)}${t("colon")}${e[`text_${LANG}`]}`);
  if (!lines.length && ruler) lines.push(`${said(ruler, "name")}（${reignText(ruler)}）${t("colon")}${said(ruler, "note")}`);
  return isChinese()
    ? `【历史上的今天】${dayName(date)}\n\n${lines.join("\n")}\n\n今日一诗：\n${poemLines(poem.text_zh).join("\n")}\n——${poem.author_zh}《${poem.title_zh}》\n\n更多中国历史，请看「史海」：${site}\n#历史上的今天 #中国历史 #古诗词`
    : `On this day in Chinese history, ${dayName(date)}\n\n${lines.join("\n").replace(/（/g, " (").replace(/）/g, ")")}\n\nPoem of the day: "${poem.title_en}" by ${poem.author_en}\n${poemLines(poem.text_zh).join("\n")}\n${poem.sense_en}\n\nMore: ${site}\n#OnThisDay #ChineseHistory`;
}

function drawToday() {
  if (!extras) return;
  if (state.kind === "today") $("today").innerHTML = dayHtml(chosenDay()) + `<p class="small">${t("dayNote")}</p>`;
  const home = $("hometoday");
  if (home) home.innerHTML = dayHtml(todayDate());
}

function connectToday() {
  document.addEventListener("click", async event => {
    const button = event.target.closest?.("#today button, #hometoday button");
    if (!button) return;
    if (button.dataset.ruler) openRuler(button.dataset.ruler);
    if (button.dataset.post) {
      const text = dayPost(state.kind === "today" ? chosenDay() : todayDate());
      try { await navigator.clipboard.writeText(text); button.textContent = t("copied"); } catch { button.insertAdjacentHTML("afterend", `<textarea rows="8" readonly>${esc(text)}</textarea>`); }
    }
  });
}
