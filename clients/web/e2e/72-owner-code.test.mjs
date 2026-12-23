// Owner code: in the dialog of a journal the user owns, Owner code shows the phrase as a QR
// code that the scan of another device reads as that phrase.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1200, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  await A.evaluate(() => openJournal("")); await sleep(300);
  check(await A.evaluate(() => !$("jShowOwner").classList.contains("hidden")), "the owner sees Owner code");
  await A.evaluate(() => $("jShowOwner").click()); await sleep(500);
  const read = await A.evaluate(async () => {
    const svg = $("jQrBox").querySelector("svg"); if (!svg) return { err: "no svg" };
    const img = new Image(); img.src = "data:image/svg+xml;base64," + btoa(new XMLSerializer().serializeToString(svg));
    await img.decode();
    const c = document.createElement("canvas"); c.width = 600; c.height = 600;
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 600, 600); x.drawImage(img, 0, 0, 600, 600);
    const r = jsQR(x.getImageData(0, 0, 600, 600).data, 600, 600);
    const t = r ? r.data.trim() : "", p = t.startsWith(QR_PREFIX) ? normCode(t.slice(QR_PREFIX.length)) : "";
    return { ok: !!p && p === normCode(S.phrase) && !!codeKind(p), hidden: $("jPhraseBox").classList.contains("hidden") };
  });
  check(read.ok && read.hidden, "the QR code holds the journal's phrase and nothing else is shown " + JSON.stringify(read));
  await A.evaluate(() => $("jShowOwner").click()); await sleep(200);
  check(await A.evaluate(() => $("jQrBox").classList.contains("hidden")), "a second tap hides it");
  await A.evaluate(() => $("dlgJournal").close());
  await A.close();
}
