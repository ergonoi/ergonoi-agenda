// Folders as locations: a folder answers like the service; one file
// <account>.enc per place, conditional writes, conflict copies of sync services merged and
// removed, the previous state kept on replace. The browser's folder picker is replaced here
// by folders of the origin private file system, which have the same interface.
import { device, newAccount, joinAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1400, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const warn = await A.evaluate(() => ({ ok: FOLDER_OK, hidden: $("cfgFolderWarn").classList.contains("hidden") }));
  check(warn.hidden === warn.ok, "the warning shows exactly where the browser cannot write to a folder " + JSON.stringify(warn));
  await A.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    window.__dirs = { primary: await root.getDirectoryHandle("prim", { create: true }), secondary: await root.getDirectoryHandle("sec", { create: true }) };
    window.folderAccess = async slot => window.__dirs[slot] || null;
    window.chooseFolder = async slot => window.__dirs[slot].name;
  });
  const files = slot => A.evaluate(async slot => { const out = {}; for await (const [n, h] of window.__dirs[slot].entries()) if (h.kind === "file") out[n] = (await (await h.getFile()).text()).split("\n").filter(Boolean).length; return out; }, slot);
  const syncN = async (n = 2) => { for (let i = 0; i < n; i++) { await A.evaluate(() => sync()); await settled(A, 30000); await sleep(300); } };
  const acct = await A.evaluate(() => withJ("", () => S.keys.acct));

  // A folder as secondary location.
  await A.evaluate(async () => { S.cfg = { ...S.cfg, secondaryName: "sec" }; await changeSecondary("folder:secondary"); });
  await syncN();
  const srv = await A.evaluate(async () => withJAsync("", async () => (await serverBackend.raw()).split("\n").filter(Boolean).length));
  let f = await files("secondary");
  check(f[acct + ".enc"] === srv, "the default journal lies in the folder as <account>.enc (" + JSON.stringify(f) + ", server " + srv + ")");
  await A.evaluate(() => { $("addLine").value = "Into the folder #facet-work"; $("add").requestSubmit(); }); await sleep(800);
  await syncN();
  f = await files("secondary");
  const srv2 = await A.evaluate(async () => withJAsync("", async () => (await serverBackend.raw()).split("\n").filter(Boolean).length));
  check(f[acct + ".enc"] === srv2 && srv2 > srv, "a new line reaches the folder (" + f[acct + ".enc"] + " / " + srv2 + ")");

  // A conflict copy made by a sync service is merged and removed with the next write.
  await A.evaluate(async acct => {
    const line = await withJAsync("", () => encryptLine("Written on the other computer #facet-work #id-0390000000000000777 #rev-0390000000000000777"));
    const w = await (await window.__dirs.secondary.getFileHandle(acct + " (conflicted copy 2026-12-19).enc", { create: true })).createWritable();
    await w.write(line + "\n"); await w.close();
  }, acct);
  await A.evaluate(() => { $("addLine").value = "After the conflict #facet-work"; $("add").requestSubmit(); }); await sleep(800);
  await syncN();
  f = await files("secondary");
  check(!Object.keys(f).some(n => /conflicted/.test(n)) && f[acct + ".enc"] === srv2 + 2, "the conflict copy is merged into the file and removed " + JSON.stringify(f));

  // A device that cannot reach the folder (a phone) writes to the primary only; the device
  // with the folder brings its lines there (the secondary as a copy at home).
  const words = await A.evaluate(() => withJ("", () => S.phrase));
  const B = await device(b, { width: 390, height: 844 });
  await joinAccount(B, svc.url, words); await settled(B);
  await B.evaluate(() => { withJ("", () => { S.wc += "\nWritten on the phone #facet-work"; }); render(); });
  for (let i = 0; i < 2; i++) { await B.evaluate(() => sync()); await settled(B); }
  const before = (await files("secondary"))[acct + ".enc"];
  await syncN(2);
  const afterB = (await files("secondary"))[acct + ".enc"];
  const onServer = await A.evaluate(async () => withJAsync("", async () => (await serverBackend.raw()).split("\n").filter(Boolean).length));
  check(afterB > before && afterB === onServer + 1, "the lines of the phone reach the folder through the device that can write there (" + before + " → " + afterB + "; server " + onServer + ", plus the line of the conflict copy)");

  // A folder as primary location: own journals copied there first; reading from it.
  const r = await A.evaluate(async () => { S.cfg = { ...S.cfg, primaryName: "prim" }; try { await changePrimary("folder:primary"); return ""; } catch (err) { return err.message; } });
  check(r === "", "the primary location becomes a folder " + r);
  await syncN();
  f = await files("primary");
  check(f[acct + ".enc"] >= srv2 + 1, "the journal lies in the primary folder " + JSON.stringify(f));
  await A.evaluate(() => withJ("", () => { S.etag = ""; }));
  await A.evaluate(() => { $("addLine").value = "Primary in a folder #facet-work"; $("add").requestSubmit(); }); await sleep(800);
  await syncN();
  const texts = await A.evaluate(() => withJ("", () => parseLines(S.wc).map(e => e.text)));
  const p = await files("primary"), s = await files("secondary");
  check(texts.includes("Primary in a folder") && texts.includes("Into the folder") && p[acct + ".enc"] === s[acct + ".enc"] - 1, "reading and writing with a folder as primary and secondary; the line that came only into the secondary through the conflict copy stays there " + JSON.stringify({ p, s }));

  // Replacing (compaction) keeps the previous state beside the file.
  const comp = await A.evaluate(async () => withJAsync("", async () => { const done = await maybeCompact(true); return done; }));
  const p2 = await files("primary");
  check(comp && p2[acct + ".enc.prev"] > 0, "a replace keeps the previous state as <account>.enc.prev " + JSON.stringify({ comp, p2 }));
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
}
