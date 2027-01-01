// Map of Techo (plan 020): linking by dragging the handle of the selected node, onto a node or
// onto free space; hiding a set on this device; a map journal saved as a file for ergonoi Map.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
const ID = n => "03880927812821647" + String(n).padStart(2, "0");
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const text = [
    "Journal name: Plan #type-meta",
    `Set: Gear #set-${ID(10)} #color-ff2e00 #type-meta #id-${ID(10)} #rev-${ID(10)}`,
    `Set: People #set-${ID(11)} #color-2b3bd6 #type-meta #id-${ID(11)} #rev-${ID(11)}`,
    `Tent #facet-none #set-${ID(10)} #at-0,0 #id-${ID(21)} #rev-${ID(21)}`,
    `Stove #facet-none #set-${ID(10)} #at-300,0 #id-${ID(22)} #rev-${ID(22)}`,
    `Anna #facet-none #set-${ID(11)} #link-with-${ID(21)} #at-0,200 #id-${ID(23)} #rev-${ID(23)}`,
  ].join("\n").replace(`#set-${ID(10)} #at-0,0`, `#set-${ID(10)} #link-with-${ID(23)} #at-0,0`);
  await A.evaluate(async t => { setView("map"); if ($("mapMyName")) $("mapMyName").value = "M"; await loadMap(t, "plan.txt"); MAPV.sig = ""; renderMap(); }, text);
  await settled(A); await sleep(300);
  const j = await A.evaluate(() => curMap());
  const at = sel => A.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
  const line = re => A.evaluate(s => withJ(MAPV.j, () => S.wc.split("\n").find(l => new RegExp(s).test(l)) || ""), re);
  // Select Tent; its handle onto Stove links them.
  let p = await at(`#mapWorld .mnode[data-nid="${ID(21)}"]`);
  await A.mouse.click(p.x, p.y); await sleep(200);
  check(await A.evaluate(() => getComputedStyle(document.querySelector("#mapWorld .mnode.sel .mhandle")).display === "block"), "the selected node shows its handle");
  let h = await at(`#mapWorld .mnode.sel .mhandle`), q = await at(`#mapWorld .mnode[data-nid="${ID(22)}"]`);
  await A.mouse.move(h.x, h.y); await A.mouse.down(); await A.mouse.move(h.x + 30, h.y, { steps: 3 }); await A.mouse.move(q.x, q.y, { steps: 8 });
  check(await A.evaluate(id => document.querySelector(`#mapWorld .mnode[data-nid="${id}"]`).classList.contains("target") && !!$("mapLinkDraft"), ID(22)), "while dragging the line is drawn and the node under it marked");
  await A.mouse.up(); await sleep(400); await settled(A);
  check((await line("^Tent ")).includes("#link-with-" + ID(22)) && (await line("^Stove ")).includes("#link-with-" + ID(21)) && /#at-0,0( |$)/.test(await line("^Tent ")), "the handle onto a node links both; the node stays where it is");
  // The handle onto free space makes a new linked node there.
  await A.evaluate(id => { MAPV.sel = id; mapSelect(MAPV.j); }, ID(21)); await sleep(100);
  h = await at(`#mapWorld .mnode.sel .mhandle`);
  await A.mouse.move(h.x, h.y); await A.mouse.down(); await A.mouse.move(h.x + 30, h.y + 100, { steps: 3 }); await A.mouse.move(h.x + 60, h.y + 260, { steps: 8 }); await A.mouse.up(); await sleep(400); await settled(A);
  const nu = await line("^New node ");
  check(nu.includes("#link-with-" + ID(21)) && nu.includes("#set-" + ID(10)) && (await line("^Tent ")).includes("#link-with-" + (/#id-(\d{19})/.exec(nu) || [])[1]) && await A.evaluate(() => document.activeElement && document.activeElement.id === "mapNodeName"), "onto free space: a new node, linked, in the same set, its name to be written " + nu);
  await A.keyboard.press("Escape");
  // Hiding a set on this device.
  await A.evaluate(() => $("mapSetsOpen").click()); await sleep(200);
  await A.evaluate(id => document.querySelector(`#mapSetsBody .msetrow[data-sid="${id}"] [data-f="hide"]`).click(), ID(11)); await sleep(300);
  await A.evaluate(() => $("dlgMapSets").close()); await sleep(200);
  const hid = await A.evaluate(id => ({ node: !!document.querySelector(`#mapWorld .mnode[data-nid="${id}"]`), edges: [...document.querySelectorAll("#mapEdges .medge")].filter(e => e.dataset.a === id || e.dataset.b === id).length, journal: withJ(MAPV.j, () => /hidden/.test(S.wc)) }), ID(23));
  check(!hid.node && !hid.edges && !hid.journal, "a hidden set leaves the map with its links; the journal does not change " + JSON.stringify(hid));
  await A.evaluate(() => { MAPV.mode = "list"; MAPV.sig = ""; renderMap(); }); await sleep(200);
  check(await A.evaluate(id => !document.querySelector(`#mapList .lcol[data-sid="${id}"]`), ID(11)), "and the List");
  await A.evaluate(id => mapSetHidden(MAPV.j, id, false), ID(11));
  await A.evaluate(() => { MAPV.mode = "map"; MAPV.sig = ""; renderMap(); }); await sleep(200);
  check(await A.evaluate(id => !!document.querySelector(`#mapWorld .mnode[data-nid="${id}"]`), ID(23)), "shown again");
  // Saved as a file: read back by ergonoi Map's own reader.
  const out = await A.evaluate(j => mapExportText(j), j);
  const model = await A.evaluate(t => { const m = MapFormat.toModel(MapFormat.parse(t), snow, () => crypto.randomUUID()); return { name: m.name, sets: m.sets.map(s => s.name), nodes: m.nodes.map(n => n.title).sort(), tent: m.nodes.find(n => n.title === "Tent") }; }, out);
  check(/^Journal id: [0-9a-f-]{36} #journal-map #type-meta\nJournal version: \d/.test(out) && !/^(Owner|Place|Member|Key):/m.test(out) && !/#(seq|base)-/.test(out), "the file begins with the identity and version; no lines of owner, place, keys; no #seq or #base " + out.slice(0, 160));
  check(model.name === "Plan" && model.sets.join() === "Gear,People" && model.nodes.length === 4 && model.tent && model.tent.links.length === 3, "ergonoi Map reads name, sets, nodes and links " + JSON.stringify({ n: model.name, s: model.sets, k: model.nodes, l: model.tent && model.tent.links.length }));
  const dl = await A.evaluate(() => new Promise(res => { const orig = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { HTMLAnchorElement.prototype.click = orig; res(this.download); }; MAP.menu = true; renderMap(); $("mapExport").click(); }));
  check(dl === "Plan.txt", "Save as a file in the menu downloads it under the map's name " + dl);
  await A.close();
}
