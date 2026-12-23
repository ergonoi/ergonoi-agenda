// The owner deletes a line in the Text view of a journal of version 4 with Manual edit: Save
// closes the entry it stood for, so it stays away and nobody is asked about a cut.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1500, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const r0 = await A.evaluate(async () => { const ph = newPhrase("en"); const e = await joinJournal(ph, true, "Workshop", true); return { e, id: extraJournals()[0].id }; });
  await A.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nPlane the boards #facet-work #id-0390000000000000001 #rev-0390000000000000001\nGlue the frame #facet-work #id-0390000000000000002 #rev-0390000000000000002"; }); await sync(); }, r0.id);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), r0.id); await settled(A); }
  const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, r0.id);
  const j = mv.id; await settled(A);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), j); await settled(A); }
  const before = await A.evaluate(j => withJ(j, () => parseLines(S.wc).map(e => e.text)), j);
  // The owner deletes "Glue the frame" in Text with Manual edit and saves.
  await A.evaluate(j => { setView("text"); textJ = j; renderTextJ(); startManual(); $("wc").value = $("wc").value.split("\n").filter(l => !/^Glue the frame/.test(l)).join("\n"); $("wc").dispatchEvent(new Event("input")); }, j);
  const summary = await A.evaluate(() => { $("mReview").click(); return $("mSummary").textContent; });
  check(/Deleted: line \d+ \(Glue the frame/.test(summary), "the review lists the deletion before saving: " + summary.slice(0, 120));
  await A.evaluate(() => $("mSave").click()); await sleep(300);
  for (let i = 0; i < 3; i++) { await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A); }
  const after = await A.evaluate(j => ({ texts: withJ(j, () => parseLines(S.wc).filter(e => !has(e, "done")).map(e => e.text)), asked: $("dlgOutside").open, open: [...v4Read.get(j).entries.values()].filter(x => !x.removed && !has(x.entry, "done")).map(x => x.entry.text) }), j);
  check(!after.texts.includes("Glue the frame") && !after.open.includes("Glue the frame"), "the deleted entry is closed and stays away " + JSON.stringify(after));
  check(after.open.includes("Plane the boards"), "the other entry stays");
  check(!after.asked, "the owner is not asked about a cut: the entry is closed, not cut off");
  await A.close();
}
