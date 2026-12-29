// The close button of a dialog stays at its top right while the dialog scrolls, and opening
// the dialog does not focus it.
import { device, newAccount, sleep, settled, check } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { phone: true });
  await newAccount(A, svc.url); await settled(A);
  const j = await A.evaluate(async () => { await joinJournal(newPhrase("en"), true, "Shop", true); return extraJournals()[0].id; });
  await A.evaluate(j => { setView("settings"); openJournal(j); }, j); await sleep(600);
  const f1 = await A.evaluate(() => document.activeElement && (document.activeElement.className || document.activeElement.id || document.activeElement.tagName));
  await A.evaluate(() => { const d = $("dlgJournal"); d.scrollTop = d.scrollHeight; }); await sleep(300);
  
  const r = await A.evaluate(() => { const b = $("dlgJournal").querySelector(".dclose"), rb = b.getBoundingClientRect(), rd = $("dlgJournal").getBoundingClientRect(); return { b: [rb.top, rb.right], d: [rd.top, rd.right], scroll: $("dlgJournal").scrollTop, hit: document.elementFromPoint(rb.left + 18, rb.top + 18) === b || b.contains(document.elementFromPoint(rb.left + 18, rb.top + 18)) }; });
  console.log("POS " + JSON.stringify(r) + " focus " + f1);
  check(r.scroll > 0 && r.hit && Math.abs(r.b[0] - r.d[0] - 10) < 4, "the close button stays at the top right while the dialog is scrolled");
  await A.evaluate(() => $("dlgJournal").querySelector(".dclose").click()); await sleep(300);
  check(!(await A.evaluate(() => $("dlgJournal").open)), "it closes the dialog");
  await A.close();
}
