// Primary and secondary location of an account (plan 009, 6; decision 22, 2026-12-19):
// own journals lie in both; every new line reaches both; while the primary cannot be
// reached the client reads from and writes to the secondary, and merges both when the
// primary returns; deleting reaches both; a changed primary location gets a copy of every
// own journal first. (Before 0.9.79: further servers per journal.)
import { device, newAccount, check, sleep, settled, startService } from "./lib.mjs";

export default async function ({ b }) {
  const main = await startService(), second = await startService(), third = await startService();
  try { await run(main, second, third, b); } finally { main.stop(); second.stop(); third.stop(); }
}
async function run(main, second, third, b) {
  const A = await device(b, { width: 1400, height: 900 });
  // The test services speak plain http on 127.0.0.1; the page's policy allows only https
  // to other hosts, as a real location is.
  await A.setBypassCSP(true);
  await newAccount(A, main.url);
  const pu = main.url.replace(/\/$/, ""), su = second.url.replace(/\/$/, ""), tu = third.url.replace(/\/$/, "");
  const count = (u, j) => A.evaluate(async (u, j) => withJAsync(j, async () => { const r = await fetch(u + "/journal", { headers: await serverBackend.auth(), cache: "no-store" }); return r.status === 200 ? (await r.text()).split("\n").filter(Boolean).length : -r.status; }), u, j);
  const syncN = async (n = 2) => { for (let i = 0; i < n; i++) { await A.evaluate(() => sync()); await settled(A, 30000); await sleep(300); } };

  // The secondary location in Settings → Account.
  const set = (id, v) => A.evaluate(([id, v]) => { const el = $(id); el.value = v; el.dispatchEvent(new Event("change")); }, [id, v]);
  await set("cfgSecondary", su);
  await A.waitForFunction(() => /^Your journals are copied|^Not changed/.test($("cfgSecondaryMsg").textContent), { timeout: 20000 });
  check(/^Your journals are copied/.test(await A.evaluate(() => $("cfgSecondaryMsg").textContent)), "the secondary location is set");
  await syncN();
  const n0 = await count(pu, ""), m0 = await count(su, "");
  check(m0 > 0 && m0 === n0, "the default journal lies in both locations (" + n0 + " / " + m0 + ")");
  const list = await A.evaluate(() => { renderServers(""); return $("jSrvList").textContent; });
  check(/primary location/.test(list) && /secondary location · up to date/.test(list), "the journal dialog shows both: " + list);

  await A.evaluate(() => { $("addLine").value = "Mirrored entry #facet-work"; $("add").requestSubmit(); }); await sleep(800);
  await syncN(3);
  const n1 = await count(pu, ""), m1 = await count(su, "");
  check(n1 > n0 && m1 === n1, "a new line reaches both (" + n0 + " → " + n1 + " / " + m1 + ")");

  // A second own journal lies in both locations without further steps.
  check(!(await A.evaluate(async () => joinJournal(newPhrase("en"), true, "Mirrored", true))), "a second journal");
  const id = await A.evaluate(() => extraJournals()[0].id);
  await syncN(3);
  check(await count(su, id) > 0 && await count(su, id) === await count(pu, id), "the second journal lies in the secondary location too");

  // The primary location cannot be reached: read from and write to the secondary.
  const nb = await count(pu, ""), mb = await count(su, "");
  check(nb === mb, "both locations equal before the primary fails (" + nb + " / " + mb + ")");
  await A.setRequestInterception(true);
  let block = true;
  A.on("request", req => { if (block && req.url().startsWith(pu + "/")) req.abort("connectionrefused"); else req.continue(); });
  await A.evaluate(() => { $("addLine").value = "Written while the primary is away #facet-work"; $("add").requestSubmit(); }); await sleep(300);
  await syncN(2);
  const away = await A.evaluate(() => ({ fb: withJ("", () => LS.getItem(K("fellback"))), texts: withJ("", () => parseLines(S.wc).map(e => e.text)) }));
  check(away.fb && away.texts.includes("Written while the primary is away"), "the client turns to the secondary location: " + away.fb);
  const onSecond = await A.evaluate(async u => withJAsync("", async () => (await (await fetch(u + "/journal", { headers: await serverBackend.auth(), cache: "no-store" })).text()).split("\n").filter(Boolean).length), su);
  block = false;
  const onPrimary = await count(pu, "");
  check(onSecond > mb && onPrimary === nb, "the line is in the secondary location only (" + onSecond + " / " + onPrimary + ")");
  await syncN(3);
  const back = await A.evaluate(() => ({ fb: withJ("", () => LS.getItem(K("fellback"))), outbox: withJ("", () => S.outbox.length) }));
  const n2 = await count(pu, ""), m2 = await count(su, "");
  check(!back.fb && !back.outbox && n2 === m2 && n2 === onSecond, "the primary is back: both states merged, each line once (" + n2 + " / " + m2 + ") " + JSON.stringify(back));

  // A new primary location: every own journal is copied there first; the old one stays.
  await set("cfgServer", tu);
  await A.waitForFunction(() => /^Your journals are now kept|^Not changed/.test($("cfgServerMsg").textContent), { timeout: 30000 });
  const pm = await A.evaluate(() => $("cfgServerMsg").textContent);
  check(/^Your journals are now kept/.test(pm), "the primary location changes: " + pm);
  await syncN(2);
  const t0 = await count(tu, ""), t1 = await count(tu, id);
  check(t0 >= n2 && t1 > 0 && await count(pu, "") === n2, "both own journals lie in the new primary location, the old one is untouched (" + t0 + ", " + t1 + ")");
  const texts = await A.evaluate(() => withJ("", () => parseLines(S.wc).map(e => e.text)));
  check(texts.includes("Written while the primary is away"), "the journal reads from the new location");

  // Deleting reaches both locations.
  const hdr = await A.evaluate(j => withJ(j, () => authHeaders(S.keys)), id);
  await A.evaluate(j => openJournal(j), id); await sleep(300);
  await A.evaluate(() => { $("jDelete").click(); $("jDelete").click(); }); await sleep(1500);
  const gone = async u => A.evaluate(async (u, h) => (await fetch(u + "/journal", { headers: { ...h, "X-Agenda-Member": "0".repeat(64) } })).status, u, hdr);
  check(await gone(tu) === 410 && await gone(su) === 410, "deleting reaches both locations");

  // No secondary location: only the primary.
  await set("cfgSecondary", "");
  await A.waitForFunction(() => /^No secondary/.test($("cfgSecondaryMsg").textContent), { timeout: 10000 });
  check(await A.evaluate(() => mirrorServers("").length === 0), "without a secondary location only the primary is written");
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
}
