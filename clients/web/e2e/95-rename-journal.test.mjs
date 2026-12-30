// Renaming a journal: the new name stays, also where an old name line without a revision stands
// beside the one in force (it counted as the newest), and only one name line stays open.
import { device, newAccount, sleep, settled, check } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const j = await A.evaluate(async () => { await joinJournal(newPhrase("en"), true, "Ferien", true); return extraJournals()[0].id; });
  for (let i = 0; i < 2; i++) { await A.evaluate(() => sync()); await settled(A); }
  // An old name line without a revision, as journals of version 2 or 3 may hold.
  await A.evaluate(j => withJ(j, () => { S.wc += "\nJournal name: Schulferien Bayern #type-meta"; S.snap += "\nJournal name: Schulferien Bayern #type-meta"; }), j);
  check(await A.evaluate(j => journalOwnName(j), j) === "Ferien", "a name line without a revision does not win over one with a revision");
  await A.evaluate(j => { setView("settings"); openJournal(j); $("jName").value = "Schulferien"; $("jOk").click(); }, j); await sleep(300);
  for (let i = 0; i < 3; i++) { await A.evaluate(() => sync()); await settled(A); }
  const r = await A.evaluate(j => ({ name: journalOwnName(j), open: withJ(j, () => parseLines(S.wc).filter(e => /^Journal name:/.test(e.text) && !has(e, "done")).map(e => e.text)) }), j);
  console.log("RESULT " + JSON.stringify(r));
  check(r.name === "Schulferien", "the new name stays after syncing " + r.name);
  check(r.open.length === 1, "one name line stays open " + JSON.stringify(r.open));
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
  await A.close();
}
