// Projections (architecture 8.11j): the owner shares the events of some facets through a journal
// of their own; the copies keep #id and #rev, leave out the note and private tags, follow
// changes, and close when an entry no longer meets the rule. The owner sees each entry once,
// with a chip "shared via"; the guest sees only the copies, not the rule.
import { device, newAccount, addLine, check, sleep, settled } from "./lib.mjs";

const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const stored = (p, j) => p.evaluate(j => withJAsync(j, async () => (await decryptFile((await backend().get("")).text)).plain), j);
const syncTwice = async p => { for (let i = 0; i < 2; i++) { await p.evaluate(() => sync()); await settled(p); await sleep(300); } };

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url);
  await addLine(A, `Concert #facet-family #date-${day(3)} #time-19:00 #focus-high {{tickets in the drawer}}`);
  await addLine(A, `Buy a present #facet-family #date-${day(2)}`);
  await addLine(A, `School party #facet-family #date-${day(5)} #type-event`);
  await addLine(A, `Dentist #facet-self #date-${day(4)} #time-08:30`);
  await syncTwice(A);

  // The owner creates a projection of the events of the facet family.
  const r = await A.evaluate(async () => createProjection("", ["family"], true, "Family dates"));
  check(!r.err && r.p, "the projection is created " + JSON.stringify(r));
  const p = r.p;
  await syncTwice(A); await syncTwice(A);

  const plain = await stored(A, p);
  const has = t => plain.some(l => l.includes(t));
  check(has("Concert") && has("School party"), "the events of the facet are copied: " + plain.filter(l => !/^(Journal|Projection)/.test(l)).join(" | "));
  check(!has("Buy a present"), "a task of the facet is not copied");
  check(!has("Dentist"), "an entry of another facet is not copied");
  const concert = plain.find(l => l.includes("Concert")) || "";
  check(!concert.includes("{{") && !concert.includes("#focus"), "the note and #focus stay in the source: " + concert);
  const src = await A.evaluate(() => S.snap.split("\n").find(l => l.includes("Concert")) || "");
  const idrev = l => (l.match(/#id-\d{19} #rev-\d{19}/) || [""])[0];
  check(idrev(concert) && idrev(concert) === idrev(src), "the copy keeps #id and #rev: " + idrev(concert));
  check(plain.some(l => /^Projection: [0-9a-f]{12} /.test(l) && l.includes("#facet-family") && l.includes("#only-events")), "the rule lies in the projection: " + plain.filter(l => /^Projection/.test(l)).join(" | "));

  // The owner sees each entry once, with the chip.
  await A.evaluate(() => render());
  const once = await A.evaluate(() => [...document.querySelectorAll("#agenda .item .text")].filter(x => x.textContent.includes("Concert")).length);
  check(once === 1, "the owner sees the event once, from the source: " + once);
  const chip = await A.evaluate(() => [...document.querySelectorAll("#agenda .item")].some(it => it.textContent.includes("Concert") && it.querySelector(".chip.shared")));
  check(chip, "the event carries the chip shared via");

  // A change follows; an entry that no longer meets the rule is closed in the projection.
  await A.evaluate(() => { S.wc = S.wc.split("\n").map(l => l.includes("Concert") ? l.replace("Concert", "Concert moved") : l.includes("School party") ? l.replace("#type-event", "#type-task") : l).join("\n"); sync(); });
  await settled(A); await syncTwice(A);
  const plain2 = await stored(A, p);
  check(plain2.some(l => l.includes("Concert moved")), "a change of the source reaches the projection");
  const party = plain2.filter(l => l.includes("School party"));
  check(party.length && party.every(l => /#done-/.test(l) || plain2.some(m => m.includes("School party") && /#done-/.test(m))), "an entry that is no longer an event is closed there: " + party.join(" | "));

  // The guest reads only the copies, not the rule.
  const G = await device(b, { width: 1280, height: 900 });
  await newAccount(G, svc.url);
  const guest = await A.evaluate(j => withJ(j, () => guestCodeOf(S.keys)), p);
  check(!(await G.evaluate(g => joinJournal(g, false, "From A"), guest)), "the guest adds the projection with its guest code");
  await syncTwice(G);
  const gtexts = await G.evaluate(() => { const out = []; for (const j of journals()) withJ(j, () => out.push(...parseLines(S.wc).map(e => e.text))); return out; });
  check(gtexts.includes("Concert moved"), "the guest sees the event: " + gtexts.join(" | "));
  check(!gtexts.some(t => /Buy a present|Dentist|tickets/.test(t)), "the guest sees nothing else of the source");
  check(!gtexts.some(t => /^Projection:/.test(t)), "the guest does not see the rule");

  check(!A.errors.length && !G.errors.length, "no page errors " + A.errors.concat(G.errors).join(" | "));
}
