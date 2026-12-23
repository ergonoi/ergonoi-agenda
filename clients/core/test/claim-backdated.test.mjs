// An ally with edit dates a claim back into an old gap of 60 days without a sign of life of
// the owner; the owner signed lines after it, so the claim does not count.
import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../agenda-core.js";
const J = "11111111-2222-3333-4444-555555555555";
const OWNER = "00000000000000aa", EDIT = "00000000000000bb";
const K1 = new Uint8Array(32).fill(1);
const DAY = 86400000n;
let n = 0n;
const at = (d, machine = 5) => (((BigInt(d) * DAY + (++n)) << 22n) | (BigInt(machine) << 12n)).toString().padStart(19, "0");
const b64u = u => Buffer.from(u).toString("base64url");
test("a claim dated back into a gap long ago takes the journal for good", async () => {
  const p = {}; for (const k of ["owner", "edit"]) p[k] = { sign: await C.newKeyPair("Ed25519"), box: await C.newKeyPair("X25519") };
  const id = { owner: OWNER, edit: EDIT };
  const W = (who, line) => C.writeV4Line(K1, 1, p[who].sign.priv, id[who], J, line);
  const ownerLine = (who, d, rev = at(d)) => W(who, `Owner: ${id[who]} ed25519:${b64u(p[who].sign.pub)} x25519:${b64u(p[who].box.pub)} "${who}" #type-meta #id-${rev} #rev-${rev}`);
  const lines = [
    await W("owner", `Journal id: ${J} #journal-agenda #type-meta`),
    await ownerLine("owner", 0),
    await W("owner", `Member: ally ${EDIT} edit ed25519:${b64u(p.edit.sign.pub)} x25519:${b64u(p.edit.box.pub)} "Edit" #type-meta #id-${at(0)} #rev-${at(0)}`),
  ];
  // The owner is present from day 70 to day 500, writing every ten days.
  for (let d = 70; d <= 500; d += 10) lines.push(await W("owner", `Entry ${d} #facet-x #id-${at(d)} #rev-${at(d)}`));
  const NOW = Number(1704067200000n + 505n * DAY);
  const read = (ls, known) => C.readV4(ls, { journalId: J, ownerSignPub: p.owner.sign.pub, keys: new Map([[1, K1]]), now: NOW, ...(known ? { known } : {}) });
  const before = await read(lines);
  assert.equal(before.owner.id, OWNER);
  // On day 505 the ally writes a claim dated day 65: 65 days after the owner's last line before it.
  lines.push(await ownerLine("edit", 65));
  const known = new Set(lines.slice(0, -1).map(s => s.trim().slice(-16)));
  const r = await read(lines, known);
  assert.equal(r.owner.id, OWNER, "a claim dated back must not take the journal");
});

test("the owner's lines cut off from the file still refute a claim on a device that kept them", async () => {
  const p = {}; for (const k of ["owner", "edit"]) p[k] = { sign: await C.newKeyPair("Ed25519"), box: await C.newKeyPair("X25519") };
  const id = { owner: OWNER, edit: EDIT };
  const W = (who, line) => C.writeV4Line(K1, 1, p[who].sign.priv, id[who], J, line);
  const ownerLine = (who, d, rev = at(d)) => W(who, `Owner: ${id[who]} ed25519:${b64u(p[who].sign.pub)} x25519:${b64u(p[who].box.pub)} "${who}" #type-meta #id-${rev} #rev-${rev}`);
  const lines = [
    await W("owner", `Journal id: ${J} #journal-agenda #type-meta`),
    await ownerLine("owner", 0),
    await W("owner", `Member: ally ${EDIT} edit ed25519:${b64u(p.edit.sign.pub)} x25519:${b64u(p.edit.box.pub)} "Edit" #type-meta #id-${at(0)} #rev-${at(0)}`),
  ];
  // The owner writes on days 10 to 100; someone cuts days 40 to 100 out of the file and the ally
  // claims on day 101, 61 days after the owner's last line left in the file.
  const late = [];
  for (let d = 10; d <= 100; d += 10) { const l = await W("owner", `Entry ${d} #facet-x #id-${at(d)} #rev-${at(d)}`); (d >= 40 ? late : lines).push(l); }
  lines.push(await ownerLine("edit", 101));
  const NOW = Number(1704067200000n + 102n * DAY);
  const ctx = { journalId: J, ownerSignPub: p.owner.sign.pub, keys: new Map([[1, K1]]), now: NOW };
  const plain = await C.readV4(lines, ctx);
  assert.equal(plain.owner.id, EDIT, "without the cut lines the claim counts");
  const kept = await C.readV4(lines, { ...ctx, evidence: late });
  assert.equal(kept.owner.id, OWNER, "the kept lines show the owner present");
  assert.ok(![...kept.entries.values()].some(x => /^Entry ([4-9]0|100)$/.test(x.entry.text)), "and they do not come back as entries");
});

test("a line dated more than a day ahead of the reader's clock does not count", async () => {
  const p = { owner: { sign: await C.newKeyPair("Ed25519"), box: await C.newKeyPair("X25519") } };
  const W = line => C.writeV4Line(K1, 1, p.owner.sign.priv, OWNER, J, line);
  const r0 = at(0);
  const lines = [
    await W(`Journal id: ${J} #journal-agenda #type-meta`),
    await W(`Owner: ${OWNER} ed25519:${b64u(p.owner.sign.pub)} x25519:${b64u(p.owner.box.pub)} "owner" #type-meta #id-${r0} #rev-${r0}`),
  ];
  const near = at(10), far = at(12);
  lines.push(await W(`Within a day #facet-x #id-${near} #rev-${near}`));
  lines.push(await W(`Two days ahead #facet-x #id-${far} #rev-${far}`));
  const NOW = Number(1704067200000n + 10n * DAY) - 3600000; // an hour before day 10
  const r = await C.readV4(lines, { journalId: J, ownerSignPub: p.owner.sign.pub, keys: new Map([[1, K1]]), now: NOW });
  const texts = [...r.entries.values()].map(x => x.entry.text);
  assert.ok(texts.includes("Within a day"));
  assert.ok(!texts.includes("Two days ahead"));
  assert.ok(r.invalid.some(L => L.reason === "dated ahead"));
});

test("a line new to a device and dated more than a week before its last reading does not count", async () => {
  const p = { owner: { sign: await C.newKeyPair("Ed25519"), box: await C.newKeyPair("X25519") } };
  const W = line => C.writeV4Line(K1, 1, p.owner.sign.priv, OWNER, J, line);
  const r0 = at(0);
  const lines = [
    await W(`Journal id: ${J} #journal-agenda #type-meta`),
    await W(`Owner: ${OWNER} ed25519:${b64u(p.owner.sign.pub)} x25519:${b64u(p.owner.box.pub)} "owner" #type-meta #id-${r0} #rev-${r0}`),
  ];
  for (const d of [20, 25]) { const r = at(d); lines.push(await W(`Day ${d} #facet-x #id-${r} #rev-${r}`)); }
  const known = new Set(lines.map(l => l.trim().slice(-16)));
  const LAST = Number(1704067200000n + 30n * DAY), NOW = Number(1704067200000n + 60n * DAY);
  // Arriving after the reading on day 30: one dated day 21 (dated back), one dated day 29 (within
  // a week), one dated day 45 (written while this device was away).
  const add = [];
  for (const d of [21, 29, 45]) { const r = at(d); add.push(await W(`Arrived ${d} #facet-x #id-${r} #rev-${r}`)); }
  const ctx = { journalId: J, ownerSignPub: p.owner.sign.pub, keys: new Map([[1, K1]]), now: NOW };
  const r = await C.readV4(lines.concat(add), { ...ctx, known, lastRead: LAST });
  const texts = [...r.entries.values()].map(x => x.entry.text);
  assert.ok(!texts.includes("Arrived 21"), "more than a week before the last reading: refused");
  assert.ok(texts.includes("Arrived 29") && texts.includes("Arrived 45"), "within the week, and after the reading: they count");
  assert.ok(texts.includes("Day 20"), "known lines count whatever their date");
  assert.equal((r.datedBack || []).length, 1);
  const first = await C.readV4(lines.concat(add), ctx);
  assert.ok([...first.entries.values()].some(x => x.entry.text === "Arrived 21"), "a first reading checks nothing");
});
