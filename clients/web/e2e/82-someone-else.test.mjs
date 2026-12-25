// Someone else at the PIN (contract 28): from a locked browser another person signs in with
// other words; the first person stays, encrypted, and is chosen again by name.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { phone: true });
  await newAccount(A, svc.url); await settled(A);
  await A.evaluate(() => Vault.setLevel("strict")); await sleep(200);
  await A.reload(); await A.waitForFunction(() => document.getElementById("dlgPin")?.open, { timeout: 15000 });
  check(await A.evaluate(() => !document.getElementById("pinSomeone").classList.contains("hidden")), "the PIN dialog offers Someone else");
  await A.evaluate(() => document.getElementById("pinSomeone").click()); await sleep(200);
  check(await A.evaluate(() => !document.getElementById("pinSomeoneRow").classList.contains("hidden")), "the first person gives a name first");
  await A.evaluate(() => { document.getElementById("pinSomeoneName").value = "Markus"; }); await A.focus("#pinSomeoneName"); await A.keyboard.press("Enter");
  await A.waitForFunction(() => document.getElementById("dlgPerson")?.open, { timeout: 15000 });
  const names = await A.evaluate(() => document.getElementById("dlgPerson").textContent);
  check(/Markus/.test(names) && /Someone new/.test(names), "the choice of persons shows Markus and Someone new");
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
  await A.close();
}
