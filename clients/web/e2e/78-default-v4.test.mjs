// Moving the default journal to version 4 (plan 017, stage 1): the entries move to a new journal
// of version 4, which takes the default journal's place in lists, facets and views; the default
// journal stays as the account; Back returns to it.
import { device, newAccount, joinAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  await A.evaluate(async () => { withJ("", () => { S.wc += "\nPlane the boards #facet-work\nCall the joiner #facet-work #date-" + today() + "\nSharpen the plane #facet-work"; }); await sync(); });
  for (let i = 0; i < 2; i++) { await A.evaluate(() => withJAsync("", syncOne)); await settled(A); }
  // A done entry: the working copy leaves it out, the move takes it over all the same.
  await A.evaluate(async () => { withJ("", () => { S.wc = S.wc.split("\n").map(l => /Sharpen the plane/.test(l) ? l + " #done-" + today() : l).join("\n"); }); await sync(); });
  for (let i = 0; i < 2; i++) { await A.evaluate(() => withJAsync("", syncOne)); await settled(A); }
  check(await A.evaluate(() => withJ("", () => /Sharpen the plane.*#done/.test(S.snap))), "a done entry in the default journal");
  await A.evaluate(() => { withJ("", () => { S.wc += "\nView: Work only | on work@ #type-meta"; }); });
  await A.evaluate(() => openJournal("")); await sleep(300);
  const shown = await A.evaluate(() => ({ row: !$("jV4Row").classList.contains("hidden"), hint: !$("jV4Default").classList.contains("hidden") }));
  check(shown.row && shown.hint, "the move is offered for the default journal, with its own hint " + JSON.stringify(shown));
  await A.evaluate(() => { $("jV4Name").value = "Markus"; $("jMoveV4").click(); $("jMoveV4").click(); });
  let id = "";
  for (let i = 0; i < 40 && !id; i++) { await sleep(250); id = await A.evaluate(() => defaultMoved()); }
  check(!!id, "the default journal is moved to " + id + " " + await A.evaluate(() => $("jMsg").textContent + " | " + $("jMoveV4").textContent + " | " + (typeof logLines !== "undefined" ? "" : "")));
  await settled(A);
  const st = await A.evaluate(id => ({
    view: viewJournals(), facets: facetChoices().map(c => c.j), entries: parseLines(withJ(id, () => S.wc)).filter(e => /Plane the boards|Call the joiner/.test(e.text)).length,
    keyLine: withJ("", () => /Journal key: .*own4/.test(S.wc + S.snap)), owner: v4Read.get(id).owner.name, views: withJ("", () => S.wc.split("\n").filter(l => /^View: Work only/.test(l)).join(" "))
  }), id);
  check(!st.view.includes("") && st.view.includes(id), "List and Month show the new journal instead of the default journal " + JSON.stringify(st.view));
  check(!st.facets.includes("") && st.facets.includes(id), "facets are offered from the new journal only " + JSON.stringify(st.facets));
  check(st.entries === 2 && st.keyLine && st.owner === "Markus", "the entries moved; the account keeps the key line " + JSON.stringify(st));
  check(st.views.includes("work@" + id), "views follow the facets to the new journal " + st.views);
  await A.evaluate(() => { $("dlgJournal").close(); setView("agenda"); });
  await A.focus("#addLine"); await A.keyboard.type("New entry after the move #facet-work"); await A.keyboard.press("Enter"); await sleep(400);
  check(await A.evaluate(id => /New entry after the move/.test(withJ(id, () => S.wc)) && !/New entry after the move/.test(withJ("", () => S.wc)), id), "new entries go to the new journal");
  // A second device of the account, signed in with the words of the default journal, finds the move.
  const B = await device(b, { phone: true });
  await joinAccount(B, svc.url, await A.evaluate(() => withJ("", () => S.phrase)));
  let bid = "";
  for (let i = 0; i < 40 && !bid; i++) { await sleep(300); await B.evaluate(() => { sync(); }).catch(() => {}); bid = await B.evaluate(() => defaultMoved()); }
  check(bid === id && await B.evaluate(id => viewJournals().includes(id) && !viewJournals().includes(""), id), "another device of the account follows the move " + bid);
  await B.close();
  // Back.
  await A.evaluate(id => openJournal(id), id); await sleep(300);
  const back = await A.evaluate(() => ({ row: !$("jV1Row").classList.contains("hidden"), back: !$("jV4Back").classList.contains("hidden"), del: $("jV1Delete").classList.contains("hidden"), rm: $("jV1Remove").classList.contains("hidden") }));
  check(back.row && back.back && back.del && back.rm, "the new journal offers Back, and neither removing nor deleting the account " + JSON.stringify(back));
  await A.evaluate(() => { $("jV4Back").click(); $("jV4Back").click(); }); await sleep(400);
  check(await A.evaluate(() => !defaultMoved() && viewJournals().includes("") && withJ("", () => /View: Work only \| on work@(\s|$)/m.test(S.wc))), "Back returns to the default journal, with the views");
  check(!A.errors.length, "no page errors " + A.errors.join(" | "));
  await A.close();
}
