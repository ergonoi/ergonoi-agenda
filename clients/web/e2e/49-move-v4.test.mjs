// The owner moves a journal of version 3 into a new journal of version 4.
// Every current line is taken over, signed by the owner; the old journal stays unchanged and
// hidden; new lines in the moved journal are signed, name their predecessor and count up.
import { device, newAccount, joinAccount, check, sleep, settled } from "./lib.mjs";
import { readFileSync } from "node:fs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const r0 = await A.evaluate(async () => { const ph = newPhrase("en"); const e = await joinJournal(ph, true, "Workshop", true); return { e, id: extraJournals()[0].id }; });
  check(!r0.e, "the owner creates a journal of version 3 " + r0.e);
  const old = r0.id;
  await A.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nPlane the boards #facet-work #id-0390000000000000001 #rev-0390000000000000001\nOil the table #facet-work #done-2026-12-01 #id-0390000000000000002 #rev-0390000000000000002"; }); await sync(); }, old);
  for (let i = 0; i < 3; i++) { await A.evaluate(j => withJAsync(j, syncOne), old); await settled(A); }
  const oldBefore = await A.evaluate(j => withJ(j, () => S.snap), old);

  // The move asks for the owner's name in the journal; without it nothing moves.
  await A.evaluate(j => openJournal(j), old); await sleep(200);
  await A.evaluate(() => { $("jV4Name").value = ""; $("jMoveV4").click(); $("jMoveV4").click(); }); await sleep(300);
  check(await A.evaluate(j => !extraJournals().some(x => x.id !== j && x.role === "own"), old) && /Enter your name/.test(await A.evaluate(() => $("jMsg").textContent)), "without a name the journal is not moved");
  await A.evaluate(() => { $("jV4Name").value = "Markus"; $("jMoveV4").click(); $("jMoveV4").click(); });
  let mv = {};
  for (let i = 0; i < 40 && !mv.id; i++) { await sleep(250); mv = await A.evaluate(j => { const x = extraJournals().find(e => e.id !== j && e.role === "own"); return x ? { id: x.id } : {}; }, old); }
  check(!!mv.id, "the journal is moved: " + JSON.stringify(mv));
  await settled(A);
  check(await A.evaluate(n => v4Read.get(n).owner.name, mv.id) === "Markus", "the Owner: line carries the name given");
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

  // Another device of the owner finds the moved journal from the account's journal list.
  const words = await A.evaluate(() => withJ("", () => S.phrase));
  const A2 = await device(b, { width: 1280, height: 900 });
  await joinAccount(A2, svc.url, words); await A2.evaluate(() => localStorage.setItem("agenda.logOn", "1")); await settled(A2);
  for (let i = 0; i < 3; i++) { await A2.evaluate(() => sync()); await sleep(500); await settled(A2); }
  const two = await A2.evaluate(([o, n]) => ({
    held: extraJournals().some(m => m.id === n), v: withJ(n, () => S.keys && S.keys.v), me: withJ(n, () => S.keys && S.keys.me),
    texts: withJ(n, () => parseLines(S.wc).map(e => e.text)), oldHidden: hiddenJournal(o),
  }), [old, mv.id]);
  const meA = await A.evaluate(n => withJ(n, () => S.keys.me), mv.id);
  check(two.held && two.v === 4 && two.me === meA, "the second device holds the journal of version 4 as the same owner: " + JSON.stringify({ held: two.held, v: two.v }));
  check(two.texts.includes("Glue the legs and clamp"), "and reads it: " + two.texts.join(" | "));
  check(two.oldHidden, "the former journal is hidden there too");
  await A2.evaluate(async n => { await withJAsync(n, async () => { S.wc += "\nWritten on the second device #facet-work #id-0390000000000000009 #rev-" + snow(); }); await sync(); }, mv.id);
  await settled(A2);
  await A.evaluate(() => sync()); await sleep(500); await settled(A);
  const fromTwo = await A.evaluate(n => withJ(n, () => parseLines(S.wc).map(e => e.text)), mv.id);
  check(fromTwo.includes("Written on the second device"), "the first device reads what the second wrote: " + fromTwo.join(" | "));
  const inv = await A.evaluate(async n => withJAsync(n, async () => (await decryptFile(await backend().raw())).v4.invalid.map(L => L.reason)), mv.id);
  check(!inv.length, "every line valid, from both devices: " + inv.join(", "));

  // A client of 0.9.71 (before 0.9.72) on a further device of the owner: it does not know
  // the own4 line, leaves it open, holds no journal of version 4 and the old journal unchanged
  //.
  // The built index.html of 0.9.71 is read from the file named by OLD_CLIENT_0971; without it
  // this part is skipped.
  if (!process.env.OLD_CLIENT_0971) console.log("  SKIP client of 0.9.71: OLD_CLIENT_0971 not set");
  else {
    const oldHtml = readFileSync(process.env.OLD_CLIENT_0971);
    const O = await device(b, { width: 1280, height: 900 });
    await O.setRequestInterception(true);
    O.on("request", rq => {
      const u = new URL(rq.url());
      if (u.origin + "/" === svc.url && (u.pathname === "/" || u.pathname === "/index.html")) rq.respond({ status: 200, contentType: "text/html", body: oldHtml });
      else if (u.pathname === "/sw.js") rq.respond({ status: 404, body: "" });
      else rq.continue();
    });
    const serverOld = await A.evaluate(j => withJAsync(j, () => backend().raw()), old);
    await joinAccount(O, svc.url, words); await settled(O);
    for (let i = 0; i < 3; i++) { await O.evaluate(() => sync()); await sleep(500); await settled(O); }
    const oc = await O.evaluate(([o, n]) => ({ held: extraJournals().map(m => m.id), hasNew: extraJournals().some(m => m.id === n) }), [old, mv.id]);
    check(!oc.hasNew, "the client of 0.9.71 holds no journal of version 4: " + JSON.stringify(oc));
    await A.evaluate(() => sync()); await sleep(500); await settled(A);
    const stillOpen = await A.evaluate(n => keyLines().has(n), mv.id);
    check(stillOpen, "the own4 line stays open after the client of 0.9.71 has synchronised");
    const serverOld2 = await A.evaluate(j => withJAsync(j, () => backend().raw()), old);
    check(serverOld2 === serverOld, "the old journal on the server is unchanged by the client of 0.9.71");
    check(!O.errors.length, "no page errors in the client of 0.9.71 " + O.errors.join(" | "));
  }

  // Back to the previous journal: shown again, the new one leaves the account; what was
  // written only in the new one is named.
  const back = await A.evaluate(n => backFromV4(n), mv.id);
  const after2 = await A.evaluate(([o, n]) => ({ oldHidden: hiddenJournal(o), newHeld: extraJournals().some(m => m.id === n), keyOpen: keyLines().has(n) }), [old, mv.id]);
  check(!after2.oldHidden && !after2.newHeld && !after2.keyOpen, "back: the former journal is shown again, the new one is gone from the account: " + JSON.stringify(after2));
  check(back.only.includes("Glue the legs and clamp") && back.only.includes("Written on the second device") && !back.only.includes("Plane the boards"), "the entries written only in the new journal are named: " + back.only.join(" | "));
  for (const p of [A, A2]) check(!p.errors.length, "no page errors " + p.errors.join(" | "));
}
