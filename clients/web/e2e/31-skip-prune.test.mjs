// Passed skips (architecture 4.4b): a #skip before today leaves the line at the next sync and
// is not shown; a skip of today or later stays.
import { device, newAccount, check, sleep } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url);
  const [p1, p2, f1] = await A.evaluate(() => [addDays(today(), -12), addDays(today(), -5), addDays(today(), 7)]);
  await A.evaluate((p1, p2, f1) => { withJ("", () => { S.wc = S.wc + `\nTraining #facet-work #date-${p1} #recurring-daily #skip-${p1} #skip-${p2} #skip-${f1}`; }); render(); }, p1, p2, f1);
  await A.evaluate(() => [...document.querySelectorAll("#agenda .item")].find(e => /Training/.test(e.textContent)).click()); await sleep(300);
  const shown = await A.evaluate(() => [...document.querySelectorAll("#detail .chip")].map(c => c.textContent).join(" "));
  check(!shown.includes(p1) || shown.includes("date") , "passed skips are not shown " + shown);
  check(!new RegExp("not\\s*" + p2).test(shown) && new RegExp("not\\s*" + f1).test(shown), "the future skip is shown, the passed ones not");
  await A.evaluate(() => sync()); await A.waitForFunction(f => withJ("", () => S.snap.includes("#skip-" + f)), { timeout: 20000 }, f1);
  const line = await A.evaluate(() => withJ("", () => S.wc.split("\n").find(l => l.startsWith("Training"))));
  check(!line.includes("#skip-" + p1) && !line.includes("#skip-" + p2) && line.includes("#skip-" + f1), "the sync removes the passed skips and keeps the future one " + line);
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
}
