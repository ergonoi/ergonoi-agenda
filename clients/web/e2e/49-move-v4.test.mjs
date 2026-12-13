// Plan 009, stage 3c: the owner moves a journal of version 3 into a new journal of version 4.
// Every current line is taken over, signed by the owner; the old journal stays unchanged and
// hidden; new lines in the moved journal are signed, name their predecessor and count up.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const r0 = await A.evaluate(async () => { const ph = newPhrase("en"); const e = await joinJournal(ph, true, "Workshop", true); return { e, id: extraJournals()[0].id }; });
  check(!r0.e, "the owner creates a journal of version 3 " + r0.e);
  const old = r0.id;
  await A.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nPlane the boards #facet-work #id-0390000000000000001 #rev-0390000000000000001\nOil the table #facet-work #done-2026-12-01 #id-0390000000000000002 #rev-0390000000000000002"; }); await sync(); }, old);
  for (let i = 0; i < 3; i++) { await A.evaluate(j => withJAsync(j, syncOne), old); await settled(A); }
  const oldBefore = await A.evaluate(j => withJ(j, () => S.snap), old);

  const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, old);
  check(!mv.err && mv.id, "the journal is moved: " + JSON.stringify(mv));
  await settled(A);
  const state = await A.evaluate(([o, n]) => ({
    keys: withJ(n, () => ({ v: S.keys.v, level: S.keys.level, epoch: S.keys.epoch })),
    texts: withJ(n, () => parseLines(S.snap).map(e => e.text)),
    hidden: hiddenJournal(o), keyLine: keyLines().get(n),
    oldSnap: withJ(o, () => S.snap),
  }), [old, mv.id]);
  check(state.keys.v === 4 && state.keys.level === "owner" && state.keys.epoch === 1, "the new journal is of version 4, owned, epoch 1: " + JSON.stringify(state.keys));
  check(state.texts.includes("Plane the boards") && state.texts.includes("Oil the table"), "every current line is taken over: " + state.texts.join(" | "));
  check(state.texts.some(t => /^Owner: /.test(t)) && state.texts.some(t => /^Place: /.test(t)), "owner and place lines are there");
  check(state.hidden, "the old journal is hidden");
  check(state.keyLine && state.keyLine.role === "own4", "the account's journal list names it own4: " + JSON.stringify(state.keyLine));
  check(state.oldSnap === oldBefore, "the old journal is unchanged: " + JSON.stringify({ before: oldBefore.split("\n").length, after: state.oldSnap.split("\n").length, added: state.oldSnap.split("\n").filter(l => !oldBefore.split("\n").includes(l)).slice(0, 3) }));

  // What the server holds: journal lines and one sealed line, all valid for the owner.
  const read = await A.evaluate(async n => withJAsync(n, async () => {
    const text = await backend().raw(), r = await decryptFile(text);
    return { lines: text.trim().split("\n").length, broken: r.broken.length, invalid: r.v4.invalid.map(L => L.reason), keys: r.v4.keysFound.length, owner: !!r.v4.owner };
  }), mv.id);
  check(read.broken === 0 && read.invalid.length === 0 && read.keys === 1 && read.owner, "every stored line is valid, the owner's key line opens: " + JSON.stringify(read));

  // A new line in the moved journal: signed, with a sequence number; a change names its predecessor.
  await A.evaluate(async n => { await withJAsync(n, async () => { S.wc += "\nGlue the legs #facet-work #id-0390000000000000003 #rev-0390000000000000003"; }); await sync(); }, mv.id);
  await settled(A);
  const firstRev = await A.evaluate(n => (v4Last.get(n) || new Map()).get("0390000000000000003"), mv.id);
  await A.evaluate(async n => { await withJAsync(n, async () => { S.wc += "\nGlue the legs and clamp #facet-work #id-0390000000000000003 #rev-" + snow(); }); await sync(); }, mv.id);
  await settled(A);
  const after = await A.evaluate(async n => withJAsync(n, async () => {
    const r = await decryptFile(await backend().raw());
    const e = r.v4.entries.get("0390000000000000003");
    return { text: e && e.entry.text, base: e && e.entry.tags.find(t => t.dim === "base"), seq: e && e.entry.tags.find(t => t.dim === "seq"), invalid: r.v4.invalid.length };
  }), mv.id);
  check(after.text === "Glue the legs and clamp" && after.base && after.base.val === firstRev && after.seq && after.invalid === 0, "a change is signed, names its predecessor and counts up: " + JSON.stringify(after));

  // After a reload the moved journal is read again from the server.
  await A.reload(); await sleep(1500); await settled(A);
  const reloaded = await A.evaluate(n => withJ(n, () => parseLines(S.wc).map(e => e.text)), mv.id);
  check(reloaded.includes("Glue the legs and clamp") && reloaded.includes("Plane the boards"), "after a reload: " + reloaded.join(" | "));
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
}
