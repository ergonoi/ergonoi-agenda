// The rules of the interface: the computed styles of the running app on a
// desktop and on a phone, screen by screen, against these rules. Deviations known
// when the test was written are listed in contract-baseline.json; the test fails only on new ones
// and names those that are gone, so the list can shrink. UPDATE_CONTRACT=1 writes the list anew.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { device, newAccount, check, sleep } from "./lib.mjs";

const BASE = new URL("./contract-baseline.json", import.meta.url);
const SCALE = [12, 14, 15, 17, 22];

// Runs in the page: every rule over the visible part of the document; returns "rule|where|value".
function audit(screen) {
  const RADII = ["0px", "6px", "8px", "50%"], HEIGHTS = [44, 36, 32], SCALE_LIST = window.SCALE_LIST;
  const out = new Set();
  const vis = e => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const c = getComputedStyle(e); return c.visibility !== "hidden" && c.display !== "none" && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  const opaque = e => { for (let x = e; x; x = x.parentElement) if (parseFloat(getComputedStyle(x).opacity) < 1) return false; return true; };
  const where = e => { const p = []; for (let x = e, n = 0; x && x !== document.body && n < 3; x = x.parentElement, n++) p.unshift(x.tagName.toLowerCase() + (x.id ? "#" + x.id : "") + (typeof x.className === "string" && x.className.trim() ? "." + x.className.trim().split(/\s+/).filter(c => !(day(x) && (c === "today" || c === "sel"))).slice(0, 2).join(".") : "")); return p.join(">"); };
  // Day cells of the month view: their labels and the today and selection marks change with the date, so they count as one kind.
  const day = e => e.matches && e.matches(".cal .grid > button.cd");
  const label = e => day(e) ? "day" : (e.getAttribute("aria-label") || e.textContent || "").trim().replace(/\d+/g, "#").slice(0, 24);
  const ownText = e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
  const rgb = s => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(",").map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const lum = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bgOf = e => { for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c && c.a > 0.5) return c; } return { r: 255, g: 255, b: 255 }; };
  const controls = [...document.querySelectorAll("button, label.sec, input[type=text], input[type=search], input:not([type]), select")].filter(vis);
  const surfaced = e => { const c = getComputedStyle(e), bg = rgb(c.backgroundColor); return (bg && bg.a > 0) || parseFloat(c.borderTopWidth) > 0 && parseFloat(c.borderLeftWidth) > 0; };
  // 1. Buttons of one block share one size: siblings under one parent with a surface or frame.
  const byParent = new Map();
  for (const e of controls) if (e.tagName !== "INPUT" && e.tagName !== "SELECT" && surfaced(e) && e.textContent.trim()) {
    // The block: the panel, a section of the settings, a dialog, a sheet, the detail column.
    const p = e.closest("dialog, section, aside, #detail, .panel, header, #add, #sline, #fline, #notices") || e.parentElement;
    if (!byParent.has(p)) byParent.set(p, []); byParent.get(p).push(e);
  }
  // Neighbours: buttons of the same block whose rows are next to each other (centres less than
  // 70 px apart); rows that span the block (list rows, full-width actions) do not count.
  for (const [p, es] of byParent) {
    const pw = p.getBoundingClientRect().width;
    const bs = es.filter(e => e.getBoundingClientRect().width < pw * 0.6).map(e => { const r = e.getBoundingClientRect(); return { e, y: r.top + r.height / 2, h: Math.round(r.height), f: getComputedStyle(e).fontSize }; });
    for (let a = 0; a < bs.length; a++) for (let b2 = a + 1; b2 < bs.length; b2++) {
      const x = bs[a], y = bs[b2];
      if (Math.abs(x.y - y.y) < 70 && (Math.abs(x.h - y.h) > 1 || x.f !== y.f)) out.add(`block|${where(p)}|${label(x.e)}:${x.h}/${x.f} next to ${label(y.e)}:${y.h}/${y.f}`);
    }
  }
  // 2. Control heights: 36 normal, 32 small, 44 rows and symbols (decision 32).
  for (const e of controls) if (surfaced(e) || e.tagName === "INPUT") {
    const h = Math.round(e.getBoundingClientRect().height);
    if (!HEIGHTS.some(x => Math.abs(x - h) <= 1)) out.add(`height|${where(e)}|${label(e)}:${h}`);
  }
  for (const e of document.querySelectorAll("body *")) {
    if (!vis(e)) continue;
    const c = getComputedStyle(e);
    // 3. Corners: 0, 6, 8 or a circle.
    const r = c.borderTopLeftRadius;
    if (!RADII.includes(r) && !(parseFloat(r) >= Math.min(e.offsetWidth, e.offsetHeight) / 2)) out.add(`radius|${where(e)}|${r}`);
    if (!ownText(e)) continue;
    // 4. Type sizes from the scale.
    const fs = parseFloat(c.fontSize);
    if (!SCALE_LIST.includes(fs)) out.add(`type|${where(e)}|${fs}px`);
    // 5. Contrast of text against its ground.
    if (opaque(e) && !e.closest("svg")) {
      const fg = rgb(c.color), bg = bgOf(e);
      if (fg && fg.a > 0.5) { const a = lum(fg), b2 = lum(bg), cr = (Math.max(a, b2) + 0.05) / (Math.min(a, b2) + 0.05); if (cr < 4.5) out.add(`contrast|${where(e)}|${c.color} on rgb(${bg.r}, ${bg.g}, ${bg.b})`); }
    }
  }
  // 6. Symbols of the header on one centre line per row (the phone header has two rows).
  const hd = document.querySelector("header");
  if (hd && vis(hd)) {
    // The sync dot stands in the first line of the status text and follows that line; the caret
    // after the title follows the name of the view.
    const mids = [...hd.querySelectorAll("button:not(#homeLink) svg")].filter(vis).map(e => { const b = e.getBoundingClientRect(); return b.top + b.height / 2; });
    const rows = []; for (const m of mids.sort((a, b) => a - b)) { const r = rows.find(r => m - r[0] < 20); r ? r.push(m) : rows.push([m]); }
    for (const r of rows) if (r.length > 1 && Math.max(...r) - Math.min(...r) > 1.5) out.add(`centre|header|${(Math.max(...r) - Math.min(...r)).toFixed(1)}px`);
  }
  return [...out].map(x => screen + "|" + x);
}

export default async function ({ svc, b }) {
  const found = new Set();
  for (const [kind, opts] of [["desktop", { width: 1440, height: 900 }], ["phone", { phone: true }]]) {
    const A = await device(b, opts);
    await newAccount(A, svc.url);
    // The sizes hold for the standard density; phones start compact, so the audit switches that off.
    await A.evaluate(() => { document.documentElement.classList.remove("compact"); try { LS.setItem("agenda.compact", "0"); } catch {} });
    await A.evaluate(() => { writeView("Home"); writeView("Work"); applyView("Home"); });
    await A.evaluate(s => { window.SCALE_LIST = s; }, SCALE);
    const run = async name => { await sleep(250); for (const v of await A.evaluate(`(${audit})(${JSON.stringify(kind + ":" + name)})`)) found.add(v); };
    const reset = async () => { await A.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); $("sheet").classList.add("hidden"); $("facetSheet").classList.add("hidden"); sheetLock?.(false); uiBusy = false; setView("agenda"); openPanel(false); render(); }).catch(() => {}); await sleep(200); };
    await run("list");
    const first = await A.evaluate(() => { const i = document.querySelectorAll("#agenda .item")[1]; i.click(); return i.dataset.line || "1"; });
    await run("detail");
    await reset();
    await A.evaluate(() => document.querySelector("#tabMonth, header .vtabs button:nth-child(2), #bnav button:nth-child(2)").click()); await run("month"); await reset();
    await A.evaluate(() => openPanel(true)); await run("panel");
    await A.evaluate(() => { document.querySelector("#fpanel [data-vedit]").click(); }); await sleep(150);
    await A.evaluate(() => document.querySelector('#fpanel [data-vsel="Home"]').click()); await sleep(150);
    await A.evaluate(() => document.querySelector("#fpanel .fac[data-facetf]")?.click()); await run("panel-edit");
    await A.evaluate(() => document.querySelector("#fpanel [data-vedit]").click()); await reset();
    for (const t of ["data", "account", "device", "system"]) { await A.evaluate(t => { setView("settings"); settingsTab(t); }, t); await run("settings-" + t); }
    await reset();
    await A.evaluate(() => { $("addLine").value = "Contract check"; $("add").requestSubmit(); }); await run("add-sheet"); await reset();
    await A.evaluate(l => openSheet(l), first).catch(() => {}); await run("sheet"); await reset();
    await A.evaluate(() => openJournal("")); await run("journal-dialog"); await reset();
    if (A.errors.length) check(false, kind + ": page errors " + A.errors.join(" | "));
  }
  const now = [...found].sort();
  if (process.env.UPDATE_CONTRACT || !existsSync(BASE)) { writeFileSync(BASE, JSON.stringify(now, null, 1) + "\n"); console.log(`  contract baseline written: ${now.length} known deviations`); return; }
  const known = new Set(JSON.parse(readFileSync(BASE, "utf8")));
  const fresh = now.filter(x => !known.has(x)), gone = [...known].filter(x => !found.has(x));
  for (const x of fresh) console.log("  NEW  " + x);
  if (gone.length) console.log(`  ${gone.length} known deviation(s) gone; UPDATE_CONTRACT=1 shortens the list`);
  check(!fresh.length, `no new deviations from the rules of the interface (${fresh.length} new, ${known.size} known)`);
}
