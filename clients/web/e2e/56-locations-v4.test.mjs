// Locations and journals of version 4 (decision 22, 2026-12-19): the code names the host of
// the owner's primary location, so a member whose own primary location is elsewhere joins
// and reads where the owner keeps the journal; the owner's secondary location holds the
// same place; a removal writes the new place in both locations.
import { device, newAccount, check, sleep, settled, startService } from "./lib.mjs";

export default async function ({ b }) {
  const main = await startService(), second = await startService(), other = await startService();
  try { await run(main, second, other, b); } finally { main.stop(); second.stop(); other.stop(); }
}
async function run(main, second, other, b) {
  const pu = main.url.replace(/\/$/, ""), su = second.url.replace(/\/$/, ""), ou = other.url.replace(/\/$/, "");
  const A = await device(b, { width: 1280, height: 900 });
  await A.setBypassCSP(true);
  await newAccount(A, main.url); await settled(A);
  await A.evaluate(u => changeSecondary(u), su); await settled(A);
  const r0 = await A.evaluate(async () => { const ph = newPhrase("en"); await joinJournal(ph, true, "Workshop", true); return extraJournals()[0].id; });
  await A.evaluate(j => syncJournalNow(j), r0); await settled(A);
  const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, r0);
  check(!mv.err && mv.id, "the journal is moved to version 4: " + JSON.stringify(mv));
  const j = mv.id;
  const pull = async (P, n = 3) => { for (let i = 0; i < n; i++) { await P.evaluate(j => syncJournalNow(j), j); await sleep(300); await settled(P); } };
  await A.evaluate(() => sync()); await settled(A); await pull(A, 2);
  const at = async (P, base) => P.evaluate(async ([j, base]) => { const k = withJ(j, () => S.keys); const r = await placeFetch({ w: k.w, r: k.r, rh: k.rh, acct: k.acct, f: k.f, base }, "/journal"); return r.ok ? (await r.text()).split("\n").filter(Boolean).length : -r.status; }, [j, base]);
  const p1 = await at(A, pu), s1 = await at(A, su);
  check(p1 > 0 && p1 === s1, "the place of the journal lies in both locations of the owner (" + p1 + " / " + s1 + ")");

  // Mia keeps her own journals elsewhere; the code leads her to the owner's location.
  const code = await A.evaluate(j => journalCode(j, "ally"), j);
  check(C_host(code) === pu.replace(/^https?:\/\//, ""), "the code names the host of the owner's primary location");
  const M = await device(b, { width: 1280, height: 900 }), X = await device(b, { width: 1280, height: 900 });
  await M.setBypassCSP(true); await X.setBypassCSP(true);
  const admit = async (P, url, name) => {
    await newAccount(P, url); await settled(P);
    const e = await P.evaluate(([c, n]) => joinV4(c, n), [code, name]);
    check(e === "", name + " asks to join: " + e);
    await settled(P); await pull(A, 1);
    const id = await A.evaluate(([j, n]) => (v4Read.get(j).joins.find(x => x.name === n) || {}).id, [j, name]);
    await A.evaluate(([j, id]) => admitV4(j, id), [j, id]); await settled(A);
    await pull(P, 4);
    return id;
  };
  await admit(M, other.url, "Mia");
  const xid = await admit(X, main.url, "Xaver");
  const mia = await M.evaluate(j => ({ base: journalBase(j), own: primaryBase(), level: withJ(j, () => S.keys.level), w: !!withJ(j, () => S.keys.w) }), j);
  check(mia.base === pu && mia.own === ou && mia.level === "ally" && mia.w, "Mia reads the journal where its owner keeps it: " + JSON.stringify(mia));
  check(await M.evaluate(j => mirrorServers(j)[0], j) === su, "Mia writes to the owner's secondary location too");

  // Removing Xaver: the new place in both locations; Mia follows.
  const rm = await A.evaluate(async ([j, id]) => { try { await removeMemberV4(j, id); return ""; } catch (err) { return err.message; } }, [j, xid]);
  check(rm === "", "the owner removes a member with two locations " + rm);
  await settled(A); await pull(A, 2);
  const p2 = await at(A, pu), s2 = await at(A, su);
  check(p2 > 0 && p2 === s2, "the new place lies in both locations (" + p2 + " / " + s2 + ")");
  await pull(M, 4);
  check(await M.evaluate(j => withJ(j, () => S.keys.epoch), j) === 2, "Mia follows to the new place");

  for (const [n, P] of [["owner", A], ["Mia", M], ["Xaver", X]]) check(!P.errors.length, "no page errors (" + n + ") " + P.errors.join(" | "));
}
function C_host(code) {
  const u = Buffer.from(code.split(".")[1], "base64url");
  return u.length > 142 ? u.slice(142).toString("utf8") : "";
}
