// A click on the icon of a date or time picker opens the system picker (Chrome and Edge open it
// from their own indicator only); the bar of views on phones stays at the bottom of what is
// visible when the visual viewport is shifted without a keyboard (iOS 26 after the keyboard).
import { device, newAccount, check, sleep } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url);
  await A.evaluate(() => { window.__picks = 0; HTMLInputElement.prototype.showPicker = function () { window.__picks++; }; openFacetSheet("Test"); });
  await sleep(500);
  for (const sel of ["#facetCal", "#facetPick label.pick:not(#facetCal):not(#facetTo)"]) {
    const box = await (await A.$(sel + " svg")).boundingBox();
    const before = await A.evaluate(() => window.__picks);
    await A.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await sleep(200);
    check(await A.evaluate(n => window.__picks > n, before), "a click on the icon opens the picker: " + sel);
  }
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));

  const P = await device(b, { phone: true });
  await newAccount(P, svc.url);
  const r = await P.evaluate(() => {
    const vv = window.visualViewport, H = window.innerHeight;
    Object.defineProperty(vv, "offsetTop", { configurable: true, get: () => 0 });
    Object.defineProperty(vv, "height", { configurable: true, get: () => H - 300 });
    vv.dispatchEvent(new Event("resize"));
    const shifted = document.getElementById("bnav").style.bottom;
    Object.defineProperty(vv, "height", { configurable: true, get: () => H });
    vv.dispatchEvent(new Event("resize"));
    return { shifted, back: document.getElementById("bnav").style.bottom };
  });
  check(r.shifted === "300px" && r.back === "", "the bar follows the bottom of the visible area and returns: " + JSON.stringify(r));
  check(!P.errors.length, "no page errors " + P.errors.join(" | "));
}
