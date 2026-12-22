// The note field of the memo on top keeps where it was scrolled to through a sync, with and
// without the focus in it.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url);
  await A.evaluate(() => { withJ("", () => { S.wc += "\nLong memo #facet-work #type-memo"; }); render(); });
  await A.evaluate(() => sync()); await settled(A);
  await A.evaluate(() => $("btnMemo").click()); await sleep(200);
  await A.evaluate(() => {
    const ta = $("memoNote"); ta.focus();
    ta.value = Array.from({ length: 200 }, (_, i) => "Line " + (i + 1)).join("\n");
    ta.dispatchEvent(new Event("input", { bubbles: true })); ta.blur();
  });
  await A.evaluate(() => sync()); await settled(A); await sleep(200);
  for (const focused of [false, true]) {
    const before = await A.evaluate(f => {
      const ta = $("memoNote"); if (f) { ta.focus(); ta.setSelectionRange(400, 400); }
      ta.scrollTop = 1500; return { top: ta.scrollTop, max: ta.scrollHeight - ta.clientHeight };
    }, focused);
    await A.evaluate(() => sync()); await settled(A);
    await A.evaluate(() => render()); await sleep(100);
    const after = await A.evaluate(() => ({ top: $("memoNote").scrollTop, focus: document.activeElement === $("memoNote") }));
    check(before.top > 0 && Math.abs(after.top - before.top) <= 1, `${focused ? "focused" : "not focused"}: the field stays where it was scrolled to ` + JSON.stringify({ before, after }));
    if (focused) check(after.focus, "focused: the field keeps the focus");
  }
  await A.close();
}
