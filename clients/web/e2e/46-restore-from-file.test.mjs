// Someone clicks around in an open browser and closes or deletes entries; the owner sets the
// journal back with a file saved the week before, plain text or encrypted, through the import
// dialog (architecture 8.6).
import { device, newAccount, check, sleep, settled } from "./lib.mjs";

const state = p => p.evaluate(() => withJ("", () => [...currentOf(parseLines(S.snap).concat(S.outbox.map(parse).filter(Boolean))).values()]
  .filter(e => !accountBound(toLine(e))).map(e => e.id + " " + (has(e, "done") ? "closed" : "open") + " " + e.text + " " + e.tags.filter(t => !["id", "rev"].includes(t.dim)).map(t => t.dim + "-" + t.val).sort().join(" ")).sort().join("\n")));

async function wreck(A) {
  await A.evaluate(() => {
    withJ("", () => { S.wc = S.wc.split("\n").map(l => {
      const e = parse(l);
      if (!e) return l;
      if (/^(Dentist|Taxes|Example)/.test(e.text)) { addTag(e, "done", today()); return toLine(e); }
      if (/^Facet: family/.test(e.text)) { e.tags = e.tags.map(t => t.dim === "color" ? { ...t, val: "FF2E00" } : t); return toLine(e); }
      return l;
    }).join("\n"); });
    sync();
  });
  await sleep(500); await settled(A);
}

async function restore(A, text, name) {
  await A.evaluate((t, n) => { openImport(); importName = n; $("impText").value = t; previewImport(); }, text, name);
  await sleep(1500);
  const shown = await A.evaluate(() => !$("impRestore").classList.contains("hidden") && $("impRestoreText").textContent);
  await A.evaluate(() => { $("impRestoreGo").click(); $("impRestoreGo").click(); });
  await A.waitForFunction(() => !$("dlgImport").open, { timeout: 20000 }).catch(() => {});
  await A.waitForFunction(() => withJ("", () => /^Dentist/m.test(S.snap)), { timeout: 20000 }).catch(() => {});
  await settled(A);
  return shown;
}

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url);
  await A.evaluate(() => { withJ("", () => { S.wc += "\nDentist #facet-family #date-2026-12-20 #time-09:00\nTaxes #facet-work #date-2026-12-22\nFacet: family #type-meta #color-218380"; }); sync(); });
  await sleep(500); await settled(A);
  const good = await state(A);
  const plain = await A.evaluate(() => withJ("", () => S.snap.split("\n").concat(S.outbox).filter(l => l.trim() && !accountBound(l)).join("\n") + "\n"));
  const enc = await A.evaluate(() => withJAsync("", () => encryptedCopy()));

  await wreck(A);
  check((await state(A)) !== good, "the journal was changed");
  const shownPlain = await restore(A, plain, "journal-plain.txt");
  check(!!shownPlain, "the import dialog offers to restore from a plain-text file: " + shownPlain);
  check((await state(A)) === good, "plain text: the journal is as it was\n" + (await state(A)) + "\n---\n" + good);
  check(await A.evaluate(() => withJ("", () => /^Journal id:/m.test(S.wc) || parseLines(S.snap).some(e => /^Journal id:/.test(e.text)))), "the journal keeps its own identity");

  await wreck(A);
  const shownEnc = await restore(A, enc, "journal.enc");
  check(!!shownEnc, "the import dialog offers to restore from an encrypted file");
  check((await state(A)) === good, "encrypted: the journal is as it was");

  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
}
