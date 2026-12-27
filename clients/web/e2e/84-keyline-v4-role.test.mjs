// A key line of a journal of version 4 that carries the role "own" (not "own4") still lets
// another device of the account take the journal over; views and the repair of tombstones
// do not treat the journal as lost meanwhile.
import { device, newAccount, joinAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  await A.evaluate(async () => { withJ("", () => { S.wc += "\nTag definition: home #facet-home #type-meta\nCook #facet-home\nView: Home | on home@ #type-meta"; }); await sync(); });
  const t = (await A.evaluate(() => moveToV4("", "Markus"))).id; await settled(A);
  for (let i = 0; i < 3; i++) { await A.evaluate(() => sync()); await sleep(300); await settled(A); }
  // The key line loses its role.
  await A.evaluate(async t => { withJ("", () => { S.wc = S.wc.split("\n").map(l => l.startsWith("Journal key: " + t + " own4 ") ? l.replace(" own4 ", " own ") : l).join("\n"); }); await sync(); }, t);
  check(await A.evaluate(t => keyLines().get(t) && keyLines().get(t).role === "own", t), "the key line names the journal of version 4 with the role own");
  const B = await device(b, { phone: true });
  await joinAccount(B, svc.url, await A.evaluate(() => withJ("", () => S.phrase)));
  let bid = "";
  for (let i = 0; i < 40 && !bid; i++) { await sleep(300); await B.evaluate(() => { sync(); }).catch(() => {}); bid = await B.evaluate(() => defaultMoved()); }
  check(bid === t, "the other device takes the journal of version 4 over and follows the move " + bid);
  let sw = 0;
  for (let i = 0; i < 30 && !sw; i++) { await sleep(300); await B.evaluate(() => { sync(); }).catch(() => {}); sw = await B.evaluate(() => { const v = viewByName("Home"); return v ? viewSwKeys(v).length : -1; }); }
  check(sw === 1, "the view shows its facet on the other device (" + sw + ")");
  // Key lines that vanish from the account again right after being entered are not entered anew
  // at every sync: once per half hour at most.
  const re = await A.evaluate(async () => {
    const drop = () => withJ("", () => { S.wc = S.wc.split("\n").filter(l => !/^Journal key:/.test((parse(l) || { text: "" }).text)).join("\n"); });
    const count = () => withJ("", () => S.wc.split("\n").filter(l => /^Journal key:/.test((parse(l) || { text: "" }).text)).length);
    drop(); await adoptJournals(); const first = count();
    drop(); await adoptJournals(); const second = count();
    return { first, second };
  });
  check(re.first > 0 && re.second === 0, "vanished key lines are entered once, not again at once " + JSON.stringify(re));
  // A member code of a journal of version 4 under the role "joined" goes to the member path, and a
  // key line no code opens neither throws nor stops the others.
  const m4 = await B.evaluate(async () => {
    const code = "m4." + "A".repeat(160), id = "ab12cd34ef56", calls = [];
    const was = adoptMember4; adoptMember4 = async (i, c) => { calls.push(i); return false; };
    withJ("", () => { S.wc += "\nJournal key: " + id + " joined " + code + "\nJournal key: 0123456789ab own " + "x".repeat(20); });
    let threw = "";
    try { await adoptJournals(); } catch (err) { threw = err.message; }
    adoptMember4 = was;
    withJ("", () => { S.wc = S.wc.split("\n").filter(l => !l.includes(id) && !l.includes("0123456789ab")).join("\n"); });
    return { calls, threw };
  });
  check(m4.calls.includes("ab12cd34ef56") && !m4.threw, "a member code under the role joined is adopted as a member of a journal of version 4 " + JSON.stringify(m4));
  check(!A.errors.length && !B.errors.length, "no page errors " + A.errors.concat(B.errors).join(" | "));
  await A.close(); await B.close();
}
