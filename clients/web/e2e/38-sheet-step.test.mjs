// Phones, "Add tag": the second step keeps the sheet's height, so its heading stays where the
// first one was; a line closes the shorter list; the back arrow returns to the kinds of tags.
import { device, check, sleep, DUMMY } from "./lib.mjs";

export default async function ({ b }) {
  const p = await device(b, { phone: true });
  await p.goto(DUMMY); await sleep(2000);
  const items = await p.$$("#agenda .item");
  const box = await items[2].boundingBox(); await p.touchscreen.tap(box.x + box.width - 25, box.y + 22); await sleep(700);
  const plus = await p.evaluateHandle(() => [...document.querySelectorAll(".chip.plus")].find(e => e.getBoundingClientRect().height > 0));
  await plus.tap(); await sleep(500);
  const top1 = await p.evaluate(() => document.getElementById("pop").getBoundingClientRect().top);
  const type = await p.evaluateHandle(() => [...document.querySelectorAll("#pop .opt")].find(o => o.textContent.trim() === "type"));
  await type.tap(); await sleep(500);
  const s = await p.evaluate(() => {
    const pop = document.getElementById("pop"), last = pop.lastElementChild;
    return { open: !pop.classList.contains("hidden"), top: pop.getBoundingClientRect().top, title: pop.querySelector(".head .ttl > span").textContent,
      back: !!pop.querySelector(".head .back"), line: getComputedStyle(last).borderBottomWidth !== "0px" };
  });
  await p.screenshot({ path: "/tmp/agenda-sheet-step.png" });
  check(s.open && s.title === "type", "the second step shows the values of type");
  check(Math.abs(s.top - top1) < 1, "the sheet keeps its top edge");
  check(s.line, "a line closes the list");
  // the heading and the arrow: vertically centred in the head
  const mid = await p.evaluate(() => { const h = document.querySelector("#pop .head").getBoundingClientRect(), a = document.querySelector("#pop .head .back").getBoundingClientRect(), t = document.querySelector("#pop .head .ttl > span").getBoundingClientRect(); const c = r => r.top + r.height / 2; return [c(h), c(a), c(t)]; });
  check(Math.abs(mid[0] - mid[1]) < 2 && Math.abs(mid[0] - mid[2]) < 2, "arrow and heading centred in the head");
  await (await p.$("#pop .head .back")).tap(); await sleep(400);
  const back = await p.evaluate(() => { const pop = document.getElementById("pop"); return { open: !pop.classList.contains("hidden"), title: pop.querySelector(".head span").textContent, step: pop.classList.contains("step"), min: pop.style.minHeight }; });
  check(back.open && back.title === "Add tag" && !back.step && !back.min, "the arrow returns to the kinds of tags");
  const memo = async () => { const t = await p.evaluateHandle(() => [...document.querySelectorAll("#pop .opt")].find(o => o.textContent.trim() === "type")); await t.tap(); await sleep(400); const m = await p.evaluateHandle(() => [...document.querySelectorAll("#pop .opt")].find(o => o.textContent.trim() === "memo")); await m.tap(); await sleep(600); };
  await memo();
  check(await p.evaluate(() => document.getElementById("pop").classList.contains("hidden") && !document.getElementById("pop").style.minHeight), "choosing a value closes the sheet and resets it");
  check(!p.errors.length, "no page errors");
  await p.close();
}
