// The list of persons shows when each was last opened; Edit offers Remove per person, which
// takes the person and what it keeps in this browser away after a second tap, without its PIN.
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
  for (const [dev, o] of [["desktop", { width: 1400, height: 900 }], ["phone", { phone: true }]]) {
    const A = await device(b, o);
    await newAccount(A, svc.url); await settled(A);
    await A.evaluate(async () => { setJournalName("", "Markus"); await sync(); });
    A.evaluate(() => document.getElementById("btnLogout").click()).catch(() => {});
    await A.waitForFunction(() => document.getElementById("dlgPerson")?.open, { timeout: 20000 });
    await A.evaluate(() => document.getElementById("personAdd").click());
    await A.waitForFunction(() => document.getElementById("dlgSetup")?.open, { timeout: 20000 });
    const lena = await A.evaluate(() => newPhrase("en"));
    A.evaluate(async ph => { await finishSetup(ph, { mode: "server", server: location.origin }, "Lena", await deriveKeysV(ph)); }, lena).catch(() => {});
    await setPin(A, "333333");
    await A.waitForFunction(() => typeof S !== "undefined" && S.keys && S.etag, { timeout: 20000 }); await settled(A);
    const lenaId = await A.evaluate(() => Persons.id());
    A.evaluate(() => logOut()).catch(() => {});
    await A.waitForFunction(() => document.getElementById("dlgPerson")?.open, { timeout: 20000 });
    const view = await A.evaluate(() => ({ rows: [...document.querySelectorAll("#personList [data-person]")].map(x => x.textContent), edit: document.getElementById("personEdit").textContent }));
    check(view.rows.length === 2 && view.rows.every(t => /Last opened today/.test(t)) && view.edit === "Edit", dev + ": the list shows when each person was last opened " + JSON.stringify(view));
    await A.evaluate(() => document.getElementById("personEdit").click());
    const ed = await A.evaluate(() => ({ armedNone: [...document.querySelectorAll("#personList [data-premove]")].every(x => x.textContent === "Remove"), removes: document.querySelectorAll("#personList [data-premove]").length, add: document.getElementById("personAdd").classList.contains("hidden"), done: document.getElementById("personEdit").textContent }));
    check(ed.armedNone && ed.removes === 2 && ed.add && ed.done === "Done", dev + ": Edit shows Remove per person and hides Someone new " + JSON.stringify(ed));
    await sleep(300); await A.screenshot({ path: "/mnt/user-data/outputs/mock/persons-built-edit-" + dev + ".png" });
    const first = await A.evaluate(id => { const b = document.querySelector('[data-premove="' + id + '"]'); b.click(); return document.querySelector('[data-premove="' + id + '"]').textContent; }, lenaId);
    check(first === "Tap again to remove", dev + ": the first tap asks again (" + first + ")");
    A.evaluate(id => document.querySelector('[data-premove="' + id + '"]').click(), lenaId).catch(() => {});
    await A.waitForFunction(() => document.getElementById("dlgPin")?.open, { timeout: 20000 });
    const st = await A.evaluate(id => ({ names: JSON.parse(localStorage.getItem("agenda.persons") || "[]").map(x => x.name), left: Object.keys(localStorage).filter(k => k.startsWith(id + "/")).length }), lenaId);
    check(st.names.length === 1 && st.names[0] === "Markus" && st.left === 0, dev + ": Lena and her data are gone, Markus opens with his PIN " + JSON.stringify(st));
    check(!A.errors.length, dev + ": no page errors " + A.errors.join(" | "));
    await A.close();
  }
}
