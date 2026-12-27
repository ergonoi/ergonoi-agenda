// Several persons on one browser (contract 28): each keeps its journals apart under a PIN of
// its own; the chooser comes after Log out (Settings, Device); every person chooses a PIN, any PIN will do;
// clearing removes only the current person.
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
  const first = await A.evaluate(() => S.phrase);

  // Someone new; the list names each person after its account, nobody is asked for a name.
  await A.evaluate(() => { setJournalName("", "Markus"); });
  A.evaluate(() => document.getElementById("btnLogout").click()).catch(() => {});
  await A.waitForFunction(() => document.getElementById("dlgPerson")?.open, { timeout: 20000 });
  check(await A.evaluate(() => /Markus/.test(document.getElementById("personList").textContent)), "the first log out names the person after its account");
  await A.evaluate(() => document.getElementById("personAdd").click());
  await A.waitForFunction(() => document.getElementById("dlgSetup")?.open, { timeout: 20000 });
  const lena = await A.evaluate(() => newPhrase("en"));
  A.evaluate(async ph => { await finishSetup(ph, { mode: "server", server: location.origin }, "Lena", await deriveKeysV(ph)); }, lena).catch(() => {});
  check(!(await setPin(A, "333333")), "a new person must choose a PIN too");
  await A.waitForFunction(() => typeof S !== "undefined" && S.keys && S.etag, { timeout: 20000 }); await settled(A);
  check(await A.evaluate(p => S.phrase === p, lena), "Lena has her own account");
  await A.evaluate(() => sync()); await settled(A);

  // Back to the first person: her own PIN opens her journals.
  A.evaluate(() => logOut()).catch(() => {});
  const names = await choose(A, "Markus").catch(() => []);
  check(names.length === 2, "the chooser lists both persons: " + names.join(" | "));
  await A.waitForFunction(() => document.getElementById("dlgPin")?.open && /Enter your PIN/.test(document.getElementById("pinTitle").textContent), { timeout: 20000 });
  await A.evaluate(() => { document.getElementById("pin1").value = "333333"; document.getElementById("pinOk").click(); }); await sleep(2500);
  check(await A.evaluate(() => document.getElementById("dlgPin").open), "Lena's PIN does not open the first person's journals");
  await A.evaluate(() => { document.getElementById("pin1").value = "111111"; document.getElementById("pinOk").click(); });
  await A.waitForFunction(() => typeof S !== "undefined" && S.keys, { timeout: 20000 });
  check(await A.evaluate(p => S.phrase === p, first), "the first person sees her own account");
  const store = await A.evaluate(() => { const ks = Object.keys(localStorage); return { plainKeys: ks.filter(k => /^agenda\.keys/.test(k) || /^p[0-9a-z]{6}\/agenda\.keys/.test(k)).length, vault: ks.filter(k => k.startsWith("agv:")).length, lena: ks.filter(k => /^p[0-9a-z]{6}\/agv:/.test(k)).length }; });
  check(store.plainKeys === 0 && store.vault > 0 && store.lena > 0, "both are kept encrypted, apart " + JSON.stringify(store));

  // Lena again: her PIN is asked, the first person's key is gone with the switch.
  A.evaluate(() => logOut()).catch(() => {});
  await choose(A, "Lena");
  await A.waitForFunction(() => document.getElementById("dlgPin")?.open && /Enter your PIN/.test(document.getElementById("pinTitle").textContent), { timeout: 20000 });
  await A.evaluate(() => { document.getElementById("pin1").value = "333333"; document.getElementById("pinOk").click(); });
  await A.waitForFunction(() => typeof S !== "undefined" && S.keys, { timeout: 20000 });
  check(await A.evaluate(p => S.phrase === p, lena), "Lena unlocks hers with her PIN");
  check(await A.evaluate(() => { openViewMenu(); return /Switch view/.test($("viewMenu").textContent) && !/Switch person/.test($("viewMenu").textContent) && !!document.getElementById("btnLogout"); }), "the title menu switches views, Log out is in the device settings");

  // Name in this browser: by default the name of the primary journal; an override, never empty.
  const nm = await A.evaluate(() => {
    setView("settings"); settingsTab("device");
    const f = $("cfgPersonName"), b = $("btnPersonName"), msg = $("personNameMsg"), out = { def: f.value };
    f.value = "  "; b.click(); out.empty = msg.textContent; out.kept = f.value;
    f.value = "Markus"; b.click(); out.clash = msg.textContent;
    f.value = "Lena K."; b.click(); out.saved = Persons.me().name;
    labelPerson(); out.afterSync = Persons.me().name;
    f.value = primaryJournalName(); b.click(); out.back = LS.getItem("agenda.personName");
    return out;
  });
  check(nm.empty === "A name is needed." && nm.kept && /Another person/.test(nm.clash) && nm.saved === "Lena K." && nm.afterSync === "Lena K." && nm.back === null, "name in this browser overrides the journal name, never empty " + JSON.stringify(nm));

  // Clearing removes Lena only.
  A.evaluate(() => clearThisBrowser(null)).catch(() => {});
  await A.waitForFunction(() => document.getElementById("dlgSetup")?.open || document.getElementById("dlgPin")?.open || document.getElementById("dlgPerson")?.open, { timeout: 20000 });
  const left = await A.evaluate(() => JSON.parse(localStorage.getItem("agenda.persons") || "[]").map(x => x.name));
  check(left.length === 1 && left[0] !== "Lena", "clearing removes only Lena: " + left.join(", "));
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
}
