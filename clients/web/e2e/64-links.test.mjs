// Links between entries: written on both entries in one step, taken away on both; a link
// one side names alone is shown as an error with "Add the other side"; closing an entry with
// links asks Bridge or Split and leaves nothing half. Facet none can be chosen.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1500, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const id = n => "039000000000000000" + n;
  await A.evaluate(ids => withJAsync("", async () => {
    S.wc += "\n" + ["Saw the boards", "Plane the boards", "Glue the frame", "Oil the top", "Wax the top"].map((t, i) => toLine({ text: t, note: "", tags: [{ dim: "facet", val: "work" }], id: ids[i], rev: ids[i] })).join("\n");
    linkIndex = null; render();
  }), [1, 2, 3, 4, 5].map(id));
  const refOf = n => A.evaluate(i => entryById(i).ref, id(n));
  const tagsOf = n => A.evaluate(i => { linkIndex = null; return entryById(i).e.tags.filter(t => t.dim === "link").map(t => t.val).sort(); }, id(n));

  // A chain: saw leads to plane, plane leads to glue.
  await A.evaluate(([r, i]) => linkEntries(r, "to", i), [await refOf(1), id(2)]);
  await A.evaluate(([r, i]) => linkEntries(r, "to", i), [await refOf(2), id(3)]);
  check(JSON.stringify(await tagsOf(1)) === JSON.stringify(["to-" + id(2)]), "the first entry leads to the second");
  check(JSON.stringify(await tagsOf(2)) === JSON.stringify(["from-" + id(1), "to-" + id(3)]), "the second names both sides " + JSON.stringify(await tagsOf(2)));
  check(JSON.stringify(await tagsOf(3)) === JSON.stringify(["from-" + id(2)]), "the third comes from the second");

  // One side dropped by hand: an error at the entry, resolved by "Add the other side".
  await A.evaluate(i => withJ("", () => { S.wc = S.wc.split("\n").map(l => { const e = parse(l); return e && e.id === i ? toLine({ ...e, tags: e.tags.filter(t => t.dim !== "link") }) : l; }).join("\n"); linkIndex = null; render(); }), id(3));
  const err = await A.evaluate(i => { const e = entryById(i).e; return linkState(e, { kind: "to", id: "0390000000000000003" }).st; }, id(2));
  check(err === "one-sided", "a link one side names alone is an error (" + err + ")");
  const chip = await A.evaluate(() => [...document.querySelectorAll("#agenda .chip[data-lnk]")].map(c => c.textContent).find(t => /linked from one side only/.test(t)) || "");
  check(/leads to:Glue the frame/.test(chip), "the entry shows it: " + chip);
  check(JSON.stringify(await tagsOf(3)) === "[]", "nothing was repaired silently");
  await A.evaluate(() => [...document.querySelectorAll("#agenda .chip[data-lnk]")].find(c => /linked from one side only/.test(c.textContent)).click()); await sleep(200);
  await A.evaluate(() => [...document.querySelectorAll(".pop button, #pop button")].find(b => b.textContent === "Add the other side").click()); await sleep(200);
  check(JSON.stringify(await tagsOf(3)) === JSON.stringify(["from-" + id(2)]), "Add the other side writes it");

  // Closing the middle entry: Bridge links the first to the third.
  await A.evaluate(r => updateLine(r, x => addTag(x, "done", today())), await refOf(2)); await sleep(200);
  const open = await A.evaluate(() => ({ open: $("dlgBridge").open, text: $("brText").textContent, bridge: !$("brBridge").classList.contains("hidden") }));
  check(open.open && open.bridge && /linked to 2 entries/.test(open.text), "closing an entry with links asks Bridge or Split " + JSON.stringify(open));
  await A.evaluate(() => $("brBridge").click()); await sleep(200);
  check(JSON.stringify(await tagsOf(1)) === JSON.stringify(["to-" + id(3)]), "Bridge: the first leads to the third " + JSON.stringify(await tagsOf(1)));
  check(JSON.stringify(await tagsOf(3)) === JSON.stringify(["from-" + id(1)]), "the third comes from the first");
  check(JSON.stringify(await tagsOf(2)) === "[]", "the closed entry keeps no link");

  // Split: oil belongs with wax; closing wax ends the link on both sides.
  await A.evaluate(([r, i]) => linkEntries(r, "with", i), [await refOf(4), id(5)]);
  check(JSON.stringify(await tagsOf(5)) === JSON.stringify(["with-" + id(4)]), "with stands on both entries");
  await A.evaluate(r => updateLine(r, x => addTag(x, "done", today())), await refOf(5)); await sleep(200);
  check(await A.evaluate(() => $("dlgBridge").open && $("brBridge").classList.contains("hidden")), "with one neighbour only Split is offered");
  await A.evaluate(() => $("brSplit").click()); await sleep(200);
  check(JSON.stringify(await tagsOf(4)) === "[]" && JSON.stringify(await tagsOf(5)) === "[]", "Split leaves no link on either side");

  // Removing a link removes both sides.
  await A.evaluate(([r, i]) => linkEntries(r, "with", i), [await refOf(4), id(1)]);
  await A.evaluate(([r, i]) => unlinkEntries(r, "with", i), [await refOf(1), id(4)]);
  check(JSON.stringify(await tagsOf(4)) === "[]" && JSON.stringify(await tagsOf(1)) === JSON.stringify(["to-" + id(3)]), "Remove the link takes both sides away");

  // The links survive a sync.
  for (let i = 0; i < 2; i++) { await A.evaluate(() => withJAsync("", async () => { S.etag = ""; await syncOne(); })); await settled(A); }
  check(JSON.stringify(await tagsOf(3)) === JSON.stringify(["from-" + id(1)]), "after a sync the links are there");

  // Facet none: a facet like any other, chosen on purpose, shown grey.
  const fn = await A.evaluate(() => { const e = parse("Something #facet-none"); validate(e); return { facets: facetsOf(e), review: has(e, "review"), name: validFacetName("none") }; });
  check(fn.facets.join() === "none" && !fn.review && fn.name, "#facet-none can be chosen and declared " + JSON.stringify(fn));
  await A.close();
}
