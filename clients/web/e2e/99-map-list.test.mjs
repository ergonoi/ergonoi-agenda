// Map of Techo (plan 020): the List. Sets as columns; a row dragged onto another row links the
// two; dragged into another column it changes its set; + Member adds a node to a set; + Set
// makes a set.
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
    `Stove #facet-none #set-${ID(10)} #at-200,0 #id-${ID(22)} #rev-${ID(22)}`,
    `Anna #facet-none #set-${ID(11)} #at-0,200 #id-${ID(23)} #rev-${ID(23)}`,
    `Idea #facet-none #at-0,400 #id-${ID(24)} #rev-${ID(24)}`,
  ].join("\n");
  await A.evaluate(async t => { setView("map"); if ($("mapMyName")) $("mapMyName").value = "M"; await loadMap(t, "plan.txt"); MAPV.sig = ""; renderMap(); }, text);
  await settled(A); await sleep(200);
  await A.evaluate(() => document.querySelector('#viewMap .mmode [data-mode="list"]').click()); await sleep(300);
  const cols = await A.evaluate(() => [...document.querySelectorAll("#mapList .lcol:not(.lnew)")].map(c => c.querySelector(".lhead").textContent + ":" + [...c.querySelectorAll(".lrow .lt")].map(r => r.textContent).join(",")));
  check(JSON.stringify(cols) === JSON.stringify(["Gear2:Tent,Stove", "People1:Anna", "No set1:Idea"]), "columns per set and one for nodes without a set " + JSON.stringify(cols));
  const at = async (sel) => A.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
  const dragTo = async (from, to) => { const a = await at(from), z = await at(to); await A.mouse.move(a.x, a.y); await A.mouse.down(); await A.mouse.move(a.x + 20, a.y + 10, { steps: 3 }); await A.mouse.move(z.x, z.y, { steps: 8 }); await A.mouse.up(); await sleep(400); await settled(A); };
  const line = re => A.evaluate(s => withJ(MAPV.j, () => S.wc.split("\n").find(l => new RegExp(s).test(l)) || ""), re);
  // Tent onto Anna: linked.
  await dragTo(`#mapList .lrow[data-nid="${ID(21)}"]`, `#mapList .lrow[data-nid="${ID(23)}"]`);
  check((await line("^Tent ")).includes("#link-with-" + ID(23)) && (await line("^Anna ")).includes("#link-with-" + ID(21)), "a row dropped on a row links both");
  // Stove into the People column (below its rows): its set changes.
  const peopleEmpty = await A.evaluate(() => { const c = [...document.querySelectorAll("#mapList .lcol")].find(c => c.dataset.sid.endsWith("11")); const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height - 20 }; });
  const s0 = await at(`#mapList .lrow[data-nid="${ID(22)}"]`);
  await A.mouse.move(s0.x, s0.y); await A.mouse.down(); await A.mouse.move(s0.x + 20, s0.y + 10, { steps: 3 }); await A.mouse.move(peopleEmpty.x, peopleEmpty.y, { steps: 8 }); await A.mouse.up(); await sleep(400); await settled(A);
  const stove = await line("^Stove ");
  check(stove.includes("#set-" + ID(11)) && !stove.includes("#set-" + ID(10)), "a row dropped into another column takes its set " + stove);
  // + Member in Gear.
  await A.evaluate(id => document.querySelector(`#mapList [data-add="${id}"]`).click(), ID(10)); await sleep(100);
  await A.type("#mapLvAdd", "Lamp"); await A.keyboard.press("Enter"); await sleep(400); await settled(A);
  check((await line("^Lamp ")).includes("#set-" + ID(10)) && await A.evaluate(() => document.activeElement && document.activeElement.id === "mapLvAdd"), "+ Member adds a node to the set and waits for the next");
  await A.keyboard.press("Escape"); await sleep(100);
  // + Set.
  await A.evaluate(() => $("mapLvSetGo").click()); await sleep(100);
  await A.type("#mapLvSet", "Food"); await A.keyboard.press("Enter"); await sleep(400); await settled(A);
  check(/^Set: Food /m.test(await A.evaluate(() => withJ(MAPV.j, () => S.wc))) && await A.evaluate(() => document.activeElement && document.activeElement.id === "mapLvAdd"), "+ Set makes a set and starts its first member");
  // A click selects: the details show, linked rows are marked.
  await A.keyboard.press("Escape");
  const t = await at(`#mapList .lrow[data-nid="${ID(21)}"]`); await A.mouse.click(t.x, t.y); await sleep(200);
  check(await A.evaluate(id => !$("mapDetail").classList.contains("hidden") && document.querySelector(`#mapList .lrow[data-nid="${id}"]`).classList.contains("linked"), ID(23)), "a selected row shows its details and marks the rows it is linked to");
  await A.close();
}
