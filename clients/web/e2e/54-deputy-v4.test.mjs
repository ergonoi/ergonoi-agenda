// Plan 009, stage 7: deputy, claim and reclaim, Seen: lines and the switch for the whole
// account (9a, 9b, 10; open decisions 21).
import { device, newAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const r0 = await A.evaluate(async () => { const ph = newPhrase("en"); await joinJournal(ph, true, "Workshop", true); return extraJournals()[0].id; });
  await A.evaluate(j => syncJournalNow(j), r0); await settled(A);
  const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, r0);
  check(!mv.err && mv.id, "the journal is moved to version 4: " + JSON.stringify(mv));
  const j = mv.id;
  await settled(A);
  const pull = async (P, n = 3) => { for (let i = 0; i < n; i++) { await P.evaluate(j => syncJournalNow(j), j); await sleep(300); await settled(P); } };
  const admitBy = async (O, P, code, name) => {
    await newAccount(P, svc.url); await settled(P);
    check((await P.evaluate(([c, n]) => joinV4(c, n), [code, name])) === "", name + " asks to join");
    await settled(P); await pull(O, 1);
    const id = await O.evaluate(([j, n]) => (v4Read.get(j).joins.find(x => x.name === n) || {}).id, [j, name]);
    const err = await O.evaluate(async ([j, id]) => { try { await admitV4(j, id); return ""; } catch (e) { return e.message; } }, [j, id]); await settled(O);
    await pull(P, 4);
    return err;
  };
  const codes = await A.evaluate(async j => ({ edit: await journalCode(j, "ally"), contrib: await journalCode(j, "ally-c") }), j);
  const E = await device(b, { width: 1280, height: 900 }), C = await device(b, { width: 1280, height: 900 });
  await admitBy(A, E, codes.edit, "Edda");
  await admitBy(A, C, codes.contrib, "Conrad");
  const meE = await E.evaluate(j => withJ(j, () => S.keys.me), j);

  // The owner's device writes a Seen: line after a read.
  await pull(A, 2);
  const seen = await A.evaluate(j => { const r = v4Read.get(j); return { n: [...r.entries.values()].filter(x => /^Seen:/.test(x.entry.text)).length, life: r.signOfLife.owner > 0, on: seenOn() }; }, j);
  check(seen.n === 1 && seen.life && seen.on, "the owner's device writes one Seen: line; on by default: " + JSON.stringify(seen));

  // Switched off for the account: no further Seen: line, nothing written into the journal.
  await A.evaluate(() => { setSeen(false); });
  await A.evaluate(j => withJ(j, () => LS.removeItem(K("seen4day"))), j);
  const before = await A.evaluate(j => v4Read.get(j).lines.length, j);
  await pull(A, 2);
  const off = await A.evaluate(([j, before]) => ({ on: seenOn(), lines: v4Read.get(j).lines.length - before, acct: withJ("", () => S.wc.split("\n").some(l => /^Account setting: seen off/.test(l))) }), [j, before]);
  check(!off.on && off.lines === 0 && off.acct, "switched off: a line in the account's journal list, nothing in the journal: " + JSON.stringify(off));
  await A.evaluate(() => setSeen(true));

  // The owner names Edda deputy; Conrad (contribute) cannot be.
  const notC = await A.evaluate(([j, c]) => { try { setDeputyV4(j, c); return ""; } catch (e) { return e.message; } }, [j, await C.evaluate(j => withJ(j, () => S.keys.me), j)]);
  check(/edit/.test(notC), "only an ally with edit can be deputy: " + notC);
  await A.evaluate(([j, e]) => setDeputyV4(j, e), [j, meE]);
  await A.evaluate(() => sync()); await settled(A);
  await pull(E, 3);
  const dep = await E.evaluate(j => ({ deputy: v4Read.get(j).deputy === withJ(j, () => S.keys.me), claim: claimableV4(j) }), j);
  check(dep.deputy && dep.claim === "deputy", "Edda is deputy and may take over: " + JSON.stringify(dep));
  check((await C.evaluate(j => { return claimableV4(j); }, j)) === "", "Conrad may not take over");

  // Edda takes over; the owner's device sees it and keeps its access.
  await E.evaluate(j => claimV4(j), j); await E.evaluate(() => sync()); await settled(E);
  await pull(A, 3); await pull(E, 2);
  const claimed = await A.evaluate(j => { const r = v4Read.get(j); return { owner: r.owner.id, own: ownsV4(j), formers: r.formers.map(f => f.id), me: withJ(j, () => S.keys.me), text: membersTextV4(j), invalid: r.invalid.map(L => L.reason) }; }, j);
  check(claimed.owner === meE && !claimed.own && claimed.formers[0] === claimed.me, "Edda is owner; the founding owner is former owner: " + JSON.stringify(claimed));
  check(/former owner/.test(claimed.text), "the members list names the former owner: " + claimed.text);
  const ownsE = await E.evaluate(j => ({ own: ownsV4(j), deputy: v4Read.get(j).deputy }), j);
  check(ownsE.own && ownsE.deputy === null, "Edda's device acts as owner: " + JSON.stringify(ownsE));

  // As owner, Edda hands out a code and admits Gus.
  const gcode = await E.evaluate(j => journalCode(j, "guest"), j);
  const G = await device(b, { width: 1280, height: 900 });
  const gerr = await admitBy(E, G, gcode, "Gus");
  const gus = await G.evaluate(j => ({ level: withJ(j, () => S.keys.level), enc: !!withJ(j, () => S.keys.enc) }), j);
  check(!gerr && gus.level === "guest" && gus.enc, "an owner who took over admits: " + JSON.stringify({ gerr, gus }));
  const refused = await A.evaluate(j => withJ(j, () => v4Refused("Deputy: none #type-meta")), j);
  check(/Only the owner/.test(refused), "the former owner may not write owner lines: " + refused);

  // The founding owner takes the journal back; Edda becomes deputy again.
  await A.evaluate(j => claimV4(j), j); await A.evaluate(() => sync()); await settled(A);
  await pull(E, 3); await pull(A, 2);
  const back = await E.evaluate(j => { const r = v4Read.get(j); return { owner: r.owner.id, deputy: r.deputy, me: withJ(j, () => S.keys.me), formers: r.formers.length, invalid: r.invalid.map(L => L.reason) }; }, j);
  const founder = await A.evaluate(j => ({ own: ownsV4(j), me: withJ(j, () => S.keys.me) }), j);
  check(founder.own && back.owner === founder.me && back.deputy === back.me && back.formers === 0, "reclaimed: the founding owner is owner, Edda deputy again: " + JSON.stringify({ back, founder }));

  for (const [n, P] of [["owner", A], ["Edda", E], ["Conrad", C], ["Gus", G]]) check(!P.errors.length, "no page errors (" + n + ") " + P.errors.join(" | "));
}
