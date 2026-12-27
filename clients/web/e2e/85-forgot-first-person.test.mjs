// Forgot PIN, chosen for the first person of a browser that has several, removes that person
// from the list as well, and the backups it kept in this browser with it.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";

async function setPin(p, pin) {
  await p.waitForFunction(() => document.getElementById("dlgPin")?.open, { timeout: 20000 });
  const without = await p.evaluate(() => !!document.getElementById("pinWithout"));
  await p.evaluate(v => { document.getElementById("pin1").value = v; document.getElementById("pin2").value = v; document.getElementById("pinOk").click(); }, pin);
  await p.waitForFunction(() => !document.getElementById("dlgPin").open, { timeout: 20000 });
  return without;
}
async function choose(p, name) {
  await p.waitForFunction(() => document.getElementById("dlgPerson")?.open, { timeout: 20000 });
  return p.evaluate(n => { const b = [...document.querySelectorAll("#personList [data-person]")].find(x => x.textContent.includes(n)); b?.click(); return [...document.querySelectorAll("#personList [data-person]")].map(x => x.textContent); }, name);
}

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1400, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  await A.evaluate(async () => { setJournalName("", "Markus"); await sync(); });
  const bkA = await A.evaluate(() => bkAcctsOf(""));
  A.evaluate(() => document.getElementById("btnLogout").click()).catch(() => {});
  await A.waitForFunction(() => document.getElementById("dlgPerson")?.open, { timeout: 20000 });
  await A.evaluate(() => document.getElementById("personAdd").click());
  await A.waitForFunction(() => document.getElementById("dlgSetup")?.open, { timeout: 20000 });
  const lena = await A.evaluate(() => newPhrase("en"));
  A.evaluate(async ph => { await finishSetup(ph, { mode: "server", server: location.origin }, "Lena", await deriveKeysV(ph)); }, lena).catch(() => {});
  await setPin(A, "333333");
  await A.waitForFunction(() => typeof S !== "undefined" && S.keys && S.etag, { timeout: 20000 }); await settled(A);
  A.evaluate(() => logOut()).catch(() => {});
  await choose(A, "Markus");
  await A.waitForFunction(() => document.getElementById("dlgPin")?.open && !document.getElementById("pinForgot").classList.contains("hidden"), { timeout: 20000 });
  A.evaluate(() => { document.getElementById("pinForgot").click(); document.getElementById("pinForgot").click(); }).catch(() => {});
  await sleep(3000);
  await A.waitForFunction(() => document.readyState === "complete", { timeout: 20000 });
  const st = await A.evaluate(() => ({ names: JSON.parse(localStorage.getItem("agenda.persons") || "[]").map(x => x.name), firstKeys: Object.keys(localStorage).filter(k => k.startsWith("agv:") || /^agenda\.(keys|phrase|pin)/.test(k)).length }));
  check(!st.names.includes("Markus") && st.names.length === 1 && st.firstKeys === 0, "Forgot PIN removes the first person and its data " + JSON.stringify(st) + " backups noted before: " + bkA.length);
  const left = await A.evaluate(async a => { if (!a) return -1; const db = await new Promise(r => { const q = indexedDB.open("agenda-backups", 1); q.onsuccess = () => r(q.result); }); return new Promise(r => { const q = db.transaction("b").objectStore("b").count(IDBKeyRange.bound(a + "/", a + "/\uffff")); q.onsuccess = () => { db.close(); r(q.result); }; }); }, bkA[0] || "");
  check(bkA.length && left === 0, "its backups in this browser go with it (left: " + left + ")");
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
}
