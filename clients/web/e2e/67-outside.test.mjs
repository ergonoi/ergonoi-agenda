// Lines cut off or added outside the app: other members take the file as it stands, write
// nothing back and are told what is missing; the owner is asked before anything is sent, Yes
// signs the new state (the others are told that the owner removed the lines), No restores it.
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

  // Synchronising as the app does, under its lock, so that test and app do not interleave.
  const sync = async (P, n = 2) => { for (let i = 0; i < n; i++) { await P.evaluate(async j => { while (syncing) await new Promise(r => setTimeout(r, 100)); withJ(j, () => { S.etag = ""; }); await sync(); while (syncing) await new Promise(r => setTimeout(r, 100)); }, j); await sleep(400); await settled(P); } };
  // An entry written in the journal of version 4 itself (entries of the former journal of
  // version 3 would be carried over again from there).
  const ID = await A.evaluate(j => withJ(j, () => { const id = snow(); S.wc += "\n" + toLine({ text: "Glue the frame", note: "", tags: [{ dim: "facet", val: "work" }], id, rev: id }); return id; }), j);
  await sync(A); await sync(B); await sync(A); await sync(B);
  const file = P => P.evaluate(j => withJAsync(j, async () => (await serverBackend.get("")).text.split("\n").filter(l => l.trim())), j);
  // An outside tool, run by the owner: the file without the entry's lines, or with a line added.
  const cutEntry = () => A.evaluate(([j, id]) => withJAsync(j, async () => { const cur = await serverBackend.get(""), r = v4Read.get(j); const drop = new Set(r.lines.filter(L => L.entry && L.entry.id === id).map(L => L.stored.trim())); return serverBackend.replace(cur.text.split("\n").map(l => l.trim()).filter(l => l && !drop.has(l)), cur.etag); }), [j, ID]);
  const has1 = P => P.evaluate(([j, id]) => !!(v4Read.get(j) && v4Read.get(j).entries.get(id)), [j, ID]);
  const notesOf = P => P.evaluate(j => withJ(j, () => S.notices.map(noticeText)), j);
  check(await has1(A) && await has1(B), "both read the entry");

  // 1. Cut off; the ally's device reads first: it takes the file as it stands, writes nothing
  // back and is told; then the owner is asked, and No restores the line for everybody.
  check(await cutEntry(), "an outside tool cuts the entry off");
  const nB0 = (await notesOf(B)).length;
  await sync(B); await sleep(500);
  check(!(await has1(B)), "the ally's device takes the file as it stands");
  const told = (await notesOf(B)).slice(nB0);
  check(told.some(m => /1 entry is missing without having been closed or removed: .Glue the frame.\. Only the owner can do this/.test(m)), "the ally is told which entry is missing " + JSON.stringify(told));
  await sync(B);
  check((await notesOf(B)).length === nB0 + 1, "once");
  check(!(await file(A)).length || !(await A.evaluate(([j, id]) => withJAsync(j, async () => (await serverBackend.get("")).text.includes(v4Read.get(j).entries.get(id) ? v4Read.get(j).entries.get(id).line.trim() : "~")), [j, ID])), "nothing was written back");
  await sync(A); await sleep(500);
  check(await A.evaluate(() => $("dlgOutside").open && /1 line is missing/.test($("ouText").textContent)), "the owner is asked");
  await A.evaluate(() => $("ouNo").click()); await sleep(1500); await sync(A);
  await sync(B);
  check(await has1(A) && await has1(B), "No: the line is back for both");

  // 1b. Only the current revision cut off, an older one left: cut off all the same.
  await A.evaluate(([j, id]) => withJ(j, () => { S.wc = S.wc.split("\n").map(l => { const e = parse(l); return e && e.id === id ? toLine({ ...e, text: "Glue the frame with hide glue" }) : l; }).join("\n"); }), [j, ID]);
  await sync(A); await sync(B); await sync(B);
  await A.evaluate(([j, id]) => withJAsync(j, async () => { const cur = await serverBackend.get(""), r = v4Read.get(j); const x = r.entries.get(id); return serverBackend.replace(cur.text.split("\n").map(l => l.trim()).filter(l => l && !r.lines.some(L => L.entry && L.entry.id === id && L.entry.rev === x.entry.rev && L.stored.trim() === l)), cur.etag); }), [j, ID]);
  const nB1 = (await notesOf(B)).length;
  await sync(B); await sleep(500);
  check((await notesOf(B)).slice(nB1).some(m => /missing without having been closed or removed: .Glue the frame with hide glue./.test(m)), "an older revision left behind does not hide the cut: the ally is told");
  await sync(A); await sleep(500);
  check(await A.evaluate(() => $("dlgOutside").open), "and the owner is asked");
  await A.evaluate(() => $("ouNo").click()); await sleep(1500); await sync(A); await sync(B);
  check(await A.evaluate(([j, id]) => v4Read.get(j).entries.get(id).entry.text, [j, ID]) === "Glue the frame with hide glue", "No: the current revision is back");

  // 2. Cut off again; now the owner's device reads first (the ally's device is offline
  // meanwhile, else it would write the lines back before the owner decides): asked, Yes.
  await B.setOfflineMode(true); const nB2 = (await notesOf(B)).length; await B.evaluate(() => { try { LS.setItem("agenda.logOn", "1"); } catch {} });
  check(await cutEntry(), "cut off again");
  await sync(A); await sleep(500);
  const ask = await A.evaluate(j => ({ open: $("dlgOutside").open, text: $("ouText").textContent, hold: OUTSIDE_HOLD.has(j) }), j);
  check(ask.open && ask.hold && /1 line is missing/.test(ask.text), "the owner is asked before anything is sent " + JSON.stringify(ask));
  await A.evaluate(() => $("ouYes").click()); await sleep(1500);
  await sync(A);
  const st = await A.evaluate(j => v4Read.get(j).lines.filter(L => L.valid && L.line && /^Journal state: sha256:/.test(L.line)).length, j);
  check(st >= 1 && !(await has1(A)), "Yes: the owner signed the new state, the entry stays gone (" + st + ")");
  await B.setOfflineMode(false);
  await sync(B); await sleep(500); await sync(B); await sync(A);
  check(!(await has1(B)) && !(await has1(A)), "the ally's device takes the state over");
  const told2 = (await notesOf(B)).slice(nB2);
  check(told2.some(m => /The owner removed 1 entry from the journal .* by changing the file at its location: .Glue the frame with hide glue.\./.test(m)) && !told2.some(m => /missing without/.test(m)), "and is told that the owner removed it " + JSON.stringify(told2));

  // 3. A line added that is no signed line of the journal (on a server: random bytes of the
  // size of a line, which decrypt with no key); asked, Yes removes it and signs the state.
  await A.evaluate(j => withJAsync(j, async () => { const b = unb64((await serverBackend.get("")).text.split("\n")[0].trim()); crypto.getRandomValues(b); return netFetch(serverBackend.base() + "/append", { method: "POST", headers: { ...(await serverBackend.auth()), "Content-Type": "text/plain" }, body: b64(b) + "\n" }); }), j);
  await sync(A); await sleep(500);
  const ask2 = await A.evaluate(() => ({ open: $("dlgOutside").open, text: $("ouText").textContent }));
  check(ask2.open && /1 line was added without signature/.test(ask2.text), "an added line is asked about " + ask2.text);
  await A.evaluate(() => $("ouYes").click()); await sleep(1500); await sync(A);
  const raw = await A.evaluate(j => v4Read.get(j).raw.length + v4Read.get(j).foreign.length, j);
  check(raw === 0 && !(await A.evaluate(() => $("dlgOutside").open)), "Yes: the added line is gone, nothing asked again (" + raw + ")");
  const nB3 = (await notesOf(B)).length; await sync(B);
  check((await notesOf(B)).length === nB3, "the ally is told nothing of the added line");

  // 4. Cut off once more; No restores.
  const ID2 = await A.evaluate(j => withJ(j, () => { const id = snow(); S.wc += "\n" + toLine({ text: "Oil the top", note: "", tags: [{ dim: "facet", val: "work" }], id, rev: id }); return id; }), j);
  await sync(A); await sync(A); await sync(B);
  await A.evaluate(([j, id]) => withJAsync(j, async () => { const cur = await serverBackend.get(""), r = v4Read.get(j); const drop = new Set(r.lines.filter(L => L.entry && L.entry.id === id).map(L => L.stored.trim())); return serverBackend.replace(cur.text.split("\n").map(l => l.trim()).filter(l => l && !drop.has(l)), cur.etag); }), [j, ID2]);
  await sync(A); await sleep(500);
  check(await A.evaluate(() => $("dlgOutside").open), "asked again");
  await sync(B);
  await A.evaluate(() => $("ouNo").click()); await sleep(1500); await sync(A);
  check(await A.evaluate(([j, id]) => !!v4Read.get(j).entries.get(id), [j, ID2]), "No: the entry is restored");
  await sync(B);
  const lateB = await B.evaluate(([j, id]) => ({ back: !!v4Read.get(j).entries.get(id), late: [...lateSet(j)] }), [j, ID2]);
  check(lateB.back && lateB.late.length === 0, "the ally gets the restored line back without an arrived-late mark " + JSON.stringify(lateB));
  // A line of the chain stored anew by its owner (same signer, same text) is not missing; a line
  // of the chain whose text is gone is.
  const ch = await B.evaluate(async j => {
    const r = v4Read.get(j), cur = await withJAsync(j, () => serverBackend.get(""));
    const stored = cur.text.split("\n").filter(l => l.trim());
    const L = r.lines.find(L => L.valid && !(L.entry && L.entry.id) && L.signer === (r.owner && r.owner.id));
    const t = L.entry ? L.entry.text : (L.line || "");
    const acct = await keepAcct(j);
    await KEEP.put(acct, { time: new Date().toISOString(), lines: [{ s: L.stored.trim() + "x", id: "", open: false, rev: "", t, by: L.signer }], life: [] });
    const a = await keptCut(j, stored, r);
    await KEEP.put(acct, { time: new Date().toISOString(), lines: [{ s: "gone", id: "", open: false, rev: "", t: "Journal name: Gone", by: L.signer }], life: [] });
    const b = await keptCut(j, stored, r);
    await KEEP.put(acct, { time: new Date().toISOString(), lines: keptOf(r), life: [] });
    return { t, resigned: a.missing.length, gone: b.missing.length };
  }, j);
  // A member is told nothing about the chain: the notice is about entries.
  const nCh = (await notesOf(B)).length;
  await B.evaluate(async j => { const acct = await keepAcct(j), r = v4Read.get(j); await KEEP.put(acct, { time: new Date().toISOString(), lines: keptOf(r).concat([{ s: "gone", id: "", open: false, rev: "", t: "Journal name: Gone", by: r.owner.id }]), life: [] }); withJ(j, () => { S.etag = ""; }); }, j);
  await sync(B); await sleep(500);
  check((await notesOf(B)).length === nCh, "a member is not told about a line of the chain");
  check(ch.resigned === 0 && ch.gone === 1, "a chain line stored anew with the same text counts as there, one whose text is gone as missing " + JSON.stringify(ch));
  await A.close(); await B.close();
}
