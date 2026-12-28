// Views closed in the file of version 3 of a separated account: those closed on or after
// 2026-12-27 05:00 UTC (the faulty versions) come back in the account in the journal of
// version 4 with their last open content, filtering by the facets of that journal; one closed
// before stays closed; of two views of one name the newer comes back.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const syncA = async (n = 3) => { for (let i = 0; i < n; i++) { await A.evaluate(() => sync()); await sleep(250); await settled(A); } };
  const at = ms => String((BigInt(ms) - 1704067200000n) << 22n).padStart(19, "0");
  const early = Date.parse("2026-12-10T10:00:00Z"), before = Date.parse("2026-12-20T10:00:00Z");
  await A.evaluate(async ([a, b, c]) => {
    withJ("", () => { S.wc += "\nPlane the boards #facet-work\nSweep #facet-home"
      + "\nView: Work | on work@ #type-meta"
      + `\nView: Home | on home@ #type-meta #id-${a} #rev-${a}`
      + `\nView: Home | on work@ home@ #type-meta #id-${b} #rev-${b}`
      + `\nView: Old | on home@ #type-meta #id-${c} #rev-${c}`; });
    await sync();
  }, [at(early), at(early + 1000), at(early + 2000)]);
  await syncA(2);
  // Old is closed by its owner before the faulty versions (the test moves their start to after it).
  await A.evaluate(async () => { withJ("", () => { S.wc = S.wc.split("\n").map(l => { if (!/^View: Old/.test(l)) return l; const e = parse(l); addTag(e, "done", today()); return toLine(e); }).join("\n"); }); await sync(); });
  await syncA(2);
  const t = (await A.evaluate(() => moveToV4("", "Markus"))).id; await settled(A);
  await syncA(5);
  const n = await A.evaluate(async () => { try { return await separateAccount(); } catch (err) { return "error: " + err.message; } });
  check(typeof n === "number", "separated " + n);
  await syncA(3);
  await sleep(1500);
  await A.evaluate(() => { window.viewsFaultySince = Date.now(); });
  await sleep(50);
  // As the faulty versions did: the views closed in the file of version 3 (Work, both Home lines
  // now; Old on 2026-12-20, by its owner) and not in the account of version 4.
  const crafted = await A.evaluate(async ([t, beforeRev]) => withJAsync("", async () => {
    const { plain } = await decryptFile(await backend().raw());
    const cur = currentOf(plain.map(parse).filter(Boolean)), out = [];
    for (const e of cur.values()) {
      if (!/^View: /.test(e.text) || has(e, "done")) continue;
      out.push(toLine({ ...e, tags: e.tags.concat([{ dim: "done", val: today() }]), rev: snow() }).trim());
    }
    const enc = []; for (const l of out) enc.push(await encryptLine(l));
    await backend().append(enc);
    // The account of version 4 holds no view line (removed there).
    const have = await sealedAccountLines(t), rm = [];
    for (const [, h] of have) { const e = parse(h.text); if (e && /^View/.test(e.text)) for (const o of h.outers) rm.push(`#removed-${today()} #id-${o} #rev-${snow()}`); }
    withJ(t, () => { S.outbox = S.outbox.concat(rm); });
    S.snap = S.snap.split("\n").filter(l => !/^View/.test(l)).join("\n"); S.wc = S.wc.split("\n").filter(l => !/^View/.test(l)).join("\n");
    LS.removeItem(K("views4"));
    return { closed: out.length, removed: rm.length };
  }), [t, at(before)]);
  check(crafted.closed === 3, "three view lines closed in the file of version 3 " + JSON.stringify(crafted));
  await syncA(2);
  const none = await A.evaluate(() => viewLines().map(v => v.name));
  const preOld = none;
  await A.evaluate(() => withJ("", () => LS.removeItem(K("views4"))));
  await syncA(4);
  const r = await A.evaluate(async t => {
    const vs = viewLines(), have = await sealedAccountLines(t);
    const sealed = [...have.values()].map(v => parse(v.text)).filter(e => e && /^View:/.test(e.text) && !has(e, "done")).map(e => e.text);
    const home = vs.find(v => v.name === "Home"), work = vs.find(v => v.name === "Work");
    const shows = v => { const f = filterOfView(v); return valuesOf("facet").filter(k => !f.facet.includes(k)).map(k => facetName(k)); };
    return { names: vs.map(v => v.name), sealed, homeOn: home && home.on, workShows: work && shows(work), log: logLines().filter(l => /^views:/.test(l)), all: logLines().filter(l => /view/i.test(l)).slice(-6) };
  }, t);
  console.log("RESULT " + JSON.stringify({ none, ...r }));
  check(none.length === 0, "before the repair the account shows no view " + JSON.stringify(none));
  check(r.names.includes("Work") && r.names.includes("Home") && !r.names.includes("Old"), "Work and Home come back, Old stays closed " + JSON.stringify(r.names));
  check(r.names.filter(x => x === "Home").length === 1 && r.homeOn && r.homeOn.length === 2, "of the two Home views the newer comes back " + JSON.stringify(r.homeOn));
  check(r.sealed.length >= 2, "they are in the account in the journal of version 4 " + JSON.stringify(r.sealed));
  check(r.workShows && r.workShows.includes("work") && !r.workShows.includes("home"), "the view filters by the facets of the journal of version 4 " + JSON.stringify(r.workShows));
  check(r.all.some(l => /views: 2 closed after .* \((Work, Home|Home, Work)\)/.test(l) && /1 closed before left closed \(Old\)/.test(l)), "the log names what came back and what stayed closed " + JSON.stringify(r.log));
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
  await A.close();
}
