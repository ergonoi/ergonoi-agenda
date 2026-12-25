// Permissions of members in journals of version 4: a line counts by the permission its signer had
// at its revision; a guest's signing key follows the name; revisions beyond a permission can be
// revoked and go at compaction with their mark.
import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../agenda-core.js";

const J = "11111111-2222-3333-4444-555555555555";
const OWNER = "00000000000000aa", ALLY = "00000000000000bb", GUEST = "00000000000000dd";
const K1 = new Uint8Array(32).fill(1);
let revN = 5000n;
const rev = () => (((++revN) << 22n) | (5n << 12n)).toString().padStart(19, "0");
const b64u = u => Buffer.from(u).toString("base64url");
async function setup() {
  const p = {};
  for (const n of ["owner", "ally", "guest"]) p[n] = { sign: await C.newKeyPair("Ed25519"), box: await C.newKeyPair("X25519") };
  const W = (who, id, line) => C.writeV4Line(K1, 1, p[who].sign.priv, id, J, line);
  const member = (perm, at = rev()) => perm === "guest"
    ? W("owner", OWNER, `Member: guest ${ALLY} x25519:${b64u(p.ally.box.pub)} "Ally" ed25519:${b64u(p.ally.sign.pub)} #type-meta #id-${MID} #rev-${at}`)
    : W("owner", OWNER, `Member: ally ${ALLY} ${perm} ed25519:${b64u(p.ally.sign.pub)} x25519:${b64u(p.ally.box.pub)} "Ally" #type-meta #id-${MID} #rev-${at}`);
  const MID = rev();
  const lines = [
    await W("owner", OWNER, `Journal id: ${J} #journal-agenda #type-meta`),
    await W("owner", OWNER, `Journal version: ${C.V4_JOURNAL_VERSION} #type-meta`),
    await W("owner", OWNER, `Owner: ${OWNER} ed25519:${b64u(p.owner.sign.pub)} x25519:${b64u(p.owner.box.pub)} "Owner" #type-meta #id-${rev()} #rev-${rev()}`),
  ];
  return { p, W, member, lines };
}
const ctx = (p, known) => ({ journalId: J, ownerSignPub: p.owner.sign.pub, keys: new Map([[1, K1]]), known });

test("a lowered member's earlier lines keep counting; later ones beyond the permission do not", async () => {
  const { p, W, member, lines } = await setup();
  lines.push(await member("edit"));
  const tag = rev();
  lines.push(await W("ally", ALLY, `Tag: lead #type-meta #id-${tag} #rev-${tag}`));
  const own = rev();
  lines.push(await W("ally", ALLY, `Own entry #facet-x #id-${own} #rev-${own}`));
  lines.push(await member("contribute"));
  const tag2 = rev();
  lines.push(await W("ally", ALLY, `Tag: late #type-meta #id-${tag2} #rev-${tag2}`));
  const r = await C.readV4(lines, ctx(p));
  assert.ok(r.entries.has(tag), "the tag written while it could edit stays");
  assert.ok(r.entries.has(own));
  assert.ok(!r.entries.has(tag2), "a tag after the lowering does not count");
  assert.ok(r.beyond.some(L => L.entry.id === tag2), "and is evidently beyond the permission");
  assert.equal(r.members.get(ALLY).attr, "contribute");
});

test("set to reading only: earlier entries stay, later lines are beyond; the key stays known", async () => {
  const { p, W, member, lines } = await setup();
  lines.push(await member("contribute"));
  const a = rev();
  lines.push(await W("ally", ALLY, `Written as ally #facet-x #id-${a} #rev-${a}`));
  lines.push(await member("guest"));
  const b = rev();
  lines.push(await W("ally", ALLY, `Written as guest #facet-x #id-${b} #rev-${b}`));
  const r = await C.readV4(lines, ctx(p));
  assert.equal(r.members.get(ALLY).role, "guest");
  assert.ok(r.members.get(ALLY).sign, "the signing key of a guest is read from the tail");
  assert.ok(r.entries.has(a), "what it wrote while it could write stays");
  assert.ok(!r.entries.has(b));
  assert.equal(r.invalid.find(L => L.entry && L.entry.id === b).reason, "guest");
  assert.ok(r.unrevoked.some(L => L.entry.id === b));
});

test("a line dated back below a lowering, seen only after it, is beyond the permission", async () => {
  const { p, W, member, lines } = await setup();
  lines.push(await member("edit"));
  const before = rev();
  const low = await member("contribute");
  lines.push(low);
  const known = new Set(lines.map(l => l.trim().slice(-16)));
  lines.push(await W("ally", ALLY, `Tag: sneaked #type-meta #id-${before} #rev-${before}`));
  const r = await C.readV4(lines, ctx(p, known));
  assert.ok(!r.entries.has(before));
  assert.equal(r.invalid.find(L => L.entry && L.entry.id === before).reason, "dated back below a lowering");
  const first = await C.readV4(lines, ctx(p));
  assert.ok(first.entries.has(before), "a device reading for the first time cannot tell");
});

test("a revoked revision goes at compaction with its mark; the entry keeps its last valid revision", async () => {
  const { p, W, member, lines } = await setup();
  lines.push(await member("contribute"));
  const e = rev();
  lines.push(await W("owner", OWNER, `The owner's entry #facet-x #id-${e} #rev-${e}`));
  const bad = rev();
  lines.push(await W("ally", ALLY, `Changed by the ally #facet-x #id-${e} #rev-${bad} #base-${e}`));
  const r0 = await C.readV4(lines, ctx(p));
  assert.equal(r0.entries.get(e).entry.text, "The owner's entry");
  assert.ok(r0.unrevoked.some(L => L.entry.rev === bad));
  // A mark by the ally (not allowed to write it) is ignored; the owner's counts.
  lines.push(await W("ally", ALLY, `Revoked: ${e} ${bad} #revoked-2026-12-25 #type-meta #id-${rev()} #rev-${rev()}`));
  const r1 = await C.readV4(lines, ctx(p));
  assert.equal(r1.revoked.size, 0);
  lines.push(await W("owner", OWNER, `Revoked: ${e} ${bad} #revoked-2026-12-25 #type-meta #id-${rev()} #rev-${rev()}`));
  const r2 = await C.readV4(lines, ctx(p));
  assert.equal(r2.revoked.size, 1); assert.ok(!r2.unrevoked.some(L => L.entry.rev === bad), "the revision is revoked");
  const c = await C.compactV4(r2, { owner: true, epoch: 1, cutoff: "2000-01-01", movedCut: "2000-01-01", write: async () => null });
  const after = await C.readV4(c.stored, ctx(p));
  assert.ok(!c.stored.includes(r2.beyond.find(L => L.entry.rev === bad).stored), "the revoked revision is gone");
  assert.ok(![...after.entries.values()].some(x => /^Revoked:/.test(x.entry.text)), "the mark is gone with it");
  assert.equal(after.entries.get(e).entry.text, "The owner's entry");
  // A mark naming a valid revision is ignored and does not remove it.
  const ok = rev();
  lines.push(await W("owner", OWNER, `Valid #facet-x #id-${ok} #rev-${ok}`));
  lines.push(await W("owner", OWNER, `Revoked: ${ok} ${ok} #revoked-2026-12-25 #type-meta #id-${rev()} #rev-${rev()}`));
  const r3 = await C.readV4(lines, ctx(p));
  assert.ok(!r3.revoked.has(ok + " " + ok));
  const c3 = await C.compactV4(r3, { owner: true, epoch: 1, cutoff: "2000-01-01", movedCut: "2000-01-01", write: async () => null });
  assert.ok((await C.readV4(c3.stored, ctx(p))).entries.has(ok));
});
