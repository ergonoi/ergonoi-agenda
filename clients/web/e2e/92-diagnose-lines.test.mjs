// The diagnostic log names what the lines with a sequence number used twice are (same entry,
// same content as the line that keeps the number), does not count them as lines that cannot be
// decrypted, and names a key line whose words open another account.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  await A.evaluate(() => { LS.setItem("agenda.logOn", "1"); });
  const r0 = await A.evaluate(async () => { await joinJournal(newPhrase("en"), true, "Workshop", true); return extraJournals()[0].id; });
  await A.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nGear 1 #facet-work #date-2026-12-30 #id-0390000000000000001 #rev-0390000000000000001"; }); await sync(); }, r0);
  await A.evaluate(() => sync()); await settled(A);
  const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, r0);
  const j = mv.id;
  const syncJ = async (n = 2) => { for (let i = 0; i < n; i++) { await A.evaluate(j => { withJ(j, () => { S.etag = ""; }); return syncJournalNow(j); }, j); await sleep(200); await settled(A); } };
  await syncJ(2);
  const change = text => A.evaluate(([j, text]) => withJAsync(j, async () => { S.wc = S.wc.split("\n").map(l => { const e = parse(l); return e && e.id === "0390000000000000001" ? toLine({ ...e, text }) : l; }).join("\n"); }), [j, text]);
  await change("Gear 1 a"); await syncJ();
  // The counter of this device set back: the next line takes a number already used.
  await A.evaluate(j => withJ(j, () => { LS.setItem(K("seq4"), String(Number(LS.getItem(K("seq4"))) - 1)); }), j);
  await change("Gear 1 b");
  await A.evaluate(async j => {
    const real = v4Read.get.bind(v4Read), enc = encryptLineV4;
    v4Read.get = k => { const r = real(k); return k === j && window.__noSeq ? { ...r, lines: [] } : r; };
    window.__noSeq = true;
    try { await syncJournalNow(j); } finally { window.__noSeq = false; v4Read.get = real; }
  }, j);
  await syncJ(3);
  // A key line whose words open another account.
  await A.evaluate(async () => { withJ("", () => { S.wc += "\nJournal key: cf09aaaaaaaa own " + newPhrase("en") + " #type-meta"; }); await sync(); });
  await settled(A); await A.evaluate(() => sync()); await settled(A);
  const d = await A.evaluate(() => diagnosticLog());
  console.log("DIAG " + d.split("\n").filter(l => /sequence number|key line|cannot be decrypted|not valid/.test(l)).join(" || "));
  check(/sequence number used twice: entry …0001 entry, machine \d+, seq \d+/.test(d), "the line with a number used twice is named");
  check(!/cannot be decrypted/.test(d), "it is not counted as a line that cannot be decrypted");
  check(/key line cf09: role own, phrase/.test(d), "the key line whose words open another account is named");
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
  await A.close();
}
