// Lines cut off or added outside the app (decision 25): other members write back what is cut
// off, silently; the owner is asked before anything is sent, and on Yes signs the new state,
// which the other members take over silently; on No the state is restored.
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

  // 1. Cut off; the ally's device reads first and writes it back, silently.
  check(await cutEntry(), "an outside tool cuts the entry off");
  await B.evaluate(() => LS.setItem("agenda.logOn", "1")); await A.evaluate(() => LS.setItem("agenda.logOn", "1"));
  await A.evaluate(() => LS.setItem("agenda.logOn", "1"));
  const nB0 = (await notesOf(B)).length;
  await sync(B); await sleep(500); await sync(B);
  check(await has1(B), "the ally's device reads the entry, from what it kept");
  const back = await file(A);
  check(back.some(l => { try { return false; } catch { return false; } }) || await A.evaluate(([j, id]) => withJAsync(j, async () => { const t = (await serverBackend.get("")).text; return t.split("\n").length; }), [j, ID]) > 0, "the file is there");
  await sync(A);
  check(await has1(A), "the cut lines were written back into the file");
  check(!(await A.evaluate(j => OUTSIDE_HOLD.has(j), j)), "the owner is not asked: nothing is missing any more");
  check((await notesOf(B)).length === nB0, "the ally is told nothing");

  // 1b. Only the current revision cut off, an older one left: cut off all the same.
  await A.evaluate(([j, id]) => withJ(j, () => { S.wc = S.wc.split("\n").map(l => { const e = parse(l); return e && e.id === id ? toLine({ ...e, text: "Glue the frame with hide glue" }) : l; }).join("\n"); }), [j, ID]);
  await sync(A); await sync(B); await sync(B);
  await A.evaluate(([j, id]) => withJAsync(j, async () => { const cur = await serverBackend.get(""), r = v4Read.get(j); const x = r.entries.get(id); return serverBackend.replace(cur.text.split("\n").map(l => l.trim()).filter(l => l && l !== x.line.trim() && !r.lines.some(L => L.entry && L.entry.id === id && L.entry.rev === x.entry.rev && L.stored.trim() === l)), cur.etag); }), [j, ID]);
  await sync(B); await sleep(500); await sync(B); await sync(A);
  check(await A.evaluate(([j, id]) => v4Read.get(j).entries.get(id).entry.text, [j, ID]) === "Glue the frame with hide glue", "an older revision left behind does not hide the cut: the current one is written back");
  check(!(await A.evaluate(j => OUTSIDE_HOLD.has(j), j)), "the owner is not asked: the ally's device restored it first");

  // 2. Cut off again; now the owner's device reads first (the ally's device is offline
  // meanwhile, else it would write the lines back before the owner decides): asked, Yes.
  await B.setOfflineMode(true); await B.evaluate(() => { try { LS.setItem("agenda.logOn", "1"); } catch {} });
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
  check(!(await has1(B)) && !(await has1(A)), "the ally's device takes the state over and writes nothing back");
  check((await notesOf(B)).length === nB0, "and is told nothing " + JSON.stringify((await notesOf(B)).slice(nB0)));

  // 3. A line added that is no signed line of the journal (on a server: random bytes of the
  // size of a line, which decrypt with no key); asked, Yes removes it and signs the state.
  await A.evaluate(j => withJAsync(j, async () => { const b = unb64((await serverBackend.get("")).text.split("\n")[0].trim()); crypto.getRandomValues(b); return netFetch(serverBackend.base() + "/append", { method: "POST", headers: { ...(await serverBackend.auth()), "Content-Type": "text/plain" }, body: b64(b) + "\n" }); }), j);
  await sync(A); await sleep(500);
  const ask2 = await A.evaluate(() => ({ open: $("dlgOutside").open, text: $("ouText").textContent }));
  check(ask2.open && /1 line was added without signature/.test(ask2.text), "an added line is asked about " + ask2.text);
  await A.evaluate(() => $("ouYes").click()); await sleep(1500); await sync(A);
  const raw = await A.evaluate(j => v4Read.get(j).raw.length + v4Read.get(j).foreign.length, j);
  check(raw === 0 && !(await A.evaluate(() => $("dlgOutside").open)), "Yes: the added line is gone, nothing asked again (" + raw + ")");
  await sync(B);
  check((await notesOf(B)).length === nB0, "the ally is told nothing of it");

  // 4. Cut off once more; No restores.
  const ID2 = await A.evaluate(j => withJ(j, () => { const id = snow(); S.wc += "\n" + toLine({ text: "Oil the top", note: "", tags: [{ dim: "facet", val: "work" }], id, rev: id }); return id; }), j);
  await sync(A); await sync(A);
  await A.evaluate(([j, id]) => withJAsync(j, async () => { const cur = await serverBackend.get(""), r = v4Read.get(j); const drop = new Set(r.lines.filter(L => L.entry && L.entry.id === id).map(L => L.stored.trim())); return serverBackend.replace(cur.text.split("\n").map(l => l.trim()).filter(l => l && !drop.has(l)), cur.etag); }), [j, ID2]);
  await sync(A); await sleep(500);
  check(await A.evaluate(() => $("dlgOutside").open), "asked again");
  await A.evaluate(() => $("ouNo").click()); await sleep(1500); await sync(A);
  check(await A.evaluate(([j, id]) => !!v4Read.get(j).entries.get(id), [j, ID2]), "No: the entry is restored");
  await A.close(); await B.close();
}
