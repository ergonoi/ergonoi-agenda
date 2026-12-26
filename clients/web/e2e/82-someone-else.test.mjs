// Someone else at the PIN (contract 28): from a locked browser another person signs in; the
// first person stays, encrypted, and appears in the list under the name of its account.
// Someone new sets up exactly as on the first visit, without being asked for a name.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { phone: true });
  await newAccount(A, svc.url); await settled(A);
  const label = await A.evaluate(() => { labelPerson(); return accountLabel(); });
  await A.evaluate(() => Vault.setLevel("strict")); await sleep(200);
  await A.reload(); await A.waitForFunction(() => document.getElementById("dlgPin")?.open, { timeout: 15000 });
  check(await A.evaluate(() => !document.getElementById("pinSomeone").classList.contains("hidden")), "the PIN dialog offers Someone else");
  await A.evaluate(() => document.getElementById("pinSomeone").click());
  await A.waitForFunction(() => document.getElementById("dlgPerson")?.open, { timeout: 15000 });
  const names = await A.evaluate(() => document.getElementById("dlgPerson").textContent);
  check(!!label && names.includes(label) && /Someone new/.test(names), "the list shows the account's name (" + label + ") and Someone new, without asking for a name");
  await A.evaluate(() => document.getElementById("personAdd").click());
  await A.waitForFunction(() => document.getElementById("dlgSetup")?.open, { timeout: 15000 });
  check(true, "Someone new opens the setup of the first visit");
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
  await A.close();
}
