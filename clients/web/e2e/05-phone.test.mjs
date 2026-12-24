// The phone layout (contract 16) in the click dummy: bottom bar, header,
// menu, settings pages, search in the header.
import { device, check, sleep, DUMMY } from "./lib.mjs";

export default async function ({ b }) {
  const p = await device(b, { phone: true });
  await p.goto(DUMMY); await sleep(2000);
  const shown = sel => p.evaluate(s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== "none" && e.offsetParent !== null; }, sel);

  // Header: two rows; menu, wordmark and sync dot; below, the magnifier on the left, memos and text on the right.
  check(await shown("#btnMenu") && await shown("#btnSearch") && await shown("#hdot") && await shown("#tabText") && !(await shown(".vtabs")) && !(await shown("#btnSettings")), "header: menu, search, text, sync dot; no tabs or gear");
  const line = ids => p.evaluate(ids => ids.map(id => document.getElementById(id)).filter(e => e && e.offsetParent)
    .map(e => { const g = (e.querySelector("svg, .dot") || e).getBoundingClientRect(); return Math.round((g.top + g.height / 2) * 2) / 2; }), ids);
  const r1 = await line(["btnMenu", "hdot"]), r2 = await line(["btnSearch", "btnClip", "btnMemo", "tabText"]);
  check(Math.max(...r1) - Math.min(...r1) <= 1 && Math.max(...r2) - Math.min(...r2) <= 1 && r2[0] > r1[0], "header icons on one centre line per row (" + r1.join(", ") + " / " + r2.join(", ") + ")");
  const brand = await p.evaluate(() => { const e = document.querySelector("header h1 .brand"); return e.scrollWidth <= e.clientWidth && getComputedStyle(e).textOverflow !== "ellipsis"; });
  check(brand, "the wordmark stands in full");
  const lay = await p.evaluate(() => { const r = id => document.getElementById(id).getBoundingClientRect(); return { s: r("btnSearch").left, m: r("btnMemo").left, t: r("tabText").right, w: innerWidth }; });
  check(lay.s < 20 && lay.m > lay.w / 2 && lay.w - lay.t < 20, "magnifier on the left, memos and text on the right " + JSON.stringify(lay));
  await p.evaluate(() => $("btnSearch").click()); await sleep(200);
  const sf = await p.evaluate(() => { const q = $("searchQ").getBoundingClientRect(), s = $("btnSearch").getBoundingClientRect(); return { q: q.left - s.right, top: Math.abs((q.top + q.bottom) / 2 - (s.top + s.bottom) / 2), menu: !!$("btnMenu").offsetParent }; });
  check(sf.q >= 0 && sf.q < 16 && sf.top < 4 && sf.menu, "the search field opens beside the magnifier " + JSON.stringify(sf));
  await p.evaluate(() => openSearch(false)); await sleep(100);
  await p.evaluate(() => $("tabText").click()); await sleep(200);
  check(await p.evaluate(() => view === "text" && $("tabText").getAttribute("aria-pressed") === "true" && document.querySelector('#bnav [data-bv="agenda"]').getAttribute("aria-pressed") === "true"), "the text symbol opens the text of the open tab, which stays chosen");
  const pm = await p.evaluate(() => { const c = getComputedStyle($("tabText")), s = $("tabText").querySelector("svg").getBoundingClientRect(), m = $("btnMemo").querySelector("svg").getBoundingClientRect(); return { b: c.borderBottomWidth, mid: Math.abs((s.top + s.bottom) / 2 - (m.top + m.bottom) / 2) }; });
  check(pm.b === "2px" && pm.mid <= 1, "the open text marked with the tab line, symbols still on one line " + JSON.stringify(pm));
  await p.evaluate(() => $("tabText").click()); await sleep(200);
  check(await p.evaluate(() => view === "agenda" && !monthMode), "and closes it again");

  // Bottom bar.
  for (const v of ["month", "agenda"]) {
    await p.evaluate(v => document.querySelector(`#bnav [data-bv="${v}"]`).click(), v); await sleep(200);
    const ok = await p.evaluate(v => document.querySelector(`#bnav [data-bv="${v}"]`).getAttribute("aria-pressed") === "true"
      && (v === "month" ? monthMode && !!document.querySelector("#agenda .cal") : v === "agenda" ? view === "agenda" && !monthMode : view === v), v);
    check(ok, "bottom bar opens " + v);
  }

  // Menu → settings pages with back arrow and title.
  const titles = { device: "Device", system: "System", account: "Account", data: "Journals and data" };
  for (const [k, t] of Object.entries(titles)) {
    await p.evaluate(k => { openPanel(true); document.querySelector(`#fpanel [data-mset="${k}"]`).click(); }, k); await sleep(250);
    check(await p.evaluate(t => document.getElementById("setTitle").textContent === t && view === "settings", t) && !(await shown("#setTabs")), "menu opens the page " + t + " without tabs");
  }
  await p.click("#setBack"); await sleep(250);
  check(await p.evaluate(() => view === "agenda" && document.getElementById("fpanel").classList.contains("open")), "back arrow returns to the menu");
  await p.evaluate(() => openPanel(false));

  // Switches instead of check boxes; danger as a red row.
  await p.evaluate(() => { setView("settings"); settingsTab("device"); }); await sleep(200);
  check(await p.evaluate(() => { const i = document.getElementById("cfgCompact"); const cs = getComputedStyle(i); return cs.appearance === "none" && parseInt(cs.width) >= 48; }), "display options are switches");
  check(await p.evaluate(() => getComputedStyle(document.getElementById("cfgReset")).color.replace(/\s/g, "") === "rgb(255,46,0)"), "clearing the browser is a Scarlet row");
  check(await p.evaluate(() => !/Server account/.test(document.getElementById("viewSettings").innerText) || !document.getElementById("setMode").offsetParent), "mode line only on the account page");

  // Journal rows open the journal.
  await p.evaluate(() => settingsTab("data")); await sleep(200);
  await p.evaluate(() => document.querySelector("#journalList .jr .nm, #journalList .jr").click()); await sleep(300);
  check(await p.evaluate(() => document.getElementById("dlgJournal").open), "a journal row opens its dialog");
  await p.evaluate(() => document.getElementById("dlgJournal").close());

  // Search in the header.
  await p.evaluate(() => setView("agenda")); await sleep(200);
  await p.click("#btnSearch"); await sleep(200);
  check(await shown("#hsearch") && await shown("header h1") && !(await shown("#add")), "search opens in the second row, the title stays; add field hidden");
  await p.type("#searchQ", "a"); await sleep(300);
  check(await p.evaluate(() => /Search: /.test(document.getElementById("sline").textContent) && !!document.querySelector("#sline [data-sdone]")), "result line with include done");
  await p.click("#btnSearch"); await sleep(200);
  check(await shown("#add") && await p.evaluate(() => !SEARCH.open && $("btnSearch").getAttribute("aria-pressed") === "false"), "the magnifier closes the search");
  check(!p.errors.length, "no page errors " + p.errors.join(" | "));
}
