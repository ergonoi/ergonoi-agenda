// A device whose clock runs behind (architecture 4.11): its change still counts, because a new
// revision is always higher than every revision of the journal; the user is told once.
import { device, newAccount, check, sleep } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url);
  const r = await A.evaluate(() => {
    // A revision written by another device whose clock runs two days ahead.
    const ahead = (BigInt(Date.now() + 2 * 86400e3) - EPOCH) << 22n;
    const rev = (ahead | (5n << 12n)).toString().padStart(19, "0");
    withJ("", () => { S.wc = S.wc.split("\n").map(l => /birthday/.test(l) ? l.replace(/#rev-\d+/, "#rev-" + rev) : l).join("\n"); });
    const next = withJ("", () => snow());
    return { rev, next, higher: BigInt(next) > BigInt(rev) };
  });
  check(r.higher, "a new revision is higher than a revision from a clock two days ahead: " + r.next + " > " + r.rev);
  await sleep(200);
  const notices = await A.evaluate(() => withJ("", () => S.notices.join(" | ")));
  check(/2 days ahead of this device's clock/.test(notices) || /48 hours ahead/.test(notices), "the user is told: " + notices.slice(0, 160));
  // A change to the entry counts against the revision from the future (the highest #rev wins).
  const won = await A.evaluate(() => withJ("", () => {
    const old = parse(S.wc.split("\n").find(l => /birthday/.test(l))), e = parse(toLine(old));
    e.text = "changed"; e.rev = snow();
    return currentOf([old, e]).get(old.id).text;
  }));
  check(won === "changed", "the change counts: " + won);
  // A revision from the future that only the target holds counts as seen as well.
  const fromSnap = await A.evaluate(() => withJ("", () => {
    const far = ((BigInt(Date.now() + 7 * 86400e3) - EPOCH) << 22n).toString().padStart(19, "0");
    S.snap = (S.snap || "") + "\nx #id-" + far + " #rev-" + far;
    return BigInt(snow()) > BigInt(far);
  }));
  check(fromSnap, "a revision only on the target is taken into account");
  const again = await A.evaluate(() => { return withJ("", () => S.notices.filter(m => /ahead of this device's clock/.test(m)).length); });
  check(again === 1, "the notice is given once: " + again);
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
}
