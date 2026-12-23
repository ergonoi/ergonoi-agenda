// Late arrivals: a revision this device reads for the first time although it had already read
// a later one stands where its date puts it and carries "arrived late" until its entry is
// opened; the device's own lines and a first read are never marked.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 900, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const r0 = await A.evaluate(async () => { const ph = newPhrase("en"); await joinJournal(ph, true, "Workshop", true); return extraJournals()[0].id; });
  await A.evaluate(async j => { await withJAsync(j, async () => { S.wc += "\nPlane the boards #facet-work #id-0390000000000000001 #rev-0390000000000000001"; }); await sync(); }, r0);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), r0); await settled(A); }
  const mv = await A.evaluate(async j => { try { return await moveToV4(j); } catch (err) { return { err: err.message }; } }, r0);
  const j = mv.id; await settled(A);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), j); await settled(A); }
  check(await A.evaluate(j => lateSet(j).size === 0, j), "nothing is marked after the first reads");
  // A line of another target, dated an hour back, reaches the server only now.
  await A.evaluate(async j => withJAsync(j, async () => {
    const old = ((BigInt(Date.now() - 3600e3) - EPOCH) << 22n | (7n << 12n)).toString().padStart(19, "0");
    const line = await encryptLineV4("Oil the top #facet-work #date-" + today() + " #id-" + old + " #rev-" + old);
    await serverBackend.append([line]);
  }), j);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A); }
  const st = await A.evaluate(j => ({ late: [...lateSet(j)], mark: [...document.querySelectorAll("#agenda .item")].filter(x => /Oil the top/.test(x.textContent)).map(x => /arrived late/.test(x.textContent)), other: [...document.querySelectorAll("#agenda .item")].filter(x => /arrived late/.test(x.textContent)).length }), j);
  check(st.late.length === 1 && st.mark[0] === true && st.other === 1, "the late line is marked, nothing else " + JSON.stringify(st));
  // A change of this device is not late.
  await A.evaluate(j => { const t = entryById("0390000000000000001"); updateLine(t.ref, x => { x.text = "Plane the boards again"; }); }, j);
  for (let i = 0; i < 2; i++) { await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(A); }
  check(await A.evaluate(j => lateSet(j).size, j) === 1, "the device's own change is not marked");
  // Opening the entry counts as seen.
  await A.evaluate(() => { const it = [...document.querySelectorAll("#agenda .item")].find(x => /Oil the top/.test(x.textContent)); const f = it.querySelector(".fold"); if (f) f.click(); else { selKey = it.dataset.key; seenLate(selKey); render(); } });
  await sleep(200);
  const gone = await A.evaluate(j => ({ n: lateSet(j).size, shown: [...document.querySelectorAll("#agenda .item")].some(x => /arrived late/.test(x.textContent)) }), j);
  check(gone.n === 0 && !gone.shown, "opening the entry clears the mark " + JSON.stringify(gone));
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
  await A.close();
}
