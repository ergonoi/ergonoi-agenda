// Upgrade from version 2 to version 3 (architecture 8.11h): the owner upgrades a shared
// journal and the default journal under the same words. The owner's second device follows
// without new words, the ally keeps writing (now in the journal of version 3), the guest
// keeps reading, and what is still written in the old journal is carried over.
import { device, check, sleep, settled, choosePin, joinAccount, newAccount } from "./lib.mjs";

async function accountV2(p, url) {
  await p.goto(url); await sleep(800);
  const phrase = await p.evaluate(() => newPhrase("en"));
  p.evaluate(async ph => { await finishSetup(ph, { mode: "server", server: location.origin }, "Journal", await deriveKeysV(ph, KEY_V2)); }, phrase).catch(() => {});
  await choosePin(p);
  return phrase;
}
const syncs = async (p, n = 2) => { for (let i = 0; i < n; i++) { await p.evaluate(() => sync()); await settled(p); await sleep(400); } };
const texts = (p, j) => p.evaluate(j => withJ(j, () => [...currentOf(parseLines(S.snap + "\n" + S.wc)).values()].filter(e => !has(e, "done")).map(e => e.text)), j);
// The decrypted lines as stored on the server, before the client brings them to the present forms.
const stored = (p, j) => p.evaluate(j => withJAsync(j, async () => (await decryptFile((await backend().get("")).text)).plain), j);
const level = (p, j) => p.evaluate(j => withJ(j, () => S.keys ? "v" + S.keys.v + " " + S.keys.level : ""), j);

export default async function ({ svc, b }) {
  const url = svc.url;
  const A = await device(b, { width: 1400, height: 900 });
  const words = await accountV2(A, url);
  check(await level(A, "") === "v2 owner", "the owner's default journal is of version 2");
  await A.evaluate(() => { S.wc += "\nOwn entry #facet-work"; sync(); }); await settled(A);

  // A further journal of version 2, shared with an ally and a guest.
  const shared = await A.evaluate(async () => {
    const ph = newPhrase("en"), keys = await deriveKeysV(ph, KEY_V2), id = keys.acct.slice(0, 12);
    saveExtraJournals(extraJournals().concat([{ id, role: "own" }]));
    freshJournal(id, keys, ph); writeKeyLine(id, "own", ph);
    withJ(id, () => { S.wc = "Journal name: Shared #type-meta\nShared entry #facet-team"; });
    return { id, ally: await allyCodeOf(ph, "", KEY_V2), guest: guestCodeOf(keys) };
  });
  await syncs(A);
  check(shared.guest.startsWith("g1."), "the guest code of version 2 starts with g1.");

  // Version 2 keeps the former forms (#rank, #ref), whatever form the client uses.
  await A.evaluate(id => { withJ(id, () => { const e = parseLines(S.wc).find(e => e.text === "Shared entry"); S.wc += "\nImportant #facet-team #focus-high\nPreparation #facet-team #link-refer-" + e.id; }); sync(); }, shared.id);
  await syncs(A);
  const v2 = (await stored(A, shared.id)).join("\n");
  check(/Important #facet-team [^\n]*#rank-high/.test(v2) && /Preparation #facet-team [^\n]*#ref-\d{19}/.test(v2) && !/#focus-|#link-/.test(v2), "a journal of version 2 stores #rank and #ref");
  check(await A.evaluate(id => withJ(id, () => /#focus-high/.test(S.wc) && /#link-refer-/.test(S.wc) && !/#rank-|#ref-/.test(S.wc)), shared.id), "the client shows them in the present forms");

  // The owner's second device, set up with the words before the upgrade.
  const A2 = await device(b, { width: 1400, height: 900 });
  await joinAccount(A2, url, words);
  await syncs(A2);
  check(await level(A2, "") === "v2 owner" && await A2.evaluate(id => extraJournals().some(m => m.id === id), shared.id), "the second device holds both journals of version 2");

  // The ally and the guest, each with an account of their own.
  const B = await device(b, { width: 1400, height: 900 }), C = await device(b, { width: 1400, height: 900 });
  await newAccount(B, url); await newAccount(C, url);
  check(await level(B, "") === "v3 owner", "a new account is of version 3");
  check(!(await B.evaluate(a => joinJournal(a, false, "Shared"), shared.ally)), "the ally adds the journal of version 2 with its ally code");
  check(!(await C.evaluate(g => joinJournal(g, false, "Shared"), shared.guest)), "the guest adds it with its guest code");
  await syncs(B); await syncs(C);
  const bid = await B.evaluate(() => extraJournals()[0].id), cid = await C.evaluate(() => extraJournals()[0].id);
  check(await level(B, bid) === "v2 ally" && await level(C, cid) === "v2 guest", "ally and guest hold version 2: " + await level(B, bid) + ", " + await level(C, cid));

  // The owner upgrades every journal of version 2 here.
  const n0 = await A.evaluate(() => upgradable().length);
  check(n0 === 2, "two journals can be upgraded (" + n0 + ")");
  await A.evaluate(() => renderJournalList());
  const html = await A.evaluate(() => $("journalList").innerHTML);
  check(/Upgrade all 2/.test(html) && /version 2/.test(html), "the journal list offers the upgrade");
  await A.evaluate(async () => { const b = document.createElement("button"); await upgradeAll(b); });
  await syncs(A, 3);
  const nid = await A.evaluate(id => (extraJournals().find(m => m.id === id) || {}).upgraded, shared.id);
  check(await level(A, "") === "v3 owner", "the default journal is of version 3 now");
  check(!!nid && await level(A, nid) === "v3 owner", "the shared journal is of version 3 now (" + nid + ")");
  check(await A.evaluate(() => upgradable().length) === 0, "nothing left to upgrade");
  check((await texts(A, "")).includes("Own entry"), "the default journal kept its entries");
  check((await texts(A, nid)).includes("Shared entry"), "the shared journal kept its entries");
  check(await A.evaluate(id => keyLines().has(id), nid), "the key line of the new journal is in the new default journal");
  const v3 = (await stored(A, nid)).join("\n");
  check(/Important #facet-team [^\n]*#focus-high/.test(v3) && /Preparation #facet-team [^\n]*#link-refer-\d{19}/.test(v3), "the upgrade translates #rank and #ref into #focus and #link-refer");
  check(!/#rank-|#ref-/.test(v3), "no former form in the journal of version 3");
  check(/Journal version: 0\.9\.60/.test(v3), "the journal of version 3 asks for clients from 0.9.60");
  check(!/Journal version: 0\.9\.60/.test((await stored(A, shared.id)).join("\n")), "the journal of version 2 does not");
  // Every line carries a revision, meta lines and the pointers written past the working copy included.
  const noRev = [...await stored(A, nid), ...await stored(A, shared.id)].filter(l => !/ #rev-\d{19}$/.test(l));
  check(!noRev.length, "every stored line has #id and #rev " + noRev.join(" | "));
  const ptr = await A.evaluate(old => withJAsync(old, async () => { const k = await allyPointerKey(S.keys); const out = []; for (const l of (await backend().get("")).text.split("\n")) { const p = l.trim() && await decryptWith(k, l); if (p) out.push(p); } return out; }), shared.id);
  check(ptr.length === 1 && /^Journal upgraded for allies: .+ #type-meta #id-(\d{19}) #rev-\1$/.test(ptr[0]), "the pointer for allies has #id and #rev: " + ptr.join(" | "));

  // The second device follows without new words, and writes no version lines into the
  // journals it follows, since they have them already (architecture 3.7).
  const versionLines = async () => { let n = 0; for (const j of ["", nid]) n += (await stored(A, j)).filter(l => /^Journal version:/.test(l)).length; return n; };
  const vBefore = await versionLines();
  await syncs(A2, 4);
  const vAfter = await versionLines();
  check(vAfter === vBefore, "the following device writes no version lines into the journals it follows: " + vBefore + " before, " + vAfter + " after");
  check(await level(A2, "") === "v3 owner", "the second device follows the default journal: " + await level(A2, ""));
  check(await A2.evaluate(id => extraJournals().some(m => m.id === id && m.upgraded === undefined), nid) && await level(A2, nid) === "v3 owner", "the second device holds the new shared journal as owner");

  // The ally keeps writing, now in version 3; the guest keeps reading. Neither follows the
  // pointer before confirming it (pointers are not signed, architecture 8.11h).
  await syncs(B, 2);
  check(await B.evaluate(old => (extraJournals().find(m => m.id === old) || {}).upgraded === undefined && /says it was upgraded/.test(document.getElementById("notices").textContent), bid), "the ally is asked and does not follow by itself");
  await B.evaluate(() => document.querySelector('[data-ptr="follow"]').click());
  await C.evaluate(() => sync()); await settled(C); await sleep(300);
  await C.evaluate(() => document.querySelector('[data-ptr="follow"]').click());
  await syncs(B, 3);
  const bn = await B.evaluate(old => (extraJournals().find(m => m.id === old) || {}).upgraded, bid);
  check(bn === nid && await level(B, nid) === "v3 ally", "the ally holds the new journal as ally: " + await level(B, nid));
  await B.evaluate(id => { withJ(id, () => { S.wc += "\nFrom the ally #facet-team"; }); sync(); }, nid); await settled(B);
  await syncs(C, 3);
  check(await level(C, nid) === "v3 guest", "the guest reads the new journal: " + await level(C, nid));
  await syncs(A, 2);
  check((await texts(A, nid)).includes("From the ally"), "the owner reads what the ally wrote");

  // A line still written in the old journal is carried over.
  await A.evaluate(old => withJAsync(old, async () => { await backend().append([await encryptLine("Late entry #facet-team #rank-low #id-0390000000000000001 #rev-0390000000000000001")]); }), shared.id);
  await syncs(A, 3);
  check((await texts(A, nid)).includes("Late entry"), "a line written in the old journal reaches the new one");
  check((await stored(A, nid)).some(l => /^Late entry #facet-team #focus-low /.test(l)), "and is translated on the way");

  // Architecture 8.11h: the pointer for allies is expected, no notice on the owner's devices.
  await syncs(A2, 2);
  for (const [p, n] of [[A, "first"], [A2, "second"]]) check(!(await p.evaluate(() => S.notices.some(m => /cannot be decrypted/.test(m)))), "no notice about lines that cannot be decrypted on the " + n + " device");
  // A line that really cannot be decrypted gives the notice once, not at every fetch.
  await A.evaluate(async () => { const k = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt"]); await backend().append([await encryptWith(k, "Foreign line #type-meta")]); });
  await syncs(A, 3);
  const nb = await A.evaluate(() => S.notices.filter(m => /cannot be decrypted/.test(m)).map(noticeText));
  check(nb.length === 1 && /^\u00011 stored line/.test(nb[0].replace(/^\u0001broken:\u0001/, "\u0001")), "a foreign line gives one notice: " + JSON.stringify(nb));
  await A.evaluate(() => { S.notices = []; S.etag = ""; });
  await syncs(A, 2);
  check(!(await A.evaluate(() => S.notices.some(m => /cannot be decrypted/.test(m)))), "fetching the same file again gives it no more");

  // Former forms typed into a journal of version 3: written in the present form; with both, #focus holds.
  await A.evaluate(id => { withJ(id, () => { S.wc += "\nTyped former #facet-team #rank-high\nBoth forms #facet-team #rank-high #focus-low"; }); sync(); }, nid);
  await syncs(A, 2);
  const typed = (await stored(A, nid)).join("\n");
  check(/Typed former #facet-team [^\n]*#focus-high/.test(typed) && /Both forms #facet-team [^\n]*#focus-low/.test(typed) && !/#rank-/.test(typed), "typed #rank is stored as #focus; with both forms #focus holds");

  // A journal of version 3 that holds former forms (upgraded by 0.9.55 to 0.9.59) is rewritten by its owner.
  await A.evaluate(id => withJAsync(id, async () => { await backend().append([await encryptWith(await key(), "Upgraded too early #facet-team #rank-low #ref-0390000000000000001 #id-0390000000000000002 #rev-0390000000000000002")]); }), nid);
  await syncs(A, 3);
  const net = (await stored(A, nid)).join("\n");
  check(/Upgraded too early #facet-team #focus-low #link-refer-0390000000000000001/.test(net) && !/#rank-|#ref-/.test(net), "former forms in a journal of version 3 are rewritten");

  // The owner deletes the former journal of version 2 on the server: the other device of
  // the owner lets it go at its next sync, silently (bug of 2026-12-13: it said "The journal
  // ???? was deleted by its owner").
  await A.evaluate(id => deleteOnServer(id), shared.id);
  await A2.evaluate(() => sync()); await sleep(800); await settled(A2);
  const after = await A2.evaluate(id => ({ held: extraJournals().some(m => m.id === id), notices: S.notices.filter(n => /was deleted by its owner/.test(n)) }), shared.id);
  check(!after.held && !after.notices.length, "the deleted former journal goes from the second device without a notice: " + JSON.stringify(after));

  for (const p of [A, A2, B, C]) check(!p.errors.length, "no page errors " + p.errors.join(" | "));
}
