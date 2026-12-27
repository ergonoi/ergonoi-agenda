// After the default journal moved to version 4: the repair of tombstones written by mistake leaves
// the moved default journal and journals of version 4 alone, judges a tombstone once, keeps one
// notice, drops restorations not sent; views name the facets of the journal of version 4.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const syncA = async (n = 3) => { for (let i = 0; i < n; i++) { await A.evaluate(() => sync()); await sleep(250); await settled(A); } };
  const shop = await A.evaluate(async () => { const before = new Set(extraJournals().map(x => x.id)); await joinJournal(newPhrase("en"), true, "Shop", true); return extraJournals().find(x => !before.has(x.id)).id; });
  await A.evaluate(async () => { withJ("", () => { S.wc += "\nTag definition: work #facet-work #type-meta\nPlane the boards #facet-work\nSaw #facet-work\nTag definition: home #facet-home #type-meta\nCook #facet-home\nView: Home | on home@ #type-meta"; }); await sync(); });
  await syncA(2);
  await A.evaluate(async shop => { await migrateFacets(shop, [{ name: "work", from: "" }]); }, shop); await syncA(2);
  const t = (await A.evaluate(() => moveToV4("", "Markus"))).id; await settled(A);
  await syncA(3);
  // The journal the work facet went to is no longer shown: its tombstones point nowhere.
  await A.evaluate(shop => { saveExtraJournals(extraJournals().map(m => m.id === shop ? { ...m, upgraded: "gone" } : m)); }, shop);
  check(await A.evaluate(t => wrongTombstones("").length === 0 && wrongTombstones(t).length === 0, t), "the moved default journal and the journal of version 4 are not judged");
  // A restoration of an earlier version, not sent, and its notices given at every sync.
  const id = await A.evaluate(() => withJ("", () => {
    const tomb = [...currentOf(parseLines(S.snap)).values()].find(e => has(e, "moved") && /^Plane|^Saw/.test(parseLines(S.snap).find(x => x.id === e.id && !has(x, "moved"))?.text || ""));
    const prev = parseLines(S.snap).filter(x => x.id === tomb.id && !has(x, "moved")).pop();
    S.wc = S.wc.split("\n").filter(l => (parse(l) || {}).id !== tomb.id).concat([toLine({ ...prev, rev: snow() })]).join("\n");
    for (let i = 0; i < 5; i++) S.notices = S.notices.concat([(30 + i) + " entries that an earlier version had closed by mistake are back.\u0002" + Date.now()]);
    return tomb.id;
  }));
  await syncA(3);
  const st = await A.evaluate(id => withJ("", () => ({
    open: has(currentOf(parseLines(S.snap + "\n" + S.wc)).get(id), "moved") ? 0 : 1,
    cur: has(currentOf(parseLines(S.snap)).get(id), "moved"),
    notices: S.notices.filter(m => /closed by mistake/.test(m)).length,
  })), id);
  check(st.open === 0 && st.cur, "the unsent restoration is dropped; the tombstone stays " + JSON.stringify(st));
  check(st.notices === 1, "one notice is kept of the repeated ones (" + st.notices + ")");
  // A tombstone is restored once only, also when the restoration does not reach the server.
  const barn = await A.evaluate(async () => { const before = new Set(extraJournals().map(x => x.id)); await joinJournal(newPhrase("en"), true, "Barn", true); return extraJournals().find(x => !before.has(x.id)).id; });
  await A.evaluate(async barn => { withJ(barn, () => { S.wc += "\nFix the door"; }); await sync(); }, barn); await syncA(2);
  await A.evaluate(() => { window.__restore = restoreWrongTombstones; restoreWrongTombstones = () => 0; });
  await A.evaluate(async barn => { withJ(barn, () => { S.wc = S.wc.split("\n").map(l => { const x = parse(l); return x && /^Fix the door/.test(x.text) ? tombstone(x, "nowhere") : l; }).join("\n"); }); await sync(); }, barn); await syncA(2);
  const twice = await A.evaluate(barn => {
    restoreWrongTombstones = window.__restore;
    const a = wrongTombstones(barn).length; restoreWrongTombstones();
    const pending = withJ(barn, () => S.wc.split("\n").filter(l => /^Fix the door/.test(l)).length);
    restoreWrongTombstones();
    const again = withJ(barn, () => S.wc.split("\n").filter(l => /^Fix the door/.test(l)).map(l => parse(l).rev));
    expireNotices(); return { a, pending, again: again.length, notices: withJ(barn, () => S.notices.filter(m => /closed by mistake/.test(m)).length) };
  }, barn);
  check(twice.a === 1 && twice.pending === 1 && twice.again === 1 && twice.notices === 1, "a tombstone is restored once; a second pass writes nothing and gives no second notice " + JSON.stringify(twice));
  // The view names the facet home of the default journal, now in the journal of version 4.
  const sw = await A.evaluate(() => { const v = viewByName("Home"); return { on: v.on, n: viewSwKeys(v).length }; });
  check(sw.n === 1 && sw.on[0] === "home@" + t, "the view shows the facet of the journal of version 4 " + JSON.stringify(sw));
  // A restoration waiting in the outbox is dropped too.
  const ob = await A.evaluate(id => withJ("", () => {
    const prev = parseLines(S.snap).filter(x => x.id === id && !has(x, "moved")).pop();
    S.outbox = S.outbox.concat([toLine({ ...prev, rev: snow() })]);
    const before = S.outbox.length; dropUnsentRestorations(); return [before, S.outbox.length];
  }), id);
  check(ob[0] === ob[1] + 1, "a restoration in the outbox is dropped " + JSON.stringify(ob));
  const keep = await A.evaluate(id => withJ("", () => {
    S.outbox = S.outbox.concat([toLine({ text: "Sealed: abc #type-meta", note: "", tags: [], id, rev: snow() })]);
    const before = S.outbox.length; dropUnsentRestorations(); const after = S.outbox.length;
    S.outbox = S.outbox.filter(l => !/^Sealed: abc/.test(l)); return [before, after];
  }), id);
  check(keep[0] === keep[1], "another line with the id of a moved entry is not taken for a restoration " + JSON.stringify(keep));
  // The temporary check lists size, restorations and the facets of the views; Compact now runs.
  const diag = await A.evaluate(() => diagnosticLog());
  check(/repair check: default moved to /.test(diag) && /view Home: home@/.test(diag) && !/no such facet/.test(diag.split("repair check")[1].split("\n\n")[0]), "the check names journals and the facets of the views");
  await A.evaluate(() => { setView("settings"); settingsTab("data"); document.getElementById("btnCompact").click(); });
  await A.waitForFunction(() => /^Compacted|^Nothing to drop/.test(document.getElementById("compactMsg").textContent), { timeout: 20000 });
  const cm = await A.evaluate(() => ({ t: document.getElementById("compactMsg").textContent, shown: !!document.getElementById("btnCompact").offsetParent }));
  check(cm.shown && /^Compacted: .* lines|^Nothing to drop/.test(cm.t), "Settings → Data → Compact journals compacts and says what it did: " + cm.t);
  check(/writers to /.test(diag) && /\(this\)/.test(diag), "the check names the machines that wrote to the account");
  // A journal whose file reached the size limit is compacted at once, also with changes pending.
  await A.evaluate(() => LS.setItem("agenda.logOn", "1"));
  const full = await A.evaluate(async t => {
    for (let i = 0; i < 4; i++) { withJ(t, () => { S.wc = S.wc.replace(/^Cook.*$/m, "Cook dinner " + i + " #facet-home"); }); await sync(); await new Promise(r => setTimeout(r, 300)); while (syncing) await new Promise(r => setTimeout(r, 100)); }
    const before = await withJAsync(t, async () => (await serverBackend.get("")).text.split("\n").filter(Boolean).length);
    while (syncing) await new Promise(r => setTimeout(r, 100));
    withJ(t, () => { S.wc += "\nWaiting line #facet-home"; derive(true); S.lastCompact = today(); });
    sizeLimitHit.add(t);
    await sync(); while (syncing) await new Promise(r => setTimeout(r, 100));
    const after = await withJAsync(t, async () => (await serverBackend.get("")).text.split("\n").filter(Boolean).length);
    return { log: logLines().filter(l => /compact|size limit|Cook/.test(l)).slice(-8), before, after, flag: sizeLimitHit.has(t), waiting: withJ(t, () => parseLines(S.snap).some(e => /^Waiting line/.test(e.text))) };
  }, t);
  check(!full.flag && full.log.some(l => /compacting now/.test(l)) && full.log.some(l => /not compacted: nothing to drop|compacted \(version 4\)/.test(l)), "the full journal is compacted at once, with a change pending " + JSON.stringify(full));
  await syncA(2);
  check(await A.evaluate(t => withJ(t, () => parseLines(S.snap).some(e => /^Waiting line/.test(e.text))), t), "the change pending at the compaction arrives afterwards");
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
  await A.close();
}
