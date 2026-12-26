// A key line of a journal of version 4 that carries the role "own" (not "own4") still lets
// another device of the account take the journal over; views and the repair of tombstones
// do not treat the journal as lost meanwhile.
import { device, newAccount, joinAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  await A.evaluate(async () => { withJ("", () => { S.wc += "\nTag definition: home #facet-home #type-meta\nCook #facet-home\nView: Home | on home@ #type-meta"; }); await sync(); });
  const t = (await A.evaluate(() => moveToV4("", "Markus"))).id; await settled(A);
  for (let i = 0; i < 3; i++) { await A.evaluate(() => sync()); await sleep(300); await settled(A); }
  // The key line loses its role.
  await A.evaluate(async t => { withJ("", () => { S.wc = S.wc.split("\n").map(l => l.startsWith("Journal key: " + t + " own4 ") ? l.replace(" own4 ", " own ") : l).join("\n"); }); await sync(); }, t);
  check(await A.evaluate(t => keyLines().get(t) && keyLines().get(t).role === "own", t), "the key line names the journal of version 4 with the role own");
  const B = await device(b, { phone: true });
  await joinAccount(B, svc.url, await A.evaluate(() => withJ("", () => S.phrase)));
  let bid = "";
  for (let i = 0; i < 40 && !bid; i++) { await sleep(300); await B.evaluate(() => { sync(); }).catch(() => {}); bid = await B.evaluate(() => defaultMoved()); }
  check(bid === t, "the other device takes the journal of version 4 over and follows the move " + bid);
  let sw = 0;
  for (let i = 0; i < 30 && !sw; i++) { await sleep(300); await B.evaluate(() => { sync(); }).catch(() => {}); sw = await B.evaluate(() => { const v = viewByName("Home"); return v ? viewSwKeys(v).length : -1; }); }
  check(sw === 1, "the view shows its facet on the other device (" + sw + ")");
  check(!A.errors.length && !B.errors.length, "no page errors " + A.errors.concat(B.errors).join(" | "));
  await A.close(); await B.close();
}
