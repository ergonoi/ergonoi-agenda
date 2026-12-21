// Time from the system picker in the detail column (contract 17, 20): a click that closes the picker
// does not close the popover, which waits for an end time or ✓; a time chosen is applied, not
// lost, when the popover is closed by a click outside it.
import { device, newAccount, check, sleep } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url);
  const open = async () => {
    await A.evaluate(() => [...document.querySelectorAll("#agenda .item")].find(e => /birthday/.test(e.textContent)).click()); await sleep(300);
    await A.evaluate(() => document.querySelector("#detail .chip.plus").click()); await sleep(200);
    await A.evaluate(() => [...document.querySelectorAll("#pop .opt")].find(o => /^time/i.test(o.textContent.trim())).click()); await sleep(200);
  };
  const line = () => A.evaluate(() => withJ("", () => S.wc.split("\n").find(l => /birthday/.test(l))));
  await open();
  await A.evaluate(() => { const i = document.querySelector("#pop .pick input[type=time]"); i.dispatchEvent(new Event("focus")); i.value = "14:30"; i.dispatchEvent(new Event("change")); });
  await A.evaluate(() => document.querySelector("#detail .dlbl").click()); await sleep(200);
  check(await A.evaluate(() => !document.getElementById("pop").classList.contains("hidden")), "the click that closes the picker leaves the popover open");
  check(await A.evaluate(() => !document.querySelector("#pop .pick:nth-of-type(2)")?.classList.contains("hidden") || [...document.querySelectorAll("#pop .pick")].some(p => /to/.test(p.textContent) && !p.classList.contains("hidden"))), "the end time can be chosen next");
  await sleep(700);
  await A.evaluate(() => document.querySelector("#detail .dlbl").click()); await sleep(300);
  check(/#time-14:30/.test(await line()), "a later click outside applies the time chosen: " + await line());
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
}
