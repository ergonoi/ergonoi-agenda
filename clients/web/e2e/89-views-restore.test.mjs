// Views of a separated account: the move of the default journal closes them in the file of
// version 3 and hands them on; when the journal of version 4 has lost them (as the faulty
// versions did), they come back there once, with their last open content, filtering by the
// facets of that journal; a view its owner closed before the move stays closed; of two views
// of one name the newer comes back.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const syncA = async (n = 3) => { for (let i = 0; i < n; i++) { await A.evaluate(() => sync()); await sleep(250); await settled(A); } };
  await A.evaluate(async () => {
    withJ("", () => { S.wc += "\nPlane the boards #facet-work\nSweep #facet-home\nView: Work | on work@ #type-meta\nView: Old | on home@ #type-meta"; });
    await sync();
  });
  await syncA(2);
  await A.evaluate(async () => { withJ("", () => { S.wc += "\nView: Home | on home@ #type-meta"; }); await sync(); });
  await syncA(1); await sleep(1100);
  await A.evaluate(async () => { withJ("", () => { S.wc += "\nView: Home | on work@ home@ #type-meta"; }); await sync(); });
  await syncA(1);
  // Old is closed by its owner, more than a minute before the move.
  await A.evaluate(async () => { withJ("", () => { S.wc = S.wc.split("\n").map(l => { if (!/^View: Old/.test(l)) return l; const e = parse(l); addTag(e, "done", today()); return toLine(e); }).join("\n"); }); await sync(); });
  await syncA(2);
  await sleep(62000);
  const t = (await A.evaluate(() => moveToV4("", "Markus"))).id; await settled(A);
  await syncA(5);
  const n = await A.evaluate(async () => { try { return await separateAccount(); } catch (err) { return "error: " + err.message; } });
  check(typeof n === "number", "separated " + n);
  await syncA(3);
  // The file of version 3 gets the views closed; the journal of version 4 loses them.
  const lost = await A.evaluate(async t => withJAsync("", async () => {
    const { plain } = await decryptFile(await backend().raw());
    let cur = [...currentOf(plain.map(parse).filter(Boolean)).values()].filter(e => /^View: /.test(e.text));
    // As the move of 0.9.91 did: the views closed in the file of version 3 after the move.
    const close = cur.filter(e => !has(e, "done")).map(e => toLine({ ...e, tags: e.tags.concat([{ dim: "done", val: today() }]), rev: snow() }).trim());
    const enc = []; for (const l of close) enc.push(await encryptLine(l));
    if (enc.length) await backend().append(enc);
    cur = cur.map(e => has(e, "done") ? e : { ...e, tags: e.tags.concat([{ dim: "done", val: today() }]) });
    const have = await sealedAccountLines(t), rm = [];
    for (const [, h] of have) { const e = parse(h.text); if (e && /^View/.test(e.text)) for (const o of h.outers) rm.push(`#removed-${today()} #id-${o} #rev-${snow()}`); }
    withJ(t, () => { S.outbox = S.outbox.concat(rm); });
    S.snap = S.snap.split("\n").filter(l => !/^View/.test(l)).join("\n"); S.wc = S.wc.split("\n").filter(l => !/^View/.test(l)).join("\n");
    LS.removeItem(K("views5"));
    return { closed3: cur.filter(e => has(e, "done")).length, open3: cur.filter(e => !has(e, "done")).length, removed: rm.length };
  }), t);
  check(lost.closed3 === 4 && lost.open3 === 0, "the file of version 3 holds the four views closed " + JSON.stringify(lost));
  await syncA(2);
  const none = await A.evaluate(() => viewLines().map(v => v.name));
  await A.evaluate(() => withJ("", () => LS.removeItem(K("views5"))));
  await syncA(4);
  const r = await A.evaluate(async t => {
    const vs = viewLines(), have = await sealedAccountLines(t);
    const sealed = [...have.values()].map(v => parse(v.text)).filter(e => e && /^View:/.test(e.text) && !has(e, "done")).map(e => e.text);
    const home = vs.find(v => v.name === "Home"), work = vs.find(v => v.name === "Work");
    const shows = v => { const f = filterOfView(v); return valuesOf("facet").filter(k => !f.facet.includes(k)).map(k => facetName(k)); };
    return { names: vs.map(v => v.name), sealed, homeOn: home && home.on, workShows: work && shows(work), log: logLines().filter(l => /views: \d+ closed since/.test(l)) };
  }, t);
  console.log("RESULT " + JSON.stringify({ none, ...r }));
  check(none.length === 0, "before the repair the account shows no view " + JSON.stringify(none));
  check(r.names.includes("Work") && r.names.includes("Home") && !r.names.includes("Old"), "Work and Home come back, Old stays closed " + JSON.stringify(r.names));
  check(r.names.filter(x => x === "Home").length === 1 && r.homeOn && r.homeOn.length === 2, "of the two Home views the newer comes back " + JSON.stringify(r.homeOn));
  check(r.sealed.length >= 2, "they are in the account in the journal of version 4 " + JSON.stringify(r.sealed));
  check(r.workShows && r.workShows.includes("work") && !r.workShows.includes("home"), "the view filters by the facets of the journal of version 4 " + JSON.stringify(r.workShows));
  check(r.log.some(l => /views: 2 closed since the move .* \((Work, Home|Home, Work)\); 1 closed before left closed \(Old\)/.test(l)), "the log names what came back and what stayed closed " + JSON.stringify(r.log));
  // A view that stands open only in another journal of the account comes to the account.
  const shop = await A.evaluate(async () => { const before = new Set(extraJournals().map(x => x.id)); await joinJournal(newPhrase("en"), true, "Shop", true); return extraJournals().find(x => !before.has(x.id)).id; });
  await A.evaluate(async j => { withJ(j, () => { S.wc += "\nView: Elsewhere | on work@ #type-meta"; }); await sync(); }, shop);
  await syncA(2);
  await A.evaluate(() => withJ("", () => LS.removeItem(K("views7"))));
  await syncA(4);
  const el = await A.evaluate(() => ({ names: viewLines().map(v => v.name), log: logLines().filter(l => /views: \d+ written to the account/.test(l)).slice(-1) }));
  console.log("ELSEWHERE " + JSON.stringify(el));
  check(el.names.includes("Elsewhere") && el.names.includes("Work") && el.log.length && /Elsewhere/.test(el.log[0]), "a view open in another journal comes to the account " + JSON.stringify(el));
  const ap = await A.evaluate(() => { const keys = valuesOf("facet"); return viewLines().map(v => { applyView(v.name); const f = filterState(); return { name: v.name, on: v.on, shown: keys.filter(k => !f.facet.includes(k)).map(k => facetName(k) + "@" + keyJ(k)), keys: keys.map(k => facetName(k) + "@" + keyJ(k)), moved: defaultMoved() }; }); });
  console.log("APPLY " + JSON.stringify(ap));
  check(ap.every(x => x.shown.length > 0 && x.shown.length < x.keys.length), "each view, applied, shows some facets and hides others " + JSON.stringify(ap.map(x => [x.name, x.shown.length])));
  await A.evaluate(() => { showAll(); openPanel(true); renderPanel(); });
  await A.click('#fpanel [data-view="Work"]');
  await sleep(500);
  const pv = await A.evaluate(() => { const f = filterState(); return { view: LS.getItem("agenda.view"), shown: valuesOf("facet").filter(k => !f.facet.includes(k)).map(k => facetName(k)), rows: [...document.querySelectorAll("#list .item, #list li")].length }; });
  console.log("PANEL " + JSON.stringify(pv));
  check(pv.view === "Work" && pv.shown.length === 1, "a view chosen in the panel sets the filter " + JSON.stringify(pv));
  await A.emulate({ viewport: { width: 390, height: 844, isMobile: true, hasTouch: true }, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)" });
  await sleep(500);
  await A.evaluate(() => { showAll(); openPanel(true); renderPanel(); });
  await sleep(500);
  await A.tap('#fpanel [data-view="Home"]');
  await sleep(800);
  const pp = await A.evaluate(() => { const f = filterState(); return { view: LS.getItem("agenda.view"), shown: valuesOf("facet").filter(k => !f.facet.includes(k)).map(k => facetName(k)), docked: panelDocked() }; });
  const cnt = () => A.evaluate(() => [...document.querySelectorAll("#agenda .item")].map(x => x.textContent.slice(0, 20)));
  pp.items = await cnt();
  await A.evaluate(() => { openPanel(true); }); await sleep(300);
  await A.tap('#fpanel [data-view="Work"]'); await sleep(800);
  pp.itemsWork = await cnt();
  await A.evaluate(() => applyView("Home")); await sleep(500);
  pp.itemsHomeMenu = await cnt();
  console.log("PHONE " + JSON.stringify(pp));
  check(pp.view === "Home" && pp.shown.length === 2, "on a phone a view tapped in the panel sets the filter " + JSON.stringify(pp));
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
  await A.close();
}
