// Changes of one device, one after the other, are never "made at the same time": changed twice
// before sending, changed again right after sending, changed after compacting, changed again
// after the page was loaded anew with the first change still unsent.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { phone: true });
  await newAccount(A, svc.url); await settled(A);
  const r0 = await A.evaluate(async () => { const e = await joinJournal(newPhrase("en"), true, "Workshop", true); return { e, id: extraJournals()[0].id }; });
  await A.evaluate(async j => { await withJAsync(j, async () => { for (let i = 1; i <= 5; i++) S.wc += "\nGear " + i + " #facet-work #date-2026-12-30 #id-039000000000000000" + i + " #rev-039000000000000000" + i; }); await sync(); }, r0.id);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), r0.id); await settled(A); }
  const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, r0.id);
  check(!mv.err && mv.id, "a journal of version 4 " + JSON.stringify(mv));
  const j = mv.id;
  const syncJ = async (n = 2) => { for (let i = 0; i < n; i++) { await A.evaluate(j => { withJ(j, () => { S.etag = ""; }); return syncJournalNow(j); }, j); await sleep(200); await settled(A); } };
  await syncJ(3);
  const change = (id, text) => A.evaluate(([j, id, text]) => withJAsync(j, async () => { S.wc = S.wc.split("\n").map(l => { const e = parse(l); return e && e.id === id ? toLine({ ...e, text }) : l; }).join("\n"); derive(true); }), [j, id, text]);
  const state = () => A.evaluate(j => { const r = v4Read.get(j); return { alts: [...r.entries].filter(([, x]) => x.alternatives.length).map(([id, x]) => id.slice(-1) + ":" + x.entry.text), notices: S.notices.filter(n => /same time/.test(n)) }; }, j);
  const ID = n => "039000000000000000" + n;

  // 1: changed twice before sending
  await change(ID(1), "Gear 1 a");
  console.log("AFTER1 " + JSON.stringify(await A.evaluate(j => withJ(j, () => ({ out: S.outbox, fz: [...(baseFrozen.get(j) || new Map())] })), j)));
  await change(ID(1), "Gear 1 b");
  console.log("AFTER2 " + JSON.stringify(await A.evaluate(j => withJ(j, () => ({ out: S.outbox, fz: [...(baseFrozen.get(j) || new Map())] })), j)));
  await syncJ();
  console.log("LINES1 " + JSON.stringify(await A.evaluate(j => v4Read.get(j).lines.filter(L => L.entry && L.entry.id === "0390000000000000001").map(L => [L.entry.rev, get(L.entry, "base"), get(L.entry, "seq"), L.entry.text, L.valid, L.reason || "", L.signer.slice(0,6)]), j)));
  // 2: changed, sent, changed again at once
  await change(ID(2), "Gear 2 a"); await A.evaluate(j => syncJournalNow(j), j);
  console.log("WC2 " + JSON.stringify(await A.evaluate(j => withJ(j, () => ({ wc: S.wc.split("\n").filter(l => l.includes("0002")), out: S.outbox, last: (v4Last.get(j) || new Map()).get("0390000000000000002") })), j)));
  await change(ID(2), "Gear 2 b"); await syncJ();
  console.log("L2 " + JSON.stringify(await A.evaluate(j => v4Read.get(j).lines.filter(L => L.entry && L.entry.id === "0390000000000000002").map(L => [L.entry.rev, get(L.entry, "base"), L.entry.text]), j)));
  console.log("BEFORE-COMPACT " + JSON.stringify(await state()));
  // 3: after compacting
  const cp = await A.evaluate(async j => { try { return String(await withJAsync(j, () => compactV4Now(true))); } catch (err) { return err.message; } }, j);
  console.log("COMPACT " + cp);
  console.log("LINES-AFTER " + JSON.stringify(await A.evaluate(j => { withJAsync(j, async () => { S.etag = ""; await syncOne(); }); return 0; }, j)));
  await settled(A);
  console.log("L1 " + JSON.stringify(await A.evaluate(j => v4Read.get(j).lines.filter(L => L.entry && L.entry.id === "0390000000000000001").map(L => [L.entry.rev, get(L.entry, "base"), L.entry.text]), j)));
  await syncJ();
  await change(ID(3), "Gear 3 a"); await syncJ();
  await change(ID(3), "Gear 3 b"); await syncJ();
  // 4: first change unsent, the page loaded anew (the memory of what a change was made on is gone)
  await change(ID(4), "Gear 4 a");
  await A.evaluate(() => baseFrozen.clear());
  await change(ID(4), "Gear 4 b"); await syncJ(3);
  const s = await state();
  console.log("STATE " + JSON.stringify(s));
  check(!s.alts.length, "no entry has versions made at the same time " + JSON.stringify(s.alts));
  check(!s.notices.length, "nothing is told " + JSON.stringify(s.notices));
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
  await A.close();
}
