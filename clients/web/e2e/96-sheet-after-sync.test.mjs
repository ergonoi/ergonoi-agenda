// The sheet acts on the entry that was swiped, also when a sync rebuilds the working
// copy while the sheet is open (the order of the lines changes then).
import { device, newAccount, check, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { phone: true });
  await newAccount(A, svc.url); await settled(A);
  const t = await A.evaluate(() => today());
  // Synced in this order, then a new entry with an earlier date appended at the end, as the add field does.
  await A.evaluate(async t => { const j = ownJournal(); withJ(j, () => { S.wc += `\nZeta #facet-work #date-${addDays(t, 3)}\nEta #facet-work #date-${addDays(t, 4)}`; }); await sync(); }, t);
  await settled(A);
  await A.evaluate(t => { const j = ownJournal(); withJ(j, () => { S.wc += `\nAlpha #facet-work #date-${addDays(t, 1)}`; }); render(); }, t);
  const ref = await A.evaluate(() => [...document.querySelectorAll(".item")].find(e => e.textContent.includes("Alpha")).dataset.line);
  const before = await A.evaluate(() => withJ(ownJournal(), () => S.wc));
  await A.evaluate(r => openSheet(r), ref);
  await A.evaluate(() => sync()); await settled(A);
  const after = await A.evaluate(() => withJ(ownJournal(), () => S.wc));
  const openCount = () => A.evaluate(() => parseLines(withJ(ownJournal(), () => S.wc)).filter(e => !has(e, "done")).length);
  const n0 = await openCount();
  check(before !== after, "the sync changed the order of the lines (the case this test is about)");
  await A.evaluate(() => $("sheetDone").click()); await settled(A);
  const open = await A.evaluate(() => parseLines(withJ(ownJournal(), () => S.wc)).filter(e => !has(e, "done")).map(e => e.text).filter(x => /^(Alpha|Zeta|Eta)$/.test(x)));
  check(!open.includes("Alpha"), "Done in the sheet closes the swiped entry after a sync rebuilt the working copy");
  check(open.includes("Zeta") && open.includes("Eta") && await openCount() === n0 - 1, "no other line is closed (the line now at the old index was a tag definition)");
  await A.close();
}
