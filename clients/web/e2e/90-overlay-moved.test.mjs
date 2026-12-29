// A journal joined from elsewhere gets one of the user's own facets for all its entries
// (journal overlay), also once the default journal moved to version 4: the own facets are then
// those of the journal it moved to, and the entries of the joined journal count to that facet.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const syncA = async (n = 3) => { for (let i = 0; i < n; i++) { await A.evaluate(() => sync()); await sleep(250); await settled(A); } };
  await A.evaluate(async () => { withJ("", () => { S.wc += "\nPlane the boards #facet-work\nSweep #facet-home"; }); await sync(); });
  await syncA(2);
  const t = (await A.evaluate(() => moveToV4("", "Markus"))).id; await settled(A);
  await syncA(3);
  const other = await A.evaluate(async () => { const before = new Set(extraJournals().map(x => x.id)); await joinJournal(newPhrase("en"), true, "School", true); return extraJournals().find(x => !before.has(x.id)).id; });
  await A.evaluate(async j => { withJ(j, () => { S.wc += "\nTag definition: school #facet-school #date-3000-12-31\nMusic lesson #facet-school"; }); await sync(); }, other);
  await syncA(2);
  await A.evaluate(j => { setView("settings"); openJournal(j); }, other); await sleep(500);
  const own = await A.$$eval("#jOv [data-jov]", bs => bs.map(x => x.dataset.jov));
  console.log("OWN " + JSON.stringify({ t, moved: await A.evaluate(() => defaultMoved()), own }));
  check(own.includes("work") && own.includes("home"), "the journal's dialog offers the own facets of the moved default journal " + JSON.stringify(own));
  await A.click('#jOv [data-jov="home"]'); await sleep(200);
  await A.click("#jOk"); await sleep(800);
  await syncA(2);
  const r = await A.evaluate(j => {
    const e = viewItems().find(x => x.text.startsWith("Music lesson"));
    const home = valuesOf("facet").find(k => facetName(k) === "home" && keyJ(k) === ownJournal());
    return { ov: journalOverlay(j), keys: e ? facetKeysOf(e) : [], home };
  }, other);
  console.log("RESULT " + JSON.stringify(r));
  check(r.ov.includes("home"), "the overlay is written " + JSON.stringify(r.ov));
  check(r.home && r.keys.includes(r.home), "the entry of the joined journal counts to the own facet home " + JSON.stringify(r));
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
  await A.close();
}
