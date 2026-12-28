// The visitor counter at the foot of the page, kept by Vercount (https://www.vercount.one), a free outside service.
// Only the site's address and "new visitor: yes or no" are sent; none of the service's own code runs here.
// It works only on the published site, not in the offline copy or a test copy.
// To remove it, take counter.js out of index.html, and drawCounter and countVisit out of pages.js and app.js.
"use strict";

const COUNTER = "https://events.vercount.one/api/v2/log";
let visits = null; // [visitors, page views], or "blocked" when the service cannot be reached

function drawCounter() {
  $("visits").hidden = !visits;
  if (visits) $("visits").textContent = visits === "blocked" ? t("visitsBlocked") : t("visits", num(visits[0]), num(visits[1]));
}

async function countVisit(tries = 3) {
  if (OFFLINE || !location.hostname.endsWith("github.io")) return;
  let known = false; // has this browser been counted before?
  try { known = localStorage.getItem("counted") === "1"; } catch { /* storage is off */ }
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 12000);
  try {
    const answer = await fetch(COUNTER, {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: stop.signal,
      body: JSON.stringify({ url: location.origin + location.pathname, isNewUv: !known }),
    });
    const { data } = await answer.json();
    if (!answer.ok || !(data?.site_uv > 0)) throw new Error("no count");
    visits = [data.site_uv, data.site_pv];
    try { localStorage.setItem("counted", "1"); } catch { /* storage is off */ }
  } catch {
    if (tries > 1) { setTimeout(countVisit, 3000, tries - 1); return; }
    visits = "blocked";
  } finally { clearTimeout(timer); }
  drawCounter();
}
