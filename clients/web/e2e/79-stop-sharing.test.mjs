// Stop sharing (8.11b) for journals of version 3 and 4: the content goes on under new words in
// a new journal of the same version and kind; members, keys and invitations stay behind, a chat
// starts without messages; the old journal stays on the server as the former journal until its
// owner deletes it, and nothing written there reaches the new one. Another device of the account
// follows. The journal list names the kind of every journal.
import { device, newAccount, joinAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const syncN = async (D, j, n = 3) => { for (let i = 0; i < n; i++) { await D.evaluate(x => withJAsync(x, syncOne), j); await sleep(250); await settled(D); } };

  // Version 3.
  const v3 = await A.evaluate(async () => { const before = new Set(extraJournals().map(x => x.id)); const ph = newPhrase("en"); await joinJournal(ph, true, "Shop", true); return extraJournals().find(x => !before.has(x.id)).id; });
  await A.evaluate(async x => { await withJAsync(x, async () => { S.wc += "\nSharpen the plane #facet-work"; }); await sync(); }, v3);
  await syncN(A, v3, 2);
  const n3 = await A.evaluate(x => stopSharing(x), v3); await settled(A);
  const s3 = await A.evaluate(([o, n]) => ({ meta: extraJournals().find(x => x.id === o), gone: withJ(o, () => S.gone), has: withJ(n, () => S.wc.includes("Sharpen the plane")), from: upgradedFrom(n), line: withJ("", () => S.wc.includes("Journal replaced: " + o + " " + n)), listed: journals().includes(o) }), [v3, n3]);
  check(s3.meta && s3.meta.stopped && s3.meta.upgraded === n3 && !s3.listed, "version 3: the old journal is the former journal of the new one " + JSON.stringify(s3.meta));
  check(!s3.gone && s3.from === v3 && s3.has && s3.line, "version 3: the old journal stays on the server, the content is in the new one, the account notes the replacement");

  // Version 4 with an ally.
  const ag = await A.evaluate(async () => { const before = new Set(extraJournals().map(x => x.id)); const ph = newPhrase("en"); await joinJournal(ph, true, "Home", true); return extraJournals().find(x => !before.has(x.id)).id; });
  await A.evaluate(async x => { await withJAsync(x, async () => { S.wc += "\nPlane the boards #facet-work"; }); await sync(); }, ag);
  await syncN(A, ag, 2);
  const ag4 = (await A.evaluate(x => moveToV4(x, "Markus"), ag)).id; await settled(A);
  const C = await device(b, { phone: true });
  await newAccount(C, svc.url); await settled(C);
  await C.evaluate(c => joinV4(c, "Lena"), await A.evaluate(x => journalCode(x, "ally"), ag4)); await settled(C);
  await syncN(A, ag4, 2);
  await A.evaluate(x => admitV4(x, v4Read.get(x).joins[0].id), ag4); await settled(A);
  await syncN(C, ag4, 4);
  await C.evaluate(async x => { await withJAsync(x, async () => { S.wc += "\nGlue the frame #facet-work"; }); await sync(); }, ag4);
  await syncN(C, ag4, 2); await syncN(A, ag4, 3);
  check(await A.evaluate(x => withJ(x, () => S.snap.includes("Glue the frame")), ag4), "the ally's entry reached the owner");
  const n4 = await A.evaluate(x => stopSharing(x), ag4); await settled(A); await syncN(A, n4, 2);
  const s4 = await A.evaluate(([o, n]) => {
    const r = v4Read.get(n), texts = [...r.entries.values()].filter(x => !x.removed).map(x => x.entry.text);
    return { v: withJ(n, () => S.keys.v), kind: journalKind(n), members: r.members.size, owner: r.owner.name, texts, jidNew: withJ(n, () => S.keys.jid) !== withJ(o, () => S.keys.jid), gone: withJ(o, () => S.gone), meta: extraJournals().find(x => x.id === o) };
  }, [ag4, n4]);
  check(s4.v === 4 && s4.kind === "agenda" && s4.jidNew, "version 4: the new journal is of version 4 and kind agenda, with its own journal id");
  check(s4.members === 0 && s4.owner === "Markus", "no member is taken over; the owner keeps the name " + JSON.stringify([s4.members, s4.owner]));
  check(s4.texts.some(t => t.startsWith("Plane the boards")) && s4.texts.some(t => t.startsWith("Glue the frame")), "the content, the ally's entries included, is taken over " + JSON.stringify(s4.texts));
  check(!s4.texts.some(t => /^(Owner|Member|Place|Key|Join|Invitation):/.test(t) && !t.includes(" ")) && s4.texts.filter(t => /^Owner:/.test(t)).length === 1, "only the new owner line, no member or key lines of the old journal");
  check(!s4.gone && s4.meta.stopped, "version 4: the old journal stays on the server as the former journal");
  // The ally writes into the old journal: nothing of it reaches the new one.
  await C.evaluate(async x => { await withJAsync(x, async () => { S.wc += "\nWritten after the firewall #facet-work"; }); await sync(); }, ag4);
  await syncN(C, ag4, 2);
  await A.evaluate(() => sync()); await settled(A); await A.evaluate(() => sync()); await settled(A);
  check(await A.evaluate(([o, n]) => withJ(o, () => S.snap.includes("Written after the firewall")) && !withJ(n, () => (S.snap + S.wc).includes("Written after the firewall")), [ag4, n4]), "what is written in the old journal does not reach the new one");
  check(await C.evaluate(x => !withJ(x, () => S.gone), ag4), "the ally still has the old journal");

  // A chat starts anew without messages.
  const ch = await A.evaluate(() => createChatV4("Workshop", "Markus")); await settled(A);
  await A.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nHello #type-message"; }); await sync(); }, ch);
  await syncN(A, ch, 2);
  const nch = await A.evaluate(x => stopSharing(x), ch); await settled(A); await syncN(A, nch, 2);
  const sc = await A.evaluate(n => { const r = v4Read.get(n), t = [...r.entries.values()].filter(x => !x.removed).map(x => x.entry.text); return { kind: journalKind(n), name: journalName(n), msgs: chatMessages(n).length, life: t.some(x => /^Message lifetime: 30 days/.test(x)) }; }, nch);
  check(sc.kind === "chat" && sc.name === "Workshop" && sc.life && sc.msgs === 0, "a chat goes on as a chat with its name and lifetime, without messages " + JSON.stringify(sc));
  check(await A.evaluate(o => chatMessages(o).length === 1, ch), "the messages stay in the old chat");

  // The journal list names the kind of every journal.
  await A.evaluate(() => renderJournalList());
  const list = await A.evaluate(() => $("journalList").textContent);
  check(/agenda · version 3/.test(list) && /agenda · version 4/.test(list) && /chat · version 4/.test(list) && !/kind /.test(list), "the list names agenda and chat for every journal");

  // Another device of the account follows.
  const B = await device(b, { width: 1280, height: 900 });
  await joinAccount(B, svc.url, await A.evaluate(() => withJ("", () => S.phrase)));
  for (let i = 0; i < 4; i++) { await B.evaluate(() => sync()); await settled(B); }
  const sb = await B.evaluate(ids => ids.map(([o, n]) => { const m = extraJournals().find(x => x.id === o); return { o: !m || m.upgraded === n, n: journals().includes(n) }; }), [[v3, n3], [ag4, n4], [ch, nch]]);
  check(sb.every(x => x.o && x.n), "another device holds the new journals and hides the old ones " + JSON.stringify(sb));

  // The owner deletes the old journal in the dialog of the new one.
  await A.evaluate(n => openJournal(n), n4); await sleep(300);
  const dlg = await A.evaluate(() => ({ row: !$("jV1Row").classList.contains("hidden"), label: $("jV1Row").querySelector("label").textContent, back: $("jV4Back").classList.contains("hidden"), del: !$("jV1Delete").classList.contains("hidden") }));
  check(dlg.row && /stopped sharing/.test(dlg.label) && dlg.back && dlg.del, "the dialog of the new journal shows the old one with Delete, without Back " + JSON.stringify(dlg));
  await A.evaluate(() => { $("jV1Delete").click(); $("jV1Delete").click(); }); await sleep(1500);
  check(await A.evaluate(o => !extraJournals().some(x => x.id === o), ag4), "Delete removes the old journal");
  for (let i = 0; i < 3; i++) { await C.evaluate(x => withJAsync(x, syncOne), ag4).catch(() => {}); await sleep(300); }
  check(await C.evaluate(x => withJ(x, () => S.gone) || !extraJournals().some(m => m.id === x), ag4), "the ally sees the old journal deleted");
  await A.close(); await B.close(); await C.close();
}
