// Journals of version 4: deputy,
// claim, succession after 60 days without a sign of life, reclaim within 360 days.
import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../agenda-core.js";

const J = "11111111-2222-3333-4444-555555555555";
const OWNER = "00000000000000aa", EDIT = "00000000000000bb", CONTRIB = "00000000000000cc", EDIT2 = "00000000000000ee";
const K1 = new Uint8Array(32).fill(1);
const DAY = 86400000n;
let n = 0n;
// A revision on day d after the snowflake epoch, always higher within a day.
const at = (d, machine = 5) => (((BigInt(d) * DAY + (++n)) << 22n) | (BigInt(machine) << 12n)).toString().padStart(19, "0");
const b64u = u => Buffer.from(u).toString("base64url");
const NOW = Number(1704067200000n + 120n * DAY);

async function setup() {
  const p = {};
  for (const k of ["owner", "edit", "contrib", "edit2"]) p[k] = { sign: await C.newKeyPair("Ed25519"), box: await C.newKeyPair("X25519") };
  const id = { owner: OWNER, edit: EDIT, contrib: CONTRIB, edit2: EDIT2 };
  const W = (who, line) => C.writeV4Line(K1, 1, p[who].sign.priv, id[who], J, line);
  const ownerLine = (who, d, name = who) => W(who, `Owner: ${id[who]} ed25519:${b64u(p[who].sign.pub)} x25519:${b64u(p[who].box.pub)} "${name}" #type-meta #id-${at(d)} #rev-${at(d)}`);
  const lines = [
    await W("owner", `Journal id: ${J} #journal-agenda #type-meta`),
    await ownerLine("owner", 0),
    await W("owner", `Member: ally ${EDIT} edit ed25519:${b64u(p.edit.sign.pub)} x25519:${b64u(p.edit.box.pub)} "Edit" #type-meta #id-${at(0)} #rev-${at(0)}`),
    await W("owner", `Member: ally ${EDIT2} edit ed25519:${b64u(p.edit2.sign.pub)} x25519:${b64u(p.edit2.box.pub)} "Edit2" #type-meta #id-${at(0)} #rev-${at(0)}`),
    await W("owner", `Member: ally ${CONTRIB} contribute ed25519:${b64u(p.contrib.sign.pub)} x25519:${b64u(p.contrib.box.pub)} "Contrib" #type-meta #id-${at(0)} #rev-${at(0)}`),
  ];
  const read = (ls, now = NOW) => C.readV4(ls, { journalId: J, ownerSignPub: p.owner.sign.pub, keys: new Map([[1, K1]]), now });
  return { p, W, ownerLine, lines, read };
}
const reasonOf = (r, re) => (r.invalid.find(L => re.test(L.line)) || {}).reason;

test("the owner names a deputy; the deputy claims at any time and the former owner keeps its right", async () => {
  const { W, ownerLine, lines, read } = await setup();
  const dep = at(1);
  lines.push(await W("owner", `Deputy: ${CONTRIB} #type-meta #id-${at(1)} #rev-${at(1)}`));
  lines.push(await W("owner", `Deputy: ${EDIT} #type-meta #id-${dep} #rev-${dep}`));
  lines.push(await W("owner", `Entry of the owner #facet-x #id-${at(2)} #rev-${at(2)}`));
  lines.push(await ownerLine("edit", 3));
  lines.push(await W("owner", `Member: ally ${CONTRIB} edit ed25519:AAAA x25519:AAAA "Late" #type-meta #id-${at(4)} #rev-${at(4)}`));
  lines.push(await W("edit", `Deputy: ${EDIT2} #type-meta #id-${dep} #rev-${at(5)} #base-${dep}`));
  const r = await read(lines);
  assert.equal(reasonOf(r, /^Deputy: 00000000000000cc/), "deputy not an ally with edit");
  assert.equal(r.owner.id, EDIT, "the deputy's claim takes effect at once");
  assert.equal(r.founder, OWNER);
  assert.equal(r.deputy, EDIT2, "the new owner names its deputy");
  assert.deepEqual(r.formers.map(f => f.id), [OWNER]);
  assert.equal(reasonOf(r, /Late/), "not the owner", "the former owner no longer admits");
  assert.equal(r.members.get(CONTRIB).attr, "contribute");
});

test("succession: an ally with edit claims only after 60 days without a sign of life of owner and deputy", async () => {
  const { W, ownerLine, lines, read } = await setup();
  lines.push(await W("owner", `Entry #facet-x #id-${at(10)} #rev-${at(10)}`));
  lines.push(await ownerLine("edit2", 60));
  let r = await read(lines);
  assert.equal(r.owner.id, OWNER); assert.equal(reasonOf(r, /^Owner: 00000000000000ee/), "owner present");
  lines.push(await ownerLine("contrib", 80));
  lines.push(await ownerLine("edit", 71));
  r = await read(lines);
  assert.equal(r.owner.id, EDIT, "71 days after the newest sign of life");
  assert.equal(reasonOf(r, /^Owner: 00000000000000cc/), "not an ally with edit");
  assert.deepEqual(r.formers.map(f => f.id), [OWNER]);
});

test("the sign of life: Seen: lines and changes of entries both count", async () => {
  const { W, ownerLine, lines, read } = await setup();
  const e = at(1);
  lines.push(await W("owner", `Entry #facet-x #id-${e} #rev-${e}`));
  lines.push(await W("owner", `Seen: 2024-03-01T10:00:00Z sha256:${"0".repeat(64)} #type-meta #id-${at(20)} #rev-${at(20)}`));
  lines.push(await W("owner", `#removed-2024-04-01 #id-${e} #rev-${at(40)} #base-${e}`));
  lines.push(await ownerLine("edit", 90));
  let r = await read(lines);
  assert.equal(reasonOf(r, /^Owner: 00000000000000bb/), "owner present", "removing an entry on day 40 is a sign of life");
  lines.push(await ownerLine("edit2", 101));
  r = await read(lines);
  assert.equal(r.owner.id, EDIT2);
  assert.ok(r.signOfLife.owner >= Number(1704067200000n + 40n * DAY));
});

test("the deputy's absence counts too; a deputy who resigned claims like any ally", async () => {
  const { W, ownerLine, lines, read } = await setup();
  lines.push(await W("owner", `Deputy: ${EDIT} #type-meta #id-${at(1)} #rev-${at(1)}`));
  lines.push(await W("edit", `Entry of the deputy #facet-x #id-${at(30)} #rev-${at(30)}`));
  lines.push(await ownerLine("edit2", 75));
  let r = await read(lines);
  assert.equal(reasonOf(r, /^Owner: 00000000000000ee/), "owner present");
  lines.push(await W("edit", `Deputy resigned: ${EDIT} #type-meta #id-${at(76)} #rev-${at(76)}`));
  lines.push(await ownerLine("edit", 80));
  r = await read(lines);
  assert.equal(r.owner.id, EDIT, "79 days without a sign of life of the owner; it is no longer deputy");
  assert.equal(r.deputy, null);
});

test("reclaim within 360 days; the claimant becomes deputy again; not after a waiver or too late", async () => {
  const { W, ownerLine, lines, read } = await setup();
  lines.push(await W("owner", `Deputy: ${EDIT} #type-meta #id-${at(1)} #rev-${at(1)}`));
  lines.push(await ownerLine("edit", 2));
  lines.push(await W("edit", `Member removed: ${OWNER} epoch 2 stock sha256:${"0".repeat(64)} #type-meta #id-${at(3)} #rev-${at(3)}`));
  const base = [...lines];
  lines.push(await ownerLine("owner", 300));
  // Read on day 401: a line dated more than a day ahead of the reader's clock would not count.
  const LATER = Number(1704067200000n + 401n * DAY);
  let r = await read(lines, LATER);
  assert.equal(reasonOf(r, /^Member removed/), "former owner");
  assert.equal(r.owner.id, OWNER); assert.equal(r.deputy, EDIT); assert.deepEqual(r.formers, []);
  const late = [...base, await ownerLine("owner", 400)];
  r = await read(late, LATER);
  assert.equal(r.owner.id, EDIT); assert.equal(reasonOf(r, /^Owner: 00000000000000aa/), "reclaim too late");
  const waived = [...base, await W("owner", `Reclaim waived: ${OWNER} #type-meta #id-${at(100)} #rev-${at(100)}`), await ownerLine("owner", 200)];
  r = await read(waived, LATER);
  assert.equal(r.owner.id, EDIT); assert.equal(reasonOf(r, /^Owner: 00000000000000aa/), "reclaim waived");
});

test("compaction keeps every line of the chain of owners and deputies", async () => {
  const { W, ownerLine, lines, read } = await setup();
  const dep = at(1);
  lines.push(await W("owner", `Deputy: ${EDIT} #type-meta #id-${dep} #rev-${dep}`));
  lines.push(await ownerLine("edit", 2));
  lines.push(await W("edit", `Deputy: ${EDIT2} #type-meta #id-${dep} #rev-${at(3)} #base-${dep}`));
  const r = await read(lines);
  const c = await C.compactV4(r, { owner: true, epoch: 1, cutoff: "2000-01-01", movedCut: "2000-01-01", write: async () => null });
  const r2 = await read(c.stored);
  assert.equal(c.stored.length, lines.length);
  assert.equal(r2.owner.id, EDIT); assert.equal(r2.deputy, EDIT2);
});

test("an owner line dated back into a finished tenure, after the right to reclaim ended, counts only on a device that did not know the journal before (7b)", async () => {
  const { p, W, ownerLine, lines, read } = await setup();
  lines.push(await W("owner", `Deputy: ${EDIT} #type-meta #id-${at(1)} #rev-${at(1)}`));
  lines.push(await ownerLine("edit", 2));
  lines.push(await W("owner", `Reclaim waived: ${OWNER} #type-meta #id-${at(3)} #rev-${at(3)}`));
  const known = new Set(lines.map(C.lineFingerprint));
  const late = await W("owner", `Member: ally ${CONTRIB} edit ed25519:${b64u(p.contrib.sign.pub)} x25519:${b64u(p.contrib.box.pub)} "Contrib" #type-meta #id-${at(1)} #rev-${at(1)}`);
  const all = lines.concat([late]);
  const ctx = { journalId: J, ownerSignPub: p.owner.sign.pub, keys: new Map([[1, K1]]), now: NOW };
  const fresh = await C.readV4(all, ctx);
  assert.equal(fresh.members.get(CONTRIB).attr, "edit", "a device that sees the journal for the first time cannot tell");
  const r = await C.readV4(all, { ...ctx, known });
  assert.deepEqual(r.datedBack, [late]);
  assert.equal(r.members.get(CONTRIB).attr, "contribute");
  assert.equal(reasonOf(r, /"Contrib"/) , "dated back");
  const r2 = await C.readV4(all, { ...ctx, known: new Set(all.map(C.lineFingerprint)) });
  assert.equal(r2.datedBack, undefined, "known lines are not marked");
});
