// Deletion marks in a folder: F, the start of the owner's proof, is in every member code, so a
// mark made from F alone is removed by the owner's device; a member accepts a mark of version 4
// only with the owner's signature; a mark this device cannot check stops the journal with a
// notice and removes nothing; a deletion by the owner is handled as at the service.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1400, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  await A.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    window.__dirs = { primary: await root.getDirectoryHandle("prim69", { create: true }) };
    window.folderAccess = async slot => window.__dirs[slot] || null;
    window.chooseFolder = async slot => window.__dirs[slot].name;
  });
  const r = await A.evaluate(async () => { S.cfg = { ...S.cfg, primaryName: "prim69" }; try { await changePrimary("folder:primary"); return ""; } catch (err) { return err.message; } });
  check(r === "", "the primary location is a folder " + r);
  const r0 = await A.evaluate(async () => { const ph = newPhrase("en"); const e = await joinJournal(ph, true, "Workshop", true); return { e, id: extraJournals()[0].id }; });
  check(!r0.e, "a journal of version 3 " + r0.e);
  await A.evaluate(async j => withJAsync(j, async () => { S.wc += "\nPlane the boards #facet-work\nSharpen the irons #facet-work\nOil the table #facet-work"; }), r0.id);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), r0.id); await settled(A); }
  const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, r0.id);
  check(!mv.err && mv.id, "moved to version 4 " + JSON.stringify(mv));
  const j = mv.id;
  const syncJ = async (n = 2) => { for (let i = 0; i < n; i++) { await A.evaluate(j => withJAsync(j, async () => { S.etag = ""; await syncOne(); }), j); await settled(A); await sleep(300); } };
  await syncJ();
  const info = await A.evaluate(j => ({ base: journalBase(j), acct: withJ(j, () => S.keys.acct), fp: withJ(j, () => S.keys.f) }), j);
  check(/^folder:/.test(info.base), "the journal lies in the folder " + info.base);
  const file = () => A.evaluate(async a => { try { return await (await (await window.__dirs.primary.getFileHandle(a + ".enc")).getFile()).text(); } catch { return null; } }, info.acct);
  const setFile = (name, text) => A.evaluate(async ([n, t]) => { const w = await (await window.__dirs.primary.getFileHandle(n, { create: true })).createWritable(); await w.write(t); await w.close(); }, [name, text]);
  const texts = () => A.evaluate(j => withJ(j, () => parseLines(S.wc).map(e => e.text)), j);
  const kept = await A.evaluate(async a => { const x = await KEEP.get(a); return x ? x.lines.length : 0; }, info.acct);
  check(kept > 3, "the owner's device keeps the lines of the current state (" + kept + ")");

  const hasMark = () => A.evaluate(async a => { try { await window.__dirs.primary.getFileHandle(a + ".deleted"); return true; } catch { return false; } }, info.acct);
  // 1. A mark made from F alone: the owner's device, which holds D, removes it.
  await setFile(info.acct + ".deleted", new Date().toISOString() + "\n" + info.fp + "ab".repeat(21) + "\n");
  await syncJ();
  check(!(await hasMark()), "a mark made from F alone is removed by the owner's device");
  check((await texts()).includes("Oil the table"), "the journal is read as before");
  // 2. What a member's device decides (without D): a forged signature is no proof, the
  // owner's is; a journal of version 3 cannot be checked.
  const own = await A.evaluate(async j => withJAsync(j, async () => { const k = S.keys; return { acct: k.acct, time: new Date().toISOString() }; }), j);
  const verdicts = await A.evaluate(async ([j, acct, time, fp]) => {
    const k = withJ(j, () => S.keys);
    const signed = TD.decode(unb64u(await deletionSigned(k, acct, time)));
    const forgedSig = signed.replace(/:[A-Za-z0-9_-]{86}$/, ":" + "A".repeat(86));
    const proof = fp + "ab".repeat(21);
    const orig = keysOfAccount;
    window.keysOfAccount = a => { const x = orig(a); return x && { j: x.j, k: { ...x.k, d: undefined } }; };
    try {
      return {
        signed: (await folderMarkCheck(time + "\n" + proof + "\n" + signed + "\n", acct, fp)).state,
        forgedSig: (await folderMarkCheck(time + "\n" + proof + "\n" + forgedSig + "\n", acct, fp)).state,
        unsigned: (await folderMarkCheck(time + "\n" + proof + "\n", acct, fp)).state,
        otherAcct: (await folderMarkCheck(time + "\n" + proof + "\n" + signed + "\n", "f".repeat(64), fp)).state,
      };
    } finally { window.keysOfAccount = orig; }
  }, [j, own.acct, own.time, info.fp]);
  check(verdicts.signed === "valid" && verdicts.forgedSig === "forged" && verdicts.unsigned === "forged", "a member takes a mark of version 4 only with the owner's signature " + JSON.stringify(verdicts));
  check(verdicts.otherAcct === "unverified", "a mark of a journal this device cannot check stops it, removing nothing " + JSON.stringify(verdicts));
  // 3. A mark this device cannot check: the journal stops with a notice and stays.
  const un = await A.evaluate(async j => withJAsync(j, async () => {
    const get = serverBackend.get;
    serverBackend.get = async () => ({ deleted: { deleted: new Date().toISOString(), unverified: true } });
    try { await fetchJournal(); } finally { serverBackend.get = get; }
    return { gone: S.gone, listed: extraJournals().some(x => x.id === j), notice: S.notices.some(n => /cannot check that its owner made the mark/.test(n)) };
  }), j);
  check(un.gone && un.listed && un.notice, "an unchecked mark stops the journal with a notice and removes nothing " + JSON.stringify(un));
  await syncJ();
  // 4. The owner deletes the journal: the mark carries the signed line, and the folder answers
  // with the time, so that the device handles the deletion.
  const del = await A.evaluate(async j => { try { await deleteOnServer(j); return ""; } catch (err) { return err.message; } }, j);
  check(del === "", "the owner deletes the journal " + del);
  const markText = await A.evaluate(async a => (await (await window.__dirs.primary.getFileHandle(a + ".deleted")).getFile()).text(), info.acct);
  check(/\nDeleted: [0-9a-f]{64} \S+\tsig1:ed25519:/.test(markText), "the mark carries the owner's signed line");
  const res = await A.evaluate(async j => withJAsync(j, async () => { const r = await serverBackend.get(""); return r.deleted; }), j);
  check(res && res.deleted && !res.unverified, "the folder answers a valid mark with its time " + JSON.stringify(res));
  await syncJ(1); await sleep(300);
  const after = await A.evaluate(j => extraJournals().some(x => x.id === j), j);
  check(!after, "the deleted journal is removed from the device");
  await A.close();
}
