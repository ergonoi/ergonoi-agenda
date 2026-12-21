// Side panel on wide screens (contract 16): the button at the left of the header hides it and
// shows it again; the choice holds after a reload; narrower screens do not show the button.
import { device, newAccount, check, sleep } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url);
  const st = () => A.evaluate(() => ({ btn: getComputedStyle($("btnSide")).display !== "none", panel: getComputedStyle($("fpanel")).display !== "none", left: Math.round(document.querySelector("main").getBoundingClientRect().left) }));
  const s0 = await st();
  check(s0.btn && s0.panel && s0.left >= 280, "wide: the button is there and the panel beside the list " + JSON.stringify(s0));
  await A.evaluate(() => $("btnSide").click()); await sleep(200);
  const s1 = await st();
  check(!s1.panel && s1.left < s0.left && await A.evaluate(() => $("btnSide").getAttribute("aria-pressed") === "false"), "a tap hides the panel and the list takes its room " + JSON.stringify(s1));
  await A.reload(); await sleep(1500);
  check(!(await st()).panel, "hidden after a reload as well");
  await A.evaluate(() => $("btnSide").click()); await sleep(200);
  check((await st()).panel, "a second tap shows it again");
  const B = await device(b, { width: 1100, height: 800 });
  await newAccount(B, svc.url);
  check(await B.evaluate(() => getComputedStyle($("btnSide")).display === "none"), "below 1240 px the button is not shown");
  check(!A.errors.length && !B.errors.length, "no page errors " + A.errors.concat(B.errors).join(" | "));
}
