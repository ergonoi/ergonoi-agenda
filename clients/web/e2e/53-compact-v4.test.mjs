// Plan 009, stage 6: compaction of a journal of version 4 (decided 2026-12-17). The owner
// and allies with edit compact; stored lines stay as they are, so authorship and signatures
// survive; an ally leaves earlier epochs alone; after a removal the owner confirms the
// shortened stock with a new revision of Member removed:, and every reader stays valid.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const r0 = await A.evaluate(async () => { const ph = newPhrase("en"); await joinJournal(ph, true, "Workshop", true); return extraJournals()[0].id; });
  await A.evaluate(j => syncJournalNow(j), r0); await settled(A);
  const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, r0);
  check(!mv.err && mv.id, "the journal is moved to version 4: " + JSON.stringify(mv));
  const j = mv.id;
  await settled(A);
  const codes = await A.evaluate(async j => ({ edit: await journalCode(j, "ally"), contrib: await journalCode(j, "ally-c") }), j);
  const pull = async (P, n = 3) => { for (let i = 0; i < n; i++) { await P.evaluate(j => syncJournalNow(j), j); await sleep(300); await settled(P); } };
  const admit = async (P, code, name) => {
    await newAccount(P, svc.url); await settled(P);
    check((await P.evaluate(([c, n]) => joinV4(c, n), [code, name])) === "", name + " asks to join");
    await settled(P); await pull(A, 1);
    const id = await A.evaluate(([j, n]) => (v4Read.get(j).joins.find(x => x.name === n) || {}).id, [j, name]);
    await A.evaluate(([j, id]) => admitV4(j, id), [j, id]); await settled(A);
    await pull(P, 4);
    return id;
  };
  const E = await device(b, { width: 1280, height: 900 }), Cn = await device(b, { width: 1280, height: 900 });
  await admit(E, codes.edit, "Edda");
  const cid = await admit(Cn, codes.contrib, "Conrad");

  // Edda writes an entry and revises it three times; the owner changes it once.
  const X = "0390000000000000201";
  const revise = async (P, text) => { await P.evaluate(async ([j, X, text]) => { await withJAsync(j, async () => { const cur = currentOf(parseLines(S.wc)).get(X); S.wc += "\n" + (cur ? toLine({ ...cur, text, rev: snow() }) : `${text} #facet-work #id-${X} #rev-${snow()}`); }); await syncJournalNow(j); }, [j, X, text]); await settled(P); };
  await revise(E, "Plane"); await revise(E, "Plane the top"); await revise(E, "Plane the top flat");
  await pull(A); await revise(A, "Plane the top flat, by hand");
  await pull(E);

  const seqs = await A.evaluate(j => { const r = v4Read.get(j); return { invalid: r.invalid.map(L => L.reason), ids: r.lines.filter(L => L.entry && /^Journal id:/.test(L.entry.text)).length }; }, j);
  check(seqs.invalid.length === 0 && seqs.ids === 1, "revisions made from the current entry get their own sequence number; one journal id: " + JSON.stringify(seqs));
  // Conrad may not compact.
  const cMay = await Cn.evaluate(j => withJ(j, () => canReplace(S.keys)), j);
  check(!cMay, "an ally with contribute does not compact");

  // The owner removes Conrad: epoch 2.
  const rm = await A.evaluate(async ([j, id]) => { try { await removeMemberV4(j, id); return ""; } catch (err) { return err.message; } }, [j, cid]);
  check(rm === "", "the owner removes Conrad " + rm);
  await settled(A); await pull(E, 4);

  // Edda (edit) compacts: lines of epoch 1 stay, every line stays valid.
  const before = await E.evaluate(async j => withJAsync(j, async () => (await serverBackend.get("")).text.trim().split("\n").length), j);
  const eDid = await E.evaluate(j => withJAsync(j, () => compactV4Now(true)), j);
  await settled(E); await pull(E, 1);
  const afterE = await E.evaluate(async j => withJAsync(j, async () => ({ n: (await serverBackend.get("")).text.trim().split("\n").length, invalid: v4Read.get(j).invalid.map(L => L.reason) })), j);
  check(afterE.n <= before && afterE.invalid.length === 0, "the ally's compaction keeps every line valid: " + JSON.stringify({ before, eDid, afterE }));

  // The owner compacts: superseded revisions of epoch 1 go, the stock is confirmed anew.
  const aDid = await A.evaluate(j => withJAsync(j, () => compactV4Now(true)), j);
  await settled(A); await pull(A, 1);
  const afterA = await A.evaluate(async ([j, X]) => withJAsync(j, async () => { const r = v4Read.get(j), x = r.entries.get(X); return { did: true, n: (await serverBackend.get("")).text.trim().split("\n").length, invalid: r.invalid.map(L => L.reason), text: x.entry.text, changedBy: x.changedBy, revs: r.lines.filter(L => L.entry && L.entry.id === X).length }; }), [j, X]);
  check(aDid && afterA.invalid.length === 0 && afterA.text === "Plane the top flat, by hand" && afterA.changedBy && afterA.revs === 3, "the owner's compaction: valid, current text, first, author's last and current revision: " + JSON.stringify(afterA));

  // Edda reads the compacted journal: valid, her authorship stays, nothing vanished.
  await pull(E, 3);
  const inE = await E.evaluate(([j, X]) => { const r = v4Read.get(j), x = r.entries.get(X); return { invalid: r.invalid.map(L => L.reason), text: x.entry.text, mine: x.author === withJ(j, () => S.keys.me), restore: /data-prestore/.test(restoreHtml(j, withJ(j, () => currentOf(parseLines(S.wc)).get(X)))), missing: withJ(j, () => S.missing.length) }; }, [j, X]);
  check(inE.invalid.length === 0 && inE.text === "Plane the top flat, by hand" && inE.mine && inE.restore && inE.missing === 0, "the author reads the compacted journal, her version can be restored: " + JSON.stringify(inE));

  for (const [n, P] of [["owner", A], ["edit", E], ["contribute", Cn]]) check(!P.errors.length, "no page errors (" + n + ") " + P.errors.join(" | "));
}
