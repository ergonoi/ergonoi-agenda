// The open memo on two devices: a change from the other device reaches the field even while
// it has the focus, as long as nothing was typed since; when both changed, the field keeps what
// was typed and the memo shows as changed twice, the other version kept.
import { device, newAccount, joinAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1500, height: 900 }), B = await device(b, { width: 1500, height: 900 });
  const phrase = await newAccount(A, svc.url); await settled(A);
  await joinAccount(B, svc.url, phrase); await settled(B);
  const v = await A.evaluate(() => withJ("", () => S.keys && S.keys.v));
  await A.evaluate(() => withJ("", () => { S.wc += "\nShopping {{milk}} #facet-private #type-memo #id-0390000000000000001 #rev-0390000000000000001"; render(); }));
  const sync = async P => { for (let i = 0; i < 2; i++) { await P.evaluate(() => withJAsync("", async () => { await syncOne(); })); await sleep(300); await settled(P); } };
  await sync(A); await sync(B);
  for (const P of [A, B]) await P.evaluate(() => { $("btnMemo").click(); });
  await sleep(300);
  await B.evaluate(() => { const t = $("memoNote"); t.focus(); t.setSelectionRange(t.value.length, t.value.length); });
  check(await B.evaluate(() => $("memoNote").value) === "milk", "B shows the memo");
  // A changes the note; B, focused but not typing, takes it over.
  await A.evaluate(() => { const t = $("memoNote"); t.focus(); t.value = "milk, bread"; t.dispatchEvent(new Event("input", { bubbles: true })); flushNote(); t.blur(); });
  await sync(A); await sync(B); await B.evaluate(() => render());
  const b1 = await B.evaluate(() => ({ v: $("memoNote").value, focus: document.activeElement === $("memoNote") }));
  check(b1.v === "milk, bread" && b1.focus, "the focused field on B takes A's version " + JSON.stringify(b1));
  // Both change: A first, then B types without having seen it.
  await A.evaluate(() => { const t = $("memoNote"); t.focus(); t.value = "milk, bread, eggs"; t.dispatchEvent(new Event("input", { bubbles: true })); flushNote(); t.blur(); });
  await sync(A);
  await B.evaluate(() => { const t = $("memoNote"); t.value = "milk, bread, butter"; t.dispatchEvent(new Event("input", { bubbles: true })); });
  await B.evaluate(() => withJAsync("", async () => { await syncOne(); })); await sleep(300); await settled(B); await B.evaluate(() => render());
  check(await B.evaluate(() => $("memoNote").value) === "milk, bread, butter", "B keeps what was typed");
  await B.evaluate(() => flushNote()); await sync(B); await sync(A);
  const st = await B.evaluate(() => { const e = parseLines(withJ("", () => S.wc)).find(x => x.id === "0390000000000000001"); return { note: e && e.note, twice: /changed twice/.test(document.body.textContent), notices: withJ("", () => S.notices.slice(-3).join(" | ")) }; });
  if (v === 4) check(st.twice, "version 4: the memo shows as changed twice " + JSON.stringify(st));
  else check(st.note === "milk, bread, butter", "version " + v + ": the later save counts " + JSON.stringify(st));
  // The same for the note in the detail column of an entry.
  for (const P of [A, B]) await P.evaluate(() => { $("btnMemo").click(); });
  await A.evaluate(() => withJ("", () => { S.wc += "\nPlane the boards {{both sides}} #facet-work #date-" + today() + " #id-0390000000000000002 #rev-0390000000000000002"; render(); }));
  await sync(A); await sync(B);
  const open = P => P.evaluate(() => { showAll(); render(); const it = [...document.querySelectorAll("#agenda .item")].find(x => /Plane the boards/.test(x.textContent)); selKey = it.dataset.key; renderDetail(); const t = $("dNote"); t.focus(); t.setSelectionRange(t.value.length, t.value.length); return t.value; });
  check(await open(B) === "both sides", "B shows the note in the detail column");
  await open(A);
  await A.evaluate(() => { const t = $("dNote"); t.value = "both sides, then oil"; t.dispatchEvent(new Event("input", { bubbles: true })); flushNote(); t.blur(); });
  await sync(A); await sync(B); await B.evaluate(() => render());
  const d1 = await B.evaluate(() => ({ v: $("dNote").value, focus: document.activeElement === $("dNote") }));
  check(d1.v === "both sides, then oil" && d1.focus, "the focused note on B takes A's version " + JSON.stringify(d1));
  check(!A.errors.length && !B.errors.length, "no page errors " + A.errors.concat(B.errors).join(" | "));
  console.log("journal version", v);
  await A.close(); await B.close();
}
