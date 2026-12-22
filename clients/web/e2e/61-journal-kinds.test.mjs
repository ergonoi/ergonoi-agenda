// Journal kinds: a journal of version 4 says its kind on its identity line. Journals of
// version 3 and agenda journals appear in List and Month; a journal of another kind appears
// in Text only, with a notice, and is offered nowhere as a place for new entries.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1400, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const r0 = await A.evaluate(async () => { const ph = newPhrase("en"); const e = await joinJournal(ph, true, "Garden", true); return { e, id: extraJournals()[0].id }; });
  check(!r0.e, "a journal of version 3 " + r0.e);
  await A.evaluate(async j => withJAsync(j, async () => { S.wc += "\nCut the hedge #facet-garden"; }), r0.id);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), r0.id); await settled(A); }
  check(await A.evaluate(j => journalKind(j), r0.id) === "agenda", "a journal of version 3 is an agenda journal");
  const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, r0.id);
  check(!mv.err && mv.id, "moved to version 4 " + JSON.stringify(mv));
  const j = mv.id;
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, async () => { S.etag = ""; await syncOne(); }), j); await settled(A); await sleep(300); }
  const k1 = await A.evaluate(j => ({ kind: journalKind(j), tag: v4Read.get(j).lines.some(L => L.valid && L.entry && /^Journal id:/.test(L.entry.text) && get(L.entry, "journal") === "agenda"), shown: viewJournals().includes(j) }), j);
  check(k1.kind === "agenda" && k1.tag && k1.shown, "a journal of version 4 carries #journal-agenda and is shown " + JSON.stringify(k1));
  check(await A.evaluate(() => [...document.querySelectorAll("#viewAgenda .item")].some(x => x.textContent.includes("Cut the hedge"))), "its entry is in the list");

  // The same journal as if it were of kind map (only on this device, nothing is written).
  await A.evaluate(j => { const r = v4Read.get(j); const L = r.lines.find(L => L.valid && L.entry && /^Journal id:/.test(L.entry.text)); L.entry.tags = L.entry.tags.map(t => t.dim === "journal" ? { dim: "journal", val: "map" } : t); v4Read.set(j, { ...r }); }, j);
  await A.evaluate(() => render());
  const k2 = await A.evaluate(j => ({
    kind: journalKind(j), shown: viewJournals().includes(j),
    inList: [...document.querySelectorAll("#viewAgenda .item")].some(x => x.textContent.includes("Cut the hedge")),
    choice: facetChoices().some(c => c.j === j)
  }), j);
  check(k2.kind === "map" && !k2.shown && !k2.inList, "a journal of kind map is not in the list " + JSON.stringify(k2));
  check(!k2.choice, "nor offered for new entries");
  await A.evaluate(j => { setView("text"); textJ = j; renderTextJ(); }, j);
  const t = await A.evaluate(() => ({ hint: $("wcKind").textContent, hidden: $("wcKind").classList.contains("hidden"), imp: $("btnImportText").classList.contains("hidden"), man: $("btnManual").classList.contains("hidden") }));
  check(!t.hidden && /kind map\. This version of the app shows it as text and does not change it/.test(t.hint) && t.imp && t.man, "the text view says that it shows the journal as text " + JSON.stringify(t));
  await A.evaluate(() => { textJ = ""; renderTextJ(); });
  check(await A.evaluate(() => $("wcKind").classList.contains("hidden")), "the notice is gone for an agenda journal");
  await A.close();
}
