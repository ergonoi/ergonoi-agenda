// The owner deletes a line in the Text view of a journal of version 4 with Manual edit: Save
// writes a removal revision without text (#removed), after the review has said that this cannot
// be undone; the entry stays away and nobody is asked about a cut. A new line gets its #id and
// #rev on Save. A link to the deleted entry goes from the other entry too.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1500, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const r0 = await A.evaluate(async () => { const ph = newPhrase("en"); const e = await joinJournal(ph, true, "Workshop", true); return { e, id: extraJournals()[0].id }; });
  await A.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nPlane the boards #facet-work #link-to-0390000000000000002 #id-0390000000000000001 #rev-0390000000000000001\nGlue the frame #facet-work #link-from-0390000000000000001 #id-0390000000000000002 #rev-0390000000000000002"; }); await sync(); }, r0.id);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), r0.id); await settled(A); }
  const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, r0.id);
  const j = mv.id; await settled(A);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), j); await settled(A); }
  const before = await A.evaluate(j => withJ(j, () => parseLines(S.wc).map(e => e.text)), j);
  // The owner deletes "Glue the frame" in Text with Manual edit and saves.
  await A.evaluate(j => { setView("text"); textJ = j; renderTextJ(); startManual(); $("wc").value = $("wc").value.split("\n").filter(l => !/^Glue the frame/.test(l)).concat(["Oil the top #facet-work"]).join("\n"); $("wc").dispatchEvent(new Event("input")); }, j);
  const summary = await A.evaluate(() => { $("mReview").click(); return $("mSummary").textContent; });
  check(/Removed for good, this cannot be undone: line \d+ \(Glue the frame/.test(summary), "the review lists the deletion before saving: " + summary.slice(0, 120));
  check(/Links to them also removed from: Plane the boards/.test(summary), "the review names the entry whose link goes too: " + summary.slice(0, 200));
  await A.evaluate(() => $("mSave").click()); await sleep(300);
  for (let i = 0; i < 3; i++) { await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A); }
  const added = await A.evaluate(j => withJ(j, () => parseLines(S.wc).find(e => e.text === "Oil the top")), j);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A); }
  const after = await A.evaluate(j => ({ removed: [...v4Read.get(j).entries.values()].some(x => x.removed && x.entry.text === "" && has(x.entry, "removed")) && v4Read.get(j).lines.some(L => L.valid && L.entry && L.entry.text === "" && has(L.entry, "removed")), texts: withJ(j, () => parseLines(S.wc).filter(e => !has(e, "done")).map(e => e.text)), asked: $("dlgOutside").open, open: [...v4Read.get(j).entries.values()].filter(x => !x.removed && !has(x.entry, "done")).map(x => x.entry.text) }), j);
  check(!after.texts.includes("Glue the frame") && !after.open.includes("Glue the frame"), "the deleted entry stays away " + JSON.stringify(after));
  check(after.open.includes("Plane the boards"), "the other entry stays");
  const plane = await A.evaluate(j => withJ(j, () => toLine(parseLines(S.wc).find(e => e.text === "Plane the boards"))), j);
  check(!/#link-/.test(plane), "the other side of the link is gone too: " + plane);
  check(after.removed, "the deletion is stored as a removal revision without text");
  check(added && added.id && added.rev && BigInt(added.rev) >= BigInt(added.id) && after.open.includes("Oil the top"), "the new line got its #id and #rev on Save " + JSON.stringify(added && { id: added.id, rev: added.rev }));
  check(!after.asked, "the owner is not asked about a cut: the entry is removed, not cut off");
  await A.close();
}
