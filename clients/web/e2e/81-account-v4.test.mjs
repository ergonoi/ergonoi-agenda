// The account in version 4 (plan 017, stage 2): after the default journal moved to version 4, the
// owner's devices copy the account's private lines into that journal, sealed to the owner; its
// words sign in from then on and open the account; changes follow; Back returns to the former
// words.
import { device, newAccount, joinAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const syncA = async (n = 3) => { for (let i = 0; i < n; i++) { await A.evaluate(() => sync()); await sleep(250); await settled(A); } };
  const shop = await A.evaluate(async () => { const before = new Set(extraJournals().map(x => x.id)); await joinJournal(newPhrase("en"), true, "Shop", true); return extraJournals().find(x => !before.has(x.id)).id; });
  await A.evaluate(async () => { withJ("", () => { S.wc += "\nPlane the boards #facet-work\nView: Long | " + "on work@ ".repeat(300).trim() + " #type-meta"; }); await sync(); });
  await syncA(2);
  const oldWords = await A.evaluate(() => withJ("", () => S.phrase));
  const t = (await A.evaluate(() => moveToV4("", "Markus"))).id; await settled(A);
  await syncA(5);
  const s1 = await A.evaluate(async t => {
    const have = await sealedAccountLines(t), texts = [...have.values()].map(v => (parse(v.text) || { text: "" }).text);
    return { moved: accountMovedTo(), n: have.size, texts, words: accountPhrase() === withJ("", () => S.phrase), member: [...v4Read.get(t).entries.values()].filter(x => /^Sealed:/.test(x.entry.text)).length };
  }, t);
  check(s1.moved === t, "the account marks the step " + s1.moved);
  check(s1.texts.some(x => x.startsWith("Account: ")) && s1.texts.some(x => x.startsWith("Journal key: " + shop)), "the former words and the key lines are in the journal of version 4, sealed " + JSON.stringify(s1.texts.map(x => x.slice(0, 30))));
  const longLen = await A.evaluate(() => withJ("", () => (parseLines(S.snap).find(e => /^View: Long/.test(e.text)) || { text: "" }).text.length));
  check(longLen > 2600, "a private line longer than one sealed line is in the account (" + longLen + " characters)");
  check(await A.evaluate(async t => [...(await sealedAccountLines(t)).values()].some(v => /^View: Long/.test(v.text) && v.outers.length > 1 && (parse(v.text).text.length > 2600)), t), "it is in the journal of version 4 whole, in pieces");
  check(await A.evaluate(async t => { const have = await sealedAccountLines(t); return withJ("", () => [...currentOf(parseLines(S.snap)).values()].filter(e => !has(e, "done") && (PRIVATE_RE.test(e.text) || /^View:/.test(e.text))).every(e => have.has(e.id) && have.get(e.id).rev === e.rev)); }, t), "every private line of the account is in the journal of version 4");
  check(s1.words, "Settings go on showing the account's own words; nothing of version 3 is retired");
  check(!s1.texts.some(x => x.includes(oldWords)) || s1.texts.some(x => x === "Account: " + oldWords), "the former words appear only in the Account line");

  // The words of a journal of version 4 that holds no account start nothing.
  const shop4 = (await A.evaluate(x => moveToV4(x, "Markus"), shop)); await settled(A);
  const shopWords = await A.evaluate(x => withJ(x, () => S.phrase), shop4.id);
  const C = await device(b, { phone: true });
  await C.goto(svc.url);
  await C.waitForFunction(() => document.getElementById("dlgSetup")?.open, { timeout: 10000 });
  await C.evaluate(u => { document.getElementById("setupServer").value = u; }, svc.url.replace(/\/$/, ""));
  await C.click("#btnExistingAccount"); await C.type("#phraseInput", shopWords); await C.click("#setupOk");
  await C.waitForFunction(() => /holds no account/.test(document.getElementById("setupMsg").textContent), { timeout: 20000 });
  check(await C.evaluate(() => document.getElementById("dlgSetup").open && !localStorage.getItem("agenda.cfg")), "the words of a journal of version 4 without an account start no account: " + await C.evaluate(() => document.getElementById("setupMsg").textContent));
  await C.close();

  // A device set up with the new words opens the account.
  const newWords = await A.evaluate(t => withJ(t, () => S.phrase), t);
  const B = await device(b, { phone: true });
  await joinAccount(B, svc.url, newWords);
  for (let i = 0; i < 6; i++) { await B.evaluate(() => sync()).catch(() => {}); await sleep(400); await settled(B); }
  const sb = await B.evaluate(([shop, t]) => ({ phrase: withJ("", () => S.phrase), has: extraJournals().some(x => x.id === shop), t: defaultMoved(), shown: accountPhrase() }), [shop, t]);
  check(sb.phrase === oldWords && sb.has, "the new words open the account, with its journals " + JSON.stringify({ has: sb.has }));
  check(await B.evaluate(() => withJ("", () => parseLines(S.snap).some(e => /^View: Long/.test(e.text)))), "the long line is in the account on the other device");
  check(sb.t === t && sb.shown === oldWords, "the other device holds the journal of version 4; the account keeps its words " + JSON.stringify({ t: sb.t }));

  // An empty journal of version 3 left under the new words (a setup that took them for words of
  // version 3): at setup the account those words open counts.
  const D = await device(b, { phone: true });
  await D.goto(svc.url);
  await D.waitForFunction(() => document.getElementById("dlgSetup")?.open, { timeout: 10000 });
  D.evaluate(async ([w, u]) => { await finishSetup(w, { mode: "server", server: u }, "Markus", await deriveKeysV(w, KEY_V3)); }, [newWords, svc.url.replace(/\/$/, "")]).catch(() => {});
  await D.waitForFunction(() => typeof S !== "undefined" && S.keys && S.etag, { timeout: 20000 }).catch(() => {});
  await D.evaluate(() => sync()).catch(() => {}); await sleep(1000);
  const dk = await D.evaluate(async ([w, u]) => { const p = await peekJournal(u, w); return p && { exists: p.exists, entries: p.entries }; }, [newWords, svc.url.replace(/\/$/, "")]).catch(e => String(e));
  check(dk && dk.exists && dk.entries === 0, "an empty journal of version 3 stands under the new words " + JSON.stringify(dk));
  await D.close();
  const E = await device(b, { phone: true });
  await E.goto(svc.url);
  await E.waitForFunction(() => document.getElementById("dlgSetup")?.open, { timeout: 10000 });
  await E.evaluate(u => { document.getElementById("setupServer").value = u; }, svc.url.replace(/\/$/, ""));
  await E.click("#btnExistingAccount"); await E.type("#phraseInput", newWords); await E.click("#setupOk");
  await E.waitForFunction(() => !document.getElementById("setupExists").classList.contains("hidden") || /Looking/.test(document.getElementById("setupMsg").textContent) === false && localStorage.getItem("agenda.cfg"), { timeout: 30000 });
  const se = await E.evaluate(w => ({ exists: !document.getElementById("setupExists").classList.contains("hidden"), text: document.getElementById("setupExistsText").textContent, cfg: !!localStorage.getItem("agenda.cfg"), former: setupOther === w }), oldWords);
  check(se.exists && se.former && !se.cfg, "the words open the account, not the empty journal of version 3 under them " + JSON.stringify(se));
  await E.close();

  // A change of a private line follows.
  await A.evaluate(shop => { setJournalAlias(shop, "Laden"); }, shop);
  await syncA(4);
  check(await A.evaluate(async t => [...(await sealedAccountLines(t)).values()].some(v => /Laden/.test(v.text)), t), "a changed private line is copied anew");

  // Back: the former words sign in again.
  await A.evaluate(t => openJournal(t), t); await sleep(300);
  await A.evaluate(() => { $("jV4Back").click(); $("jV4Back").click(); }); await sleep(600); await syncA(2);
  check(await A.evaluate(() => !accountMovedTo() && accountPhrase() === withJ("", () => S.phrase)), "Back closes the step; the former words are the account's words again");
  check(!A.errors.length && !B.errors.length, "no page errors " + A.errors.concat(B.errors).join(" | "));
  await A.close(); await B.close();
}
