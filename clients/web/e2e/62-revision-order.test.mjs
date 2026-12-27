// Revision order with unreliable clocks (plan 010): concurrent changes of an entry by the
// owner and an ally; the owner's version counts, the ally is told, both see the other version
// with Restore; a change dated before the version it was made on counts after it and is told
// to its author and the owner; a server whose time differs from the device's clock is told.
import { device, newAccount, joinAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1500, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const r0 = await A.evaluate(async () => { const ph = newPhrase("en"); const e = await joinJournal(ph, true, "Workshop", true); return { e, id: extraJournals()[0].id }; });
  check(!r0.e, "the owner creates a journal of version 3 " + r0.e);
  await A.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nPlane the boards #facet-work #id-0390000000000000001 #rev-0390000000000000001"; }); await sync(); }, r0.id);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), r0.id); await settled(A); }
  const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, r0.id);
  check(!mv.err && mv.id, "the journal is moved to version 4: " + JSON.stringify(mv));
  const j = mv.id;
  await settled(A);

  const codes = await A.evaluate(async j => ({ edit: await journalCode(j, "ally"), contrib: await journalCode(j, "ally-c"), guest: await journalCode(j, "guest") }), j);
  check(/^m4\./.test(codes.edit) && /^m4\./.test(codes.guest), "the owner hands out codes of version 4: " + codes.edit.slice(0, 12));

  // An ally (edit) with an account of its own.
  const B = await device(b, { width: 1280, height: 900 });
  await newAccount(B, svc.url); await settled(B);
  const jr = await B.evaluate(([c]) => joinV4(c, "Maximilian Mustermann"), [codes.edit]);
  check(jr === "", "the join request is sent: " + jr);
  await settled(B);
  const pend = await B.evaluate(j => ({ level: withJ(j, () => S.keys.level), lines: withJ(j, () => parseLines(S.wc).length), key: keyLines().get(j) }), j);
  check(pend.level === "pending" && pend.lines === 0 && pend.key && pend.key.role === "member4", "before admission it reads nothing: " + JSON.stringify(pend));
  const sizes = await A.evaluate(async j => withJAsync(j, async () => (await backend().raw()).trim().split("\n").map(l => atob(l).length)), j);
  check(sizes.every(n => n >= 28 + 512) && sizes.filter(n => (n - 48) % 256 === 0 && n === 48 + 512).length >= 2, "every line has at least two blocks; the owner's Key line and the request have the same size: " + JSON.stringify(sizes));

  // The owner sees the request and admits it.
  await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A);
  const reqs = await A.evaluate(j => { const r = v4Read.get(j); return r.joins.map(x => ({ id: x.id, role: x.role, name: x.name })); }, j);
  check(reqs.length === 1 && reqs[0].name === "Maximilian Mustermann" && reqs[0].role === "ally-edit", "the owner reads the request: " + JSON.stringify(reqs));
  const ad = await A.evaluate(async ([j, id]) => { try { await admitV4(j, id); return ""; } catch (err) { return err.message; } }, [j, reqs[0].id]);
  check(ad === "", "the owner admits it " + ad);
  await settled(A);

  for (let i = 0; i < 4; i++) { await B.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(B); }
  const inB = await B.evaluate(j => ({ level: withJ(j, () => S.keys.level), w: withJ(j, () => !!S.keys.w), texts: withJ(j, () => parseLines(S.wc).map(e => e.text)) }), j);
  check(inB.level === "ally" && inB.w && inB.texts.includes("Plane the boards"), "after admission the ally reads and may write: " + JSON.stringify(inB));

  // The ally writes; the owner reads the line, signed by the ally.
  await B.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nSharpen the plane iron #facet-work #id-0390000000000000009 #rev-" + snow(); }); await sync(); }, j);
  await settled(B);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A); }
  const inA = await A.evaluate(j => { const r = v4Read.get(j), e = r.entries.get("0390000000000000009"); return { text: e && e.entry.text, signer: e && e.signer, members: membersTextV4(j), invalid: r.invalid.map(L => L.reason) }; }, j);
  check(inA.text === "Sharpen the plane iron" && inA.invalid.length === 0 && /Maximilian Mustermann \(ally, edit\)/.test(inA.members), "the owner reads the ally's signed line: " + JSON.stringify(inA));

  const syncA = async (n = 2) => { for (let i = 0; i < n; i++) { await A.evaluate(j => withJAsync(j, async () => { S.etag = ""; await syncOne(); }), j); await sleep(300); await settled(A); } };
  const syncB = async (n = 2) => { for (let i = 0; i < n; i++) { await B.evaluate(j => withJAsync(j, async () => { S.etag = ""; await syncOne(); }), j); await sleep(300); await settled(B); } };
  await syncA(); await syncB();
  const ID = "0390000000000000001";
  const change = (P, text) => P.evaluate(async ([j, id, text]) => withJAsync(j, async () => { S.wc = S.wc.split("\n").map(l => { const e = parse(l); return e && e.id === id ? toLine({ ...e, text }) : l; }).join("\n"); }), [j, ID, text]);

  // Both change the entry without seeing the other's change.
  await change(A, "Plane the boards, both sides");
  await change(B, "Plane the boards thin");
  await syncA(); await syncB(); await syncA();
  const cA = await A.evaluate(([j, id]) => { const x = v4Read.get(j).entries.get(id); return { text: x.entry.text, alt: x.alternatives.map(a => a.text) }; }, [j, ID]);
  check(cA.text === "Plane the boards, both sides" && cA.alt.includes("Plane the boards thin"), "the owner's version counts, the ally's is kept " + JSON.stringify(cA));
  const nB = await B.evaluate(j => withJ(j, () => S.notices.map(noticeText)), j);
  check(nB.some(m => /Your change of .Plane the boards thin. .* was made at the same time as a change by .*That change counts; yours can be restored/.test(m)), "the ally is told that its version does not count " + JSON.stringify(nB));
  await A.evaluate(() => { setView("agenda"); render(); });
  await A.evaluate(() => [...document.querySelectorAll("#agenda .item")].find(x => x.textContent.includes("Plane the boards, both sides")).querySelector(".when, .marks, .text").dispatchEvent(new MouseEvent("click", { bubbles: true }))); await sleep(400);
  const ui = await A.evaluate(() => { const it = document.querySelector("#detail .item") || document.querySelector("#detail"); const sel = document.querySelector("#agenda .item.sel"); return { mark: !!sel && sel.textContent.includes("changed twice"), restore: !!document.querySelector("#detail [data-prestore]"), other: !!it && it.textContent.includes("Plane the boards thin") }; });
  check(ui.mark && ui.restore && ui.other, "the entry shows that it was changed twice, with Restore of the other version " + JSON.stringify(ui));
  await A.evaluate(() => document.querySelector("#detail [data-prestore]").click());
  await syncA();
  const rA = await A.evaluate(([j, id]) => { const x = v4Read.get(j).entries.get(id); return { text: x.entry.text, alt: x.alternatives.length }; }, [j, ID]);
  check(rA.text === "Plane the boards thin" && rA.alt === 0, "Restore makes the other version count " + JSON.stringify(rA));
  const twice = await B.evaluate(async j => { const c = () => withJ(j, () => S.notices.map(noticeText).filter(m => /made at the same time/.test(m)).length); const n = c(); await withJAsync(j, async () => { S.etag = ""; await syncOne(); }); return c() - n; }, j);
  check(twice <= 0, "the notice is not given again");

  // A change dated an hour before the version it was made on (clock behind, within the week).
  await syncB();
  await B.evaluate(async ([j, id]) => withJAsync(j, async () => { const e = parseLines(S.wc).find(e => e.id === id); const back = (BigInt(e.rev) - (3600000n << 22n)).toString().padStart(19, "0"); const c = await encryptLineV4(toLine({ ...e, text: "Plane the boards, then oil", rev: back })); await backend().append([c]); }), [j, ID]);
  await syncB(); await syncA();
  const iA = await A.evaluate(([j, id]) => ({ text: v4Read.get(j).entries.get(id).entry.text, n: withJ(j, () => S.notices.map(noticeText)) }), [j, ID]);
  check(iA.text === "Plane the boards, then oil", "a change dated before its predecessor counts after it " + iA.text);
  const dup = await A.evaluate(([j, id]) => { const rs = v4Read.get(j).lines.filter(L => L.entry && L.entry.id === id).map(L => L.entry.rev); return rs.length - new Set(rs).size; }, [j, ID]);
  check(dup === 0, "no revision was sent twice (" + dup + ")");
  check(iA.n.some(m => /The change by Maximilian Mustermann of .Plane the boards, then oil. .*dated before the version it was made on/.test(m)), "the owner is told " + JSON.stringify(iA.n));
  const iB = await B.evaluate(j => withJ(j, () => S.notices.map(noticeText)), j);
  check(iB.some(m => /^Your change of .Plane the boards, then oil. .*dated before/.test(m)), "its author is told");

  // A server whose Date differs by more than ten minutes from this device's clock.
  const ck = await A.evaluate(() => { checkClock("https://example.test", new Date(Date.now() - 3 * 86400e3).toUTCString()); checkClock("https://example.test", new Date(Date.now() - 3 * 86400e3).toUTCString()); return S.notices.map(noticeText).filter(m => /clock is 3 days ahead of the time of the server example.test/.test(m)).length; });
  check(ck === 1, "a clock three days ahead of the server is told once (" + ck + ")");
  const ok = await A.evaluate(() => { const n = S.notices.length; checkClock("https://ok.test", new Date(Date.now() + 12 * 3600e3).toUTCString()); return S.notices.length - n; });
  check(ok === 0, "twelve hours of difference are not told");
  // The same change made on both sides at the same time: nothing to restore, nobody is told.
  await syncA(); await syncB();
  const before = await B.evaluate(j => withJ(j, () => S.notices.length), j);
  await change(A, "Plane the boards again");
  await change(B, "Plane the boards again");
  await syncA(); await syncB(); await syncA(); await syncB();
  const same = await B.evaluate(([j, id, n]) => { const x = v4Read.get(j).entries.get(id); return { text: x.entry.text, alts: x.alternatives.length, told: withJ(j, () => S.notices.slice(n).map(noticeText).filter(m => /same time/.test(m))) }; }, [j, ID, before]);
  const shown = await A.evaluate(([j, id]) => { const r = v4Read.get(j), x = r.entries.get(id); return realAlternatives(r, x).map(a => a.text); }, [j, ID]);
  check(!shown.includes("Plane the boards again"), "and the same version is not offered as the other one " + JSON.stringify(shown));
  check(same.text === "Plane the boards again" && !same.told.length, "an identical change at the same time is not told " + JSON.stringify(same));
  await A.close(); await B.close();
}
