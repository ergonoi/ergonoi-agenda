// Pull to sync on a phone: the page does not rubber-band (the header and the bar at the bottom
// stay in place); pulling the list down from its top shows the hint and syncs on release.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { phone: true });
  await newAccount(A, svc.url); await settled(A);
  const r = await A.evaluate(async () => {
    window.scrollTo(0, 0);
    const ob = getComputedStyle(document.documentElement).overscrollBehaviorY + "/" + getComputedStyle(document.body).overscrollBehaviorY;
    let n = 0; const was = window.sync; window.sync = (...a) => { n++; return was(...a); };
    const el = document.getElementById("agenda");
    const t = y => new Touch({ identifier: 1, target: el, clientX: 150, clientY: y });
    const fire = (type, y) => el.dispatchEvent(new TouchEvent(type, { bubbles: true, touches: type === "touchend" ? [] : [t(y)], changedTouches: [t(y)] }));
    fire("touchstart", 200); fire("touchmove", 260);
    const mid = document.querySelector("#pullSync span").textContent;
    fire("touchmove", 400);
    const ready = document.querySelector("#pullSync span").textContent, h = document.getElementById("pullSync").offsetHeight;
    const bnav = document.getElementById("bnav").getBoundingClientRect().bottom, vh = window.innerHeight;
    fire("touchend", 400);
    await new Promise(r => setTimeout(r, 200));
    const after = document.getElementById("pullSync").offsetHeight;
    fire("touchstart", 200); fire("touchmove", 240); fire("touchend", 240);
    await new Promise(r => setTimeout(r, 200));
    window.sync = was;
    return { ob, mid, ready, h, bnav, vh, after, n };
  });
  check(r.ob === "none/none", "the page does not rubber-band (" + r.ob + ")");
  check(r.mid === "Pull to sync" && r.ready === "Release to sync" && r.h >= 70, "pulling shows the hint " + JSON.stringify(r));
  check(Math.abs(r.bnav - r.vh) <= 1, "the bar at the bottom stays at the bottom while pulling " + r.bnav + "/" + r.vh);
  check(r.n === 1 && r.after === 0, "releasing beyond the mark syncs once; a short pull does not (" + r.n + ")");
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
  await A.close();
}
