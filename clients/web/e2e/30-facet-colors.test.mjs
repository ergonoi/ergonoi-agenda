// Facet colours (architecture 3.4): the same on every device; chosen in the journal dialog and
// written as #color on the facet's Tag definition.
import { device, newAccount, joinAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  const phrase = await newAccount(A, svc.url);
  await A.evaluate(() => { withJ("", () => { S.wc = S.wc + "\nZebra #facet-zebra\nApple #facet-apple\nMango #facet-mango"; }); facetColorCache = null; render(); sync(); });
  await A.waitForFunction(() => withJ("", () => /Mango/.test(S.snap)), { timeout: 20000 });
  const B = await device(b, { phone: true });
  await joinAccount(B, svc.url, phrase); await settled(B);
  // B learns the facets in another order: the colours must not depend on it.
  await B.evaluate(() => { withJ("", () => { S.wc = "Mango first #facet-mango\n" + S.wc; }); facetColorCache = null; render(); });
  const cols = p => p.evaluate(() => ["zebra", "apple", "mango", "work", "private"].map(f => facetColor(f)).join(","));
  check(await cols(A) === await cols(B), "both devices show the same colours without any colour tag " + await cols(A) + " / " + await cols(B));

  await A.evaluate(() => openJournal("")); await sleep(300);
  await A.evaluate(() => document.querySelector('#jColFacets [data-colf="apple"]').click()); await sleep(100);
  check(await A.evaluate(() => document.querySelectorAll("#jColPick .cs").length === 19 && !!document.getElementById("jColOther")), "the chooser offers the 19 colours and any other");
  await A.evaluate(() => document.querySelector('#jColPick [data-col="#7048E8"]').click()); await sleep(100);
  await A.evaluate(() => document.getElementById("jOk").click()); await sleep(400);
  check(await A.evaluate(() => withJ("", () => S.wc.split("\n").some(l => /^Tag definition:/.test(l) && /#facet-apple/.test(l) && /#color-7048e8/.test(l)))), "Save writes #color on the definition of apple");
  check(await A.evaluate(() => facetColor("apple").toUpperCase() === "#7048E8"), "apple shows the colour chosen");
  await A.waitForFunction(() => withJ("", () => /#color-7048e8/.test(S.snap)), { timeout: 20000 });
  await B.evaluate(() => sync()); await sleep(1500); await settled(B);
  check(await B.evaluate(() => { facetColorCache = null; return facetColor("apple").toUpperCase() === "#7048E8"; }), "the other device shows it too");
  check(!A.errors.length && !B.errors.length, "no page errors " + A.errors.concat(B.errors).join(" | "));
}
