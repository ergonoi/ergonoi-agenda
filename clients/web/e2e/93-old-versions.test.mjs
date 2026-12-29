// Old versions: once journals moved to version 4 their former versions are no longer read;
// Settings → Account → Old versions deletes them all in one go (the word "all" typed), and
// the server then answers that their owner deleted them.
import { device, newAccount, check, sleep, settled, typedDelete } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  await A.evaluate(() => LS.setItem("agenda.logOn", "1"));
  const mk = async name => {
    const id = await A.evaluate(async name => { const before = new Set(extraJournals().map(x => x.id)); await joinJournal(newPhrase("en"), true, name, true); return extraJournals().find(x => !before.has(x.id)).id; }, name);
    await A.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nPlane " + j.slice(0, 4) + " #facet-work #date-2026-12-30"; }); await sync(); }, id);
    await A.evaluate(() => sync()); await settled(A);
    const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, id);
    for (let i = 0; i < 2; i++) { await A.evaluate(() => sync()); await settled(A); }
    return { old: id, now: mv.id };
  };
  const a = await mk("Shop"), c = await mk("Home");
  const before = await A.evaluate(() => logLines().length);
  for (let i = 0; i < 2; i++) { await A.evaluate(() => sync()); await settled(A); }
  const reads = await A.evaluate(([n, x, y]) => logLines().slice(n).filter(l => l.includes(x.slice(0, 4) + ": GET") || l.includes(y.slice(0, 4) + ": GET")), [before, a.old, c.old]);
  check(!reads.length, "the old versions are no longer read " + JSON.stringify(reads));
  await A.evaluate(() => { setView("settings"); settingsTab("account"); renderOldSection(); }); await sleep(300);
  const ui = await A.evaluate(() => ({ shown: !$("oldSection").classList.contains("hidden"), hint: $("oldHint").textContent }));
  check(ui.shown && /^2 old versions/.test(ui.hint), "Settings shows the two old versions " + JSON.stringify(ui));
  await typedDelete(A, "btnDeleteOld"); await sleep(2000); await settled(A);
  const after = await A.evaluate(() => ({ held: upgradedJournals().map(m => m.id), msg: $("oldMsg").textContent, shown: !$("oldSection").classList.contains("hidden") }));
  console.log("AFTER " + JSON.stringify(after));
  check(!after.held.length && /^2 deleted/.test(after.msg) && !after.shown, "both are deleted and the section is gone");
  const { readdirSync } = await import("node:fs");
  const gone = readdirSync(svc.data + "/current").filter(f => f.endsWith(".gone")).length;
  check(gone === 2, "the server keeps two deletion marks " + gone);
  check(await A.evaluate(([x]) => !journals().includes(x) && !extraJournals().some(m => m.id === x), [a.old]), "it is no longer among the journals of the account");
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
  await A.close();
}
