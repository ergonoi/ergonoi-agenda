// Plan 009, stage 7b: an owner who took over removes a member. The new epoch has a random
// place, passed on only in the sealed Key: lines; the former owner follows them and keeps its
// access; a new device of the founding owner finds the journal from its words; the place the
// words compute last stays while the present one is random.
import { device, newAccount, joinAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const r0 = await A.evaluate(async () => { const ph = newPhrase("en"); await joinJournal(ph, true, "Workshop", true); return extraJournals()[0].id; });
  await A.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nPlane the boards #facet-work #id-0390000000000000001 #rev-0390000000000000001"; }); await sync(); }, r0);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => syncJournalNow(j), r0); await settled(A); }
  const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, r0);
  check(!mv.err && mv.id, "the journal is moved to version 4: " + JSON.stringify(mv));
  const j = mv.id;
  await settled(A);
  const pull = async (P, n = 3) => { for (let i = 0; i < n; i++) { await P.evaluate(j => syncJournalNow(j), j); await sleep(300); await settled(P); } };
  const codes = await A.evaluate(async j => ({ edit: await journalCode(j, "ally"), contrib: await journalCode(j, "ally-c") }), j);
  const admit = async (P, code, name) => {
    await newAccount(P, svc.url); await settled(P);
    check((await P.evaluate(([c, n]) => joinV4(c, n), [code, name])) === "", name + " asks to join");
    await settled(P); await pull(A, 1);
    const id = await A.evaluate(([j, n]) => (v4Read.get(j).joins.find(x => x.name === n) || {}).id, [j, name]);
    await A.evaluate(([j, id]) => admitV4(j, id), [j, id]); await settled(A);
    await pull(P, 4);
    return id;
  };
  const E = await device(b, { width: 1280, height: 900 }), C = await device(b, { width: 1280, height: 900 });
  const eid = await admit(E, codes.edit, "Edda");
  const cid = await admit(C, codes.contrib, "Conrad");

  // Edda becomes deputy and takes over.
  await A.evaluate(([j, e]) => setDeputyV4(j, e), [j, eid]); await A.evaluate(() => sync()); await settled(A);
  await pull(E, 3);
  await E.evaluate(j => claimV4(j), j); await E.evaluate(() => sync()); await settled(E);
  await pull(E, 2); await pull(A, 2);
  check(await E.evaluate(j => ownsV4(j), j), "Edda owns the journal");

  // Edda removes Conrad: a new epoch at a random place.
  const rm = await E.evaluate(async ([j, id]) => { try { await removeMemberV4(j, id); return ""; } catch (err) { return err.message; } }, [j, cid]);
  check(rm === "", "an owner who took over removes a member " + rm);
  await settled(E); await pull(E, 2);
  const inE = await E.evaluate(j => { const r = v4Read.get(j); return { epoch: withJ(j, () => S.keys.epoch), invalid: r.invalid.map(L => L.reason), removed: [...r.removed.keys()], texts: withJ(j, () => parseLines(S.wc).map(e => e.text)) }; }, j);
  check(inE.epoch === 2 && !inE.invalid.length && inE.removed.length === 1 && inE.texts.includes("Plane the boards"), "Edda reads the journal at the new place, every line valid: " + JSON.stringify(inE));
  await E.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nAfter the removal #facet-work #id-0390000000000000021 #rev-" + snow(); }); await sync(); }, j);
  await settled(E);

  // The former owner follows the Key: lines and keeps writing.
  await pull(A, 4);
  const inA = await A.evaluate(j => ({ epoch: withJ(j, () => S.keys.epoch), w: !!withJ(j, () => S.keys.w), texts: withJ(j, () => parseLines(S.wc).map(e => e.text)), invalid: v4Read.get(j).invalid.map(L => L.reason) }), j);
  check(inA.epoch === 2 && inA.w && inA.texts.includes("After the removal") && !inA.invalid.length, "the former owner follows to the new place: " + JSON.stringify(inA));
  await A.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nBy the former owner #facet-work #id-0390000000000000031 #rev-" + snow(); }); await sync(); }, j);
  await settled(A); await pull(E, 2);
  check(await E.evaluate(j => !!v4Read.get(j).entries.get("0390000000000000031"), j), "Edda reads the former owner's line");

  // Conrad reads nothing new.
  await pull(C, 3);
  const inC = await C.evaluate(j => ({ level: withJ(j, () => S.keys.level), texts: withJ(j, () => parseLines(S.wc).map(e => e.text)) }), j);
  check(!inC.texts.includes("After the removal"), "the removed member reads nothing new: " + JSON.stringify(inC));

  // A new device of the founding owner finds the journal from its words.
  const words = await A.evaluate(() => withJ("", () => S.phrase));
  const A2 = await device(b, { width: 1280, height: 900 });
  await joinAccount(A2, svc.url, words); await settled(A2);
  for (let i = 0; i < 5; i++) { await A2.evaluate(() => sync()); await sleep(500); await settled(A2); }
  const inA2 = await A2.evaluate(j => ({ held: extraJournals().some(m => m.id === j), epoch: withJ(j, () => S.keys && S.keys.epoch), texts: withJ(j, () => parseLines(S.wc).map(e => e.text)) }), j);
  check(inA2.held && inA2.epoch === 2 && inA2.texts.includes("After the removal"), "another device of the founding owner finds the random place: " + JSON.stringify(inA2));

  // Ten days later the founding owner keeps the place of epoch 1: its words lead there.
  const drop = await A.evaluate(async j => { withJ(j, () => LS.removeItem(K("drop4"))); return await dropOldPlacesV4(j, addDays(today(), 11)); }, j);
  check(Array.isArray(drop) && drop.length === 0, "the last place the words compute stays: " + JSON.stringify(drop));

  for (const [n, P] of [["owner", A], ["Edda", E], ["Conrad", C], ["owner 2", A2]]) check(!P.errors.length, "no page errors (" + n + ") " + P.errors.join(" | "));
}
