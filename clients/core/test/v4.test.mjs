// Journals of version 4: the reader, with journals built by the
// test writer.
import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../agenda-core.js";

const J = "11111111-2222-3333-4444-555555555555";
const OWNER = "00000000000000aa", EDIT = "00000000000000bb", CONTRIB = "00000000000000cc", GUEST = "00000000000000dd";
const K1 = new Uint8Array(32).fill(1), K2 = new Uint8Array(32).fill(2);
let revN = 1000n;
// Snowflakes of machine 5 (or another), always higher.
const rev = (machine = 5) => (((++revN) << 22n) | (BigInt(machine) << 12n)).toString().padStart(19, "0");

async function people() {
  const p = {};
  for (const n of ["owner", "edit", "contrib", "guest", "stranger"]) p[n] = { sign: await C.newKeyPair("Ed25519"), box: await C.newKeyPair("X25519") };
  return p;
}
const b64u = u => Buffer.from(u).toString("base64url");
async function base(p) {
  const W = (who, id, line, K = K1, ep = 1) => C.writeV4Line(K, ep, p[who].sign.priv, id, J, line);
  const lines = [
    await W("owner", OWNER, `Journal id: ${J} #journal-agenda #type-meta`),
    await W("owner", OWNER, `Journal version: ${C.V4_JOURNAL_VERSION} #type-meta`),
    await W("owner", OWNER, `Owner: ${OWNER} ed25519:${b64u(p.owner.sign.pub)} x25519:${b64u(p.owner.box.pub)} "Owner" #type-meta #id-${rev()} #rev-${rev()}`),
    await W("owner", OWNER, `Member: ally ${EDIT} edit ed25519:${b64u(p.edit.sign.pub)} x25519:${b64u(p.edit.box.pub)} "Edit" #type-meta #id-${rev()} #rev-${rev()}`),
    await W("owner", OWNER, `Member: ally ${CONTRIB} contribute ed25519:${b64u(p.contrib.sign.pub)} x25519:${b64u(p.contrib.box.pub)} "Contrib" #type-meta #id-${rev()} #rev-${rev()}`),
    await W("owner", OWNER, `Member: guest ${GUEST} x25519:${b64u(p.guest.box.pub)} "Guest" #type-meta #id-${rev()} #rev-${rev()}`),
  ];
  return { W, lines };
}
const ctx = (p, keys = new Map([[1, K1]]), boxPriv = null) => ({ journalId: J, ownerSignPub: p.owner.sign.pub, keys, boxPriv });

test("owner, members and roles are read from lines signed by the owner", async () => {
  const p = await people(), { W, lines } = await base(p);
  lines.push(await W("edit", EDIT, `Member: ally ${EDIT} edit ed25519:${b64u(p.stranger.sign.pub)} x25519:${b64u(p.stranger.box.pub)} "Forged" #type-meta #id-${rev()} #rev-${rev()}`));
  const r = await C.readV4(lines, ctx(p));
  assert.equal(r.owner.id, OWNER);
  assert.deepEqual([...r.members.keys()].sort(), [EDIT, CONTRIB, GUEST].sort());
  assert.equal(r.members.get(EDIT).name, "Edit", "a member line not signed by the owner does not count");
  assert.equal(r.members.get(CONTRIB).attr, "contribute");
  assert.equal(r.members.get(GUEST).sign, null);
  assert.ok(r.invalid.some(L => L.reason === "not the owner"));
});

test("revisions follow the roles; strangers, guests and forged signatures are invalid", async () => {
  const p = await people(), { W, lines } = await base(p);
  const a = rev(), b = rev();
  lines.push(await W("contrib", CONTRIB, `Own entry #facet-x #id-${a} #rev-${a}`));
  lines.push(await W("edit", EDIT, `Entry of edit #facet-x #id-${b} #rev-${b}`));
  lines.push(await W("contrib", CONTRIB, `Changed by contrib #facet-x #id-${b} #rev-${rev()} #base-${b}`));
  lines.push(await W("guest", GUEST, `By the guest #facet-x #id-${rev()} #rev-${rev()}`));
  lines.push(await W("stranger", "00000000000000ee", `By a stranger #facet-x #id-${rev()} #rev-${rev()}`));
  lines.push(await W("stranger", EDIT, `Forged as edit #facet-x #id-${rev()} #rev-${rev()}`));
  lines.push(await W("edit", EDIT, `Member: guest ${EDIT} x25519:AAAA "x" #type-meta #id-${rev()} #rev-${rev()}`));
  lines.push(await W("edit", EDIT, `Tag: lead #type-meta #id-${rev()} #rev-${rev()}`));
  lines.push(await W("contrib", CONTRIB, `Tag: other #type-meta #id-${rev()} #rev-${rev()}`));
  const r = await C.readV4(lines, ctx(p));
  assert.equal(r.entries.get(a).entry.text, "Own entry");
  assert.equal(r.entries.get(b).entry.text, "Entry of edit", "contribute on a foreign entry is a proposal");
  const reasons = r.invalid.map(L => L.reason);
  for (const why of ["foreign entry", "guest", "not a member", "signature", "not the owner", "owner or edit only"]) assert.ok(reasons.includes(why), why + " in " + reasons.join(", "));
  assert.ok([...r.entries.values()].some(e => e.entry.text === "Tag: lead"));
});

test("raw lines, foreign lines and lines in the wrong epoch", async () => {
  const p = await people(), { W, lines } = await base(p);
  lines.push("Typed into the file #facet-x");
  lines.push(await C.writeV4Line(new Uint8Array(32).fill(9), 1, p.owner.sign.priv, OWNER, J, "Other key #facet-x"));
  const key2 = await crypto.subtle.importKey("raw", K1, "AES-GCM", false, ["encrypt"]);
  lines.push(await C.encryptWith(key2, await C.signLine(C.LINE_CONTEXT, p.owner.sign.priv, J, 2, OWNER, `Says epoch 2 #facet-x #id-${rev()} #rev-${rev()}`)));
  lines.push(await C.encryptWith(key2, `Unsigned #facet-x #id-${rev()} #rev-${rev()}`));
  const r = await C.readV4(lines, ctx(p));
  assert.equal(r.raw.length, 1); assert.equal(r.raw[0].stored, "Typed into the file #facet-x");
  assert.equal(r.foreign.length, 1);
  assert.ok(r.invalid.some(L => L.reason === "epoch") && r.invalid.some(L => L.reason === "unsigned"));
  assert.ok(![...r.entries.values()].some(e => /Says epoch 2|Unsigned/.test(e.entry.text)));
});

test("a signed line copied into another journal is invalid", async () => {
  const p = await people(), { W, lines } = await base(p);
  const other = await C.writeV4Line(K1, 1, p.owner.sign.priv, OWNER, "another-journal", `Copied #facet-x #id-${rev()} #rev-${rev()}`);
  const r = await C.readV4([...lines, other], ctx(p));
  assert.ok(r.invalid.some(L => L.stored === other.trim() && L.reason === "signature"));
});

test("removal of a member: its later lines and unconfirmed older lines are invalid", async () => {
  const p = await people(), { W, lines } = await base(p);
  const old = await W("contrib", CONTRIB, `Before removal #facet-x #id-${rev()} #rev-${rev()}`);
  lines.push(old);
  const stock = await C.stockHash(lines);
  const W2 = (who, id, line) => C.writeV4Line(K2, 2, p[who].sign.priv, id, J, line);
  lines.push(await W2("owner", OWNER, `Member removed: ${CONTRIB} epoch 2 stock sha256:${stock} #type-meta #id-${rev()} #rev-${rev()}`));
  lines.push(await W2("edit", EDIT, `After removal by edit #facet-x #id-${rev()} #rev-${rev()}`));
  const late = await W2("contrib", CONTRIB, `Removed member writes on #facet-x #id-${rev()} #rev-${rev()}`);
  const keys = new Map([[1, K1], [2, K2]]);
  let r = await C.readV4([...lines, late], ctx(p, keys));
  const texts = [...r.entries.values()].map(e => e.entry.text);
  assert.ok(texts.includes("Before removal") && texts.includes("After removal by edit"));
  assert.ok(r.invalid.some(L => L.stored === late.trim() && L.reason === "removed"));
  // The removed member adds a line under the old key afterwards: the stock no longer matches.
  const sneaked = await W("contrib", CONTRIB, `Sneaked in with an old rev #facet-x #id-${rev()} #rev-${rev()}`);
  r = await C.readV4([...lines, sneaked], ctx(p, keys));
  assert.ok(r.invalid.some(L => L.stored === sneaked.trim() && L.reason === "not in the stock of its epoch"));
  assert.ok(![...r.entries.values()].some(e => e.entry.text === "Sneaked in with an old rev"));
});

test("sealed lines: Key from the owner opens for its recipient only; Join is signed by the newcomer", async () => {
  const p = await people(), { lines } = await base(p);
  const W1 = b64u(new Uint8Array(24).fill(7));
  lines.push(await C.sealV4Line(p.edit.box.pub, p.owner.sign.priv, OWNER, 1, J, `Key: ${EDIT} 1 ${b64u(K1)} ${W1}`));
  lines.push(await C.sealV4Line(p.edit.box.pub, p.stranger.sign.priv, OWNER, 1, J, `Key: ${EDIT} 1 ${b64u(K2)} ${W1}`));
  lines.push(await C.sealV4Line(p.owner.box.pub, p.stranger.sign.priv, "00000000000000ee", 1, J, `Join: guest "New" ed25519:${b64u(p.stranger.sign.pub)} x25519:${b64u(p.stranger.box.pub)}`));
  lines.push(await C.sealV4Line(p.owner.box.pub, p.guest.sign.priv, "00000000000000ef", 1, J, `Join: guest "Lies" ed25519:${b64u(p.stranger.sign.pub)} x25519:${b64u(p.stranger.box.pub)}`));
  const forEdit = await C.readV4(lines, ctx(p, undefined, p.edit.box.priv));
  assert.equal(forEdit.keysFound.length, 1); assert.deepEqual([...forEdit.keysFound[0].K], [...K1]);
  assert.equal(forEdit.keysFound[0].place, W1);
  assert.equal(forEdit.joins.length, 0, "join requests are not for the ally");
  const forOwner = await C.readV4(lines, ctx(p, undefined, p.owner.box.priv));
  assert.equal(forOwner.joins.length, 1); assert.equal(forOwner.joins[0].name, "New");
  assert.equal(forOwner.keysFound.length, 0);
  assert.equal((await C.readV4(lines, ctx(p, undefined, p.guest.box.priv))).keysFound.length, 0);
});

test("order of revisions: a change on its predecessor counts even with a clock behind", async () => {
  const p = await people(), { W, lines } = await base(p);
  const id = rev(), r1 = rev();
  const behind = (((1000n) << 22n) | (7n << 12n)).toString().padStart(19, "0"); // far in the past
  lines.push(await W("edit", EDIT, `First #facet-x #id-${id} #rev-${r1}`));
  lines.push(await W("owner", OWNER, `Second, clock behind #facet-x #id-${id} #rev-${behind} #base-${r1}`));
  const r = await C.readV4(lines, ctx(p));
  const e = r.entries.get(id);
  assert.equal(e.entry.text, "Second, clock behind");
  assert.ok(BigInt(e.validRev) > BigInt(r1));
  assert.equal(e.author, EDIT); assert.equal(e.changedBy, OWNER);
});

test("concurrent revisions (010, rule 6): owner, then author, then the highest valid rev; the other kept", async () => {
  const p = await people(), { W, lines } = await base(p);
  const id = rev(), r1 = rev();
  lines.push(await W("contrib", CONTRIB, `Contrib's entry #facet-x #id-${id} #rev-${r1}`));
  const future = (((revN + 10_000_000n) << 22n) | (5n << 12n)).toString().padStart(19, "0");
  lines.push(await W("edit", EDIT, `Edit with a clock ahead #facet-x #id-${id} #rev-${future} #base-${r1}`));
  lines.push(await W("contrib", CONTRIB, `Author's change #facet-x #id-${id} #rev-${rev()} #base-${r1}`));
  let r = await C.readV4(lines, ctx(p));
  assert.equal(r.entries.get(id).entry.text, "Author's change");
  assert.deepEqual(r.entries.get(id).alternatives.map(e => e.text), ["Edit with a clock ahead"]);
  lines.push(await W("owner", OWNER, `Owner's change #facet-x #id-${id} #rev-${rev()} #base-${r1}`));
  r = await C.readV4(lines, ctx(p));
  assert.equal(r.entries.get(id).entry.text, "Owner's change");
});

test("removal for good (014, 13): author or owner; earlier revisions go", async () => {
  const p = await people(), { W, lines } = await base(p);
  const a = rev(), b = rev();
  lines.push(await W("contrib", CONTRIB, `Will go #facet-x #id-${a} #rev-${a}`));
  lines.push(await W("contrib", CONTRIB, `#removed-2026-12-13 #id-${a} #rev-${rev()} #base-${a}`));
  lines.push(await W("owner", OWNER, `Stays #facet-x #id-${b} #rev-${b}`));
  lines.push(await W("contrib", CONTRIB, `#removed-2026-12-13 #id-${b} #rev-${rev()} #base-${b}`));
  const r = await C.readV4(lines, ctx(p));
  assert.equal(r.entries.get(a).removed, "2026-12-13"); assert.equal(r.entries.get(a).entry.text, "");
  assert.equal(r.entries.get(b).entry.text, "Stays");
  assert.ok(r.invalid.some(L => L.reason === "foreign entry" || L.reason === "removal not allowed"));
});

test("sequence numbers: gaps per member and device, floors, a number used twice", async () => {
  const p = await people(), { W, lines } = await base(p);
  for (const n of [1, 2, 4]) lines.push(await W("edit", EDIT, `Seq ${n} #facet-x #seq-${n} #id-${rev(3)} #rev-${rev(3)}`));
  for (const n of [1, 2]) lines.push(await W("edit", EDIT, `Other device ${n} #facet-x #seq-${n} #id-${rev(4)} #rev-${rev(4)}`));
  lines.push(await W("contrib", CONTRIB, `Twice A #facet-x #seq-1 #id-${rev(6)} #rev-${rev(6)}`));
  lines.push(await W("contrib", CONTRIB, `Twice B #facet-x #seq-1 #id-${rev(6)} #rev-${rev(6)}`));
  let r = await C.readV4(lines, ctx(p));
  assert.deepEqual(r.gaps, [{ member: EDIT, machine: 3, missing: [3] }]);
  assert.ok(r.invalid.some(L => L.reason === "sequence number used twice" && /Twice B/.test(L.line)));
  lines.push(await W("owner", OWNER, `Seq floor: ${EDIT} 3 4 #type-meta #id-${rev()} #rev-${rev()}`));
  r = await C.readV4(lines, ctx(p));
  assert.deepEqual(r.gaps, [], "numbers below the floor are no gaps");
});

test("the place line names journal, epoch and account", async () => {
  const p = await people(), { W, lines } = await base(p);
  lines.push(await W("owner", OWNER, `Place: ${J} 1 abcdef0123 #type-meta #id-${rev()} #rev-${rev()}`));
  lines.push(await W("edit", EDIT, `Place: ${J} 1 badbadbad0 #type-meta #id-${rev()} #rev-${rev()}`));
  const r = await C.readV4(lines, ctx(p));
  assert.deepEqual(r.place, { epoch: 1, account: "abcdef0123" });
});

test("keys of version 4: from the words, the same on every device; R as the service derives it", async () => {
  const words = "abandon ability able about above absent absorb abstract";
  const a = await C.deriveKeysV4(words), b = await C.deriveKeysV4(words);
  assert.equal(a.f, "a725307f63932fa1e3a1bb");
  assert.equal(Buffer.from(a.signPub).toString("hex"), Buffer.from(b.signPub).toString("hex"));
  assert.notEqual((await C.deriveKeysV(words)).f, a.f, "version 3 and 4 of the same words differ");
  const W1 = await C.placeW(a.P, 1), W2 = await C.placeW(a.P, 2);
  assert.notEqual(Buffer.from(W1).toString("hex"), Buffer.from(W2).toString("hex"), "every epoch has its own place");
  const p1 = await C.placeOf(W1, a.f);
  assert.equal(p1.acct.length, 64);
  // The service's vector (server/auth_test.go): W = 00 01 … 1f gives this R in version 4.
  const vec = await C.placeOf(Uint8Array.from({ length: 32 }, (_, i) => i), a.f);
  assert.equal(vec.r, "7da698cba893249ae5027c27519440c33460bfbcad9e5bbf073e6d55c569eb96");
  // The owner's own Key: line opens with the X25519 key from its words.
  const K = crypto.getRandomValues(new Uint8Array(32)), owner = "0123456789abcdef";
  const sealed = await C.sealV4Line(a.boxPub, a.signSeed, owner, 1, J, `Key: ${owner} 1 ${b64u(K)} ${b64u(W1)}`);
  const r = await C.readV4([sealed, await C.writeV4Line(K, 1, a.signSeed, owner, J, `Owner: ${owner} ed25519:${b64u(a.signPub)} x25519:${b64u(a.boxPub)} "Me" #type-meta #id-${rev()} #rev-${rev()}`)], { journalId: J, ownerSignPub: b.signPub, keys: new Map([[1, K]]), boxPriv: b.boxPriv });
  assert.equal(r.keysFound.length, 1); assert.equal(r.owner.id, owner);
});

test("lines of version 4 have at least two blocks; one block written by 0.9.72 is still read", async () => {
  const p = await people(), { lines } = await base(p);
  const size = l => Buffer.from(l, "base64").length;
  for (const l of lines) assert.ok(size(l) >= C.NONCE + C.GCM_TAG + 2 * C.PAD, "journal line of at least two blocks");
  const sealed = await C.sealV4Line(p.edit.box.pub, p.owner.sign.priv, OWNER, 1, J, `Key: ${EDIT} 1 ${b64u(K1)} ${b64u(K2)}`);
  assert.equal(size(sealed), 48 + 2 * C.PAD, "a Key line is sealed in two blocks, as a join request");
  // One block, as 0.9.72 wrote it.
  const plain = await C.signLine("ergonoi-agenda-line-v1", p.owner.sign.priv, J, 1, OWNER, `Tag: a #type-meta`);
  const key = await crypto.subtle.importKey("raw", K1, "AES-GCM", false, ["encrypt", "decrypt"]);
  const one = await C.encryptWith(key, plain);
  assert.equal(size(one), C.NONCE + C.GCM_TAG + C.PAD);
  const r = await C.readV4([...lines, one], ctx(p));
  assert.ok(r.lines.find(L => L.stored === one).valid, "a line of one block stays valid");
});

test("codes of version 4: round trip, secrets only after the second dot; before admission the code names the owner", async () => {
  const p = await people(), { lines } = await base(p);
  const R = new Uint8Array(32).fill(7);
  const code = C.memberCodeOf({ role: "ally-contribute", id: "0123456789ab", f: "00112233445566778899aa", epoch: 1, r: Buffer.from(R).toString("hex"), ownerId: OWNER, ownerSign: p.owner.sign.pub, ownerBox: p.owner.box.pub, jid: J });
  assert.equal(C.codeKind(code), "member4");
  const c = C.parseMemberCode(code);
  assert.deepEqual([c.role, c.id, c.epoch, c.ownerId, c.jid, c.secret], ["ally-contribute", "0123456789ab", 1, OWNER, J, null]);
  assert.deepEqual(Buffer.from(c.ownerBox), Buffer.from(p.owner.box.pub));
  const full = C.memberSecretOf(code, p.contrib.sign.priv, p.contrib.box.priv, CONTRIB);
  assert.equal(C.codeKind(full), "member4");
  const c2 = C.parseMemberCode(full);
  assert.equal(c2.secret.me, CONTRIB); assert.equal(c2.code, code);
  // The join request: two blocks, opened and verified by the owner.
  const join = await C.sealV4Line(p.owner.box.pub, p.contrib.sign.priv, CONTRIB, 1, J, `Join: ally-contribute "Maximilian Mustermann" ed25519:${b64u(p.contrib.sign.pub)} x25519:${b64u(p.contrib.box.pub)}`);
  assert.equal(Buffer.from(join, "base64").length, 48 + 2 * C.PAD);
  const ro = await C.readV4([...lines, join], ctx(p, new Map([[1, K1]]), p.owner.box.priv));
  assert.equal(ro.joins.length, 1); assert.equal(ro.joins[0].name, "Maximilian Mustermann");
  // The future member, admitted: no content key yet, but the owner id from the code.
  const key = await C.sealV4Line(p.contrib.box.pub, p.owner.sign.priv, OWNER, 1, J, `Key: ${CONTRIB} 1 ${b64u(K1)} ${b64u(K2)}`);
  const pending = await C.readV4([...lines, join, key], { journalId: J, ownerSignPub: p.owner.sign.pub, ownerId: OWNER, keys: new Map(), boxPriv: p.contrib.box.priv });
  assert.equal(pending.keysFound.length, 1); assert.equal(pending.keysFound[0].member, CONTRIB);
  const strange = await C.readV4([...lines, join, key], { journalId: J, ownerSignPub: p.owner.sign.pub, ownerId: OWNER, keys: new Map(), boxPriv: p.stranger.box.priv });
  assert.equal(strange.keysFound.length, 0, "nobody else opens it");
});

test("proposals: open by their author, decided by the author of the entry or the owner", async () => {
  const p = await people(), { W, lines } = await base(p);
  const e = rev(), p1 = rev(), p2 = rev(), p3 = rev();
  lines.push(await W("edit", EDIT, `Entry of edit #facet-x #id-${e} #rev-${e}`));
  // Two proposals of contribute on the entry of edit.
  lines.push(await W("contrib", CONTRIB, `Entry of edit, better #facet-x #link-refer-${e} #decision-open #id-${p1} #rev-${p1}`));
  lines.push(await W("contrib", CONTRIB, `Entry of edit, other #facet-x #link-refer-${e} #decision-open #id-${p2} #rev-${p2}`));
  // The author of the entry accepts the first; contribute cannot decide its own.
  const a1 = rev();
  lines.push(await W("edit", EDIT, `Entry of edit, better #facet-x #link-refer-${e} #decision-accepted #done-2026-12-16 #id-${p1} #rev-${a1} #base-${p1}`));
  lines.push(await W("edit", EDIT, `Entry of edit, better #facet-x #id-${e} #rev-${rev()} #base-${e}`));
  lines.push(await W("contrib", CONTRIB, `Entry of edit, other #facet-x #link-refer-${e} #decision-accepted #done-2026-12-16 #id-${p2} #rev-${rev()} #base-${p2}`));
  // The owner rejects the second; the author's later acceptance does not count.
  lines.push(await W("owner", OWNER, `Entry of edit, other #facet-x #link-refer-${e} #decision-rejected #done-2026-12-16 #id-${p2} #rev-${rev()} #base-${p2}`));
  lines.push(await W("edit", EDIT, `Entry of edit, other #facet-x #link-refer-${e} #decision-accepted #done-2026-12-16 #id-${p2} #rev-${rev()} #base-${p2}`));
  // A third member may not decide.
  lines.push(await W("contrib", CONTRIB, `Proposal again #facet-x #link-refer-${e} #decision-open #id-${p3} #rev-${p3}`));
  lines.push(await W("guest", GUEST, `Proposal again #facet-x #link-refer-${e} #decision-rejected #id-${p3} #rev-${rev()} #base-${p3}`));
  const r = await C.readV4(lines, ctx(p));
  const dec = id => (r.entries.get(id).entry.tags.find(t => t.dim === "decision") || {}).val;
  assert.equal(r.entries.get(e).entry.text, "Entry of edit, better");
  assert.equal(dec(p1), "accepted");
  assert.equal(dec(p2), "rejected", "after the owner's rejection the author cannot accept");
  assert.equal(dec(p3), "open");
  const reasons = r.invalid.map(L => L.reason);
  for (const why of ["proposal decided by its author", "rejected by the owner"]) assert.ok(reasons.includes(why), why + " in " + reasons.join(", "));
});

test("compaction of version 4: stored lines kept as they are, authorship and stock stay valid", async () => {
  const p = await people(), { W, lines } = await base(p);
  const a = rev(), b = rev(), c = rev();
  // An entry of edit, revised by itself twice, then changed by the owner.
  lines.push(await W("edit", EDIT, `A #facet-x #id-${a} #rev-${a}`));
  const a2 = rev(); lines.push(await W("edit", EDIT, `A2 #facet-x #id-${a} #rev-${a2} #base-${a}`));
  const a3 = rev(); lines.push(await W("edit", EDIT, `A3 #facet-x #id-${a} #rev-${a3} #base-${a2}`));
  const a4 = rev(); lines.push(await W("owner", OWNER, `A4 #facet-x #id-${a} #rev-${a4} #base-${a3}`));
  // An entry of contribute closed long ago; a decided proposal.
  lines.push(await W("contrib", CONTRIB, `B #facet-x #done-2026-01-01 #id-${b} #rev-${b}`));
  lines.push(await W("contrib", CONTRIB, `A5 #facet-x #link-refer-${a} #decision-open #id-${c} #rev-${c}`));
  lines.push(await W("owner", OWNER, `A5 #facet-x #link-refer-${a} #decision-rejected #done-2026-12-16 #id-${c} #rev-${rev()} #base-${c}`));
  const r = await C.readV4(lines, ctx(p));
  const opt = { owner: true, cutoff: "2026-09-17", movedCut: "2026-12-10", epoch: 1, write: async () => null };
  const out = await C.compactV4(r, opt);
  assert.ok(out.stored.every(l => lines.includes(l)), "no line is written anew");
  const r2 = await C.readV4(out.stored, ctx(p));
  const x = r2.entries.get(a);
  assert.equal(x.entry.text, "A4"); assert.equal(x.author, EDIT, "the author stays"); assert.equal(x.changedBy, OWNER);
  const kept = r2.lines.filter(L => L.entry && L.entry.id === a).map(L => L.entry.text).sort();
  assert.deepEqual(kept, ["A", "A3", "A4"], "first, the author's last own and the current revision");
  assert.ok(!r2.entries.get(b), "closed before retention: gone");
  assert.ok(!r2.entries.get(c), "decided proposal: gone");
  assert.equal(r2.invalid.length, 0);
  assert.ok(out.dropped >= 4);
});

test("compaction after a removal: the owner, or an ally with edit, confirms the shortened stock", async () => {
  const p = await people(), { W, lines } = await base(p);
  const e = rev();
  lines.push(await W("edit", EDIT, `Old #facet-x #id-${e} #rev-${e}`));
  const e2 = rev(); lines.push(await W("edit", EDIT, `Old 2 #facet-x #id-${e} #rev-${e2} #base-${e}`));
  const e3 = rev(); lines.push(await W("edit", EDIT, `Old 3 #facet-x #id-${e} #rev-${e3} #base-${e2}`));
  const stock = await C.stockHash(lines);
  const W2 = (who, id, line) => C.writeV4Line(K2, 2, p[who].sign.priv, id, J, line);
  const rmId = rev();
  lines.push(await W2("owner", OWNER, `Member removed: ${CONTRIB} epoch 2 stock sha256:${stock} #type-meta #id-${rmId} #rev-${rmId}`));
  const keys = new Map([[1, K1], [2, K2]]);
  const r = await C.readV4(lines, ctx(p, keys));
  // An ally with edit (decision 26): the middle revision of epoch 1 goes, and its own new
  // revision of Member removed: confirms the rest.
  const ally = await C.compactV4(r, { owner: false, cutoff: "2026-09-17", movedCut: "2026-12-10", epoch: 2, write: async (text, id) => { const rv = rev(); return W2("edit", EDIT, `${text} #id-${id || rv} #rev-${rv}`); } });
  assert.equal(ally.dropped, 1); assert.equal(ally.restocked, 2); // the removal's new revision and one list part
  const ra = await C.readV4(ally.stored, ctx(p, keys));
  assert.equal(ra.invalid.length, 0, ra.invalid.map(L => L.reason).join(", "));
  assert.equal(ra.entries.get(e).entry.text, "Old 3");
  // A removal of its own, by an ally, does not count: only a new revision of the owner's.
  const forged = rev();
  const rf = await C.readV4(lines.concat([await W2("edit", EDIT, `Member removed: ${OWNER} epoch 2 stock sha256:${stock} #type-meta #id-${forged} #rev-${forged}`)]), ctx(p, keys));
  assert.ok(!rf.removed.has(OWNER));
  // The owner: the middle revision of epoch 1 goes; a new revision of Member removed: confirms the rest.
  const owner = await C.compactV4(r, { owner: true, cutoff: "2026-09-17", movedCut: "2026-12-10", epoch: 2, write: async (text, id) => { const rv = rev(); return W2("owner", OWNER, `${text} #id-${id || rv} #rev-${rv}`); } });
  assert.equal(owner.dropped, 1); assert.equal(owner.restocked, 2);
  const r2 = await C.readV4(owner.stored, ctx(p, keys));
  assert.equal(r2.invalid.length, 0, r2.invalid.map(L => L.reason).join(", "));
  assert.equal(r2.entries.get(e).entry.text, "Old 3");
  // Without the new revision the older lines would not be confirmed.
  const r3 = await C.readV4(owner.stored.slice(0, -2), ctx(p, keys));
  assert.ok(r3.invalid.some(L => L.reason === "not in the stock of its epoch"));
});

test("the stock line by line: one line too many under an old key costs only itself, chain lines included", async () => {
  const p = await people(), { W, lines } = await base(p);
  const e = rev(); lines.push(await W("edit", EDIT, `Kept #facet-x #id-${e} #rev-${e}`));
  const stock = await C.stockHash(lines);
  const W2 = (who, id, line) => C.writeV4Line(K2, 2, p[who].sign.priv, id, J, line);
  const rmId = rev();
  lines.push(await W2("owner", OWNER, `Member removed: ${CONTRIB} epoch 2 stock sha256:${stock} #type-meta #id-${rmId} #rev-${rmId}`));
  for (const t of await C.stockParts(2, stock, lines.slice(0, -1))) { const r = rev(); lines.push(await W2("owner", OWNER, `${t} #id-${r} #rev-${r}`)); }
  const keys = new Map([[1, K1], [2, K2]]);
  // The removed member writes, under the old key, an entry and a line of the chain.
  const f1 = rev(), f2 = rev();
  const forged = lines.concat([
    await W("contrib", CONTRIB, `Forged #facet-x #id-${f1} #rev-${f1}`),
    await W("contrib", CONTRIB, `Member: ally ${CONTRIB} edit ${b64u(p.contrib.sign.pub)} ${b64u(p.contrib.box.pub)} Conrad #type-meta #id-${f2} #rev-${f2}`),
  ]);
  const r = await C.readV4(forged, ctx(p, keys));
  assert.equal(r.entries.get(e).entry.text, "Kept", "a listed line counts");
  assert.ok(!r.entries.has(f1), "the forged entry does not count");
  assert.ok(r.owner && r.owner.id === OWNER, "the owner stays");
  assert.ok(r.removed.has(CONTRIB), "the removal stays");
  assert.ok(r.invalid.some(L => L.reason === "not in the stock of its epoch"));
  // Without the list, the same forged line would take every line of the old key with it.
  const noList = forged.filter(l => !lines.slice(-1).includes(l));
  const r0 = await C.readV4(noList, ctx(p, keys));
  assert.ok(!r0.entries.has(e));
});

test("a code of version 4 may name the host of the owner's primary location", async () => {
  const base = { role: "guest", id: "0102030405aa", f: "00112233445566778899aa", epoch: 3, r: "ab".repeat(32), ownerId: "00000000000000aa", ownerSign: new Uint8Array(32).fill(7), ownerBox: new Uint8Array(32).fill(8), jid: "11111111-2222-3333-4444-555555555555" };
  const plain = C.parseMemberCode(C.memberCodeOf(base));
  assert.equal(plain.loc, ""); assert.equal(plain.epoch, 3);
  const c = C.memberCodeOf({ ...base, loc: "no.shodo.jp" });
  assert.equal(C.codeKind(c), "member4");
  const p = C.parseMemberCode(c);
  assert.equal(p.loc, "no.shodo.jp"); assert.equal(p.jid, base.jid); assert.equal(p.role, "guest");
  assert.equal(C.parseMemberCode(C.memberCodeOf({ ...base, loc: "evil/path" })), null);
});

test("removal for good: compaction drops every earlier revision, the first included (014, 13)", async () => {
  const p = await people(), { W, lines } = await base(p);
  const a = rev();
  lines.push(await W("contrib", CONTRIB, `Secret text #facet-x #id-${a} #rev-${a}`));
  lines.push(await W("contrib", CONTRIB, `#removed-2026-12-13 #id-${a} #rev-${rev()} #base-${a}`));
  const r = await C.readV4(lines, ctx(p));
  const out = await C.compactV4(r, { owner: true, cutoff: "2026-09-17", movedCut: "2026-12-10", epoch: 1, write: async () => "" });
  assert.equal(out.dropped, 1);
  const r2 = await C.readV4(out.stored, ctx(p));
  assert.ok(!r2.lines.some(L => /Secret text/.test(L.line || "")), "the text is gone from the file");
  assert.equal(r2.entries.get(a).removed, "2026-12-13");
});

test("chat journal (014, 6–10): messages need no facet; delete by sender or owner only; lifetime", async () => {
  const p = await people(), { W, lines } = await base(p);
  lines[0] = await W("owner", OWNER, `Journal id: ${J} #journal-chat #type-meta`);
  lines.push(await W("owner", OWNER, `Message lifetime: 30 days #type-meta #id-${rev()} #rev-${rev()}`));
  const m1 = rev(), m2 = rev(), m3 = rev();
  lines.push(await W("contrib", CONTRIB, `Hello all #type-message #id-${m1} #rev-${m1}`));
  lines.push(await W("edit", EDIT, `Hi #type-message #id-${m2} #rev-${m2}`));
  lines.push(await W("guest", GUEST, `A guest writes #type-message #id-${m3} #rev-${m3}`).catch(() => null));
  let r = await C.readV4(lines.filter(Boolean), ctx(p));
  assert.equal(C.messageLifetime(r), 30);
  // A second lifetime line with an id of its own: the newer one counts.
  const r7 = await C.readV4(lines.filter(Boolean).concat([await W("owner", OWNER, `Message lifetime: 7 days #type-meta #id-${rev()} #rev-${rev()}`)]), ctx(p));
  assert.equal(C.messageLifetime(r7), 7);
  assert.equal(r.entries.get(m1).entry.text, "Hello all");
  assert.ok(!C.has(r.entries.get(m1).entry, "review"), "a message needs no facet");
  // The edit ally may not delete the contributor's message; the owner may; the sender may delete its own.
  lines.push(await W("edit", EDIT, `#deleted-2026-12-24 #id-${m1} #rev-${rev()} #base-${m1}`));
  r = await C.readV4(lines.filter(Boolean), ctx(p));
  assert.equal(r.entries.get(m1).entry.text, "Hello all");
  assert.ok(r.invalid.some(L => L.reason === "foreign message"));
  lines.push(await W("owner", OWNER, `#deleted-2026-12-24 #id-${m1} #rev-${rev()} #base-${m1}`));
  lines.push(await W("edit", EDIT, `#deleted-2026-12-24 #id-${m2} #rev-${rev()} #base-${m2}`));
  r = await C.readV4(lines.filter(Boolean), ctx(p));
  assert.equal(r.entries.get(m1).entry.text, ""); assert.equal(C.get(r.entries.get(m1).entry, "deleted"), "2026-12-24");
  assert.equal(r.entries.get(m2).entry.text, "");
  // Compaction keeps only the deleted revisions; with a cut after the messages, they go entirely.
  let out = await C.compactV4(r, { owner: true, cutoff: "2026-09-17", movedCut: "2026-12-10", epoch: 1, write: async () => "" });
  let r2 = await C.readV4(out.stored, ctx(p));
  assert.ok(!r2.lines.some(L => /Hello all|^Hi /.test(L.line || "")));
  assert.equal(r2.entries.get(m1).entry.text, "");
  out = await C.compactV4(r2, { owner: true, cutoff: "2026-09-17", movedCut: "2026-12-10", epoch: 1, messageCut: "2999-01-01", write: async () => "" });
  r2 = await C.readV4(out.stored, ctx(p));
  assert.ok(!r2.entries.has(m1) && !r2.entries.has(m2), "messages past their lifetime go");
  assert.ok([...r2.entries.values()].some(x => /^Message lifetime:/.test(x.entry.text)), "the lifetime line stays");
});

test("invitation to a chat (sealed for one member) and the token of a join request", async () => {
  const p = await people(), { W, lines } = await base(p);
  const tok = "0123456789abcdef0123456789abcdef";
  lines.push(await C.sealV4Line(p.contrib.box.pub, p.owner.sign.priv, OWNER, 1, J, `Invitation: ${tok} "Familie" "Markus" member-code words here`));
  lines.push(await C.sealV4Line(p.contrib.box.pub, p.stranger.sign.priv, "00000000000000ee", 1, J, `Invitation: ${tok} "Forged" "X" other code`));
  const r = await C.readV4(lines, ctx(p, new Map([[1, K1]]), p.contrib.box.priv));
  assert.equal(r.invitations.length, 1);
  assert.deepEqual({ token: r.invitations[0].token, name: r.invitations[0].name, by: r.invitations[0].by, code: r.invitations[0].code }, { token: tok, name: "Familie", by: "Markus", code: "member-code words here" });
  const other = await C.readV4(lines, ctx(p, new Map([[1, K1]]), p.edit.box.priv));
  assert.equal(other.invitations.length, 0, "only the recipient reads it");
  const sign = await C.newKeyPair("Ed25519"), box = await C.newKeyPair("X25519");
  const join = await C.sealV4Line(p.owner.box.pub, sign.priv, "00000000000000ff", 1, J, `Join: ally-contribute "Lena" ed25519:${b64u(sign.pub)} x25519:${b64u(box.pub)} token:${tok}`);
  const ro = await C.readV4(lines.concat([join]), ctx(p, new Map([[1, K1]]), p.owner.box.priv));
  assert.equal(ro.joins.find(x => x.name === "Lena").token, tok);
});
