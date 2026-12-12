// Signed and sealed lines (plan 009, stage 1): RFC 9180 vectors, a message sealed by
// Go's own HPKE, and lines made by the CLI (clients/cli/journal/sign.go).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import * as C from "../agenda-core.js";

const h = s => Uint8Array.from(s.match(/../g).map(x => parseInt(x, 16)));
const x = u => Buffer.from(u).toString("hex");
const fields = s => Object.fromEntries(s.split("\n").filter(l => l.includes(": ")).map(l => [l.slice(0, l.indexOf(": ")), l.slice(l.indexOf(": ") + 2)]));

// Made by the CLI from fixed keys (seed 01…01 for signing, DeriveKeyPair(02…02) for sealing).
const GO_PUB = "8a88e3dd7409f195fd52db2d3cba5d72ca6709bf1d94121bf3748801b40f6f5c";
const GO_SIGNED = "2026-12-12 Fixture #id-fx01 #rev-1\tsig1:ed25519:00112233445566ff:2:5KFwc-wp6mVAlpyRVzzHjWbp-N2WCIxARGaFczDl90RFZ1AbZaM3A6yFdslVWj-cQtAZrU9HfWKAlWOvg7i_BA";
const GO_SKR = "95fe8f32f2036438e7f4c0e9157d5f7d730bc04618e1dd569084f67d3919d1fe";
const GO_PKR = "6080bbe51005ea9acc863580ce57317d46bef6333558d5bfa97e461342985005";
const GO_SEALED = "Abf9WTiMHE4y4aaWiZTLuFK3sBuTDCVeB+g63Tuoyx31yCJXjtQ61vYknQYw3CHjbUYkFrDdI4RS+y33gBQgntyM87e7QUa7+XFikHdnZe7awTKZqmhGd0q358Nu9QC/kGna8IWc80Arm7LVAhTgv/JehTChzUWUr9md2nbxt3tw41NPlI56t/aXAetximnnXtKcDbs3t6jhbb4KrvtnKzoGQAYl/ON5oeMHVmtqP45gr9PLYi/B82qUxghhlG9R9jHgIxSYdZg1GZKxE9ay6dYeYJw/YcMrT0tTibfhEPONY6Ypz++Lt039KYwOJB03inhWYoYjCgFfAZbJ266oCvphN1ze+uwbQ6bJTCjqSdNg8rC8IbnmDAyysRLBi/923rKlfgNFQ+WRwYawAg4E3g==";

test("this runtime has Ed25519 and X25519", async () => {
  assert.deepEqual(await C.cryptoSupport(), { ed25519: true, x25519: true });
});

test("HPKE agrees with RFC 9180, A.1.1 (X25519, HKDF-SHA256, AES-128-GCM)", async t => {
  let data;
  try {
    const root = execFileSync("go", ["env", "GOROOT"], { encoding: "utf8" }).trim();
    data = JSON.parse(readFileSync(join(root, "src/crypto/internal/hpke/testdata/rfc9180-vectors.json"), "utf8"));
  } catch { t.skip("RFC 9180 vectors need a Go installation"); return; }
  const v = data.find(e => e.Name === "DHKEM(X25519, HKDF-SHA256), HKDF-SHA256, AES-128-GCM");
  const s = fields(v.Setup), e = fields(v.Encryptions.split("\n\n")[0]);
  assert.equal(s.mode, "0"); assert.equal(e["sequence number"], "0");
  const skE = await C.deriveX25519(h(s.ikmE)), skR = await C.deriveX25519(h(s.ikmR));
  assert.equal(x(skE), s.skEm); assert.equal(x(skR), s.skRm);
  assert.equal(x(await C.publicOf("X25519", skR)), s.pkRm);
  const { enc, ct } = await C.hpkeSealWith(C.HPKE_AES128, skE, h(s.pkRm), h(s.info), h(e.aad), h(e.pt));
  assert.equal(x(enc), s.enc);
  assert.equal(x(ct), e.ct);
  assert.equal(x(await C.hpkeOpen(C.HPKE_AES128, skR, enc, h(s.info), h(e.aad), ct)), e.pt);
});

test("HPKE with AES-256-GCM opens a message sealed by Go's HPKE (crypto/internal/hpke, Go 1.24.7)", async () => {
  const pt = await C.hpkeOpen(C.HPKE_AES256, h("137ac00dbd3392b2154062043b11181a2be4d4dabb1e0cab2294a52390b1b746"),
    h("5e814520f5ae19bdc6cc63229d9e92c3ab05dc262f2f58a26ccaf239d0b90f3d"), C.TE.encode(C.SEALED_CONTEXT), new Uint8Array(0),
    h("4bc9ec439ec9f8529a91f82bb2ea81adfb19fb86d46f09ac78cc043c0ce3b718c5411a2b12c025a080a8e15ec7329fcba53bf7"));
  assert.equal(C.TD.decode(pt), "reference plaintext for AES-256-GCM");
});

test("a line signed by the CLI verifies here, and signing here gives the same signature", async () => {
  const seed = new Uint8Array(32).fill(1);
  assert.equal(x(await C.publicOf("Ed25519", seed)), GO_PUB);
  const s = C.splitSigned(GO_SIGNED);
  assert.equal(s.signer, "00112233445566ff"); assert.equal(s.epoch, 2);
  assert.ok(await C.verifySigned(C.LINE_CONTEXT, s, h(GO_PUB), "j-fixture"));
  assert.equal(await C.signLine(C.LINE_CONTEXT, seed, "j-fixture", 2, "00112233445566ff", s.line), GO_SIGNED);
});

test("a signature holds only for its journal, epoch, context, line and key", async () => {
  const k = await C.newKeyPair("Ed25519"), other = await C.newKeyPair("Ed25519");
  const plain = await C.signLine(C.LINE_CONTEXT, k.priv, "j1", 3, "0123456789abcdef", "2026-12-12 Test #id-ab12 #rev-1");
  const s = C.splitSigned(plain);
  assert.ok(await C.verifySigned(C.LINE_CONTEXT, s, k.pub, "j1"));
  assert.equal(await C.verifySigned(C.LINE_CONTEXT, s, k.pub, "j2"), false);
  assert.equal(await C.verifySigned(C.SEALED_CONTEXT, s, k.pub, "j1"), false);
  assert.equal(await C.verifySigned(C.LINE_CONTEXT, C.splitSigned(plain.replace(":3:", ":4:")), k.pub, "j1"), false);
  assert.equal(await C.verifySigned(C.LINE_CONTEXT, C.splitSigned(plain.replace("Test", "Tost")), k.pub, "j1"), false);
  assert.equal(await C.verifySigned(C.LINE_CONTEXT, s, other.pub, "j1"), false);
  assert.equal(C.splitSigned("2026-12-12 Test").sig, undefined);
  for (const bad of ["a\tsig1:ed25519:0123456789abcdef:0:x", "a\tsig1:ed25519:0123456789ABCDEF:1:x", "a\tsig2:ed25519:0123456789abcdef:1:x", "a\tsig1:ed25519:0123456789abcdef:01:x"])
    assert.equal(C.splitSigned(bad).sig, undefined, bad);
  assert.equal(await C.signLine(C.LINE_CONTEXT, k.priv, "j1", 1, "0123456789abcdef", "a\tb"), null);
  assert.equal(await C.signLine(C.LINE_CONTEXT, k.priv, "j1", 0, "0123456789abcdef", "a"), null);
});

test("a line sealed by the CLI opens here, and only for its recipient", async () => {
  const skR = await C.deriveX25519(new Uint8Array(32).fill(2));
  assert.equal(x(skR), GO_SKR);
  assert.equal(x(await C.publicOf("X25519", skR)), GO_PKR);
  assert.equal(await C.openLine(skR, GO_SEALED), "Key: 00112233445566ff 2 abc");
  const other = await C.newKeyPair("X25519");
  assert.equal(await C.openLine(other.priv, GO_SEALED), null);
});

test("sealed lines have their own sizes and round-trip", async () => {
  const r = await C.newKeyPair("X25519"), other = await C.newKeyPair("X25519");
  for (const n of [0, 1, 254, 255, 256, 600]) {
    const text = "x".repeat(n);
    const stored = await C.sealLine(r.pub, text);
    const len = C.unb64(stored).length;
    assert.ok(C.isSealedSize(len)); assert.equal((len - 48) % 256, 0); assert.notEqual((len - 28) % 256, 0);
    assert.equal(await C.openLine(r.priv, stored), text);
    assert.equal(await C.openLine(other.priv, stored), null);
  }
  const key = await C.importEncKey(C.b64(new Uint8Array(32)));
  assert.equal(C.isSealedSize(C.unb64(await C.encryptWith(key, "line")).length), false);
});

test("the fallback @noble/curves (vendor) gives the same keys, signatures and sealed lines", async () => {
  await import("../../web/vendor/noble-curves.min.js");
  assert.ok(globalThis.nobleCurves?.ed25519 && globalThis.nobleCurves?.x25519);
  C.useCurves({ ed25519: "noble", x25519: "noble" });
  try {
    const seed = new Uint8Array(32).fill(1);
    assert.equal(x(await C.publicOf("Ed25519", seed)), GO_PUB);
    const s = C.splitSigned(GO_SIGNED);
    assert.equal(await C.signLine(C.LINE_CONTEXT, seed, "j-fixture", 2, "00112233445566ff", s.line), GO_SIGNED);
    assert.ok(await C.verifySigned(C.LINE_CONTEXT, s, h(GO_PUB), "j-fixture"));
    assert.equal(await C.verifySigned(C.LINE_CONTEXT, C.splitSigned(GO_SIGNED.replace("Fixture", "Fixtures")), h(GO_PUB), "j-fixture"), false);
    const skR = await C.deriveX25519(new Uint8Array(32).fill(2));
    assert.equal(x(await C.publicOf("X25519", skR)), GO_PKR);
    assert.equal(await C.openLine(skR, GO_SEALED), "Key: 00112233445566ff 2 abc");
    const sealed = await C.sealLine(h(GO_PKR), "sealed with the fallback");
    C.useCurves({ ed25519: "webcrypto", x25519: "webcrypto" });
    assert.equal(await C.openLine(skR, sealed), "sealed with the fallback");
  } finally { C.useCurves(null); }
});
