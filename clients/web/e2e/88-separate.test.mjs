// Separation: the owner separates the account. The journal of version 4 becomes the account's own
// file (read and written there), the file of version 3 gets the entries back and the owner words
// of the journal of version 4, so that the words of version 3 sign in to it; the file of version 3
// is no longer written and can be deleted, after which the words of version 4 still open the
// account.
import { device, newAccount, joinAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const syncA = async (n = 3) => { for (let i = 0; i < n; i++) { await A.evaluate(() => sync()); await sleep(250); await settled(A); } };
  const shop = await A.evaluate(async () => { const before = new Set(extraJournals().map(x => x.id)); await joinJournal(newPhrase("en"), true, "Shop", true); return extraJournals().find(x => !before.has(x.id)).id; });
  await A.evaluate(async () => { withJ("", () => { S.wc += "\nPlane the boards #facet-work\nView: Work | on work@ #type-meta"; }); await sync(); });
  await syncA(2);
  const oldWords = await A.evaluate(() => withJ("", () => S.phrase));
  const t = (await A.evaluate(() => moveToV4("", "Markus"))).id; await settled(A);
  await syncA(5);
  check(await A.evaluate(t => accountMovedTo() === t, t), "the account is copied to the journal of version 4");
  const newWords = await A.evaluate(t => withJ(t, () => S.phrase), t);
  // A line of the account without revision is copied once, not at every sync; a sealed line
  // written twice for the same line is removed.
  await A.evaluate(async () => { withJ("", () => { S.snap += "\nFacet colour: work teal #type-meta #id-0390000000000000777"; S.wc += "\nFacet colour: work teal #type-meta #id-0390000000000000777"; }); });
  await syncA(4);
  const again = await A.evaluate(async () => { const a = await mirrorAccountV4(); return a; });
  check(again === false, "an unchanged line without revision is not copied again");
  const dup = await A.evaluate(async t => {
    const kt = withJ(t, () => S.keys), have = await sealedAccountLines(t), [id, h] = [...have].find(([, v]) => /Facet colour/.test(v.text));
    const blob = await sealLine(await publicOf("X25519", unb64(kt.box)), h.text, 1);
    withJ(t, () => { S.outbox.push("Sealed: " + blob + " #type-meta #id-" + snow() + " #rev-" + snow()); });
    return id;
  }, t);
  await syncA(4);
  const outers = await A.evaluate(async ([t, id]) => { const r = v4Read.get(t), kt = withJ(t, () => S.keys); let n = 0; for (const [, x] of r.entries) { const m = !x.removed && SEALED_RE.exec(x.entry.text); if (!m) continue; const p = await openLine(unb64(kt.box), m[1]); if (p && (parse(p) || {}).id === id) n++; } return n; }, [t, dup]);
  check(outers === 1, "a line sealed twice is left once (" + outers + ")");

  // Separate.
  // As by 0.9.104 to 0.9.106: separated without closing the links in the file of version 3;
  // the device of version 4 closes them once at its next sync.
  const n = await A.evaluate(async () => { const was = window.detachLines; window.detachLines = () => []; try { return await separateAccount(); } catch (err) { return "error: " + err.message; } finally { window.keepLinks = was; } });
  // Before the device of version 4 closes the links, a device that signs in with the words of
  // version 3 leaves the journal of version 4 alone.
  await A.evaluate(() => { LS.setItem("agenda.logOn", "1"); });
  const E = await device(b, { phone: true });
  await joinAccount(E, svc.url, oldWords);
  await E.evaluate(() => { LS.setItem("agenda.logOn", "1"); });
  for (let i = 0; i < 4; i++) { await E.evaluate(() => sync()).catch(() => {}); await sleep(400); await settled(E); }
  const se = await E.evaluate(t => ({ v4: extraJournals().some(x => x.id === t), moved: defaultMoved(), writes: logLines().filter(l => /line\(s\) (written|copied) to|journal .*: POST/.test(l) && l.includes(t.slice(0, 4))).length }), t);
  check(!se.v4 && !se.moved && se.writes === 0, "with the links still open, the words of version 3 leave the journal of version 4 alone " + JSON.stringify(se));
  await E.close();
  await A.evaluate(() => { window.detachLines = window.keepLinks; withJ("", () => LS.removeItem(K("detached"))); });
  await syncA(3);
  check(await A.evaluate(() => logLines().some(l => /line\(s\) that linked the file of version 3 to .* closed there/.test(l))), "the links in the file of version 3 are closed once from the device of version 4");
  const sa = await A.evaluate(([t, shop]) => ({ sep: accountV4() === t, keys: keyLines().has(shop), list: [...document.querySelectorAll("#journalList [data-jopen]")].map(x => x.dataset.jopen) }), [t, shop]);
  check(typeof n === "number" && n >= 1, "separated; entries written back to the file of version 3: " + n);
  check(sa.sep && sa.keys, "the account is read from the journal of version 4, its key lines included " + JSON.stringify(sa));
  const v3 = await A.evaluate(async w => { const p = await peekJournal(location.origin, w); return p && { exists: p.exists, entries: p.entries }; }, oldWords);
  check(v3.exists && v3.entries >= 1, "the file of version 3 holds the entries again " + JSON.stringify(v3));

  // A change of the account goes to the journal of version 4 only.
  await A.evaluate(() => { LS.setItem("agenda.log", "[]"); });
  await A.evaluate(shop => setJournalAlias(shop, "Laden"), shop); await syncA(4);
  const posts = await A.evaluate(() => logLines().filter(l => /default journal: (POST|PUT)/.test(l)).length);
  const before3 = 0, after3 = posts;
  const sealed = await A.evaluate(async t => [...(await sealedAccountLines(t)).values()].some(v => /Laden/.test(v.text)), t);
  check(sealed && after3 === before3, "a changed account line is in the journal of version 4, the file of version 3 stays as it was (" + posts + " writes to it)");

  // The words of version 3 open the file of version 3 as an account of its own, as before the
  // move: its entries back, no link to the journal of version 4, nothing written for it.
  const B = await device(b, { phone: true });
  await joinAccount(B, svc.url, oldWords);
  await B.evaluate(() => { LS.setItem("agenda.logOn", "1"); });
  for (let i = 0; i < 6; i++) { await B.evaluate(() => sync()).catch(() => {}); await sleep(400); await settled(B); }
  const sb = await B.evaluate(([t, shop]) => ({ sep: accountV4(), moved: defaultMoved(), v4: extraJournals().some(x => x.id === t), shop: extraJournals().some(x => x.id === shop), alias: journalName(shop), entry: parseLines(withJ("", () => S.wc)).some(e => /Plane the boards/.test(e.text) && !has(e, "done") && !has(e, "moved")), pointer: parseLines(withJ("", () => S.wc)).some(e => /^Account in version 4:/.test(e.text)) }), [t, shop]);
  const bw = await B.evaluate(() => logLines().filter(l => /line\(s\) (written|copied) to/.test(l)).length);
  check(!sb.sep && !sb.moved && !sb.v4 && sb.shop && sb.entry && sb.pointer && bw === 0, "the words of version 3 open the account of version 3 as it was, with the words of version 4 noted in it " + JSON.stringify(sb) + " writes " + bw);
  check(sb.alias === "Shop", "a change made in version 4 after the separation stays there (" + sb.alias + ")");

  // Deleting the file of version 3; the words of version 4 still open the account.
  // With the file of version 3 still there and an empty file of version 3 under the words of
  // version 4, those words open the separated account.
  {
    const D = await device(b, { phone: true });
    await D.goto(svc.url);
    await D.waitForFunction(() => document.getElementById("dlgSetup")?.open, { timeout: 10000 });
    D.evaluate(async ([w, u]) => { await finishSetup(w, { mode: "server", server: u }, "Markus", await deriveKeysV(w, KEY_V3)); }, [newWords, svc.url.replace(/\/$/, "")]).catch(() => {});
    await D.waitForFunction(() => typeof S !== "undefined" && S.keys && S.etag, { timeout: 20000 }).catch(() => {});
    await D.evaluate(() => sync()).catch(() => {}); await sleep(1000);
    await D.close();
    const G = await device(b, { phone: true });
    await joinAccount(G, svc.url, newWords);
    for (let i = 0; i < 6; i++) { await G.evaluate(() => sync()).catch(() => {}); await sleep(400); await settled(G); }
    const sg = await G.evaluate(([t, shop]) => ({ setup: !!document.getElementById("dlgSetup")?.open, sep: accountV4() === t, a4: withJ("", () => LS.getItem(K("account4"))), shop: extraJournals().some(x => x.id === shop), entry: parseLines(withJ(t, () => S.snap)).some(e => /Plane the boards/.test(e.text)), log: logLines().filter(l => /setup:|account|error|rejection/.test(l)).map(l => l.slice(25)).slice(-12) }), [t, shop]);
    check(!sg.setup && sg.sep && sg.shop && sg.entry, "with the file of version 3 still there and an empty one under them, the words of version 4 open the separated account " + JSON.stringify(sg));
    await G.close();
  }
  // The copy of the account in the journal of version 4 lost lines and the separation mark: the
  // words of version 4 still open the separated account, by the pointer in the file of version
  // 3, and the device takes the missing lines from there once.
  {
    // A view without #id, as older versions wrote them, in the file of version 3.
    await A.evaluate(() => withJAsync("", async () => backend().append([await encryptLine("View: Old | on work@ #type-meta")])));
    const stripped = await A.evaluate(async ([t, shop]) => {
      withJ("", () => LS.setItem(K("filled2"), "1"));
      const have = await sealedAccountLines(t), out = [];
      for (const [id, v] of have) { const e = parse(v.text); if (e && (ACCOUNT_RE.test(e.text))) continue; for (const o of v.outers) out.push(toLine({ text: "", note: "", tags: [{ dim: "removed", val: today() }], id: o, rev: snow() }).trim()); }
      withJ(t, () => { S.outbox = S.outbox.concat(out); });
      await sync(); while (syncing) await new Promise(r => setTimeout(r, 100));
      const left = await sealedAccountLines(t);
      return { removed: out.length, left: left.size, mark: [...left.values()].some(v => /^Account separated:/.test(v.text)), shop: [...left.values()].some(v => v.text.includes(shop)) };
    }, [t, shop]);
    check(stripped.removed > 0 && !stripped.mark && !stripped.shop, "the copy of the account lost lines and the mark " + JSON.stringify(stripped));
    // A view closed in the account in the journal of version 4 by a faulty version.
    const vClosed = await A.evaluate(async () => {
      const ok = withJ("", () => { const ls = S.wc.split("\n"); const i = ls.findIndex(l => /^View: Work/.test(l)); if (i < 0) return false; const e = parse(ls[i]); addTag(e, "done", today()); ls[i] = toLine(e); S.wc = ls.join("\n"); return true; });
      await sync(); while (syncing) await new Promise(r => setTimeout(r, 100));
      return ok && !viewLines().some(v => v.name === "Work");
    });
    check(vClosed, "a view is closed in the account in the journal of version 4");
    // An entry closed in the journal of version 4 by a faulty version, open in the file of version 3.
    const closedOk = await A.evaluate(async t => {
      const e = [...withJ(t, () => currentOf(parseLines(S.snap))).values()].find(x => /Plane the boards/.test(x.text));
      if (!e) return "no entry";
      withJ(t, () => { S.wc += "\n" + toLine({ ...e, tags: e.tags.concat([{ dim: "done", val: today() }]), rev: snow() }); });
      await sync(); while (syncing) await new Promise(r => setTimeout(r, 100));
      const c = withJ(t, () => currentOf(parseLines(S.snap))).get(e.id);
      return has(c, "done") ? "" : "not closed";
    }, t);
    check(closedOk === "", "an entry is closed in the journal of version 4 " + closedOk);
    const H = await device(b, { phone: true });
    await joinAccount(H, svc.url, newWords);
    for (let i = 0; i < 8; i++) { await H.evaluate(() => sync()).catch(() => {}); await sleep(400); await settled(H); }
    const sh = await H.evaluate(async ([t, shop]) => { const left = await sealedAccountLines(t); return { views: withJ("", () => currentOf(parseLines(S.snap + "\n" + S.wc))).size && [...withJ("", () => currentOf(parseLines(S.snap + "\n" + S.wc)).values())].filter(e => /^View:/.test(e.text) && !has(e, "done")).map(e => e.text), sep: accountV4() === t, keys: keyLines().has(shop), shopJ: extraJournals().some(x => x.id === shop), mark: [...left.values()].some(v => /^Account separated:/.test(v.text)), sealedShop: [...left.values()].some(v => v.text.includes(shop)), log: logLines().filter(l => /setup:|account:|compare:/.test(l)).map(l => l.slice(25)) }; }, [t, shop]);
    const reopened = await H.evaluate(t => { const e = [...withJ(t, () => currentOf(parseLines(S.snap + "\n" + S.wc))).values()].find(x => /Plane the boards/.test(x.text)); return !!e && !has(e, "done"); }, t);
    check(reopened && sh.log.some(l => /written again to/.test(l)), "the entry closed there is open again " + JSON.stringify(sh.log.filter(l => /compare|again/.test(l))));
    check(sh.log.some(l => /^compare: file of version 3 \d+ open entries/.test(l)), "the log compares the open entries " + JSON.stringify(sh.log.filter(l => /compare/.test(l))));
    const noticeH = await H.evaluate(() => (S.notices || []).some(n => /can now also be opened/.test(n.text || n.msg || JSON.stringify(n))) || document.body.innerText.includes("can now also be opened"));
    check(!noticeH, "no notice about words that open the account too");
    check(sh.views.some(v => /^View: Work/.test(v)) && sh.views.filter(v => /^View: Old/.test(v)).length === 1, "the views are back " + JSON.stringify(sh.views));
    check(sh.sep && sh.keys && sh.shopJ && sh.mark && sh.sealedShop, "the words of version 4 open the separated account by the pointer and fill in what was missing " + JSON.stringify(sh));
    await H.close();
    // The same with the file of version 3 under the words of version 4 deleted.
    const D2 = await device(b, { phone: true });
    await D2.goto(svc.url);
    await D2.waitForFunction(() => document.getElementById("dlgSetup")?.open, { timeout: 10000 });
    D2.evaluate(async ([w, u]) => { await finishSetup(w, { mode: "server", server: u }, "Markus", await deriveKeysV(w, KEY_V3)); }, [newWords, svc.url.replace(/\/$/, "")]).catch(() => {});
    await D2.waitForFunction(() => typeof S !== "undefined" && S.keys && S.etag, { timeout: 20000 }).catch(() => {});
    const del = await D2.evaluate(async ([w, u]) => { await deleteOnServer(""); const p = await peekJournal(u, w); return !!(p && p.deleted); }, [newWords, svc.url.replace(/\/$/, "")]).catch(e => String(e));
    await D2.close();
    await A.evaluate(async t => {
      withJ(t, () => { S.etag = ""; }); await sync(); while (syncing) await new Promise(r => setTimeout(r, 100));
      const have = await sealedAccountLines(t), out = [];
      for (const [, v] of have) { const e = parse(v.text); if (e && (ACCOUNT_RE.test(e.text))) continue; for (const o of v.outers) out.push(toLine({ text: "", note: "", tags: [{ dim: "removed", val: today() }], id: o, rev: snow() }).trim()); }
      withJ(t, () => { S.outbox = S.outbox.concat(out); });
      await sync(); while (syncing) await new Promise(r => setTimeout(r, 100));
    }, t);
    // Two versions of an entry made at the same time on devices of the owner.
    const conc = await A.evaluate(async t => {
      await withJAsync(t, async () => { S.etag = ""; }); await sync(); while (syncing) await new Promise(r => setTimeout(r, 100));
      const x = [...withJ(t, () => currentOf(parseLines(S.snap))).values()].find(e => /Plane the boards/.test(e.text));
      withJ(t, () => {
        const r1 = snow(); madeOn(x.id + "/" + r1, x.rev); S.wc += "\n" + toLine({ ...x, tags: x.tags.filter(g => !["base", "seq"].includes(g.dim)).concat([{ dim: "prio", val: "high" }]), rev: r1 });
      });
      await sync(); while (syncing) await new Promise(r => setTimeout(r, 100));
      withJ(t, () => {
        const r2 = snow(); madeOn(x.id + "/" + r2, x.rev); S.wc += "\n" + toLine({ ...x, tags: x.tags.filter(g => !["base", "seq"].includes(g.dim)).concat([{ dim: "prio", val: "low" }]), rev: r2 });
      });
      await sync(); while (syncing) await new Promise(r => setTimeout(r, 100));
      const r = v4Read.get(t), y = r.entries.get(x.id);
      return { id: x.id, alts: y ? realAlternatives(r, y).length : -1 };
    }, t);
    check(conc.alts > 0, "an entry has a version made at the same time " + JSON.stringify(conc));
    // A counter of sequence numbers that starts again (a person set up anew in the same
    // browser) does not use a number twice.
    const sq = await A.evaluate(async t => {
      withJ(t, () => { LS.setItem(K("seq4"), "0"); S.wc += "\nCheck the counter #topic-work"; });
      await sync(); while (syncing) await new Promise(r => setTimeout(r, 100));
      await withJAsync(t, async () => { S.etag = ""; }); await sync(); while (syncing) await new Promise(r => setTimeout(r, 100));
      return v4Read.get(t).invalid.filter(L => /twice/.test(L.reason)).length;
    }, t);
    check(sq === 0, "a counter that starts again uses no sequence number twice " + sq);
    const I = await device(b, { phone: true });
    await joinAccount(I, svc.url, newWords);
    for (let i = 0; i < 8; i++) { await I.evaluate(() => sync()).catch(() => {}); await sleep(400); await settled(I); }
    const si = await I.evaluate(async ([t, shop]) => { const left = await sealedAccountLines(t); return { open: (() => { const e = [...withJ(t, () => currentOf(parseLines(S.snap))).values()].find(x => /Plane the boards/.test(x.text)); return !!e && !has(e, "done"); })(), again: logLines().some(l => /entr\(y\/ies\) open in the file of version 3 written again/.test(l)), sep: accountV4() === t, keys: keyLines().has(shop), mark: [...left.values()].some(v => /^Account separated:/.test(v.text)), log: logLines().filter(l => /setup:/.test(l)).map(l => l.slice(25)) }; }, [t, shop]);
    const stl = await I.evaluate(async ([t, id]) => { for (let i = 0; i < 6; i++) { await sync(); while (syncing) await new Promise(r => setTimeout(r, 100)); } const r = v4Read.get(t), y = r.entries.get(id); return { alts: y ? realAlternatives(r, y).length : -1, open: y && !has(y.entry, "done"), flags: withJ("", () => [LS.getItem(K("reopened")), LS.getItem(K("settled")), LS.getItem(K("settledRuns"))]), wc: withJ(t, () => S.wc.trim().length), ob: withJ(t, () => S.outbox.length), signer: (() => { const L = r.lines.find(L => L.valid && L.entry && L.entry.rev === realAlternatives(r, y)[0]?.rev); return L ? L.signer === withJ(t, () => S.keys.me) : "none"; })(), log: logLines().filter(l => /settled|compare/.test(l)).map(l => l.slice(25)) }; }, [t, conc.id]);
    check(stl.alts === 0, "the versions made at the same time are settled, the entry as it counted " + JSON.stringify(stl));
    check(si.open && !si.again, "on another device the entry is open from the server, nothing written again " + JSON.stringify({ open: si.open, again: si.again }));
    check(del === true && si.sep && si.keys && si.mark && si.log.some(l => /by the pointer/.test(l)), "with the file under the words of version 4 deleted, likewise " + JSON.stringify({ del, si }));
    await I.close();
  }
  await A.evaluate(() => { setView("settings"); settingsTab("account"); prepSettings(); });
  const shown = await A.evaluate(() => ({ sec: !document.getElementById("v3Section").classList.contains("hidden"), del: !document.getElementById("btnDeleteV3").classList.contains("hidden"), sepBtn: document.getElementById("btnSeparate").classList.contains("hidden") }));
  check(shown.sec && shown.del && shown.sepBtn, "Settings show Delete the version 3 file " + JSON.stringify(shown));
  await A.evaluate(() => { document.getElementById("btnDeleteV3").click(); document.getElementById("btnDeleteV3").click(); }); await sleep(1500);
  const gone = await A.evaluate(async w => { const p = await peekJournal(location.origin, w); return !!(p && p.deleted); }, oldWords);
  check(gone, "the file of version 3 is deleted on the server");
  await syncA(2);
  check(await A.evaluate(() => !S.gone && !!withJ("", () => S.keys)), "the device goes on after the deletion");
  const C = await device(b, { phone: true });
  await joinAccount(C, svc.url, newWords);
  for (let i = 0; i < 6; i++) { await C.evaluate(() => sync()).catch(() => {}); await sleep(400); await settled(C); }
  const sc = await C.evaluate(([t, shop]) => ({ sep: accountV4() === t, shop: extraJournals().some(x => x.id === shop), entry: parseLines(withJ(t, () => S.snap)).some(e => /Plane the boards/.test(e.text)) }), [t, shop]);
  check(sc.sep && sc.shop && sc.entry, "the words of version 4 open the account after the file of version 3 is deleted " + JSON.stringify(sc));
  await C.close();
  // An empty journal of version 3 left under the words of version 4 (a setup that took them for
  // words of version 3): the words still open the separated account.
  const D = await device(b, { phone: true });
  await D.goto(svc.url);
  await D.waitForFunction(() => document.getElementById("dlgSetup")?.open, { timeout: 10000 });
  D.evaluate(async ([w, u]) => { await finishSetup(w, { mode: "server", server: u }, "Markus", await deriveKeysV(w, KEY_V3)); }, [newWords, svc.url.replace(/\/$/, "")]).catch(() => {});
  await D.waitForFunction(() => typeof S !== "undefined" && S.keys && S.etag, { timeout: 20000 }).catch(() => {});
  await D.evaluate(() => sync()).catch(() => {}); await sleep(1000);
  const dk = await D.evaluate(async ([w, u]) => { const p = await peekJournal(u, w); return p && { exists: p.exists, entries: p.entries }; }, [newWords, svc.url.replace(/\/$/, "")]).catch(e => String(e));
  await D.close();
  const F = await device(b, { phone: true });
  await joinAccount(F, svc.url, newWords);
  for (let i = 0; i < 6; i++) { await F.evaluate(() => sync()).catch(() => {}); await sleep(400); await settled(F); }
  const sf = await F.evaluate(([t, shop]) => ({ sep: accountV4() === t, shop: extraJournals().some(x => x.id === shop), entry: parseLines(withJ(t, () => S.snap)).some(e => /Plane the boards/.test(e.text)) }), [t, shop]);
  check(dk && !(dk.exists && dk.entries) && sf.sep && sf.shop && sf.entry, "with an empty file of version 3 under them, the words of version 4 open the separated account " + JSON.stringify({ dk, sf }));
  const fl = await F.evaluate(() => logLines().filter(l => /setup:/.test(l)).map(l => l.slice(25)));
  check(fl.some(l => /separation mark open/.test(l)) && fl.some(l => /file of version 3 under the words: (0|deleted)/.test(l)), "the setup writes what it found into the log, which is on by default " + JSON.stringify(fl));
  await F.close();
  check(!A.errors.length && !B.errors.length && !C.errors.length, "no page errors " + A.errors.concat(B.errors, C.errors).join(" | "));
  await A.close(); await B.close();
}
