// Chat (014, 6–11): a chat journal is created from the Chat tab; members join with its code as
// for any journal. Messages in order with sender and time, a day group, the group New, the dot
// on the tab for new messages, Delete and Delete immediately of one's own message, line breaks
// and a trailing word with # kept, and the text of the chat tab.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  await A.evaluate(() => $("tabChat").click()); await sleep(200);
  check(await A.evaluate(() => view === "chat" && !!$("chatCreate") && $("tabChat").getAttribute("aria-pressed") === "true"), "the Chat tab opens; without a chat it offers to create one");
  check(await A.evaluate(() => !!$("chatMyName")), "without a known name it asks for one's name in the chat");
  // Typing keeps the focus, also across renders and syncs.
  await A.focus("#chatNewName"); await A.keyboard.type("Fam", { delay: 120 }); await A.evaluate(() => { render(); sync(); }); await sleep(1200); await A.keyboard.type("ilie", { delay: 120 });
  const typed = await A.evaluate(() => ({ v: $("chatNewName").value, f: document.activeElement === $("chatNewName") }));
  check(typed.v === "Familie" && typed.f, "the name field keeps focus and text while typing " + JSON.stringify(typed));
  await A.evaluate(() => { $("chatNewName").value = "Familie"; $("chatMyName").value = "Markus"; $("chatCreate").click(); });
  for (let i = 0; i < 40 && !(await A.evaluate(() => chatJournals().length)); i++) await sleep(200);
  await settled(A);
  const j = await A.evaluate(() => curChat());
  check(!!j && await A.evaluate(j => journalKind(j) === "chat" && journalName(j) === "Familie", j), "a chat journal of kind chat with its name");
  check(await A.evaluate(j => [...v4Read.get(j).entries.values()].some(x => /^Message lifetime: 30 days/.test(x.entry.text)), j), "the lifetime line is written");
  check(await A.evaluate(j => !viewJournals().includes(j), j), "the chat is not among the journals of List and Month");
  // Lena is known to Markus from a shared agenda journal (version 4), joined there once with its code.
  const syncN = async (D, n = 3, jj = j) => { for (let i = 0; i < n; i++) { await D.evaluate(x => withJAsync(x, syncOne), jj); await sleep(250); await settled(D); } };
  const ag = await A.evaluate(async () => { const ph = newPhrase("en"); await joinJournal(ph, true, "Home", true); return extraJournals().find(x => x.role === "own" && journalKind(x.id) !== "chat").id; });
  await A.evaluate(async x => { await withJAsync(x, async () => { S.wc += "\nPlane the boards #facet-work"; }); await sync(); }, ag);
  for (let i = 0; i < 2; i++) { await A.evaluate(x => withJAsync(x, syncOne), ag); await settled(A); }
  const ag4 = (await A.evaluate(x => moveToV4(x), ag)).id; await settled(A);
  const C = await device(b, { phone: true });
  await newAccount(C, svc.url); await settled(C);
  await C.evaluate(c => joinV4(c, "Lena"), await A.evaluate(x => journalCode(x, "ally-c"), ag4)); await settled(C);
  await syncN(A, 2, ag4);
  await A.evaluate(x => admitV4(x, v4Read.get(x).joins[0].id), ag4); await settled(A);
  await syncN(C, 4, ag4);
  // Invite: the people known from other journals, then the permission in plain words; no code.
  await A.evaluate(() => { uiBusy = false; setView("chat"); $("chatInvite").click(); }); await sleep(200);
  const people = await A.evaluate(() => [...document.querySelectorAll("#pop button")].map(b => b.textContent.trim()).filter(t => t && t !== "×"));
  check(people.includes("Lena"), "Invite lists the people known from shared journals " + JSON.stringify(people));
  await A.evaluate(() => [...document.querySelectorAll("#pop button")].find(b => b.textContent.trim() === "Lena").click()); await sleep(200);
  const opts = await A.evaluate(() => [...document.querySelectorAll("#pop button")].map(b => b.textContent.trim()).filter(t => /^Can /.test(t)));
  check(opts.join("|") === "Can write|Can write, invite and remove people|Can only read", "then the three permissions " + JSON.stringify(opts));
  await A.evaluate(() => [...document.querySelectorAll("#pop button")].find(b => b.textContent.trim() === "Can write").click());
  for (let i = 0; i < 20 && !(await A.evaluate(j => Object.keys(withJ(j, () => JSON.parse(LS.getItem(K("invtok")) || "{}"))).length, j)); i++) await sleep(200);
  check(await A.evaluate(() => !document.querySelector("#pop:not(.hidden) .phrase") && !document.querySelector("#pop svg rect")), "no code and no QR code are shown");
  // Lena's device finds the invitation in the shared journal and accepts it.
  await syncN(C, 3, ag4);
  await C.evaluate(() => { uiBusy = false; setView("chat"); renderChat(); }); await sleep(200);
  const offer = await C.evaluate(() => (document.querySelector("#viewChat .creq") || {}).textContent || "");
  check(/Markus invites you to the chat Familie · Can write/.test(offer), "the invitation stands in Lena's chat tab " + JSON.stringify(offer));
  await C.evaluate(() => document.querySelector("#viewChat [data-iacc]").click());
  for (let i = 0; i < 20 && !(await C.evaluate(j => journals().includes(j), j)); i++) await sleep(250);
  await settled(C);
  // Markus's device admits the request with the token, without asking.
  for (let i = 0; i < 20 && !(await A.evaluate(j => [...v4Read.get(j).members.values()].some(m => m.name === "Lena"), j)); i++) { await sleep(300); await A.evaluate(j => withJAsync(j, syncOne), j); }
  check(await A.evaluate(j => [...v4Read.get(j).members.values()].some(m => m.name === "Lena" && m.attr === "contribute"), j), "the invited person is admitted automatically, with write permission");
  await settled(A);
  await syncN(C, 4);
  check(await C.evaluate(j => journalKind(j) === "chat", j), "the member holds the chat");
  // Messages.
  const send = async (D, t) => { await D.evaluate(t => { setView("chat"); $("chatIn").value = t; $("chatForm").requestSubmit(); }, t); await sleep(150); };
  await send(A, "Who picks Paul up today?");
  check(await A.evaluate(() => [...document.querySelectorAll("#viewChat .msg")].some(m => /Who picks Paul up today\?/.test(m.textContent) && /not synced|Markus/.test(m.textContent))), "a message shows at once");
  await syncN(A); await syncN(C);
  await C.evaluate(() => setView("agenda")); await sleep(100);
  await send(A, "Second line\nwith a break, see #3");
  await syncN(A); await syncN(C);
  const dot = await C.evaluate(() => { render(); return { tab: document.querySelector('#bnav [data-bv="chat"]').classList.contains("hasnew"), vis: getComputedStyle(document.querySelector('#bnav [data-bv="chat"] .cdot')).display }; });
  check(dot.tab && dot.vis !== "none", "the member sees the dot on Chat " + JSON.stringify(dot));
  await C.evaluate(() => { setView("chat"); window.focus(); }); await sleep(200);
  const cv = await C.evaluate(() => ({ heads: [...document.querySelectorAll("#viewChat h2")].map(h => h.textContent), msgs: [...document.querySelectorAll("#viewChat .msg")].map(m => ({ who: m.querySelector(".who").firstChild.textContent, tx: m.querySelector(".tx").textContent })) }));
  check(cv.heads.includes("New") && cv.msgs.length === 2 && cv.msgs.every(m => m.who === "Markus"), "the member sees both messages under New, with the sender " + JSON.stringify(cv));
  check(cv.msgs[1].tx === "Second line\nwith a break, see #3", "line breaks and a trailing #word are kept " + JSON.stringify(cv.msgs[1].tx));
  await C.evaluate(() => { document.hasFocus = () => true; render(); }); await sleep(100);
  check(await C.evaluate(() => !document.querySelector('#bnav [data-bv="chat"]').classList.contains("hasnew")), "the dot goes once the chat is open");
  await send(C, "I can at half past seven.");
  await syncN(C); await syncN(A);
  check(await A.evaluate(() => { setView("chat"); return [...document.querySelectorAll("#viewChat .msg .who")].some(w => w.firstChild.textContent === "Lena"); }), "the owner sees the member's message with the member's name");
  // A message written offline (its id lies before what the member has shown) still counts as new.
  await C.evaluate(() => setView("agenda")); await sleep(100);
  await A.evaluate(j => { const first = chatMessages(j)[0].id, id = (BigInt(first) + 1n).toString().padStart(19, "0"); withJ(j, () => { S.wc += "\nWritten offline earlier #type-message #id-" + id + " #rev-" + snow(); }); sync(); }, j);
  await syncN(A); await syncN(C);
  const off = await C.evaluate(() => { render(); return document.querySelector('#bnav [data-bv="chat"]').classList.contains("hasnew"); });
  check(off, "a message written offline earlier still shows the dot");
  await C.evaluate(() => setView("chat")); await sleep(150);
  check(await C.evaluate(() => { const m = [...document.querySelectorAll("#viewChat .msg")].find(x => /Written offline earlier/.test(x.textContent)); return !!m && /arrived late/.test(m.textContent); }), "it stands at its place, marked arrived late");
  await C.evaluate(() => { render(); }); await sleep(100);
  check(await C.evaluate(() => !document.querySelector('#bnav [data-bv="chat"]').classList.contains("hasnew")), "once shown, the dot goes");
  // Delete and Delete immediately of one's own message; others cannot.
  check(await A.evaluate(() => { const m = [...document.querySelectorAll("#viewChat .msg")].find(x => /half past seven/.test(x.textContent)); return m.classList.contains("mine"); }), "the owner may delete the member's message (decision 5)");
  check(await C.evaluate(() => { setView("chat"); const m = [...document.querySelectorAll("#viewChat .msg")].find(x => /Who picks/.test(x.textContent)); return !m.classList.contains("mine"); }), "the member cannot touch the owner's message");
  const del = async (D, re, forGood) => { await D.evaluate(([src, f]) => { const id = [...document.querySelectorAll("#viewChat .msg")].find(x => new RegExp(src).test(x.textContent)).dataset.mid; deleteChatMessage(curChat(), id, f); }, [re, forGood]); };
  await del(C, "half past seven", false);
  await del(A, "Who picks", true);
  // Both deletions travel through the outbox; sync until they are on the member's device.
  for (let i = 0; i < 6; i++) {
    await syncN(C); await syncN(A); await syncN(C);
    if (await C.evaluate(j => { const ms = chatMessages(j); return ms.some(m => m.deleted) && ms.some(m => m.removed); }, j)) break;
  }
  const after = await C.evaluate(j => ({ r: render(), view: [...document.querySelectorAll("#viewChat .msg .tx")].map(x => x.textContent), file: [...v4Read.get(j).entries.values()].map(x => x.entry.text) }), j);
  check(after.view.includes("deleted") && after.view.includes("removed") && !after.view.some(t => /half past seven|Who picks/.test(t)), "deleted and removed messages keep their place without text " + JSON.stringify(after));
  // The text of the chat tab is the text of the chat.
  await A.evaluate(() => { setView("chat"); $("tabText").click(); }); await sleep(150);
  check(await A.evaluate(j => view === "text" && textJ === j && $("tabChat").getAttribute("aria-pressed") === "true", j), "the text symbol opens the text of the chat; Chat stays chosen");
  await A.evaluate(() => $("tabText").click()); await sleep(100);
  check(await A.evaluate(() => view === "chat"), "and leads back to the chat");
  check(!A.errors.length && !C.errors.length, "no page errors " + A.errors.concat(C.errors).join(" | "));
  await A.close(); await C.close();
}
