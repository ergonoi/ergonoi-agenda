// Plan 009, stage 1: the page carries Ed25519, X25519 and HPKE for signed and sealed lines,
// through WebCrypto where the browser has them and through @noble/curves otherwise; both
// give the same results. Journals do not use any of it yet.
import { device, newAccount, check, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  check(await A.evaluate(() => !!(globalThis.nobleCurves && nobleCurves.ed25519 && nobleCurves.x25519)), "the fallback library is in the page");
  const r = await A.evaluate(async () => {
    const out = {};
    out.support = await cryptoSupport();
    const run = async () => {
      const k = await newKeyPair("Ed25519"), box = await newKeyPair("X25519");
      const plain = await signLine(LINE_CONTEXT, k.priv, "j1", 1, "0123456789abcdef", "2026-12-12 Test #id-ab12 #rev-1");
      const ok = await verifySigned(LINE_CONTEXT, splitSigned(plain), k.pub, "j1");
      const bad = await verifySigned(LINE_CONTEXT, splitSigned(plain.replace("Test", "Tost")), k.pub, "j1");
      const sealed = await sealLine(box.pub, "Key: 0123456789abcdef 1 abc");
      return { ok, bad, opened: await openLine(box.priv, sealed), k, box, plain, sealed };
    };
    const web = await run();
    useCurves({ ed25519: "noble", x25519: "noble" });
    const noble = await run();
    const crossSig = await verifySigned(LINE_CONTEXT, splitSigned(web.plain), web.k.pub, "j1");
    const crossOpen = await openLine(web.box.priv, web.sealed);
    useCurves({ ed25519: "webcrypto", x25519: "webcrypto" });
    const backSig = await verifySigned(LINE_CONTEXT, splitSigned(noble.plain), noble.k.pub, "j1");
    const backOpen = await openLine(noble.box.priv, noble.sealed);
    useCurves(null);
    return { support: out.support, web: [web.ok, web.bad, web.opened], noble: [noble.ok, noble.bad, noble.opened], crossSig, crossOpen, backSig, backOpen };
  });
  check(r.support.ed25519 && r.support.x25519, "Chrome has Ed25519 and X25519 in WebCrypto");
  check(r.web[0] && !r.web[1] && r.web[2] === "Key: 0123456789abcdef 1 abc", "WebCrypto: sign, verify, refuse a changed line, seal and open");
  check(r.noble[0] && !r.noble[1] && r.noble[2] === "Key: 0123456789abcdef 1 abc", "fallback: sign, verify, refuse a changed line, seal and open");
  check(r.crossSig && r.crossOpen === "Key: 0123456789abcdef 1 abc", "the fallback verifies and opens what WebCrypto made");
  check(r.backSig && r.backOpen === "Key: 0123456789abcdef 1 abc", "WebCrypto verifies and opens what the fallback made");
}
