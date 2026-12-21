// Forged upgrade pointers (architecture 8.11h): an ally of a journal of version 2 appends
// pointers to a journal of its own. The owner's devices check pointers against their words
// and do not follow; the guest is asked; with two targets nobody follows.
import { device, check, sleep, settled, choosePin, newAccount } from "./lib.mjs";

async function accountV2(p, url) {
  await p.goto(url); await sleep(800);
  const phrase = await p.evaluate(() => newPhrase("en"));
  p.evaluate(async ph => { await finishSetup(ph, { mode: "server", server: location.origin }, "Journal", await deriveKeysV(ph, KEY_V2)); }, phrase).catch(() => {});
  await choosePin(p);
  return phrase;
}
const syncs = async (p, n = 2) => { for (let i = 0; i < n; i++) { await p.evaluate(() => sync()); await settled(p); await sleep(400); } };
const followed = (p, j) => p.evaluate(j => (extraJournals().find(m => m.id === j) || {}).upgraded !== undefined, j);
const notices = p => p.evaluate(() => document.getElementById("notices").textContent);

export default async function ({ svc, b }) {
  const url = svc.url;
  const A = await device(b, { width: 1400, height: 900 });
  await accountV2(A, url);
  const shared = await A.evaluate(async () => {
    const ph = newPhrase("en"), keys = await deriveKeysV(ph, KEY_V2), id = keys.acct.slice(0, 12);
    saveExtraJournals(extraJournals().concat([{ id, role: "own" }]));
    freshJournal(id, keys, ph); writeKeyLine(id, "own", ph);
    withJ(id, () => { S.wc = "Journal name: Shared #type-meta\nShared entry #facet-team"; });
    return { id, ally: await allyCodeOf(ph, "", KEY_V2), guest: guestCodeOf(keys) };
  });
  await syncs(A);

  const B = await device(b, { width: 1400, height: 900 }), C = await device(b, { width: 1400, height: 900 });
  await newAccount(B, url); await newAccount(C, url);
  await B.evaluate(a => joinJournal(a, false, "Shared"), shared.ally);
  await C.evaluate(g => joinJournal(g, false, "Shared"), shared.guest);
  await syncs(B); await syncs(C);
  const bid = await B.evaluate(() => extraJournals()[0].id), cid = await C.evaluate(() => extraJournals()[0].id);

  // The ally forges both pointers to a journal of its own.
  const forge = async () => B.evaluate(async old => {
    const { id: nid, keys: nk, phrase } = await newOwnJournal();
    const g = guestCodeOf(nk), a = await allyCodeOf(phrase, "", KEY_V3);
    await withJAsync(old, async () => {
      const k = await key(), pk = await allyPointerKey(S.keys);
      await backend().append([await encryptWith(k, "Journal upgraded: " + g + " #type-meta" + idRev()), await encryptWith(pk, "Journal upgraded for allies: " + a + " #type-meta" + idRev())]);
    });
    return nid;
  }, bid);
  await forge();

  await syncs(A, 3);
  check(!(await followed(A, shared.id)), "the owner does not follow a pointer its words do not give");
  check(/Someone wrote an upgrade pointer to another journal/.test(await notices(A)), "the owner is told about the foreign pointer");

  await syncs(C, 3);
  check(!(await followed(C, cid)), "the guest does not follow by itself");
  check(/says it was upgraded/.test(await notices(C)), "the guest is asked");
  await C.evaluate(() => document.querySelector('[data-ptr="ignore"]').click());
  await syncs(C, 2);
  check(!(await followed(C, cid)) && !/says it was upgraded/.test(await notices(C)), "Ignore drops the question for this pointer");

  // A second forged pointer to another target: nobody follows, the guest is told.
  await forge();
  await syncs(C, 3);
  check(!(await followed(C, cid)) && /several upgrade pointers/.test(await notices(C)), "with two targets nobody follows: " + (await notices(C)).slice(0, 120));

  check(!A.errors.length && !B.errors.length && !C.errors.length, "no page errors " + A.errors.concat(B.errors, C.errors).join(" | "));
}
