// Plan 009, stage 4: removing a member of a journal of version 4. The owner opens a new epoch
// at a new place with the stock copied unchanged; the remaining members follow the signpost
// at the old place; the removed member reads nothing new; another device of the owner finds
// the new place by searching the places of the epochs.
import { device, newAccount, joinAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const r0 = await A.evaluate(async () => { const ph = newPhrase("en"); const e = await joinJournal(ph, true, "Workshop", true); return { e, id: extraJournals()[0].id }; });
  await A.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nPlane the boards #facet-work #id-0390000000000000001 #rev-0390000000000000001"; }); await sync(); }, r0.id);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), r0.id); await settled(A); }
  const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, r0.id);
  check(!mv.err && mv.id, "the journal is moved to version 4: " + JSON.stringify(mv));
  const j = mv.id;
  await settled(A);
  const codes = await A.evaluate(async j => ({ edit: await journalCode(j, "ally"), guest: await journalCode(j, "guest") }), j);

  const admit = async (P, code, name) => {
    await newAccount(P, svc.url); await settled(P);
    check((await P.evaluate(([c, n]) => joinV4(c, n), [code, name])) === "", name + " asks to join");
    await settled(P);
    await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A);
    const id = await A.evaluate(([j, n]) => (v4Read.get(j).joins.find(x => x.name === n) || {}).id, [j, name]);
    await A.evaluate(([j, id]) => admitV4(j, id), [j, id]); await settled(A);
    for (let i = 0; i < 4; i++) { await P.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(P); }
    return id;
  };
  const B = await device(b, { width: 1280, height: 900 }), G = await device(b, { width: 1280, height: 900 });
  await admit(B, codes.edit, "Ally");
  const gid = await admit(G, codes.guest, "Guest");
  const before = await G.evaluate(j => ({ level: withJ(j, () => S.keys.level), texts: withJ(j, () => parseLines(S.wc).map(e => e.text)) }), j);
  check(before.level === "guest" && before.texts.includes("Plane the boards"), "the guest reads before its removal: " + JSON.stringify(before));

  // The owner removes the guest.
  const rm = await A.evaluate(async ([j, id]) => { try { await removeMemberV4(j, id); return ""; } catch (err) { return err.message; } }, [j, gid]);
  check(rm === "", "the owner removes the guest " + rm);
  await settled(A);
  const own = await A.evaluate(j => { const r = v4Read.get(j); return { epoch: withJ(j, () => S.keys.epoch), invalid: r.invalid.map(L => L.reason), removed: [...r.removed.keys()], texts: withJ(j, () => parseLines(S.wc).map(e => e.text)), members: membersTextV4(j) }; }, j);
  check(own.epoch === 2 && own.invalid.length === 0 && own.removed.length === 1 && own.texts.includes("Plane the boards") && !/Guest/.test(own.members), "the owner reads the journal at the new place, every line valid: " + JSON.stringify(own));

  const once = await A.evaluate(async j => { await withJAsync(j, syncOne); const r = v4Read.get(j); return r.lines.filter(L => L.entry && /^(Member removed|Member|Owner|Place):/.test(L.entry.text) && has(L.entry, "review")).length; }, j);
  check(once === 0, "lines of owner and members get no review flag and no second revision: " + once);
  // The ally follows the signpost and writes at the new place.
  for (let i = 0; i < 4; i++) { await B.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(B); }
  const inB = await B.evaluate(j => ({ epoch: withJ(j, () => S.keys.epoch), w: withJ(j, () => !!S.keys.w), texts: withJ(j, () => parseLines(S.wc).map(e => e.text)), code: keyLines().get(j).phrase.slice(0, 6) }), j);
  check(inB.epoch === 2 && inB.w && inB.texts.includes("Plane the boards"), "the ally follows to the new place: " + JSON.stringify(inB));
  await B.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nAfter the removal #facet-work #id-0390000000000000021 #rev-" + snow(); }); await sync(); }, j);
  await settled(B);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A); }
  const seen = await A.evaluate(j => { const r = v4Read.get(j); return { e: !!r.entries.get("0390000000000000021"), invalid: r.invalid.length }; }, j);
  check(seen.e && seen.invalid === 0, "the owner reads the ally's line at the new place: " + JSON.stringify(seen));

  // The removed guest reads nothing new.
  for (let i = 0; i < 3; i++) { await G.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(G); }
  const inG = await G.evaluate(j => ({ epoch: withJ(j, () => S.keys.epoch), texts: withJ(j, () => parseLines(S.wc).map(e => e.text)) }), j);
  check(inG.epoch === 1 && !inG.texts.includes("After the removal"), "the removed guest reads nothing new: " + JSON.stringify(inG));

  // Another device of the owner finds the place of epoch 2.
  const words = await A.evaluate(() => withJ("", () => S.phrase));
  const A2 = await device(b, { width: 1280, height: 900 });
  await joinAccount(A2, svc.url, words); await settled(A2);
  for (let i = 0; i < 4; i++) { await A2.evaluate(() => sync()); await sleep(500); await settled(A2); }
  const inA2 = await A2.evaluate(j => ({ held: extraJournals().some(m => m.id === j), epoch: withJ(j, () => S.keys && S.keys.epoch), texts: withJ(j, () => parseLines(S.wc).map(e => e.text)) }), j);
  check(inA2.held && inA2.epoch === 2 && inA2.texts.includes("After the removal"), "another device of the owner finds the new place: " + JSON.stringify(inA2));

  // A further device of the ally finds the new place from the code its account now keeps.
  const wordsB = await B.evaluate(() => withJ("", () => S.phrase));
  const B2 = await device(b, { width: 1280, height: 900 });
  await joinAccount(B2, svc.url, wordsB); await settled(B2);
  for (let i = 0; i < 4; i++) { await B2.evaluate(() => sync()); await sleep(500); await settled(B2); }
  const inB2 = await B2.evaluate(j => ({ epoch: withJ(j, () => S.keys && S.keys.epoch), texts: withJ(j, () => parseLines(S.wc).map(e => e.text)) }), j);
  check(inB2.epoch === 2 && inB2.texts.includes("After the removal"), "a further device of the ally finds the new place: " + JSON.stringify(inB2));

  // Ten days after the removal the owner deletes the place of epoch 1; the new place stays.
  const drop = await A.evaluate(async j => { withJ(j, () => LS.removeItem(K("drop4"))); return await dropOldPlacesV4(j, addDays(today(), 11)); }, j);
  check(drop && drop[0] && /^1:20[04]$/.test(drop[0]), "the old place is deleted after ten days: " + JSON.stringify(drop));
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A); }
  const still = await A.evaluate(j => withJ(j, () => parseLines(S.wc).map(e => e.text)), j);
  check(still.includes("After the removal") && still.includes("Plane the boards"), "the new place keeps everything: " + still.join(" | "));

  for (const [n, P] of [["owner", A], ["ally", B], ["guest", G], ["owner 2", A2], ["ally 2", B2]]) check(!P.errors.length, "no page errors (" + n + ") " + P.errors.join(" | "));
}
