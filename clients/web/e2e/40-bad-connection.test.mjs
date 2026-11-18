// A slow, hanging or unreliable connection (architecture 7.7a): the app starts from what the
// device holds, every request has a time limit, an operation of the user does not wait for
// a hanging sync, a sync without connection is tried again soon, and lines whose answer was
// lost are not stored twice.
import { device, newAccount, addLine, check, sleep, settled } from "./lib.mjs";

const typeLine = async (p, line) => { await p.evaluate(() => { const i = document.getElementById("addLine"); i.value = ""; i.focus(); }); await p.type("#addLine", line); await p.keyboard.press("Enter"); };
const API = /\/(journal|append|members|backups|clip|undelete)(\?|$)/;

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url);
  await addLine(A, "Before the tunnel #facet-self");

  // The service stops answering: requests to it hang and get no answer at all.
  let hang = false;
  await A.setRequestInterception(true);
  A.on("request", r => { if (hang && API.test(r.url())) return; r.continue(); });
  hang = true;

  // A sync against a hanging service ends by itself, and says what it waits for.
  const t0 = Date.now();
  await A.evaluate(() => sync());
  const dt = (Date.now() - t0) / 1000;
  check(dt < 45, "a sync against a hanging service ends within its time limit: " + dt.toFixed(1) + " s");
  check(await A.evaluate(() => /waiting for a connection/.test(serverState)), "the state says that the app waits for a connection: " + await A.evaluate(() => serverState));
  check(await A.evaluate(() => netRetryTimer !== null && netRetry === 1 && !resyncWanted), "the next attempt is planned after 5 s, not at once");

  // While a sync hangs, an operation of the user does not wait for it.
  A.evaluate(() => sync()).catch(() => {});
  await sleep(500);
  const op = await A.evaluate(async () => { const t = Date.now(); await exclusive(async () => 1); return Date.now() - t; });
  check(op < 3000, "an operation cancels the hanging sync instead of waiting: " + op + " ms");
  await A.waitForFunction(() => !syncing, { timeout: 30000 }).catch(() => {});

  // Entries can be added without a connection; they appear at once and wait to be sent.
  await typeLine(A, "In the tunnel #facet-self");
  await sleep(500);
  const shown = await A.evaluate(() => [...document.querySelectorAll("#agenda .item .text")].some(x => x.textContent.includes("In the tunnel")));
  check(shown, "an entry added without a connection shows at once");

  // A restart without a connection: after the PIN the app comes up from the local copy.
  await A.evaluate(() => sessionStorage.clear());
  await A.reload();
  await A.waitForFunction(() => document.getElementById("dlgPin")?.open, { timeout: 15000 });
  await A.evaluate(() => { document.getElementById("pin1").value = "111111"; document.getElementById("pinOk").click(); });
  const t1 = Date.now();
  await A.waitForFunction(() => typeof S !== "undefined" && [...document.querySelectorAll("#agenda .item .text")].some(x => x.textContent.includes("Before the tunnel")), { timeout: 15000 }).catch(() => {});
  const up = Date.now() - t1;
  check(up < 5000, "after the PIN the app shows its entries from the device without waiting for the service: " + up + " ms");

  // The connection comes back: the next attempt sends what waited.
  hang = false;
  await A.evaluate(() => sync());
  await settled(A);
  const synced = await A.evaluate(() => ({ state: serverState, pending: S.outbox.length, stored: S.snap.includes("In the tunnel") }));
  check(synced.pending === 0 && synced.stored && /in sync/.test(synced.state), "back online, what waited is sent: " + JSON.stringify(synced));

  // An answer lost on the way: the lines reached the service, the device did not learn it.
  // The next sync does not store them a second time.
  // The app's own sync is held back while the line is typed, then the line is sent directly.
  await A.evaluate(async () => { while (syncing) await new Promise(r => setTimeout(r, 50)); syncing = true; });
  await typeLine(A, "Lost answer #facet-self");
  await sleep(300);
  const sentTwice = await A.evaluate(async () => {
    try {
      derive(true);
      const enc = [];
      for (const l of S.outbox) enc.push(await encryptLine(l));
      await serverBackend.append(enc);
    } finally { syncing = false; }
    const before = S.outbox.length;
    await sync();
    while (syncing) await new Promise(r => setTimeout(r, 50));
    const n = S.snap.split("\n").filter(l => l.includes("Lost answer")).length;
    return { before, n, pending: S.outbox.length };
  });
  check(sentTwice.before > 0 && sentTwice.n === 1 && sentTwice.pending === 0, "lines whose answer was lost are stored once: " + JSON.stringify(sentTwice));

  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
  await shellTest({ svc, b });
}

// The app itself on a hanging connection: a proxy in front of the service that can stop
// answering. With the app cached by its service worker, a reload shows the app after
// about three seconds (SHELL_WAIT) instead of waiting for the network.
export async function shellTest({ svc, b }) {
  const http = await import("node:http");
  let hangAll = false;
  const proxy = http.createServer(async (req, res) => {
    if (hangAll) return; // never answers
    const body = await new Promise(r => { const c = []; req.on("data", d => c.push(d)); req.on("end", () => r(Buffer.concat(c))); });
    try {
      const up = await fetch(svc.url.replace(/\/$/, "") + req.url, { method: req.method, headers: Object.fromEntries(Object.entries(req.headers).filter(([k]) => !["host", "connection", "content-length"].includes(k))), body: ["GET", "HEAD"].includes(req.method) ? undefined : body });
      res.writeHead(up.status, Object.fromEntries([...up.headers].filter(([k]) => !["content-encoding", "content-length", "transfer-encoding"].includes(k))));
      res.end(Buffer.from(await up.arrayBuffer()));
    } catch { res.writeHead(502); res.end(); }
  });
  await new Promise(r => proxy.listen(0, "127.0.0.1", r));
  const url = "http://127.0.0.1:" + proxy.address().port + "/";
  const P = await device(b, { width: 1280, height: 900 });
  await newAccount(P, url);
  await addLine(P, "Cached shell #facet-self");
  await P.waitForFunction(() => navigator.serviceWorker.controller !== null, { timeout: 15000 }).catch(() => {});
  check(await P.evaluate(() => navigator.serviceWorker.controller !== null), "the service worker controls the page");
  hangAll = true;
  const t0 = Date.now();
  await P.reload({ waitUntil: "domcontentloaded", timeout: 20000 }).catch(() => {});
  await P.waitForFunction(() => typeof S !== "undefined" && [...document.querySelectorAll("#agenda .item .text")].some(x => x.textContent.includes("Cached shell")), { timeout: 20000 }).catch(() => {});
  const dt = Date.now() - t0;
  check(dt < 8000, "with a hanging connection the app comes up from its cache: " + dt + " ms");
  hangAll = false;
  check(!P.errors.length, "no page errors " + P.errors.join(" | "));
  proxy.closeAllConnections && proxy.closeAllConnections();
  proxy.close();
}
