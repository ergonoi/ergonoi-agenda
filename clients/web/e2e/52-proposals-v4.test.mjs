// Plan 009, stage 5: proposals (5a; decided 2026-12-16). An ally with contribute who changes
// a foreign entry writes a proposal line (8.12) instead; the author of the entry or the owner
// accepts or rejects it; the owner takes back an acceptance by the author.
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
  const codes = await A.evaluate(async j => ({ edit: await journalCode(j, "ally"), contrib: await journalCode(j, "ally-c") }), j);
  const pull = async (P, n = 3) => { for (let i = 0; i < n; i++) { await P.evaluate(j => syncJournalNow(j), j); await sleep(300); await settled(P); } };
  const admit = async (P, code, name) => {
    await newAccount(P, svc.url); await settled(P);
    check((await P.evaluate(([c, n]) => joinV4(c, n), [code, name])) === "", name + " asks to join");
    await settled(P); await pull(A, 1);
    const id = await A.evaluate(([j, n]) => (v4Read.get(j).joins.find(x => x.name === n) || {}).id, [j, name]);
    await A.evaluate(([j, id]) => admitV4(j, id), [j, id]); await settled(A);
    await pull(P, 4);
  };
  const E = await device(b, { width: 1280, height: 900 }), C = await device(b, { width: 1280, height: 900 });
  await admit(E, codes.edit, "Edda");
  await admit(C, codes.contrib, "Conrad");

  // Edda writes an entry; Conrad changes it, which becomes a proposal.
  const X = "0390000000000000101";
  await E.evaluate(async ([j, X]) => { await withJAsync(j, async () => { S.wc += `\nGlue the frame #facet-work #id-${X} #rev-` + snow(); }); await sync(); }, [j, X]);
  await settled(E); await pull(C);
  const change = async text => {
    await C.evaluate(async ([j, X, text]) => { await withJAsync(j, async () => { const cur = currentOf(parseLines(S.wc)).get(X); S.wc += "\n" + toLine({ ...cur, text, rev: snow() }); }); await sync(); }, [j, X, text]);
    await settled(C);
  };
  await change("Glue the frame with hide glue");
  const inC = await C.evaluate(([j, X]) => withJ(j, () => ({ x: currentOf(parseLines(S.wc)).get(X).text, props: parseLines(S.wc).filter(e => has(e, "decision")).map(e => e.text + " " + get(e, "decision")), q: S.quarantine.length })), [j, X]);
  check(inC.props.length === 1 && /open$/.test(inC.props[0]) && inC.q === 0, "Conrad's change is written as an open proposal: " + JSON.stringify(inC));

  // Edda, the author, sees the proposal at the entry and accepts it.
  await pull(E);
  const seenE = await E.evaluate(([j, X]) => { const ps = proposalsOn(j, X); return { n: ps.length, decide: ps[0] && ps[0].decide, html: proposalsHtml(j, { id: X }).includes("proposed by Conrad"), listed: [...document.querySelectorAll("#agenda .item .text")].some(t => /hide glue/.test(t.textContent)) }; }, [j, X]);
  check(seenE.n === 1 && seenE.decide && seenE.html && !seenE.listed, "the author sees it at the entry, not as an entry of its own: " + JSON.stringify(seenE));
  const seenA = await A.evaluate(async j => { await syncJournalNow(j); return (S.notices || []).map(n => n.key || "").filter(k => k.startsWith("prop4:")).length; }, j).catch(() => -1);
  const pid1 = await E.evaluate(([j, X]) => proposalsOn(j, X)[0].x.entry.id, [j, X]);
  await E.evaluate(([j, p]) => decideProposalV4(j, p, "accepted"), [j, pid1]);
  await sleep(500); await settled(E); await pull(A);
  const afterAccept = await A.evaluate(([j, X, p]) => { const r = v4Read.get(j); return { x: r.entries.get(X).entry.text, d: get(r.entries.get(p).entry, "decision"), invalid: r.invalid.map(L => L.reason) }; }, [j, X, pid1]);
  check(afterAccept.x === "Glue the frame with hide glue" && afterAccept.d === "accepted" && !afterAccept.invalid.length, "accepted by the author: the entry changes, signed by her: " + JSON.stringify({ afterAccept, seenA }));

  // The owner takes the acceptance back.
  await A.evaluate(([j, p]) => undoAcceptanceV4(j, p), [j, pid1]);
  await sleep(500); await settled(A); await pull(A, 2);
  const undone = await A.evaluate(([j, X]) => v4Read.get(j).entries.get(X).entry.text, [j, X]);
  check(undone === "Glue the frame", "the owner takes the acceptance back: " + undone);

  // A second proposal: the owner rejects it; the author's later acceptance does not count.
  await pull(C);
  await change("Glue the frame twice");
  await pull(A); await pull(E);
  const pid2 = await A.evaluate(([j, X]) => (proposalsOn(j, X)[0] || { x: { entry: {} } }).x.entry.id, [j, X]);
  check(!!pid2, "the owner sees the second proposal");
  await A.evaluate(([j, p]) => decideProposalV4(j, p, "rejected"), [j, pid2]);
  await sleep(500); await settled(A);
  // Edda's client had not read the rejection yet and accepts.
  const eAcc = await E.evaluate(([j, p]) => { try { decideProposalV4(j, p, "accepted"); return ""; } catch (err) { return err.message; } }, [j, pid2]);
  check(eAcc === "", "the author's client accepts, not knowing of the rejection: " + eAcc);
  await E.evaluate(j => syncJournalNow(j), j); await sleep(300); await settled(E);
  const eState = await E.evaluate(([j, p]) => withJ(j, () => ({ out: S.outbox.length, q: S.quarantine.length, wc: parseLines(S.wc).filter(e => e.id === p).map(e => get(e, "decision") + " " + e.rev), n: (v4Read.get(j).lines.filter(L => L.entry && L.entry.id === p).map(L => L.signer.slice(0, 4) + ":" + get(L.entry, "decision") + ":" + L.valid + ":" + (L.reason || ""))) })), [j, pid2]);
  await pull(A, 2);
  const rej = await A.evaluate(([j, X, p]) => { const r = v4Read.get(j); return { x: r.entries.get(X).entry.text, d: get(r.entries.get(p).entry, "decision"), reasons: r.invalid.map(L => L.reason) }; }, [j, X, pid2]);
  check(rej.d === "rejected" && rej.reasons.includes("rejected by the owner"), "after the owner's rejection the author cannot accept: " + JSON.stringify({ rej, eState }));

  // The author's version survives: the owner changes Edda's entry; she sees who and restores.
  await pull(A, 1);
  await A.evaluate(async ([j, X]) => { await withJAsync(j, async () => { const cur = currentOf(parseLines(S.wc)).get(X); S.wc += "\n" + toLine({ ...cur, text: "Glue the frame on Monday", rev: snow() }); }); await sync(); }, [j, X]);
  await settled(A); await pull(E);
  const chg = await E.evaluate(([j, X]) => { const e = withJ(j, () => currentOf(parseLines(S.wc)).get(X)); return { text: e.text, by: changedByV4(j, e), restore: /data-prestore/.test(restoreHtml(j, e)) }; }, [j, X]);
  check(chg.text === "Glue the frame on Monday" && chg.by && chg.restore, "the author sees who changed her entry and may restore: " + JSON.stringify(chg));
  await E.evaluate(([j, X]) => { const e = withJ(j, () => currentOf(parseLines(S.wc)).get(X)); const rev = /data-prestore="[^|]*\|[^|]*\|([0-9]+)"/.exec(restoreHtml(j, e))[1]; restoreAuthorV4(j, X, rev); }, [j, X]);
  await E.evaluate(j => syncJournalNow(j), j); await settled(E); await pull(A, 2);
  const back = await A.evaluate(([j, X]) => v4Read.get(j).entries.get(X), [j, X]);
  check(back.entry.text !== "Glue the frame on Monday" && back.signer === back.author, "the author's version is back, signed by her: " + back.entry.text);
  const rawShown = await E.evaluate(j => { const r = v4Read.get(j); r.raw.push({ stored: "Typed into the file #facet-work" }); const n = rawLinesV4(j).length; discardRawV4(j, "Typed into the file #facet-work"); const m = rawLinesV4(j).length; r.raw.pop(); return [n, m]; }, j);
  check(rawShown[0] === 1 && rawShown[1] === 0, "a raw line is shown for adoption and can be discarded: " + rawShown);

  for (const [n, P] of [["owner", A], ["edit", E], ["contribute", C]]) check(!P.errors.length, "no page errors (" + n + ") " + P.errors.join(" | "));
}
