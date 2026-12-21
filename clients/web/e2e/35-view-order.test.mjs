// Order of the views (contract 23): ↑ and ↓ beside the name of the selected view; kept in a View
// order line, shown the same in the panel and in the menu at the title, kept on renaming.
import { device, newAccount, check, sleep } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url);
  await A.evaluate(() => { writeView("A"); writeView("B"); writeView("C"); applyView("A"); openPanel(true); }); await sleep(200);
  const panel = () => A.evaluate(() => [...document.querySelectorAll("#fpanel .vedit")].map(e => (e.querySelector("input")?.value || e.querySelector(".vn")?.textContent || "").trim()).join(""));
  await A.evaluate(() => document.querySelector("#fpanel [data-vedit]").click()); await sleep(150);
  await A.evaluate(() => document.querySelector('#fpanel [data-vsel="C"]').click()); await sleep(150);
  check(await A.evaluate(() => document.querySelector('#fpanel [data-vmove="1"]').disabled && !document.querySelector('#fpanel [data-vmove="-1"]').disabled), "the last view can go up, not down");
  await A.evaluate(() => document.querySelector('#fpanel [data-vmove="-1"]').click()); await sleep(150);
  await A.evaluate(() => document.querySelector('#fpanel [data-vmove="-1"]').click()); await sleep(150);
  check(await panel() === "CAB", "C moved to the top: " + await panel());
  check(await A.evaluate(() => withJ("", () => S.wc.split("\n").some(l => /^View order: C \| A \| B #type-meta/.test(l)))), "the order is kept in a View order line");
  check(await A.evaluate(() => { openViewMenu(); const r = [...document.querySelectorAll("#viewMenu [data-view]")].map(b => b.textContent.replace("✓", "").trim()).join(""); closeViewMenu(); return r === "CAB"; }), "the menu at the title shows the same order");
  await A.evaluate(() => { const i = document.querySelector('#fpanel [data-vren="C"]'); i.value = "Z"; i.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector('#fpanel [data-vsavesel="C"]').click(); }); await sleep(300);
  check(await A.evaluate(() => viewLines().map(v => v.name).join("")) === "ZAB", "a renamed view keeps its place");
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
}
