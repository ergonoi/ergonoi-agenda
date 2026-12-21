// Notices go by themselves after 30 minutes (contract 33); a new one is shown with its text only.
import { device, newAccount, check, sleep } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url);
  await A.evaluate(() => { addNotice("Fresh notice"); S.notices = S.notices.concat(["Old notice\u0002" + (Date.now() - 31 * 60 * 1000)]); renderNotices(); });
  const txt = await A.evaluate(() => document.getElementById("notices").textContent);
  check(/Fresh notice/.test(txt) && !/Old notice/.test(txt), "a notice older than 30 minutes is gone, a new one shown: " + txt);
  check(!/\u0002|\d{13}/.test(txt), "the time is not shown");
  check(await A.evaluate(() => S.notices.length === 1 && hasNotice("Fresh notice")), "the old one is removed from the store");
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
}
