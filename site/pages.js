// The menu, and the pages that are words only: Introduction, How to use and Contact.
// Change the text of those pages here, in English and in Chinese.
"use strict";

const PAGES = ["about", "help", "contact"];
const PROJECT = "https://github.com/tawude/chinese-history";
const EMAIL = "mirdaud027@gmail.com";
const DOUYIN = { name: "Daud 猫人", id: "62584398622" };

/** Menu entries: the end of the address, and the word on the menu. */
const MENU = [["home", "menuHome"], ["about", "menuAbout"], ["today", "menuToday"], ["stories", "menuStories"], ["map", "menuMap"], ["emperors", "menuEmperors"], ["read", "menuBooks"]];
const MORE = [["history", "menuHistory"], ["search", "menuSearch"], ["help", "menuHelp"], ["contact", "menuContact"]];
/** Pages that show their own content in place of the list of records. */
const OWN_PAGES = ["read", "emperors", "today", "stories", "map", ...PAGES];

const PAGE_TEXT = {
  en: {
    about: n => `<h2>Introduction</h2>
      <p class="lead">Chinese history archive (史海, "sea of history") is a free library of Chinese history for anyone who is curious, from the first farmers to today.</p>
      <p>Good sources on Chinese history are scattered across hundreds of libraries, museums and websites, in several languages. This site brings them together in one place, so that a student, a teacher, a researcher or a traveller can begin with a name, a year or a dynasty and find where to go next.</p>
      <p>It grew out of <i>Chinese Archives &amp; Digitized Sources</i>, a guide compiled by Daud in 2026, and it keeps growing.</p>
      <h3>What you will find</h3>
      <dl class="figures">
        <div><dt>${n.records}</dt><dd>records you can search</dd></div>
        <div><dt>${n.people}</dt><dd>people, from emperors to monks</dd></div>
        <div><dt>${n.rulers}</dt><dd>rulers, each with a page of their own</dd></div>
        <div><dt>${n.books}</dt><dd>classical books in full, in Chinese</dd></div>
        <div><dt>${n.objects}</dt><dd>objects in American museums</dd></div>
        <div><dt>17</dt><dd>periods, each with a short history</dd></div>
        <div><dt>${n.stories}</dt><dd><a href="#en-stories">illustrated stories</a></dd></div>
        <div><dt>${n.places}</dt><dd>places and routes on <a href="#en-map">the map</a></dd></div>
      </dl>
      <h3>How far to trust it</h3>
      <p>This is a place to begin, not the last word. The short histories and notes are summaries written for this site. Dates for early periods are debated, and many portraits of rulers were imagined centuries later. Before you quote anything, follow the link to the source or check a printed edition.</p>
      <h3>Free to use</h3>
      <p>There is no charge and no sign-up. The site may be shared and reused for non-commercial purposes with its credits. Paintings, portraits, biographies and texts come from museums and open projects, which are listed at the foot of this page and in the <a href="${PROJECT}/blob/main/LICENSES.md" target="_blank" rel="noopener">list of licences</a>.</p>`,
    help: () => `<h2>How to use this site</h2>
      <p class="lead">Start with whatever you know: a name, a year, a dynasty or an object.</p>
      <ol class="steps">
        <li><h3>Search</h3><p>Type in English, pinyin or Chinese, simplified or traditional. Try <a href="#en-home" data-try="Su Shi">Su Shi</a>, <a href="#en-home" data-try="敦煌">敦煌</a> or <a href="#en-home" data-try="earthquake">earthquake</a>. Several words narrow the search.</p></li>
        <li><h3>Search by year</h3><p>Type a year such as <a href="#en-home" data-try="1650">1650</a> to see who reigned and what happened. For a span, use the two boxes beside the search. Put a minus before years BCE: -221 is 221 BCE.</p></li>
        <li><h3>Choose a dynasty</h3><p>On the home page, press a dynasty under the ink mountains. You will see its short history and everything from that time. A taller mountain means more records.</p></li>
        <li><h3>Meet the emperors</h3><p><a href="#en-emperors">The emperors</a> are listed by house. Press a portrait for a life, dates, era names and tomb.</p></li>
        <li><h3>Read the books</h3><p>In <a href="#en-read">Books</a>, choose a title and a chapter, or look for words in all the texts at once. The books are in Chinese, so search them with Chinese characters.</p></li>
        <li><h3>Narrow, save and export</h3><p>Above the results you can filter by type, institution or pictures. Open a record to save it or copy a citation. "Export results" makes a file for Excel. Saved records stay in your browser on this device only.</p></li>
      </ol>
      <h3>Questions</h3>
      <details><summary>Why is it slow the first time?</summary><p>The catalogue is large. It loads in parts, and you can start searching while the rest arrives.</p></details>
      <details><summary>Why does a link not open?</summary><p>Many records point to other libraries and museums. They sometimes move their pages, and some cannot be reached from every country. Please tell us which link failed.</p></details>
      <details><summary>Can I use it in class or in my own work?</summary><p>Yes, for non-commercial purposes and with credit. Cite the original source as well as this site.</p></details>`,
    contact: () => `<h2>Contact and contribute</h2>
      <p class="lead">Found a mistake? Know a good source? This library grows with the help of its readers.</p>
      <div class="ways">
        <section><h3>Email Daud</h3><p>Report a mistake or a broken link, suggest a source, or just say hello.</p><p class="address">${EMAIL}</p><a class="go" href="mailto:${EMAIL}?subject=Chinese%20history%20archive">Write an email</a></section>
        <section><h3>Follow on Douyin</h3><p>Search for this ID in the Douyin app. The account name is ${DOUYIN.name}.</p><p class="address">${DOUYIN.id}</p><button type="button" class="share" data-copy="${DOUYIN.id}">Copy the Douyin ID</button></section>
        <section><h3>Help to build it</h3><p>The content is kept in simple tables and the code is open. Programmers and historians are both welcome.</p><a class="go" href="${PROJECT}" target="_blank" rel="noopener">See the project on GitHub</a></section>
      </div>
      <p>When you suggest a source, please give its name, its address, the period it covers and why it is useful.</p>
      <h3>Share it</h3>
      <p>The best help of all is to send the site to someone who would enjoy it.</p>
      <p><button type="button" class="share" data-share="1">Copy the address</button></p>`,
  },
  zh: {
    about: n => `<h2>网站介绍</h2>
      <p class="lead">「史海 · 中国历史资料库」是一座免费的中国历史图书馆，从最早的农人到今天，献给每一位对历史好奇的人。</p>
      <p>中国历史的好资料，散落在数以百计的图书馆、博物馆与网站之中，语言也各不相同。本站把它们汇集到一处，让学生、教师、研究者与旅行者，都能从一个人名、一个年份或一个朝代出发，找到下一步的方向。</p>
      <p>本站源自 Daud 2026 年所编的资料指南《Chinese Archives &amp; Digitized Sources》，至今仍在不断扩充。</p>
      <h3>这里有什么</h3>
      <dl class="figures">
        <div><dt>${n.records}</dt><dd>条可检索的记录</dd></div>
        <div><dt>${n.people}</dt><dd>位人物，上至帝王，下至僧人</dd></div>
        <div><dt>${n.rulers}</dt><dd>位君主，各有专页</dd></div>
        <div><dt>${n.books}</dt><dd>部典籍全文</dd></div>
        <div><dt>${n.objects}</dt><dd>件美国博物馆藏文物</dd></div>
        <div><dt>17</dt><dd>个时期，各有简史</dd></div>
        <div><dt>${n.stories}</dt><dd>篇<a href="#zh-stories">图文故事</a></dd></div>
        <div><dt>${n.places}</dt><dd>处地点与路线，见<a href="#zh-map">历史地图</a></dd></div>
      </dl>
      <h3>可信程度</h3>
      <p>本站是入门的起点，而非定论。简史与说明是为本站撰写的概述；早期年代多有争议，许多帝王画像为后世所绘的想象图。引用之前，请点开来源，或核对纸本。</p>
      <h3>免费使用</h3>
      <p>本站不收费，也无需注册。注明出处，即可用于非商业性的分享与再利用。绘画、画像、传记与文本来自各博物馆与开放项目，详见页面底部及<a href="${PROJECT}/blob/main/LICENSES.md" target="_blank" rel="noopener">许可说明</a>。</p>`,
    help: () => `<h2>使用指南</h2>
      <p class="lead">知道什么，就从什么开始：一个人名、一个年份、一个朝代，或一件文物。</p>
      <ol class="steps">
        <li><h3>关键词搜索</h3><p>中文（简体、繁体均可）、拼音、英文都能搜。试试<a href="#zh-home" data-try="苏轼">苏轼</a>、<a href="#zh-home" data-try="敦煌">敦煌</a>或<a href="#zh-home" data-try="地震">地震</a>。多输入几个词，结果会更精确。</p></li>
        <li><h3>按年份搜索</h3><p>输入<a href="#zh-home" data-try="1650">1650</a>这样的年份，可看当时谁在位、发生了什么。要查一段时间，请用搜索框旁的两个年份框。公元前用负数，-221 即公元前221年。</p></li>
        <li><h3>选择朝代</h3><p>在首页点水墨山峦下的朝代名，可读该时期简史，并查看当时的全部资料。山峰越高，资料越多。</p></li>
        <li><h3>认识帝王</h3><p><a href="#zh-emperors">历代帝王</a>按王朝排列，点开画像，可看生平、年代、年号与陵墓。</p></li>
        <li><h3>阅读古籍</h3><p>在<a href="#zh-read">古籍</a>中选择书名与篇章，也可以在全部典籍中检索词句。</p></li>
        <li><h3>筛选、收藏与导出</h3><p>结果上方可按类型、机构、有无图片筛选。打开记录可以收藏或复制引用，“导出结果”可生成 Excel 能打开的文件。收藏只保存在本机的浏览器中。</p></li>
      </ol>
      <h3>常见问题</h3>
      <details><summary>为什么第一次打开比较慢？</summary><p>目录较大，会分批加载。加载过程中即可开始搜索。</p></details>
      <details><summary>为什么有的链接打不开？</summary><p>许多记录指向其他图书馆与博物馆，对方网页可能已迁移，有些在部分国家或地区无法访问。欢迎告诉我们是哪一条。</p></details>
      <details><summary>可以用于教学或自己的作品吗？</summary><p>可以，限非商业用途并注明出处。引用时，请同时注明原始来源。</p></details>`,
    contact: () => `<h2>联系与参与</h2>
      <p class="lead">发现了错误？知道好资料？这座图书馆，靠读者一起丰富。</p>
      <div class="ways">
        <section><h3>发送邮件</h3><p>报告错误或失效链接、推荐资料，或者只是打个招呼，都欢迎来信。</p><p class="address">${EMAIL}</p><a class="go" href="mailto:${EMAIL}?subject=${encodeURIComponent("史海 · 中国历史资料库")}">写邮件</a></section>
        <section><h3>关注抖音</h3><p>在抖音搜索下面的抖音号即可，昵称：${DOUYIN.name}。</p><p class="address">${DOUYIN.id}</p><button type="button" class="share" data-copy="${DOUYIN.id}">复制抖音号</button></section>
        <section><h3>一起建设</h3><p>内容存放在简单的表格里，代码公开。无论程序员还是历史爱好者，都欢迎参与。</p><a class="go" href="${PROJECT}" target="_blank" rel="noopener">在 GitHub 查看项目</a></section>
      </div>
      <p>推荐资料时，请写明名称、网址、所涉时期，以及推荐理由。</p>
      <h3>分享本站</h3>
      <p>把网站推荐给喜欢历史的朋友，就是最好的支持。</p>
      <p><button type="button" class="share" data-share="1">复制网址</button></p>`,
  },
};

function drawPage() {
  if (!PAGES.includes(state.kind)) return;
  const count = kind => rows.reduce((n, r) => n + (r[KIND] === kind), 0);
  // Round figures stand in until the whole catalogue has arrived.
  const figure = (now, early) => loading ? early : num(now());
  $("page").innerHTML = PAGE_TEXT[LANG][state.kind]({
    records: figure(() => rows.length, "180,000+"), people: figure(() => count(PERSON), "130,000+"), objects: figure(() => count(OBJECT), "36,000+"),
    rulers: num(rulerList.length || 489), books: num(core.n.books),
    stories: extras ? storyKeys().length : 5, places: extras ? extras.places.length + extras.routes.length : 98,
  });
}

/** The end of the address for what is on the screen, for the menu's mark. */
const menuPlace = () => onOwnPage() ? state.kind : state.dyn.length === 1 ? "history" : "home";

function drawMenu() {
  const here = menuPlace();
  const entries = list => list.filter(([place]) => place !== "read" || !OFFLINE).map(([place, word]) =>
    `<a href="#${LANG}-${place}"${place === here ? ' aria-current="page"' : ""}>${t(word)}</a>`).join("");
  $("menu").innerHTML = `${entries(MENU)}<div class="more"><button type="button" id="morebutton" aria-expanded="false" aria-controls="moremenu"${MORE.some(([place]) => place === here) ? ' class="here"' : ""}>${t("menuMore")}</button><div id="moremenu">${entries(MORE)}</div></div>`;
  drawCounter();
  $("reach").innerHTML = t("reach", `<a href="mailto:${EMAIL}">${EMAIL}</a>`, `${DOUYIN.name} (${DOUYIN.id})`);
  document.querySelector(".brand").href = `#${LANG}-home`;
  const entry = [...MENU, ...MORE].find(([place]) => place === here);
  const story = here === "stories" && extras?.stories[storyOpen];
  document.title = story ? `${story[LANG].title} | ${t("title")}` : here === "home" ? t("title") : `${t(entry[1])} | ${t("title")}`;
}

/** Open a place named on the menu. */
function goTo(place) {
  if ($("dlg").open) $("dlg").close();
  if (openOwnPlace(place)) { run(); drawOwnPage(); }
  else if (place === "emperors") openEmperors();
  else if (place === "read") { openText(...reading); }
  else if (PAGES.includes(place)) { state.kind = place; run(); drawPage(); }
  else { Object.assign(state, emptyState()); showState(); run(); }
  if (place === "history") $("walk").scrollIntoView(); else scrollTo(0, 0);
  if (place === "search") $("q").focus({ preventScroll: true });
}

/** Set the state for today, stories and map addresses. Returns false for any other place. */
function openOwnPlace(place) {
  const [, name, detail] = place.match(/^(today|stories|story|map)(?:-(.+))?$/) || [];
  if (!name) return false;
  if (name === "today") { const [m, d] = (detail || "").split("-").map(Number); dayShown = m >= 1 && m <= 12 && d >= 1 && d <= DAYS[m - 1] ? [m, d] : null; }
  if (name === "map" && detail) { const i = detail === "all" ? "" : core.dyn.findIndex(d => d[0] === detail); if (i !== -1) mapState.dyn = i; }
  if (name === "stories" || name === "story") storyOpen = name === "story" ? detail || "" : "";
  state.kind = name === "story" ? "stories" : name;
  return true;
}
const ownAddress = () => state.kind === "today" ? `today${dayShown ? `-${dayShown.join("-")}` : ""}` : state.kind === "stories" ? (storyOpen ? `story-${storyOpen}` : "stories")
  : state.kind === "map" ? `map-${mapState.dyn === "" ? "all" : core.dyn[mapState.dyn][0]}` : state.kind;
function drawOwnPage() {
  drawPage();
  drawToday();
  drawStories();
  drawMapPage();
}

function connectPages() {
  // Links inside the site: #en-about and so on. Each gets its own step in the browser's history.
  document.addEventListener("click", event => {
    const anchor = event.target.closest?.('a[href^="#"]');
    if (!anchor || !core) return;
    const place = anchor.getAttribute("href").replace(/^#(zh|en)-/, "");
    event.preventDefault();
    try { history.pushState(null, "", anchor.getAttribute("href")); } catch { /* not allowed here */ }
    goTo(place);
    if (anchor.dataset.place != null && extras) openMapAt(anchor.dataset.place, anchor.dataset.routes);
    if (anchor.dataset.try) { state.q = anchor.dataset.try; showState(); run(); $("tabs").scrollIntoView(); }
    $("menu").classList.remove("open");
    document.querySelector(".more")?.classList.remove("open");
    $("burger").setAttribute("aria-expanded", "false");
  });
  document.addEventListener("click", event => {
    const more = document.querySelector(".more"), open = Boolean(event.target.closest?.("#morebutton")) && !more.classList.contains("open");
    more?.classList.toggle("open", open);
    $("morebutton")?.setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("keydown", event => { if (event.key === "Escape") document.querySelector(".more")?.classList.remove("open"); });
  $("burger").onclick = () => $("burger").setAttribute("aria-expanded", String($("menu").classList.toggle("open")));
  $("page").addEventListener("click", async event => {
    const button = event.target.closest("[data-share], [data-copy]");
    if (!button) return;
    const address = button.dataset.copy || (/^http/.test(location.protocol) ? location.href.split("#")[0] : "https://tawude.github.io/chinese-history/");
    try { await navigator.clipboard.writeText(address); button.textContent = t("copied"); } catch { button.textContent = address; }
  });
}
