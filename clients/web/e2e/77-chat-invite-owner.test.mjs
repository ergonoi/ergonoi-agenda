// Chat invitation by an ally with contribute: through the journal of another person, where the
// inviter is ally with contribute, it can invite that journal's owner, and nobody else of it.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const L = await device(b, { width: 1280, height: 900 }), M = await device(b, { phone: true }), P = await device(b, { width: 1280, height: 900 });
  for (const D of [L, M, P]) { await newAccount(D, svc.url); await settled(D); }
  const syncJ = async (D, j, n = 3) => { for (let i = 0; i < n; i++) { await D.evaluate(x => withJAsync(x, syncOne), j); await sleep(250); await settled(D); } };
  // Lena owns a journal of version 4; Markus and Paul take part with contribute.
  const ag = await L.evaluate(async () => { const ph = newPhrase("en"); await joinJournal(ph, true, "Lena's", true); return extraJournals().find(x => x.role === "own").id; });
  await L.evaluate(async x => { await withJAsync(x, async () => { S.wc += "\\nPlane the boards #facet-work"; }); await sync(); }, ag);
  for (let i = 0; i < 2; i++) { await L.evaluate(x => withJAsync(x, syncOne), ag); await settled(L); }
  const ag4 = (await L.evaluate(x => moveToV4(x), ag)).id; await settled(L);
  await L.evaluate(() => { Persons.me && Persons.me(); });
  for (const [D, name] of [[M, "Markus"], [P, "Paul"]]) {
    await D.evaluate(([c, n]) => joinV4(c, n), [await L.evaluate(x => journalCode(x, "ally-c"), ag4), name]); await settled(D);
    await syncJ(L, ag4, 2);
    const id = await L.evaluate(([x, n]) => v4Read.get(x).joins.find(q => q.name === n).id, [ag4, name]);
    await L.evaluate(([x, id]) => admitV4(x, id), [ag4, id]); await settled(L);
    await syncJ(D, ag4, 4);
  }
  // Markus creates a chat and invites: only Lena, the owner, is offered.
  await M.evaluate(() => { setView("chat"); $("chatNewName").value = "Werkbank"; if ($("chatMyName")) $("chatMyName").value = "Markus"; $("chatCreate").click(); });
  for (let i = 0; i < 40 && !(await M.evaluate(() => chatJournals().length)); i++) await sleep(200);
  await settled(M);
  const chat = await M.evaluate(() => curChat());
  await M.evaluate(() => { uiBusy = false; setView("chat"); $("chatInvite").click(); }); await sleep(200);
  const people = await M.evaluate(() => [...document.querySelectorAll("#pop button.opt")].map(b => b.textContent.trim()));
  check(people.join("|") === await L.evaluate(x => v4Read.get(x).owner.name, ag4), "an ally with contribute is offered only the owner " + JSON.stringify(people));
  await M.evaluate(() => document.querySelector("#pop button.opt").click()); await sleep(200);
  await M.evaluate(() => [...document.querySelectorAll("#pop button.opt")].find(b => b.textContent.trim() === "Can write").click());
  for (let i = 0; i < 20 && !(await M.evaluate(j => Object.keys(withJ(j, () => JSON.parse(LS.getItem(K("invtok")) || "{}"))).length, chat)); i++) await sleep(200);
  await syncJ(L, ag4, 3); await syncJ(P, ag4, 2);
  await L.evaluate(() => { uiBusy = false; setView("chat"); renderChat(); }); await sleep(200);
  check(await L.evaluate(() => /invites you to the chat Werkbank/.test((document.querySelector("#viewChat .creq") || {}).textContent || "")), "the owner receives the invitation");
  check(await P.evaluate(() => chatInvitations().length === 0), "the other member sees no invitation");
  await L.evaluate(() => document.querySelector("#viewChat [data-iacc]").click());
  for (let i = 0; i < 20 && !(await L.evaluate(j => journals().includes(j), chat)); i++) await sleep(250);
  for (let i = 0; i < 20 && !(await M.evaluate(j => v4Read.get(j).members.size > 0, chat)); i++) { await sleep(300); await M.evaluate(j => withJAsync(j, syncOne), chat); }
  check(await M.evaluate(j => v4Read.get(j).members.size === 1, chat), "the owner of the other journal is admitted to the chat");
  check(!L.errors.length && !M.errors.length && !P.errors.length, "no page errors " + L.errors.concat(M.errors, P.errors).join(" | "));
  for (const D of [L, M, P]) await D.close();
}
