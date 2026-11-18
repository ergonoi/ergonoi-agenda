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

  // The second device follows without new words.
  await syncs(A2, 4);
  check(await level(A2, "") === "v3 owner", "the second device follows the default journal: " + await level(A2, ""));
  check(await A2.evaluate(id => extraJournals().some(m => m.id === id && m.upgraded === undefined), nid) && await level(A2, nid) === "v3 owner", "the second device holds the new shared journal as owner");

  // The ally keeps writing, now in version 3; the guest keeps reading.
  await syncs(B, 3);
  const bn = await B.evaluate(old => (extraJournals().find(m => m.id === old) || {}).upgraded, bid);
  check(bn === nid && await level(B, nid) === "v3 ally", "the ally holds the new journal as ally: " + await level(B, nid));
  await B.evaluate(id => { withJ(id, () => { S.wc += "\nFrom the ally #facet-team"; }); sync(); }, nid); await settled(B);
  await syncs(C, 3);
  check(await level(C, nid) === "v3 guest", "the guest reads the new journal: " + await level(C, nid));
  await syncs(A, 2);
  check((await texts(A, nid)).includes("From the ally"), "the owner reads what the ally wrote");

  // A line still written in the old journal is carried over.
  await A.evaluate(old => withJAsync(old, async () => { await backend().append([await encryptLine("Late entry #facet-team #id-0390000000000000001 #rev-0390000000000000001")]); }), shared.id);
  await syncs(A, 3);
  check((await texts(A, nid)).includes("Late entry"), "a line written in the old journal reaches the new one");

  for (const p of [A, A2, B, C]) check(!p.errors.length, "no page errors " + p.errors.join(" | "));
}
