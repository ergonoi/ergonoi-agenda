// Archived entries (architecture 4.9a): #archive-YYYY-MM-DD
// closes an entry like done, but compaction never removes it; the search always finds it,
// marked as archived; the filters on the left show done and archived entries on request.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url);
  await A.evaluate(() => { withJ("", () => { S.wc += "\nPfingsttraining Segeln #facet-work #date-2026-05-27\nFinished report #facet-work\nOpen task #facet-work"; }); render(); });
  await A.evaluate(() => sync()); await settled(A);
  const idxOf = t => A.evaluate(t => { const ls = withJ("", () => S.wc.split("\n")); const i = ls.findIndex(l => l.startsWith(t)); return i < 0 ? "" : "|" + i; }, t);

  // Archive from the sheet; Done from the sheet.
  check(await A.evaluate(() => { const r = $("sheetDone").getBoundingClientRect, a = $("sheetArch"); return !!a; }), "the sheet has an Archive button");
  await A.evaluate(i => { openSheet(i); $("sheetArch").click(); }, await idxOf("Pfingsttraining Segeln"));
  await sleep(200);
  await A.evaluate(i => { openSheet(i); $("sheetDone").click(); }, await idxOf("Finished report"));
  await sleep(200);
  const sizes = await A.evaluate(i => { openSheet(i); const a = $("sheetArch").getBoundingClientRect(), d = $("sheetDone").getBoundingClientRect(); closeSheet && closeSheet(); return { a: [Math.round(a.width), Math.round(a.height), Math.round(a.top + a.height / 2)], d: [Math.round(d.width), Math.round(d.height), Math.round(d.top + d.height / 2)] }; }, await idxOf("Open task"));
  check(sizes.a[0] === sizes.d[0] && sizes.a[1] === sizes.d[1] && sizes.a[2] === sizes.d[2], "Done and Archive are equal buttons in one row " + JSON.stringify(sizes));
  await A.evaluate(() => sync()); await settled(A);
  const after = await A.evaluate(() => ({ view: $("agenda").textContent, snap: withJ("", () => S.snap.split("\n").filter(l => /Segeln|Finished report/.test(l))), ver: withJ("", () => journalVersion()) }));
  check(!/Segeln/.test(after.view) && !/Finished report/.test(after.view) && /Open task/.test(after.view), "archived and done entries leave the views");
  check(after.snap.some(l => /Segeln .*#archive-\d{4}-\d\d-\d\d/.test(l)) && after.snap.some(l => /Finished report .*#done-/.test(l)), "the lines carry #archive-<date> and #done-<date>: " + after.snap.join(" | "));
  check(after.ver === "0.9.79", "the journal records the feature version of the archive: " + after.ver);

  // Compaction long after: the done entry goes, the archived one stays.
  await A.evaluate(() => withJ("", () => {
    S.snap = S.snap.split("\n").map(l => l.replace(/#archive-\d{4}-\d\d-\d\d/, "#archive-2024-01-01").replace(/#done-\d{4}-\d\d-\d\d/, "#done-2024-01-01")).join("\n");
  }));
  const comp = await A.evaluate(async () => withJAsync("", async () => { const r = await maybeCompact(true); return { r, snap: S.snap.split("\n").filter(l => /Segeln|Finished report/.test(l)) }; }));
  check(comp.snap.some(l => /Segeln/.test(l)) && !comp.snap.some(l => /Finished report/.test(l)), "compaction removes the done entry and keeps the archived one: " + JSON.stringify(comp));

  // The search finds the archived entry without "include done", marked.
  await A.evaluate(() => { openSearch(true); $("searchQ").value = "segeln"; $("searchQ").dispatchEvent(new Event("input")); }); await sleep(400);
  const hit = await A.evaluate(() => { const it = [...document.querySelectorAll("#agenda .item")].find(e => /Segeln/.test(e.textContent)); return it ? { arch: it.classList.contains("isarch"), text: it.textContent, sec: it.closest("section").querySelector("h2").textContent, done: SEARCH.done } : null; });
  check(hit && hit.arch && /archived/.test(hit.text) && hit.sec === "Archived" && !hit.done, "the search finds the archived entry, marked as archived: " + JSON.stringify(hit));
  await A.evaluate(() => openSearch(false)); await sleep(200);

  // The filters on the left: done and archived on request.
  await A.evaluate(() => { withJ("", () => { S.wc += "\nCalled the joiner #facet-work"; }); render(); });
  await A.evaluate(i => { openSheet(i); $("sheetDone").click(); }, await idxOf("Called the joiner"));
  await A.evaluate(() => sync()); await settled(A);
  const pan = await A.evaluate(() => { renderPanel(); return [...document.querySelectorAll("#fpanel [data-fclosed]")].map(b => b.textContent + ":" + (b.classList.contains("off") ? "off" : "on")); });
  check(pan.join(",") === "done:off,archived:off", "the filters offer done and archived, both off: " + pan);
  await A.evaluate(() => document.querySelector('#fpanel [data-fclosed="archive"]').click()); await sleep(300);
  let secs = await A.evaluate(() => [...document.querySelectorAll("#agenda section[data-g]")].map(s => s.dataset.g + ":" + [...s.querySelectorAll(".item")].map(i => i.querySelector(".text")?.textContent || "").join("/")));
  check(secs.some(s => /^archive:.*Segeln/.test(s)) && !secs.some(s => /^done:/.test(s)), "archived entries shown on request: " + secs.join(" | "));
  await A.evaluate(() => document.querySelector('#fpanel [data-fclosed="done"]').click()); await sleep(300);
  secs = await A.evaluate(() => [...document.querySelectorAll("#agenda section[data-g]")].map(s => s.dataset.g + ":" + [...s.querySelectorAll(".item")].map(i => i.querySelector(".text")?.textContent || "").join("/")));
  check(secs.some(s => /^done:.*Called the joiner/.test(s)), "done entries shown on request: " + secs.join(" | "));
  await A.evaluate(() => { document.querySelector('#fpanel [data-fclosed="done"]').click(); document.querySelector('#fpanel [data-fclosed="archive"]').click(); }); await sleep(300);
  check(!(await A.evaluate(() => /Segeln|Called the joiner/.test($("agenda").textContent))), "switched off, they are hidden again");
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
}
