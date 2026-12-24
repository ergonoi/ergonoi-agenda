// Header on wide screens (contract 16): view tabs with symbols, no buttons; the sync block over the
// right column, its dot flush with the column's text; the clipboard as a ring around the sync dot (4.16); the bookmark shows the memos (4.2b); the
// microphone on the middle line of the add field.
import { device, newAccount, check, sleep } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1600, height: 900 });
  await newAccount(A, svc.url);
  await A.evaluate(() => document.documentElement.classList.add("minimal"));
  const tab = await A.evaluate(() => { const t = getComputedStyle($("tabMonth")); return { svg: !!$("tabMonth").querySelector("svg"), border: t.borderTopWidth === "0px" || t.borderTopColor === "rgba(0, 0, 0, 0)" ? "none" : t.borderTopColor + " " + t.borderTopWidth, side: t.borderLeftWidth, bg: t.backgroundColor }; });
  check(tab.svg && tab.border === "none" && tab.side === "0px" && /rgba\(0, 0, 0, 0\)|transparent/.test(tab.bg), "view tabs with a symbol, no frame, no fill " + JSON.stringify(tab));
  const hdr = await A.evaluate(() => { const r = document.querySelector("header .row").getBoundingClientRect(), dot = document.querySelector("#status .dot").getBoundingClientRect(), h1 = document.querySelector("header h1").getBoundingClientRect(), last = [...document.querySelectorAll("header .hbtns > button")].filter(x => x.offsetParent).pop().getBoundingClientRect();
    return { l: r.left, w: r.width, win: innerWidth, dot: dot.left - h1.right, last: innerWidth - last.right }; });
  check(hdr.l === 0 && hdr.w === hdr.win && hdr.dot > 0 && hdr.dot < 40 && hdr.last < 24, "the header spans the window, the sync status beside the title " + JSON.stringify(hdr));
  const tx = await A.evaluate(() => { const b = [...document.querySelectorAll("header .hbtns > button")].filter(x => x.offsetParent).map(x => x.id); return b.indexOf("tabText") === b.indexOf("btnSync") - 1 && !document.querySelector("header .vtabs #tabText"); });
  check(tx, "text is a symbol left of sync, not a view tab");
  await A.evaluate(() => $("tabMonth").click()); await sleep(150); await A.evaluate(() => $("tabText").click()); await sleep(200);
  check(await A.evaluate(() => view === "text" && $("tabMonth").getAttribute("aria-pressed") === "true" && $("tabText").getAttribute("aria-pressed") === "true"), "the text symbol opens the text of the open tab, which stays chosen");
  const mk = await A.evaluate(() => { const c = getComputedStyle($("tabText")); return { b: c.borderBottomWidth, col: c.borderBottomColor, fg: getComputedStyle($("tabMonth")).borderBottomColor, ink: c.color === getComputedStyle($("btnSync")).color }; });
  check(mk.b === "2px" && mk.col === mk.fg && mk.ink, "the open text is marked as a chosen tab, in the colour of the other symbols " + JSON.stringify(mk));
  await A.evaluate(() => $("tabText").click()); await sleep(200);
  check(await A.evaluate(() => monthMode && $("tabMonth").getAttribute("aria-pressed") === "true"), "and leads back to that tab");
  await A.evaluate(() => $("tabAgenda").click()); await sleep(150);
  await A.evaluate(() => $("btnMic").classList.remove("hidden"));
  const mic = await A.evaluate(() => { const c = r => (r.top + r.bottom) / 2; return Math.abs(c($("btnMic").querySelector("svg").getBoundingClientRect()) - c(document.querySelector("#add > button:last-child").getBoundingClientRect())); });
  check(mic < 1, "the microphone on the middle line of Add (" + mic + ")");
  check(await A.evaluate(() => getComputedStyle($("btnClip")).display === "none"), "no clipboard symbol in the header");
  await A.evaluate(() => { clipLabel = "bill.pdf"; renderStatus(); });
  const cl = await A.evaluate(() => ({ ring: document.querySelector("#status .dot").classList.contains("filled"), text: /Clipboard/.test($("status").textContent) }));
  check(cl.ring && !cl.text, "a filled clipboard rings the sync dot, no line of text " + JSON.stringify(cl));
  await A.evaluate(() => document.querySelector("#status .dot").click()); await sleep(200);
  check(await A.evaluate(() => $("dlgClip").open), "a click on the dot opens the clipboard");
  await A.evaluate(() => $("dlgClip").close());

  await A.evaluate(() => { S.wc += "\nRecipe pancakes #facet-work #type-memo"; render(); });
  for (const from of ["month", "text", "settings", "agenda"]) {
    await A.evaluate(f => { setView(f); $("btnMemo").click(); }, from); await sleep(150);
    await A.evaluate(() => $("btnMemo").click()); await sleep(150);
    check(await A.evaluate(f => (f === "text" || f === "settings" ? view === f : view === "agenda" && monthMode === (f === "month")) && !memoMode, from), "the bookmark leads back to the view before the memos: " + from);
  }
  check(await A.evaluate(() => !/Recipe pancakes/.test($("agenda").textContent)), "a memo is not in the list");
  await A.evaluate(() => $("btnMemo").click()); await sleep(200);
  const memo = await A.evaluate(() => ({ t: $("agenda").textContent, list: $("tabAgenda").getAttribute("aria-pressed") }));
  check(/Memos/.test(memo.t) && /Recipe pancakes/.test(memo.t) && !/Example: buy/.test(memo.t) && memo.list === "false", "the bookmark shows the memos only, no view tab chosen");
  await A.evaluate(() => $("btnMemo").click()); await sleep(200);
  check(await A.evaluate(() => !/Recipe pancakes/.test($("agenda").textContent) && $("btnMemo").getAttribute("aria-pressed") === "false" && $("tabAgenda").getAttribute("aria-pressed") === "true"), "the bookmark again leads back to the view");
  await A.evaluate(() => $("btnMemo").click()); await sleep(100);
  await A.evaluate(() => $("tabAgenda").click()); await sleep(200);
  check(await A.evaluate(() => !/Recipe pancakes/.test($("agenda").textContent) && $("btnMemo").getAttribute("aria-pressed") === "false"), "List leaves the memos");
  const gap = await A.evaluate(() => $("btnMemo").getBoundingClientRect().left - document.querySelector("header .vtabs").getBoundingClientRect().right);
  check(gap >= 32, "the view tabs keep a distance from the symbols (" + Math.round(gap) + " px)");

  const P = await device(b, { phone: true });
  await newAccount(P, svc.url);
  await P.evaluate(() => { clipLabel = "photo.jpg"; renderStatus(); });
  check(await P.evaluate(() => $("hdot").classList.contains("filled")), "on the phone a filled clipboard rings the sync dot");
  check(!A.errors.length && !P.errors.length, "no page errors " + A.errors.concat(P.errors).join(" | "));
}
