// A note is kept while it is typed (architecture 2.4): in the detail column and in the note
// dialog the text reaches the working copy a second after the last keystroke, without
// leaving the field or closing the dialog, and at once when the page is hidden. The caret
// stays in the field.
import { device, newAccount, addLine, check, sleep, settled } from "./lib.mjs";

const fileLine = (p, t) => p.evaluate(t => S.wc.split("\n").find(l => l.startsWith(t + " ")) || "", t);
const pick = (p, t) => p.evaluate(t => [...document.querySelectorAll("#agenda .item")].find(x => x.textContent.includes(t)).querySelector(".text").click(), t);

export default async function ({ svc, b }) {
  // Detail column (wide screen).
  const A = await device(b, { width: 1500, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const d2 = await A.evaluate(() => addDays(today(), 2));
  await addLine(A, `Order oak boards #facet-work #date-${d2}`);
  await pick(A, "Order oak boards"); await sleep(300);
  await A.click("#dNote"); await A.type("#dNote", "quarter-sawn, 26 mm");
  await sleep(1600);
  check((await fileLine(A, "Order oak boards")).includes("{{quarter-sawn, 26 mm}}"), "the note of the column is kept without leaving the field: " + await fileLine(A, "Order oak boards"));
  check(await A.evaluate(() => document.activeElement.id === "dNote"), "the caret stays in the field");
  await A.type("#dNote", ", price for delivery");
  await A.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  check((await fileLine(A, "Order oak boards")).includes("price for delivery}}"), "hiding the page keeps what was typed last at once");
  await A.evaluate(() => { delete document.visibilityState; });

  // Note dialog (phone).
  const P = await device(b, { width: 390, height: 844, isMobile: true, hasTouch: true });
  await newAccount(P, svc.url); await settled(P);
  await addLine(P, `Call the joiner #facet-work #date-${d2}`);
  await P.evaluate(() => { const it = [...document.querySelectorAll("#agenda .item")].find(x => x.textContent.includes("Call the joiner")); openNote(it.dataset.ref || it.querySelector("[data-line]").dataset.line); });
  await sleep(300);
  const open = await P.evaluate(() => document.getElementById("dlgNote").open);
  if (!open) { const ref = await P.evaluate(() => { const i = S.wc.split("\n").findIndex(l => l.startsWith("Call the joiner ")); return "|" + i; }); await P.evaluate(r => openNote(r), ref); await sleep(300); }
  check(await P.evaluate(() => document.getElementById("dlgNote").open), "the note dialog is open");
  await P.type("#noteText", "ask about the cupboard");
  await sleep(1600);
  check((await fileLine(P, "Call the joiner")).includes("{{ask about the cupboard}}"), "the note of the dialog is kept while the dialog stays open: " + await fileLine(P, "Call the joiner"));
  await P.evaluate(() => document.getElementById("dlgNote").close()); await sleep(300);
  check((await fileLine(P, "Call the joiner")).includes("{{ask about the cupboard}}"), "closing keeps it");

  check(!A.errors.length && !P.errors.length, "no page errors " + A.errors.concat(P.errors).join(" | "));
}
