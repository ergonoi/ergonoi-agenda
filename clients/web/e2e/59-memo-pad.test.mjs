// Memos as a scratchpad: the memo changed last stands on top with its note in a large field;
// the other memos follow, the latest change first; the note button of a memo in the list brings
// it to the top; while the field is written, a change of another memo does not take it away;
// + makes a new memo; the bookmark of the shown memos carries the line of a chosen tab.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  for (const opts of [{ width: 1280, height: 900 }, { phone: true }, { width: 1600, height: 900 }]) {
    const tag = opts.phone ? "phone" : opts.width > 1500 ? "wide" : "desktop";
    const A = await device(b, opts);
    await newAccount(A, svc.url);
    await A.evaluate(() => { withJ("", () => { S.wc += "\nOld memo #facet-work #type-memo"; }); render(); });
    await A.evaluate(() => sync()); await settled(A);
    await sleep(20);
    await A.evaluate(() => { withJ("", () => { S.wc += "\nNew memo {{first text}} #facet-work #type-memo"; }); render(); });
    await A.evaluate(() => sync()); await settled(A);

    await A.evaluate(() => $("btnMemo").click()); await sleep(200);
    const pad = await A.evaluate(() => ({
      top: document.querySelector(".memotop .item .text") && document.querySelector(".memotop .item .text").textContent,
      note: $("memoNote") && $("memoNote").value,
      rest: [...document.querySelectorAll('section[data-g="memo"] .item .text')].map(x => x.textContent),
      h: $("memoNote") && $("memoNote").getBoundingClientRect().height,
      fill: getComputedStyle($("btnMemo").querySelector("svg")).fill, line: getComputedStyle($("btnMemo")).borderBottomWidth + " " + (getComputedStyle($("btnMemo")).borderBottomColor !== "rgba(0, 0, 0, 0)"),
    }));
    check(pad.top === "New memo" && pad.note === "first text", `${tag}: the memo changed last is on top with its note ` + JSON.stringify(pad));
    check(pad.rest.length === 1 && pad.rest[0] === "Old memo", `${tag}: the other memos follow ` + JSON.stringify(pad.rest));
    check(pad.h >= 200, `${tag}: the field is large from the start (${Math.round(pad.h)} px)`);
    check(pad.fill === "none" && pad.line === "2px true", `${tag}: the bookmark carries the tab line, no fill (${pad.fill}, ${pad.line})`);

    // Typing keeps the text in the line; a change of another memo while typing leaves the field.
    await A.evaluate(() => { const t = $("memoNote"); t.focus(); t.setSelectionRange(t.value.length, t.value.length); });
    await A.keyboard.type(" and more");
    await sleep(1500); await A.evaluate(() => sync()); await settled(A);
    await A.evaluate(() => { withJ("", () => { S.wc = S.wc.replace("Old memo #facet-work", "Old memo changed #facet-work"); }); sync(); });
    await settled(A); await sleep(300);
    const held = await A.evaluate(() => ({ top: document.querySelector(".memotop .item .text").textContent, v: $("memoNote").value, focus: document.activeElement === $("memoNote") }));
    check(held.top === "New memo" && held.v === "first text and more" && held.focus, `${tag}: the field stays while it is written ` + JSON.stringify(held));
    await A.evaluate(() => $("memoNote").blur()); await sleep(300);
    const line = await A.evaluate(() => withJ("", () => S.wc.split("\n").find(l => l.startsWith("New memo"))));
    check(/\{\{first text and more\}\}/.test(line), `${tag}: the note is in the line ` + line);
    await sleep(4500); await settled(A);
    const moved = await A.evaluate(() => document.querySelector(".memotop .item .text").textContent);
    check(moved === "Old memo changed", `${tag}: after the pause the memo changed last comes on top (${moved})`);

    // A click anywhere on a memo of the list brings it to the top, with the caret in the field.
    await A.evaluate(() => document.querySelector('section[data-g="memo"] .item .text').click()); await sleep(300);
    const chosen = await A.evaluate(() => ({ top: document.querySelector(".memotop .item .text").textContent, focus: document.activeElement === $("memoNote") }));
    check(chosen.top === "New memo" && chosen.focus, `${tag}: a memo chosen in the list comes to the top ` + JSON.stringify(chosen));
    await A.evaluate(() => $("memoNote").blur());

    if (tag === "wide") {
      const col = await A.evaluate(() => ({ note: !!$("dNote"), text: (document.querySelector("#detail .item .text") || {}).textContent, done: !!document.querySelector('#detail [data-dact="done"]') }));
      check(!col.note && col.text === "New memo" && col.done, `${tag}: the right column shows the open memo with its status, without a second note field ` + JSON.stringify(col));
    }

    // + makes a new memo: the add sheet with the memo preset, the date as its text.
    await A.evaluate(() => document.querySelector("[data-memonew]").click()); await sleep(300);
    const sheet = await A.evaluate(() => ({ open: !$("facetSheet").classList.contains("hidden"), memo: $("facetMemo").getAttribute("aria-pressed"), v: $("addLine").value }));
    check(sheet.open && sheet.memo === "true" && sheet.v.length > 4, `${tag}: + opens the add sheet as a memo ` + JSON.stringify(sheet));
    await A.evaluate(() => chooseFacet("work", "")); await sleep(400);
    const made = await A.evaluate(v => ({ top: document.querySelector(".memotop .item .text").textContent, focus: document.activeElement === $("memoNote") }), sheet.v);
    check(made.top === sheet.v && made.focus, `${tag}: the new memo is on top, ready to write ` + JSON.stringify(made));

    // Vertical centre of the bookmark and the + of the pad.
    const mid = await A.evaluate(() => {
      const c = r => (r.top + r.bottom) / 2;
      const p = document.querySelector("[data-memonew] svg").getBoundingClientRect(), h = document.querySelector(".memotop h2 span").getBoundingClientRect();
      return Math.abs(c(p) - c(h));
    });
    check(mid < 2, `${tag}: + stands on the middle line of the heading (${mid.toFixed(1)})`);
    await A.close();
  }
}
