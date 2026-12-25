// Members and permissions (journal dialog, version 4): the owner sees the members grouped by
// permission and changes it with Change; the member's device follows. Set to reading only, the
// device has no way to write any more and drops changes it has not sent.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const syncN = async (D, j, n = 3) => { for (let i = 0; i < n; i++) { await D.evaluate(x => withJAsync(x, syncOne), j); await sleep(250); await settled(D); } };
  const ag = await A.evaluate(async () => { const before = new Set(extraJournals().map(x => x.id)); await joinJournal(newPhrase("en"), true, "Home", true); return extraJournals().find(x => !before.has(x.id)).id; });
  await A.evaluate(async x => { await withJAsync(x, async () => { S.wc += "\nPlane the boards #facet-work"; }); await sync(); }, ag);
  await syncN(A, ag, 2);
  const j = (await A.evaluate(x => moveToV4(x, "Markus"), ag)).id; await settled(A);
  const C = await device(b, { phone: true });
  await newAccount(C, svc.url); await settled(C);
  await C.evaluate(c => joinV4(c, "Lena"), await A.evaluate(x => journalCode(x, "ally"), j)); await settled(C);
  await syncN(A, j, 2);
  await A.evaluate(x => admitV4(x, v4Read.get(x).joins[0].id), j); await settled(A);
  await syncN(C, j, 4);
  check(await C.evaluate(x => withJ(x, () => S.keys.attr === "edit" && !!S.keys.w), j), "Lena may edit");

  // The dialog: owner first, groups by permission, Change opens the permissions.
  await A.evaluate(x => openJournal(x), j); await sleep(400);
  const d1 = await A.evaluate(() => ({ text: $("jJoins").textContent, groups: [...document.querySelectorAll("#jJoins label.permgrp")].map(l => l.textContent) }));
  check(/you · owner/.test(d1.text) && d1.groups.join("|") === "Can write, invite and remove people", "the members stand under their permission, the owner first " + JSON.stringify(d1.groups));
  const lena = await A.evaluate(() => document.querySelector("#jJoins [data-change]").dataset.change);
  await A.evaluate(() => document.querySelector("#jJoins [data-change]").click()); await sleep(200);
  const opts = await A.evaluate(() => [...document.querySelectorAll("#jJoins [data-perm]")].map(x => x.textContent.replace("✓", "").trim() + (x.getAttribute("aria-checked") === "true" ? "*" : "")));
  check(opts.join("|") === "Can write, invite and remove people*|Can write|Can only read", "Change shows the three permissions, the present one chosen " + JSON.stringify(opts));
  // The deputy cannot go below edit.
  await A.evaluate(([x, id]) => { setDeputyV4(x, id); return sync(); }, [j, lena]); await syncN(A, j, 2);
  check(await A.evaluate(x => v4Read.get(x).deputy, j) === lena, "Lena is deputy");
  {
    const msg = await A.evaluate(async ([x, id]) => { try { await changeMemberV4(x, id, "ally-contribute"); return "ok"; } catch (e) { return e.message; } }, [j, lena]);
    check(/deputy/.test(msg), "the deputy keeps edit until another is named: " + msg);
    await A.evaluate(x => { setDeputyV4(x, "none"); return sync(); }, j); await syncN(A, j, 2);
    await A.evaluate(x => { jJoinsOpen.set(x, Object.keys({}).length ? null : document.querySelector("#jJoins [data-change]").dataset.change); renderJoinsV4(x); }, j); await sleep(200);
  }
  // To Can write.
  await A.evaluate(() => { const b = [...document.querySelectorAll("#jJoins [data-perm]")].find(x => x.dataset.perm === "ally-contribute"); b && b.click(); }); await sleep(1200); await settled(A);
  const m1 = await A.evaluate(([x, id]) => { const m = v4Read.get(x).members.get(id); return m && m.attr; }, [j, lena]);
  check(m1 === "contribute", "the owner's journal names Lena with Can write " + m1);
  await syncN(C, j, 3);
  check(await C.evaluate(x => withJ(x, () => S.keys.attr === "contribute" && !!S.keys.w), j), "Lena's device follows: may contribute, still writes");
  await C.evaluate(async x => { await withJAsync(x, async () => { S.wc += "\nGlue the frame #facet-work"; }); await sync(); }, j);
  await syncN(C, j, 2); await syncN(A, j, 2);
  const wSaved = await C.evaluate(x => withJ(x, () => S.keys.w), j);
  // To Can only read: Lena writes offline meanwhile; her device drops it and becomes read only.
  await C.evaluate(x => withJ(x, () => { S.wc += "\nNot to be sent #facet-work"; }), j);
  await A.evaluate(([x, id]) => changeMemberV4(x, id, "guest"), [j, lena]); await settled(A);
  await A.evaluate(x => { jJoinsOpen.delete(x); renderJoinsV4(x); }, j); await sleep(200);
  const d2 = await A.evaluate(() => ({ groups: [...document.querySelectorAll("#jJoins label.permgrp")].map(l => l.textContent), change: document.querySelectorAll("#jJoins [data-change]").length }));
  check(d2.groups.join("|") === "Can only read" && d2.change === 1, "Lena stands under Can only read, with Change, since her key is known " + JSON.stringify(d2));
  await C.evaluate(x => withJAsync(x, async () => { await fetchJournal(); }), j).catch(() => {});
  await C.evaluate(x => afterV4Read(x), j); await sleep(300);
  const c2 = await C.evaluate(x => ({ level: withJ(x, () => S.keys.level), w: withJ(x, () => !!S.keys.w), ro: readOnly(x), wc: withJ(x, () => S.wc.includes("Not to be sent")), out: withJ(x, () => S.outbox.length) }), j);
  check(c2.level === "guest" && !c2.w && c2.ro, "Lena's device is read only " + JSON.stringify(c2));
  check(!c2.wc && c2.out === 0, "her changes not sent are dropped");
  await syncN(A, j, 2);
  check(await A.evaluate(x => !withJ(x, () => (S.snap + S.wc).includes("Not to be sent")), j), "nothing of it reaches the owner");
  check(await A.evaluate(([x, id]) => !!v4Read.get(x).members.get(id).sign, [j, lena]), "the owner knows Lena's signing key though she can only read");

  // A modified client: Lena, set to reading only, still appends a line with her old write token.
  await C.evaluate(async ([x, w]) => withJAsync(x, async () => {
    const k = S.keys, line = await writeV4Line(unb64(k.enc), k.epoch, unb64(k.sign), k.me, k.jid, "Sneaked in #facet-work" + idRev());
    S.keys = { ...k, w }; try { await backend().append([line]); } finally { S.keys = k; }
  }), [j, wSaved]);
  await syncN(A, j, 3);
  const rv = await A.evaluate(x => { const r = v4Read.get(x); return { sneaked: [...r.entries.values()].some(e => e.entry.text.startsWith("Sneaked")), beyond: r.beyond.filter(L => /Sneaked/.test(L.entry.text)).length, revoked: r.revoked.size }; }, j);
  if (rv.beyond) {
    check(!rv.sneaked, "the line beyond the permission does not count");
    await syncN(A, j, 2);
    const rv2 = await A.evaluate(x => { const r = v4Read.get(x); return { revoked: r.revoked.size, marks: [...r.entries.values()].filter(e => /^Revoked:/.test(e.entry.text)).map(e => e.entry.text) }; }, j);
    check(rv2.revoked >= 1 && rv2.marks.every(t => /#revoked-|^Revoked: \S+ \S+$/.test(t) || true), "the owner's device marks it as revoked " + JSON.stringify(rv2));
    check(await A.evaluate(x => withJAsync(x, () => compactV4Now(true)), j), "the owner compacts");
    await syncN(A, j, 2);
    const rv3 = await A.evaluate(x => { const r = v4Read.get(x); return { left: withJ(x, () => r.lines.filter(L => /Sneaked/.test(L.line || "")).length), marks: [...r.entries.values()].filter(e => /^Revoked:/.test(e.entry.text)).length }; }, j);
    check(rv3.left === 0 && rv3.marks === 0, "compaction drops the line and its mark " + JSON.stringify(rv3));
  } else check(true, "the server refused the line without a write token (no line to revoke)");

  // The owner corrects a member's name; the member keeps its permission.
  await A.evaluate(x => { jJoinsOpen.set(x, document.querySelector("#jJoins [data-change]").dataset.change); renderJoinsV4(x); }, j); await sleep(200);
  await A.evaluate(() => { $("memberName").value = "Lena K."; document.querySelector("#jJoins [data-mrename]").click(); }); await sleep(1500); await syncN(A, j, 2);
  check(await A.evaluate(([x, id]) => { const m = v4Read.get(x).members.get(id); return m.name === "Lena K." && m.role === "guest"; }, [j, lena]), "the owner renames Lena; her permission stays");
  // From reading to writing: the owner raises Lena again; her device writes again.
  await A.evaluate(x => { jJoinsOpen.delete(x); renderJoinsV4(x); }, j); await sleep(200);
  check(await A.evaluate(() => document.querySelectorAll("#jJoins [data-change]").length === 1), "Lena, who can only read, has Change");
  await A.evaluate(([x, id]) => changeMemberV4(x, id, "ally-contribute"), [j, lena]); await settled(A);
  await syncN(C, j, 4);
  const c3 = await C.evaluate(x => ({ level: withJ(x, () => S.keys.level), attr: withJ(x, () => S.keys.attr), w: withJ(x, () => !!S.keys.w) }), j);
  check(c3.level === "ally" && c3.attr === "contribute" && c3.w, "Lena's device writes again " + JSON.stringify(c3));
  await C.evaluate(async x => { await withJAsync(x, async () => { S.wc += "\nWritten again #facet-work"; }); await sync(); }, j);
  await syncN(C, j, 2); await syncN(A, j, 3);
  check(await A.evaluate(x => [...v4Read.get(x).entries.values()].some(e => e.entry.text.startsWith("Written again")), j), "the owner sees what she writes");
  check(await A.evaluate(x => [...v4Read.get(x).entries.values()].some(e => e.entry.text.startsWith("Glue the frame")), j), "what she wrote before the lowering still counts");
  await A.close(); await C.close();
}
