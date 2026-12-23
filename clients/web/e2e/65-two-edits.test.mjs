// Two changes of one entry on one device before either is sent: the second is made on the
// first, not concurrent with it (plan 010, rule 2).
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1500, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const r0 = await A.evaluate(async () => { const ph = newPhrase("en"); const e = await joinJournal(ph, true, "Workshop", true); return { e, id: extraJournals()[0].id }; });
  await A.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nPlane the boards #facet-work #id-0390000000000000001 #rev-0390000000000000001"; }); await sync(); }, r0.id);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), r0.id); await settled(A); }
  const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, r0.id);
  const j = mv.id; await settled(A);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, async () => { S.etag = ""; await syncOne(); }), j); await sleep(300); await settled(A); }
  const ID = "0390000000000000001";
  // first change, derived into the outbox (as a sync does before it reaches the network), not sent
  await A.evaluate(async ([j, id]) => withJAsync(j, async () => { const e = parseLines(S.wc).find(e => e.id === id); S.wc = S.wc.split("\n").map(l => parse(l) && parse(l).id === id ? toLine({ ...e, text: "Plane the boards, both sides" }) : l).join("\n"); derive(true); }), [j, ID]);
  // second change of the same entry, then the sync sends both
  await A.evaluate(async ([j, id]) => withJAsync(j, async () => { const e = parseLines(S.wc).find(e => e.id === id); S.wc = S.wc.split("\n").map(l => parse(l) && parse(l).id === id ? toLine({ ...e, text: "Plane the boards, both sides, then oil" }) : l).join("\n"); }), [j, ID]);
  const ob = await A.evaluate(j => withJ(j, () => S.outbox.slice()), j);
  for (let i = 0; i < 3; i++) { await A.evaluate(j => withJAsync(j, async () => { S.etag = ""; await syncOne(); }), j); await sleep(300); await settled(A); }
  const x = await A.evaluate(([j, id]) => { const r = v4Read.get(j), x = r.entries.get(id); const lines = r.lines.filter(L => L.entry && L.entry.id === id).map(L => ({ rev: L.entry.rev, base: (L.entry.tags.find(t => t.dim === "base") || {}).val || "", text: L.entry.text })); return { text: x.entry.text, alt: x.alternatives.map(a => a.text), lines, notices: withJ(j, () => S.notices.map(noticeText)).filter(m => /same time/.test(m)) }; }, [j, ID]);
  check(x.alt.length === 0, "two changes in a row on one device are not concurrent " + JSON.stringify(x.alt));
  // A line written offline three days ago and never sent gets its revision when it is sent.
  const old = await A.evaluate(j => withJ(j, () => { const rev = (((BigInt(Date.now() - 3 * 86400e3) - EPOCH) << 22n) | (5n << 12n)).toString().padStart(19, "0"); const l = toLine({ text: "Written offline", note: "", tags: [{ dim: "facet", val: "work" }], id: rev, rev }); S.wc += "\n" + l; S.outbox = S.outbox.concat([l]); return rev; }), j);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, async () => { S.etag = ""; await syncOne(); }), j); await sleep(300); await settled(A); }
  const sent = await A.evaluate(([j, id]) => { const x = v4Read.get(j).entries.get(id); return x ? { rev: x.entry.rev, ms: Date.now() - snowTime(x.entry.rev).getTime() } : null; }, [j, old]);
  check(sent && sent.rev > old && sent.ms < 600e3, "the offline line is dated at sending " + JSON.stringify(sent));
  await A.close();
}
