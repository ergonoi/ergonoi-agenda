// A change that arrives after its entry was removed (version 4) is held: the entry stays
// removed, its author is told, and the owner sees the change under Today with Keep and Remove.
// Keep brings the changed entry back on every device; Remove makes the removal final.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1500, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const r0 = await A.evaluate(async () => { const ph = newPhrase("en"); const e = await joinJournal(ph, true, "Workshop", true); return { e, id: extraJournals()[0].id }; });
  await A.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nPlane the boards #facet-work #id-0390000000000000001 #rev-0390000000000000001"; }); await sync(); }, r0.id);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), r0.id); await settled(A); }
  const mv = await A.evaluate(async j => moveToV4(j), r0.id); const j = mv.id; await settled(A);
  const code = await A.evaluate(j => journalCode(j, "ally-c"), j);
  const C = await device(b, { width: 1500, height: 900 });
  await newAccount(C, svc.url); await settled(C);
  await C.evaluate(([c]) => joinV4(c, "Erika Musterfrau"), [code]); await settled(C);
  await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A);
  const req = await A.evaluate(j => v4Read.get(j).joins[0].id, j);
  await A.evaluate(([j, id]) => admitV4(j, id), [j, req]); await settled(A);
  const syncN = async (D, n = 3) => { for (let i = 0; i < n; i++) { await D.evaluate(j => withJAsync(j, syncOne), j); await sleep(250); await settled(D); } };
  await syncN(C, 4);
  // C writes a line of its own.
  await C.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nSweep the floor #facet-work"; }); await sync(); }, j);
  await syncN(C); await syncN(A);
  const openOf = D => D.evaluate(j => [...v4Read.get(j).entries.values()].filter(x => !x.removed && !has(x.entry, "done")).map(x => x.entry.text).filter(t => !/^(Owner|Place|Seen|Journal|Key|Member|Join)/.test(t)), j);
  const manual = (D, re) => D.evaluate(([j, src]) => { const re = new RegExp(src); setView("text"); textJ = j; renderTextJ(); startManual(); $("wc").value = $("wc").value.split("\n").filter(l => !re.test(l)).join("\n"); $("wc").dispatchEvent(new Event("input")); $("mReview").click(); const s = $("mSummary").textContent; $("mSave").click(); return s; }, [j, re.source]);
  const late = async (text, edited) => {
    await C.evaluate(async ([j, t]) => { await withJAsync(j, async () => { S.wc += "\n" + t + " #facet-work"; }); await sync(); }, [j, text]);
    await syncN(C); await syncN(A);
    await C.evaluate(([j, t, u]) => withJ(j, () => { S.wc = S.wc.split("\n").map(l => l.startsWith(t + " ") ? u + l.slice(t.length) : l).join("\n"); derive(true); }), [j, text, edited]);
    await manual(A, new RegExp("^" + text + " ")); await sleep(300); await syncN(A);
    await syncN(C, 4); await syncN(A, 3); await syncN(C, 2);
  };
  const heldRow = (D, t) => D.evaluate(([j, t]) => { uiBusy = false; setView("agenda"); renderAgenda(); const find = () => [...document.querySelectorAll("#agenda .item")].find(x => x.textContent.includes(t)); let it = find(); if (!it) return null; const mark = /removed, changed afterwards/.test(it.textContent); openItems.add(it.dataset.key); renderAgenda(); it = find(); return { keep: !!it.querySelector("[data-hkeep]"), rm: !!it.querySelector("[data-hrm]"), mark }; }, [j, t]);
  // Keep.
  await late("Wax the bench", "Wax the bench twice");
  check(!(await openOf(A)).includes("Wax the bench twice") && !(await openOf(C)).includes("Wax the bench twice"), "until decided, the entry stays removed on both devices");
  const rowA = await heldRow(A, "Wax the bench twice");
  check(rowA && rowA.keep && rowA.rm && rowA.mark, "the owner sees the change with Keep and Remove " + JSON.stringify(rowA));
  check(!(await heldRow(C, "Wax the bench twice")), "the ally with contribute does not decide");
  const told = await C.evaluate(j => withJ(j, () => S.notices.some(n => /came after the entry was removed/.test(n))), j);
  check(told, "the ally is told that its change waits for a decision");
  await A.evaluate(() => { const it = [...document.querySelectorAll("#agenda .item")].find(x => x.textContent.includes("Wax the bench twice")); it.querySelector("[data-hkeep]").click(); });
  await syncN(A); await syncN(C, 3); await syncN(A);
  check((await openOf(A)).includes("Wax the bench twice") && (await openOf(C)).includes("Wax the bench twice"), "Keep: the changed entry is back on both devices");
  check(!(await heldRow(A, "Wax the bench twice"))?.keep, "Keep: nothing left to decide");
  // Remove.
  await late("Oil the door", "Oil the door hinges");
  check(!!(await heldRow(A, "Oil the door hinges")), "held again");
  await A.evaluate(() => { const it = [...document.querySelectorAll("#agenda .item")].find(x => x.textContent.includes("Oil the door hinges")); it.querySelector("[data-hrm]").click(); });
  await syncN(A); await syncN(C, 3); await syncN(A);
  const fin = { A: await openOf(A), C: await openOf(C), row: await heldRow(A, "Oil the door hinges"), held: await A.evaluate(j => v4Read.get(j).held.length, j) };
  check(!fin.A.some(t => /Oil the door/.test(t)) && !fin.C.some(t => /Oil the door/.test(t)) && !fin.row && fin.held === 0, "Remove: the removal is final and nothing is left to decide " + JSON.stringify(fin));
  check(!A.errors.length && !C.errors.length, "no page errors " + A.errors.concat(C.errors).join(" | "));
  await A.close(); await C.close();
}
