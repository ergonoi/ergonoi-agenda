// Map of Techo, stage 3 (plan 020): nodes made, named, noted, moved (a pin stays as it was), linked, the link
// given a direction, a dashed line and a label, sets made and given, a node deleted with Split.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  await A.evaluate(async () => { setView("map"); if ($("mapMyName")) $("mapMyName").value = "M"; $("mapNewName").value = "Plan"; $("mapCreate").click(); });
  for (let i = 0; i < 40 && !(await A.evaluate(() => mapJournals().length)); i++) await sleep(200);
  await settled(A);
  const j = await A.evaluate(() => curMap());
  const line = (re) => A.evaluate(([j, s]) => withJ(j, () => S.wc.split("\n").find(l => new RegExp(s).test(l)) || ""), [j, re]);
  // A node from the header; its name field has the focus.
  await A.evaluate(() => $("mapNodeNew").click()); await sleep(300);
  check(await A.evaluate(() => document.activeElement && document.activeElement.id === "mapNodeName"), "a new node opens with its name field focused");
  await A.evaluate(() => { const f = $("mapNodeName"); f.value = "Tent"; f.blur(); }); await sleep(200);
  await A.evaluate(() => { const f = $("mapNodeNote"); f.focus(); f.value = "bring the pegs"; f.blur(); }); await sleep(200);
  check(/^Tent \{\{bring the pegs\}\} #facet-none #at-/.test(await line("^Tent ")), "named and noted: " + await line("^Tent "));
  // A second node by double click on the ground, then linked to the first.
  const c = await A.evaluate(() => { const r = $("mapCanvas").getBoundingClientRect(); return { x: r.x + 200, y: r.y + 150 }; });
  await A.mouse.click(c.x, c.y, { clickCount: 2 }); await sleep(300);
  await A.evaluate(() => { const f = $("mapNodeName"); f.focus(); f.value = "Trip"; f.blur(); }); await sleep(200);
  await A.evaluate(() => { $("mapLinkTo").value = "Tent"; $("mapLinkToOk").click(); }); await sleep(300);
  const trip = await line("^Trip "), tentId = (/#id-(\d+)/.exec(await line("^Tent ")) || [])[1];
  check(trip.includes("#link-with-" + tentId) && (await line("^Tent ")).includes("#link-with-"), "linked on both sides");
  // The link: direction, dashed, label.
  await A.evaluate(() => document.querySelector("[data-ed]").click()); await sleep(100);
  await A.evaluate(() => document.querySelector('[data-kind="to"]').click()); await sleep(300);
  check(await A.evaluate(() => !!$("mapLinkDashed")), "the link's editor stays open after a change");
  await A.evaluate(() => { $("mapLinkDashed").click(); }); await sleep(300);
  await A.evaluate(() => { $("mapLinkLabel").value = "before July"; $("mapLinkLabelOk").click(); }); await sleep(300);
  const trip2 = await line("^Trip ");
  check(trip2.includes("#link-to-" + tentId) && (await line("^Tent ")).includes("#link-from-") && trip2.includes("#edge-dashed-" + tentId) && trip2.includes(`#edge-label-${tentId}-"before July"`), "direction, dashed line and label: " + trip2);
  check(await A.evaluate(() => document.querySelectorAll("#mapEdges .medge.dashed[marker-end]").length === 1 && [...document.querySelectorAll("#mapEdges .mlabel")].some(t => t.textContent === "before July")), "drawn with arrow, dashed, labelled");
  // A set, given to Tent.
  await A.evaluate(() => $("mapSetsOpen").click()); await sleep(200);
  await A.evaluate(() => { $("mapSetNew").value = "Gear"; $("mapSetAdd").click(); }); await sleep(400);
  await A.evaluate(() => $("dlgMapSets").close());
  check(/^Set: Gear .*#color-[0-9a-f]{6}/m.test(await A.evaluate(j => withJ(j, () => S.wc), j)), "a set made");
  await A.evaluate(tid => { MAPV.sel = tid; mapSelect(MAPV.j); }, tentId); await sleep(200);
  await A.evaluate(() => document.querySelector("[data-set]").click()); await sleep(300);
  check(/#set-\d{19}/.test(await line("^Tent ")), "the node in the set");
  // Moving by dragging does not pin; a pinned node stays pinned.
  const nb = await A.evaluate(tid => { const r = document.querySelector(`.mnode[data-nid="${tid}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, tentId);
  await A.mouse.move(nb.x, nb.y); await A.mouse.down(); await A.mouse.move(nb.x + 80, nb.y + 30, { steps: 6 }); await A.mouse.up(); await sleep(300);
  check(/#at--?\d+,-?\d+( |$)/.test(await line("^Tent ")), "moved, not pinned (as in ergonoi Map): " + (/#at-\S+/.exec(await line("^Tent ")) || [""])[0]);
  await A.evaluate(tid => { MAPV.sel = tid; mapSelect(MAPV.j); $("mapNodePin").click(); }, tentId); await sleep(300);
  await A.mouse.move(nb.x + 80, nb.y + 30); await A.mouse.down(); await A.mouse.move(nb.x + 20, nb.y + 60, { steps: 6 }); await A.mouse.up(); await sleep(300);
  check(/#at--?\d+,-?\d+,pinned/.test(await line("^Tent ")), "a pinned node moved stays pinned: " + (/#at-\S+/.exec(await line("^Tent ")) || [""])[0]);
  // Deleting a node with a link asks; Split ends the link on both sides.
  await A.evaluate(tid => { MAPV.sel = tid; mapSelect(MAPV.j); }, tentId); await sleep(200);
  await A.evaluate(() => $("mapNodeDelete").click()); await sleep(300);
  check(await A.evaluate(() => $("dlgBridge").open), "a node with links asks Bridge or Split");
  await A.evaluate(() => $("brSplit").click()); await sleep(300);
  check(/#done-/.test(await line("^Tent ")) && !(await line("^Trip ")).includes("#link-"), "closed, the link gone on both sides");
  check(await A.evaluate(() => document.querySelectorAll("#mapWorld .mnode").length === 1), "one node left on the canvas");
  await A.close();
}
