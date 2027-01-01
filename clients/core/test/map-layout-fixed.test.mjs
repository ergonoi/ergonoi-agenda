// A fixed layout of a map journal (plan 020, stage 5): while the owner's line Map layout: fixed
// counts, a position written by anybody but the owner is not taken, except as the first
// position of a node; compaction keeps the revision whose position counts.
import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../agenda-core.js";

const J = "11111111-2222-3333-4444-666666666666";
const OWNER = "00000000000000aa", ALLY = "00000000000000bb";
const K1 = new Uint8Array(32).fill(1);
let revN = 9000n;
const rev = () => (((++revN) << 22n) | (5n << 12n)).toString().padStart(19, "0");
const b64u = u => Buffer.from(u).toString("base64url");
async function setup() {
  const p = {};
  for (const n of ["owner", "ally"]) p[n] = { sign: await C.newKeyPair("Ed25519"), box: await C.newKeyPair("X25519") };
  const W = (who, line) => C.writeV4Line(K1, 1, p[who].sign.priv, who === "owner" ? OWNER : ALLY, J, line);
  const lines = [
    await W("owner", `Journal id: ${J} #journal-map #type-meta`),
    await W("owner", `Journal version: ${C.V4_JOURNAL_VERSION} #type-meta`),
    await W("owner", `Owner: ${OWNER} ed25519:${b64u(p.owner.sign.pub)} x25519:${b64u(p.owner.box.pub)} "Owner" #type-meta #id-${rev()} #rev-${rev()}`),
    await W("owner", `Member: ally ${ALLY} edit ed25519:${b64u(p.ally.sign.pub)} x25519:${b64u(p.ally.box.pub)} "Ally" #type-meta #id-${rev()} #rev-${rev()}`),
  ];
  return { p, W, lines };
}
const ctx = p => ({ journalId: J, ownerSignPub: p.owner.sign.pub, keys: new Map([[1, K1]]) });

test("under a fixed layout an ally's move is not taken; its renaming is", async () => {
  const { p, W, lines } = await setup();
  const n = rev();
  lines.push(await W("owner", `Tent #facet-none #at-10,20 #id-${n} #rev-${n}`));
  const lay = rev();
  lines.push(await W("owner", `Map layout: fixed #type-meta #id-${lay} #rev-${lay}`));
  const r1 = rev();
  lines.push(await W("ally", `Big tent #facet-none #at-500,500,pinned #id-${n} #rev-${r1} #base-${n}`));
  const r = await C.readV4(lines, ctx(p));
  const x = r.entries.get(n);
  assert.equal(x.entry.text, "Big tent", "the content of the ally's revision counts");
  assert.equal(x.entry.tags.find(t => t.dim === "at").val, "10,20", "its position does not");
  assert.match(x.line, /#at-10,20 /);
  assert.equal(x.atFrom, n);
});

test("the owner moves; a new node of an ally takes its first position; a free layout takes moves again", async () => {
  const { p, W, lines } = await setup();
  const lay = rev();
  lines.push(await W("owner", `Map layout: fixed #type-meta #id-${lay} #rev-${lay}`));
  const a = rev();
  lines.push(await W("ally", `Stove #facet-none #at-1,2 #id-${a} #rev-${a}`));
  let r = await C.readV4(lines, ctx(p));
  assert.equal(r.entries.get(a).entry.tags.find(t => t.dim === "at").val, "1,2", "first position of a new node");
  const o = rev();
  lines.push(await W("owner", `Stove #facet-none #at-7,8 #id-${a} #rev-${o} #base-${a}`));
  const m = rev();
  lines.push(await W("ally", `Stove #facet-none #at-99,99 #id-${a} #rev-${m} #base-${o}`));
  r = await C.readV4(lines, ctx(p));
  assert.equal(r.entries.get(a).entry.tags.find(t => t.dim === "at").val, "7,8", "the owner's move counts, the ally's after it not");
  const free = rev();
  lines.push(await W("owner", `Map layout: free #type-meta #id-${lay} #rev-${free} #base-${lay}`));
  r = await C.readV4(lines, ctx(p));
  assert.equal(r.entries.get(a).entry.tags.find(t => t.dim === "at").val, "7,8", "a move made while fixed stays not taken");
  const m2 = rev();
  lines.push(await W("ally", `Stove #facet-none #at-3,3 #id-${a} #rev-${m2} #base-${m}`));
  r = await C.readV4(lines, ctx(p));
  assert.equal(r.entries.get(a).entry.tags.find(t => t.dim === "at").val, "3,3", "while free the ally moves");
});

test("only the owner's Map layout: line counts", async () => {
  const { p, W, lines } = await setup();
  const n = rev();
  lines.push(await W("owner", `Tent #facet-none #at-10,20 #id-${n} #rev-${n}`));
  const lay = rev();
  lines.push(await W("ally", `Map layout: fixed #type-meta #id-${lay} #rev-${lay}`));
  const r1 = rev();
  lines.push(await W("ally", `Tent #facet-none #at-5,5 #id-${n} #rev-${r1} #base-${n}`));
  const r = await C.readV4(lines, ctx(p));
  assert.ok(!r.entries.has(lay));
  assert.equal(r.entries.get(n).entry.tags.find(t => t.dim === "at").val, "5,5");
});

test("compaction keeps the revision whose position counts", async () => {
  const { p, W, lines } = await setup();
  const n = rev();
  lines.push(await W("owner", `Tent #facet-none #at-10,20 #id-${n} #rev-${n}`));
  const lay = rev();
  lines.push(await W("owner", `Map layout: fixed #type-meta #id-${lay} #rev-${lay}`));
  const o = rev();
  lines.push(await W("owner", `Tent #facet-none #at-40,40 #id-${n} #rev-${o} #base-${n}`));
  const m = rev();
  lines.push(await W("ally", `Tent two #facet-none #at-90,90 #id-${n} #rev-${m} #base-${o}`));
  const r = await C.readV4(lines, ctx(p));
  const c = await C.compactV4(r, { owner: true, epoch: 1, cutoff: "2000-01-01", movedCut: "2000-01-01", write: async () => null });
  const r2 = await C.readV4(c.stored, ctx(p));
  assert.equal(r2.entries.get(n).entry.tags.find(t => t.dim === "at").val, "40,40");
  assert.equal(r2.entries.get(n).entry.text, "Tent two");
});
