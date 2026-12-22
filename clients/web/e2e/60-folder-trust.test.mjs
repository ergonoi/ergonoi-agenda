// A journal of version 4 in a folder: whoever reaches the folder cannot delete the journal
// with a mark of its own, and the owner's devices write back what was deleted or emptied
// there; a write refused by the folder says that the access is read-only.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1400, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  await A.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    window.__dirs = { primary: await root.getDirectoryHandle("prim60", { create: true }) };
    window.folderAccess = async slot => window.__dirs[slot] || null;
    window.chooseFolder = async slot => window.__dirs[slot].name;
  });
  const r = await A.evaluate(async () => { S.cfg = { ...S.cfg, primaryName: "prim60" }; try { await changePrimary("folder:primary"); return ""; } catch (err) { return err.message; } });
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

  // A deletion mark without the owner's proof is ignored and removed.
  await setFile(info.acct + ".deleted", new Date().toISOString() + "\n");
  await syncJ();
  const m = await A.evaluate(async ([j, a]) => ({ gone: withJ(j, () => S.gone), mark: await (async () => { try { await window.__dirs.primary.getFileHandle(a + ".deleted"); return true; } catch { return false; } })(), notice: /deletion mark/.test($("notices").textContent) }), [j, info.acct]);
  check(!m.gone && !m.mark && m.notice, "a deletion mark of someone else is ignored and removed " + JSON.stringify(m));
  check((await texts()).includes("Oil the table"), "the journal is read as before");

  // One open entry taken out of the file: the owner is asked before anything is sent
  // (decision 25); No restores the line.
  const before = await file();
  const lines = before.split("\n").filter(Boolean);
  const target = await A.evaluate(([j, ls]) => { const r = v4Read.get(j); const id = [...r.entries].find(([, x]) => x.entry.text === "Sharpen the irons")[0]; return r.lines.filter(L => L.entry && L.entry.id === id).map(L => L.stored); }, [j, lines]);
  await setFile(info.acct + ".enc", lines.filter(l => !target.includes(l)).join("\n") + "\n");
  await syncJ(1); await sleep(500);
  check(await A.evaluate(() => $("dlgOutside").open && /1 line is missing/.test($("ouText").textContent)), "the owner is asked about the line taken out");
  await A.evaluate(() => $("ouNo").click()); await sleep(1500);
  await syncJ(2);
  const back1 = await file();
  check(target.some(l => back1.includes(l)), "the line of the entry taken out is written back into the folder");
  check((await texts()).includes("Sharpen the irons"), "the entry is there again");

  // The file emptied: everything of the current state is written back.
  await setFile(info.acct + ".enc", "");
  await syncJ(3);
  const back2 = (await file() || "").split("\n").filter(Boolean).length;
  check(back2 > 3 && (await texts()).includes("Plane the boards"), "an emptied file is written back (" + back2 + " lines)");

  // The file deleted: written back too.
  await A.evaluate(async a => window.__dirs.primary.removeEntry(a + ".enc"), info.acct);
  await syncJ(3);
  const back3 = (await file() || "").split("\n").filter(Boolean).length;
  check(back3 > 3, "a deleted file is written back (" + back3 + " lines)");

  // A write the folder refuses: read-only access, said so.
  await A.evaluate(() => {
    const real = window.__dirs.primary; window.__realDir = real;
    const refuse = () => { const e = new Error("read only"); e.name = "NoModificationAllowedError"; throw e; };
    window.__dirs.primary = {
      name: real.name, kind: real.kind,
      entries: () => real.entries(),
      removeEntry: refuse,
      getFileHandle: async (n, o) => { if (o && o.create) refuse(); const h = await real.getFileHandle(n); return { kind: "file", name: n, getFile: () => h.getFile(), createWritable: refuse }; },
    };
  });
  await A.evaluate(j => withJAsync(j, async () => { S.wc += "\nOne more line #facet-work"; }), j);
  await A.evaluate(j => withJAsync(j, async () => { try { await syncOne(); } catch { /* refused */ } }), j); await settled(A);
  const ro = await A.evaluate(() => { render(); return $("notices").textContent; });
  check(/Read-only access to the folder/.test(ro), "a refused write says that the access is read-only");
  await A.evaluate(() => { window.__dirs.primary = window.__realDir; });

  // The owner deletes the journal: the mark carries the proof and counts.
  const del = await A.evaluate(async j => { try { await deleteOnServer(j); return ""; } catch (err) { return err.message; } }, j);
  const mark = await A.evaluate(async a => { try { return await (await (await window.__dirs.primary.getFileHandle(a + ".deleted")).getFile()).text(); } catch { return ""; } }, info.acct);
  check(!del && /^[0-9a-f]{64}$/m.test(mark) && mark.split("\n")[1].slice(0, 22) === info.fp, "the owner's deletion mark carries the proof of D " + JSON.stringify({ del, mark: mark.slice(0, 40) }));
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
}
