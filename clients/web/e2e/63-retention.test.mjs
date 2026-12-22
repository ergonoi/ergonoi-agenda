// Retention by valid rev (plan 010, rule 7): an entry closed by a device whose clock runs
// behind carries a #done date too far back; compaction keeps it by the order of changes and
// tells the compacting owner, once.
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
  await syncA();
  const ID = "0390000000000000001";
  // Closed today, by a device that believes it is four months earlier.
  await A.evaluate(([j, id]) => withJAsync(j, async () => { const e = parseLines(S.wc).find(e => e.id === id); S.wc += "\n" + toLine({ ...e, tags: e.tags.filter(t => t.dim !== "done").concat([{ dim: "done", val: addDays(today(), -120) }]), rev: snow() }); }), [j, ID]);
  await syncA();
  const done = await A.evaluate(([j, id]) => get(v4Read.get(j).entries.get(id).entry, "done"), [j, ID]);
  check(done < await A.evaluate(() => addDays(today(), -90)), "the entry carries a #done date older than the retention period (" + done + ")");
  const did = await A.evaluate(j => withJAsync(j, () => compactV4Now(true)), j);
  await syncA();
  const still = await A.evaluate(([j, id]) => !!v4Read.get(j).entries.get(id), [j, ID]);
  check(still, "compaction keeps it: it was closed today by the order of changes" + " (compacted: " + did + ")");
  const n = await A.evaluate(j => withJ(j, () => S.notices.map(noticeText).filter(m => /says it was closed on .* but was closed on .* clock of the device that closed it was behind\. It is kept/.test(m)).length), j);
  check(n === 1, "the owner is told (" + n + ")");
  await A.evaluate(j => withJAsync(j, async () => { S.lastCompact = ""; await compactV4Now(true); }), j);
  const n2 = await A.evaluate(j => withJ(j, () => S.notices.map(noticeText).filter(m => /says it was closed on/.test(m)).length), j);
  check(n2 === 1, "and only once (" + n2 + ")");
  await A.close(); await B.close();
}
