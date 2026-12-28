// The visitor counter at the foot of the page, by Busuanzi (不蒜子), a free outside service.
// It runs only on the published site, not in the offline copy or a test copy. If the service
// cannot be reached, a line says so.
// To remove it, take counter.js out of index.html.
"use strict";

let visits = null; // [visitors, page views], or "blocked" when the service cannot be reached

function drawCounter() {
  $("visits").hidden = !visits;
  if (visits) $("visits").textContent = visits === "blocked" ? t("visitsBlocked") : t("visits", num(visits[0]), num(visits[1]));
}

function countVisit() {
  if (OFFLINE || !location.hostname.endsWith("github.io")) return;
  window.countedVisit = answer => {
    const [visitors, views] = [Number(answer?.site_uv), Number(answer?.site_pv)];
    if (visitors > 0 && views > 0) visits = [visitors, views];
    drawCounter();
  };
  askCounter(3);
}

/** Ask the service, which sometimes drops a request, up to this many times. */
function askCounter(tries) {
  let settled = false;
  const script = document.createElement("script");
  const failed = () => {
    if (settled || Array.isArray(visits)) return;
    settled = true;
    if (tries > 1) setTimeout(askCounter, 3000, tries - 1);
    else { visits = "blocked"; drawCounter(); }
  };
  script.async = true;
  script.referrerPolicy = "no-referrer-when-downgrade"; // the service tells sites apart by their address
  script.src = `https://busuanzi.ibruce.info/busuanzi?jsonpCallback=countedVisit&try=${tries}`;
  script.onerror = failed;
  setTimeout(failed, 15000);
  document.head.append(script);
}
