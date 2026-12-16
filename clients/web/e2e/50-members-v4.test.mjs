// Plan 009, stage 4: members of a journal of version 4. The owner hands out codes; a future
// member sends a sealed join request of two blocks and reads nothing before admission; the
// owner admits it; the member reads, an ally writes signed lines the owner reads, a guest
// only reads; another device of the member follows from the account's journal list.
import { device, newAccount, joinAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const r0 = await A.evaluate(async () => { const ph = newPhrase("en"); const e = await joinJournal(ph, true, "Workshop", true); return { e, id: extraJournals()[0].id }; });
  check(!r0.e, "the owner creates a journal of version 3 " + r0.e);
  await A.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nPlane the boards #facet-work #id-0390000000000000001 #rev-0390000000000000001"; }); await sync(); }, r0.id);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), r0.id); await settled(A); }
  const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, r0.id);
  check(!mv.err && mv.id, "the journal is moved to version 4: " + JSON.stringify(mv));
  const j = mv.id;
  await settled(A);

  const codes = await A.evaluate(async j => ({ edit: await journalCode(j, "ally"), contrib: await journalCode(j, "ally-c"), guest: await journalCode(j, "guest") }), j);
  check(/^m4\./.test(codes.edit) && /^m4\./.test(codes.guest), "the owner hands out codes of version 4: " + codes.edit.slice(0, 12));

  // An ally (edit) with an account of its own.
  const B = await device(b, { width: 1280, height: 900 });
  await newAccount(B, svc.url); await settled(B);
  const jr = await B.evaluate(([c]) => joinV4(c, "Maximilian Mustermann"), [codes.edit]);
  check(jr === "", "the join request is sent: " + jr);
  await settled(B);
  const pend = await B.evaluate(j => ({ level: withJ(j, () => S.keys.level), lines: withJ(j, () => parseLines(S.wc).length), key: keyLines().get(j) }), j);
  check(pend.level === "pending" && pend.lines === 0 && pend.key && pend.key.role === "member4", "before admission it reads nothing: " + JSON.stringify(pend));
  const sizes = await A.evaluate(async j => withJAsync(j, async () => (await backend().raw()).trim().split("\n").map(l => atob(l).length)), j);
  check(sizes.every(n => n >= 28 + 512) && sizes.filter(n => (n - 48) % 256 === 0 && n === 48 + 512).length >= 2, "every line has at least two blocks; the owner's Key line and the request have the same size: " + JSON.stringify(sizes));

  // The owner sees the request and admits it.
  await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A);
  const reqs = await A.evaluate(j => { const r = v4Read.get(j); return r.joins.map(x => ({ id: x.id, role: x.role, name: x.name })); }, j);
  check(reqs.length === 1 && reqs[0].name === "Maximilian Mustermann" && reqs[0].role === "ally-edit", "the owner reads the request: " + JSON.stringify(reqs));
  const ad = await A.evaluate(async ([j, id]) => { try { await admitV4(j, id); return ""; } catch (err) { return err.message; } }, [j, reqs[0].id]);
  check(ad === "", "the owner admits it " + ad);
  await settled(A);

  for (let i = 0; i < 4; i++) { await B.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(B); }
  const inB = await B.evaluate(j => ({ level: withJ(j, () => S.keys.level), w: withJ(j, () => !!S.keys.w), texts: withJ(j, () => parseLines(S.wc).map(e => e.text)) }), j);
  check(inB.level === "ally" && inB.w && inB.texts.includes("Plane the boards"), "after admission the ally reads and may write: " + JSON.stringify(inB));

  // The ally writes; the owner reads the line, signed by the ally.
  await B.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nSharpen the plane iron #facet-work #id-0390000000000000009 #rev-" + snow(); }); await sync(); }, j);
  await settled(B);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A); }
  const inA = await A.evaluate(j => { const r = v4Read.get(j), e = r.entries.get("0390000000000000009"); return { text: e && e.entry.text, signer: e && e.signer, members: membersTextV4(j), invalid: r.invalid.map(L => L.reason) }; }, j);
  check(inA.text === "Sharpen the plane iron" && inA.invalid.length === 0 && /Maximilian Mustermann \(ally, edit\)/.test(inA.members), "the owner reads the ally's signed line: " + JSON.stringify(inA));

  // A guest: admitted, reads, cannot write.
  const G = await device(b, { width: 1280, height: 900 });
  await newAccount(G, svc.url); await settled(G);
  check((await G.evaluate(([c]) => joinV4(c, "Gast"), [codes.guest])) === "", "the guest's request is sent");
  await settled(G);
  await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A);
  const gid = await A.evaluate(j => (v4Read.get(j).joins.find(x => x.role === "guest") || {}).id, j);
  check(!!gid, "the owner reads the guest's request");
  await A.evaluate(([j, id]) => admitV4(j, id), [j, gid]); await settled(A);
  for (let i = 0; i < 4; i++) { await G.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(G); }
  const inG = await G.evaluate(j => ({ level: withJ(j, () => S.keys.level), w: withJ(j, () => !!S.keys.w), ro: readOnly(j), texts: withJ(j, () => parseLines(S.wc).map(e => e.text)) }), j);
  check(inG.level === "guest" && !inG.w && inG.ro && inG.texts.includes("Sharpen the plane iron"), "the guest reads and may not write: " + JSON.stringify(inG));

  // A refused request stays out.
  const C2 = await device(b, { width: 1280, height: 900 });
  await newAccount(C2, svc.url); await settled(C2);
  await C2.evaluate(([c]) => joinV4(c, "Unbekannt"), [codes.contrib]); await settled(C2);
  await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A);
  const cid = await A.evaluate(j => (v4Read.get(j).joins.find(x => x.name === "Unbekannt") || {}).id, j);
  check(!!cid, "the third request arrives");
  await A.evaluate(([j, id]) => refuseV4(j, id), [j, cid]); await sleep(300);
  const notice = await A.evaluate(j => (S.notices || []).some(n => n.key === "join4:" + j), j).catch(() => false);
  for (let i = 0; i < 3; i++) { await C2.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(C2); }
  const inC = await C2.evaluate(j => ({ level: withJ(j, () => S.keys.level), lines: withJ(j, () => parseLines(S.wc).length) }), j);
  check(inC.level === "pending" && inC.lines === 0, "a refused request reads nothing: " + JSON.stringify({ inC, notice }));

  // An ally who may contribute: adds an entry; a change of the owner's entry becomes a proposal.
  const D = await device(b, { width: 1280, height: 900 });
  await newAccount(D, svc.url); await settled(D);
  await D.evaluate(([c]) => joinV4(c, "Beitrag"), [codes.contrib]); await settled(D);
  await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A);
  const did = await A.evaluate(j => (v4Read.get(j).joins.find(x => x.name === "Beitrag") || {}).id, j);
  await A.evaluate(([j, id]) => admitV4(j, id), [j, did]); await settled(A);
  for (let i = 0; i < 4; i++) { await D.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(D); }
  await D.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nSweep the floor #facet-work #id-0390000000000000011 #rev-" + snow() + "\nPlane the boards twice #facet-work #id-0390000000000000001 #rev-" + snow(); }); await sync(); }, j);
  await settled(D);
  const dq = await D.evaluate(j => ({ attr: withJ(j, () => S.keys.attr), props: withJ(j, () => parseLines(S.wc).filter(e => has(e, "decision")).map(e => e.text + " " + get(e, "decision"))) }), j);
  check(dq.attr === "contribute" && dq.props.includes("Plane the boards twice open"), "the change of the owner's entry becomes a proposal (stage 5): " + JSON.stringify(dq));
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A); }
  const inA2 = await A.evaluate(j => { const r = v4Read.get(j); return { sweep: !!r.entries.get("0390000000000000011"), plane: r.entries.get("0390000000000000001").entry.text, invalid: r.invalid.length }; }, j);
  check(inA2.sweep && inA2.plane === "Plane the boards" && inA2.invalid === 0, "the owner reads the new entry, its own stays: " + JSON.stringify(inA2));

  // Another device of the ally follows from its account's journal list.
  const wordsB = await B.evaluate(() => withJ("", () => S.phrase));
  const B2 = await device(b, { width: 1280, height: 900 });
  await joinAccount(B2, svc.url, wordsB); await settled(B2);
  for (let i = 0; i < 4; i++) { await B2.evaluate(() => sync()); await sleep(500); await settled(B2); }
  const inB2 = await B2.evaluate(j => ({ held: extraJournals().some(m => m.id === j), level: withJ(j, () => S.keys && S.keys.level), texts: withJ(j, () => parseLines(S.wc).map(e => e.text)) }), j);
  check(inB2.held && inB2.level === "ally" && inB2.texts.includes("Sharpen the plane iron"), "the ally's second device follows: " + JSON.stringify(inB2));

  for (const [n, P] of [["owner", A], ["ally", B], ["guest", G], ["refused", C2], ["contribute", D], ["ally 2", B2]]) check(!P.errors.length, "no page errors (" + n + ") " + P.errors.join(" | "));
}
