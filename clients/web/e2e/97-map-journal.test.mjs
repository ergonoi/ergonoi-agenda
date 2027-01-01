// Map of Techo, stage 1 (plan 020): a map journal is created from the Map tab without the
// configuration; its lines keep the tags of maps (quoted labels whole, positions), its nodes get
// no date and no review flag, they stay out of List and Month, the Text view changes them, and
// another device that joins the map reads the same lines.
import { device, newAccount, joinAccount, choosePin, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { phone: true });
  const acct = await newAccount(A, svc.url); await settled(A);
  await A.evaluate(() => document.querySelector('#bnav [data-bv="map"]').click()); await sleep(200);
  check(await A.evaluate(() => view === "map" && !!$("mapCreate") && $("tabMap").getAttribute("aria-pressed") === "true"), "the Map tab opens; without a map it offers to create one");
  await A.evaluate(() => { $("mapNewName").value = "Summer trip"; if ($("mapMyName")) $("mapMyName").value = "Markus"; $("mapCreate").click(); });
  for (let i = 0; i < 40 && !(await A.evaluate(() => mapJournals().length)); i++) await sleep(200);
  await settled(A);
  const j = await A.evaluate(() => curMap());
  check(!!j && await A.evaluate(j => journalKind(j) === "map" && journalName(j) === "Summer trip", j), "a journal of kind map with its name");
  check(await A.evaluate(j => mapFacet(j) === "none" && !viewJournals().includes(j), j), "facet none; not among the journals of List and Month");
  // Lines as ergonoi Map writes them, typed into the Text view.
  const ids = await A.evaluate(() => [snow(), snow(), snow()]);
  const [sid, n1, n2] = ids;
  const lines = [
    `Set: Places #set-${sid} #color-218380 #type-meta #id-${sid} #rev-${sid}`,
    `Summer trip #facet-none #link-to-${n2} #edge-label-${n2}-"Before July" #at-5222,4092 #id-${n1} #rev-${n1}`,
    `Pack the tent {{bring the pegs}} #facet-none #set-${sid} #link-from-${n1} #edge-label-${n1}-"Before July" #edge-dashed-${n1} #at-5300,4300,pinned #id-${n2} #rev-${n2}`,
  ];
  await A.evaluate(async ([j, ls]) => { await withJAsync(j, async () => { S.wc += "\n" + ls.join("\n"); }); await withJAsync(j, syncOne); }, [j, lines]);
  for (let i = 0; i < 3; i++) { await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(200); await settled(A); }
  const stored = await A.evaluate(j => [...v4Read.get(j).entries.values()].map(x => x.line).filter(l => /Pack the tent|Summer trip #/.test(l)), j);
  const tent = stored.find(l => l.startsWith("Pack the tent")) || "";
  check(/#edge-label-\d{19}-"Before July"/.test(tent) && /#at-5300,4300,pinned/.test(tent) && !/#date-|#review/.test(tent), "stored as written: label whole with its letters, position kept, no date, no review " + JSON.stringify(tent));
  await A.evaluate(() => { setView("agenda"); render(); }); await sleep(200);
  check(!(await A.evaluate(() => $("viewAgenda").textContent.includes("Pack the tent"))), "the node does not show in the List");
  await A.evaluate(() => setView("map")); await sleep(200);
  const drawn = await A.evaluate(() => ({ nodes: [...document.querySelectorAll("#mapWorld .mnode")].map(r => r.textContent), edges: document.querySelectorAll("#mapEdges .medge").length, dashed: document.querySelectorAll("#mapEdges .medge.dashed").length, arrows: document.querySelectorAll("#mapEdges .medge[marker-end]").length, labels: [...document.querySelectorAll("#mapEdges .mlabel")].map(t => t.textContent) }));
  check(drawn.nodes.length === 2 && drawn.edges === 1 && drawn.dashed === 1 && drawn.arrows === 1 && drawn.labels[0] === "Before July", "the Map tab draws the nodes, the link with arrow, dashed line and label " + JSON.stringify(drawn));
  // A tap on a node shows it in the details, with its note and links; dragging moves the map.
  const box = await A.evaluate(() => { const el = [...document.querySelectorAll("#mapWorld .mnode")].find(e => e.textContent.startsWith("Pack the tent")); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await A.mouse.click(box.x, box.y); await sleep(200);
  const det = await A.evaluate(() => ({ shown: !$("mapDetail").classList.contains("hidden"), t: ($("mapNodeName") ? $("mapNodeName").value : "") + " " + ($("mapNodeNote") ? $("mapNodeNote").value : "") + " " + $("mapDetail").textContent }));
  check(det.shown && /Pack the tent/.test(det.t) && /bring the pegs/.test(det.t) && /Summer trip/.test(det.t), "the node in the details with note and link " + JSON.stringify(det.t.slice(0, 120)));
  const t0 = await A.evaluate(() => $("mapWorld").style.transform);
  const c = await A.evaluate(() => { const r = $("mapCanvas").getBoundingClientRect(); return { x: r.x + 20, y: r.y + 20 }; });
  await A.mouse.move(c.x, c.y); await A.mouse.down(); await A.mouse.move(c.x + 60, c.y + 40, { steps: 5 }); await A.mouse.up(); await sleep(100);
  check(await A.evaluate(t0 => $("mapWorld").style.transform !== t0, t0), "dragging the canvas moves the map");
  check(await A.evaluate(() => getComputedStyle($("fpanel")).display === "none" && getComputedStyle($("detail")).display === "none"), "the facet column and the entry details are not shown in the map view");
  // The text of the map tab is the map; it can be edited.
  await A.evaluate(() => setView("text")); await sleep(200);
  check(await A.evaluate(j => textJ === j && $("wcKind").classList.contains("hidden") && !$("btnManual").classList.contains("hidden"), j), "Text shows the map and offers the manual edit");
  // A second device of the same account finds the map in the account's list of journals.
  const B = await device(b, { phone: true });
  await joinAccount(B, svc.url, acct); await settled(B);
  let got = "";
  for (let i = 0; i < 12 && !/Pack the tent/.test(got); i++) { await B.evaluate(() => sync()); await sleep(400); await settled(B); got = await B.evaluate(() => { const m = mapJournals()[0]; return m ? withJ(m, () => S.wc) : ""; }); }
  check(/#edge-label-\d{19}-"Before July"/.test(got) && got.includes("Pack the tent") && await B.evaluate(() => journalKind(mapJournals()[0]) === "map"), "the other device reads the map, its kind and the label whole");
  await B.close();
  await A.close();
}
