// Story pages. Each story is a pair of text files in content/stories/, such as su-shi.en.md and su-shi.zh.md.
"use strict";

let storyPeriod = ""; // the dynasty chosen on the list of stories, or ""
let storyOpen = ""; // the key of the story on the screen, or "" for the list

const pictureOf = key => { const p = extras.images[key]; return p ? ((OFFLINE && window.ARCHIVE_ART?.[p.image]) || p.image) : ""; };
const storyKeys = () => Object.keys(extras.stories).sort((a, b) => parseInt(extras.stories[a].en.years) - parseInt(extras.stories[b].en.years));
const storyYears = story => { const [first, last] = story.en.years.split(" ").map(Number); return first === last ? t("year", first) : t("reignSpan", first, last); };
/** [words](https://address) and *slanted words* are the only marks allowed inside a paragraph. */
const inline = text => esc(text).replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/\*([^*]+)\*/g, "<i>$1</i>");

const storyCard = key => {
  const story = extras.stories[key], words = story[LANG];
  return `<a class="storycard" href="#${LANG}-story-${key}"><span class="pic"><img loading="lazy" alt="" src="${esc(pictureOf(words.image))}"></span>` +
    `<span class="words"><span class="when">${esc(storyYears(story))}</span><b>${esc(words.title)}</b><span>${esc(words.intro)}</span></span></a>`;
};

function figure(caption, key) {
  const p = extras.images[key];
  return `<figure${p.image.startsWith("rulers/") ? ' class="portrait-figure"' : ""}><img loading="lazy" alt="${esc(caption)}" src="${esc(pictureOf(key))}"><figcaption>${esc(caption)} <a href="${esc(p.image_page)}" target="_blank" rel="noopener">${t("pictureBy", esc(p.image_credit))}</a></figcaption></figure>`;
}

function drawStories() {
  if (!extras || state.kind !== "stories") return;
  const story = extras.stories[storyOpen];
  if (!story) {
    storyOpen = "";
    const periodOf = key => { const words = extras.stories[key].en; return core.dyn.findIndex(d => d[0] === (words.period || words.banner)); };
    const periods = [...new Set(storyKeys().map(periodOf))].sort((a, b) => a - b), shown = storyKeys().filter(key => storyPeriod === "" || periodOf(key) === storyPeriod);
    const chooser = `<div class="mapdyn" role="group" aria-label="${t("period")}">${[["", t("allPeriods")], ...periods.map(i => [i, shortName(i)])].map(([i, name]) =>
      `<button type="button" data-period="${i}" aria-pressed="${storyPeriod === i}">${esc(name)}</button>`).join("")}</div>`;
    $("stories").innerHTML = `<h2>${t("storiesTitle")}</h2><p class="lead">${t("storiesIntro")}</p>${chooser}<div class="storylist">${shown.map(storyCard).join("")}</div>`;
    return;
  }
  const words = story[LANG], keys = storyKeys(), next = keys[(keys.indexOf(storyOpen) + 1) % keys.length];
  const rulers = (words.rulers || "").split(" ").map(id => rulerById[id]).filter(Boolean);
  const body = words.blocks.map(([kind, a, b]) => kind === "h" ? `<h3>${inline(a)}</h3>` : kind === "image" ? figure(a, b)
    : kind === "list" ? `<ul>${a.map(line => `<li>${inline(line)}</li>`).join("")}</ul>` : `<p>${inline(a)}</p>`).join("");
  $("stories").innerHTML = `<article class="tale-page"><header><img alt="" src="${esc(words.banner ? artAddress(words.banner) : pictureOf(words.image))}"><div><p class="kicker">${esc(storyYears(story))}</p><h2>${esc(words.title)}</h2><p class="lead">${esc(words.intro)}</p></div></header>` +
    `<div class="taletext">${body}</div>` +
    (rulers.length ? `<h3>${t("peopleInStory")}</h3><ul class="faces small">${rulers.map(r => `<li><button type="button" data-ruler="${r.id}">${face(r)}<b>${esc(said(r, "name"))}</b><span class="when">${esc(reignText(r))}</span></button></li>`).join("")}</ul>` : "") +
    `<div class="nav"><a href="#${LANG}-map" data-place="${esc(words.place || "")}" data-routes="${esc(words.route || "")}">${t("seeOnMap")}</a><a href="#${LANG}-home" data-try="${esc(words.search || words.title)}">${t("searchForThis")}</a>` +
    `<button type="button" data-storylink="1">${t("copyLink")}</button><a href="#${LANG}-stories">${t("allStories")}</a></div></article>` +
    `<h3>${t("nextStory")}</h3>${storyCard(next)}`;
}

function connectStories() {
  $("stories").addEventListener("click", async event => {
    const { ruler, storylink, period } = event.target.closest("button")?.dataset || {};
    if (period != null) { storyPeriod = period === "" ? "" : Number(period); drawStories(); }
    if (ruler) openRuler(ruler);
    if (storylink) {
      const link = `${/^http/.test(location.protocol) ? location.href.split("#")[0] : "https://tawude.github.io/chinese-history/"}#${LANG}-story-${storyOpen}`;
      try { await navigator.clipboard.writeText(link); event.target.textContent = t("copied"); } catch { event.target.textContent = link; }
    }
  });
}
