<script>
"use strict";
// ---------------------------------------------------------------------------
// Demo only: storage fallback and a simulated server (POST /append, GET /journal)
// ---------------------------------------------------------------------------
(function () {
  let ok = true;
  try { localStorage.setItem("__t", "1"); localStorage.removeItem("__t"); } catch { ok = false; }
  if (!ok) {
    const mem = {};
    const shim = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); },
      removeItem: k => { delete mem[k]; }, key: i => Object.keys(mem)[i] ?? null, get length() { return Object.keys(mem).length; } };
    try { Object.defineProperty(window, "localStorage", { value: shim }); } catch {}
  }
  const ls = window.localStorage;
  // Demo account: fixed phrase, keys precomputed with the derivation of spec 8.2.
  // The click dummy alone runs without a PIN (architecture 8.13).
  if (!ls.getItem("agenda.pin")) ls.setItem("agenda.pin", JSON.stringify({ v: 1, mode: "off", demo: true }));
  if (!ls.getItem("agenda.keys")) {
    ls.setItem("agenda.cfg", JSON.stringify({ mode: "server", server: "https://agenda.example.org" }));
    ls.setItem("agenda.phrase", "garden window river cable orbit maple quote harbor");
    ls.setItem("agenda.keys", JSON.stringify({"v":3,"level":"owner","enc":"pVJwKQJsXa3dsRGgw4ahaYQYd860bky/3cVWgAteta8=","r":"fa878dfee7060ecdb92ae657b9e9337732854dd7713306af9080a5d30e641c19","f":"7f5e7811d007e5b3d5476d","rh":"f1dc28f4e4dc63f3f96f39517dddfdd0e4f71758418f33ceb37867e6fc0f1cb0","w":"4da9ed4c11ef04cb793508bb33de6478174d2f8938daf10cc4eb6fe05d09fc62","d":"b31903e74378a70ff3a6ce12ef6c02c8709a322c881c61893a0f968029c324cd","priv":"Dr3aq/E8Pbeggu0DHq+YdH6Bi2XLpYZJ/mJ3Lnxn+wU=","acct":"773afe9bfb8aeb34d6a072f425e5f874f5d3d4d674dd09a83c885f2cb556ce22"}));
    ls.setItem("agenda.acct", "773afe9bfb8aeb34d6a072f425e5f874f5d3d4d674dd09a83c885f2cb556ce22");
  }
})();

window.DEMO = { online: true };

function demoIso(offset) {
  const d = new Date(); d.setDate(d.getDate() + offset);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

// One stored journal per account, computed from the request as the service does (spec
// 8.4); the demo account keeps the key "demo.server".
const DEMO_ACCT = "773afe9bfb8aeb34d6a072f425e5f874f5d3d4d674dd09a83c885f2cb556ce22";
const dhex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const dbytes = s => Uint8Array.from((s.match(/../g) || []).map(x => parseInt(x, 16)));
async function demoAcct(h) {
  const [scheme, val] = String(h.Authorization || "").split(" "), f = dbytes(String(h["X-Agenda-Fingerprint"] || ""));
  const sha = async b => new Uint8Array(await crypto.subtle.digest("SHA-256", b));
  let r = dbytes(val || "");
  if (scheme === "Delete") return dhex(await sha(new Uint8Array([...(await sha(r)).slice(0, 11), ...dbytes(h["X-Agenda-Read-Hash"] || "")])));
  if (scheme === "Write3") {
    const k = await crypto.subtle.importKey("raw", r, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    r = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode("ergonoi-agenda/v3/read")));
  }
  return dhex(await sha(new Uint8Array([...f, ...(await sha(r))])));
}
function demoKey(acct) { return !acct || acct === DEMO_ACCT ? "demo.server" : "demo.server." + acct.slice(0, 12); }
function demoJournal(acct) { return localStorage.getItem(demoKey(acct)) || ""; }

function demoSeed() {
  if (localStorage.getItem("demo.seeded")) return;
  localStorage.setItem("demo.seeded", "1");
  const seed = [
    `Quote for the kitchen renovation #date-${demoIso(-1)} #facet-work #focus-high #size-l #action-now #topic-quotes`,
    `Morning walk #date-${demoIso(-3)} #recurring-daily #facet-self`,
    `Training #date-${demoIso(0)} #time-11:55-13:15 #facet-self`,
    `Call the plumber #date-${demoIso(0)} #facet-self #action-required`,
    `Follow up on the supplier offer #date-${demoIso(0)} #facet-work #action-waiting`,
    `Renew library books #date-${demoIso(0)} #facet-family #focus-low`,
    `Sort tax documents #date-${demoIso(0)} #facet-self #topic-taxes`,
    `Order printer paper #date-${demoIso(0)} #facet-work`,
    `Plan the school trip packing list #date-${demoIso(0)} #facet-family`,
    `Breakfast with the neighbours #date-${demoIso(1)} #time-08:00 #facet-family`,
    `Pick up the parcel #date-${demoIso(1)} #time-15:00 #facet-self #review-needed`,
    `Contact the camera vendor about the trial #date-${demoIso(2)} #facet-work #topic-partners`,
    `Tidy the workbench #date-${demoIso(3)} #time-1h #facet-work`,
    `Trade fair #date-${demoIso(10)} #date-${demoIso(12)} #time-09:00-17:00 #facet-work`,
    `Book the summer holiday #date-${demoIso(45)} #facet-family`,
    `Tag definition: annual tax return #date-3000-12-31 #facet-self #topic-taxes`,
  ];
  // Plain lines go into the working copy; the client encrypts and sends them.
  localStorage.setItem("agenda.wc", seed.join("\n"));
}

// Simulated relay (spec 8.4): stores encrypted lines, never decrypts.
function demoEtag(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return '"' + (h >>> 0).toString(16) + '"'; }

window.fetch = async function (url, opts = {}) {
  await new Promise(r => setTimeout(r, 120));
  if (!window.DEMO.online) throw new TypeError("Failed to fetch");
  const u = String(url), m = (opts.method || "GET").toUpperCase(), h = opts.headers || {};
  const token = u.endsWith("/health") ? "" : await demoAcct(h), dk = demoKey(token);
  const body = demoJournal(token), etag = demoEtag(body);
  const valid = t => t.split("\n").filter(Boolean).every(l => /^[A-Za-z0-9+/]+={0,2}$/.test(l));
  if (u.endsWith("/health")) return new Response(JSON.stringify({ service: "ergonoi-agenda", version: APP_VERSION }), { status: 200, headers: { "Content-Type": "application/json" } });
  if (u.endsWith("/append") && m === "POST") {
    if (!valid(String(opts.body || ""))) return new Response("invalid line format", { status: 400 });
    localStorage.setItem(dk, body + String(opts.body || ""));
    return new Response(null, { status: 204, headers: { ETag: demoEtag(demoJournal(token)) } });
  }
  if (u.endsWith("/journal") && m === "GET") {
    if (h["If-None-Match"] === etag) return new Response(null, { status: 304, headers: { ETag: etag } });
    return new Response(body, { status: 200, headers: { "Content-Type": "text/plain", ETag: etag } });
  }
  if (u.endsWith("/journal") && m === "PUT") {
    if (h["If-Match"] !== etag) return new Response("journal changed", { status: 412 });
    localStorage.setItem(dk, String(opts.body || ""));
    return new Response(null, { status: 204, headers: { ETag: demoEtag(demoJournal(token)) } });
  }
  if (u.endsWith("/journal") && m === "DELETE") { localStorage.removeItem(dk); return new Response(null, { status: 204 }); }
  return new Response("not found", { status: 404 });
};
demoSeed();
</script>
