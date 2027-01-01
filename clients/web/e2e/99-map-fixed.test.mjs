// Map of Techo, stage 5 (plan 020): the owner fixes the layout. An ally with edit then gets no
// moving and no Arrange; a position it writes anyway is not taken by any reader; its renaming
// is; a new node of the ally keeps its first position. Unlocked, the ally moves again.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  await A.evaluate(() => setView("map")); await sleep(200);
  await A.evaluate(() => { $("mapNewName").value = "Shown map"; if ($("mapMyName")) $("mapMyName").value = "Markus"; $("mapCreate").click(); });
  for (let i = 0; i < 40 && !(await A.evaluate(() => mapJournals().length)); i++) await sleep(200);
  await settled(A);
  const j = await A.evaluate(() => curMap());
  const n = await A.evaluate(() => snow());
  const syncA = async () => { for (let i = 0; i < 3; i++) { await A.evaluate(j => withJAsync(j, syncOne), j); await sleep(250); await settled(A); } };
  await A.evaluate(async ([j, n]) => { await withJAsync(j, async () => { S.wc += `\nTent #facet-none #at-100,200 #id-${n} #rev-${n}`; }); }, [j, n]);
  await syncA();
  const code = await A.evaluate(j => journalCode(j, "ally"), j);
  const B = await device(b, { width: 1440, height: 900 });
  await newAccount(B, svc.url); await settled(B);
  check((await B.evaluate(c => joinV4(c, "Anna"), code)) === "", "the ally asks to join");
  await settled(B); await syncA();
  const rid = await A.evaluate(j => (v4Read.get(j).joins[0] || {}).id, j);
  await A.evaluate(([j, id]) => admitV4(j, id), [j, rid]); await settled(A);
  const syncB = async () => { for (let i = 0; i < 4; i++) { await B.evaluate(j => withJAsync(j, syncOne), j); await sleep(300); await settled(B); } };
  await syncB();
  check(await B.evaluate(j => withJ(j, () => S.keys.level) === "ally" && !readOnly(j), j), "the ally is admitted and may write");

  // The owner locks the layout from the menu of the map's name.
  await A.evaluate(() => { MAP.menu = true; renderMap(); });
  check(await A.evaluate(() => $("mapLayoutGo") && $("mapLayoutGo").textContent === "Lock the layout"), "the owner finds Lock the layout");
  await A.evaluate(() => $("mapLayoutGo").click()); await sleep(200); await syncA();
  check(await A.evaluate(j => mapLayoutFixed(j) && !!$("mapLock") && !!$("mapArrangeOpen"), j), "fixed; the owner still has Arrange");
  await syncB();
  await B.evaluate(j => { setCurMap(j); setView("map"); MAPV.sig = ""; renderMap(); }, j); await sleep(300);
  const ui = await B.evaluate(() => ({ fixed: mapLayoutLocked(curMap()), arrange: !!$("mapArrangeOpen"), lock: !!$("mapLock") }));
  check(ui.fixed && !ui.arrange && ui.lock, "the ally sees Layout fixed and no Arrange " + JSON.stringify(ui));
  // Dragging does not move the node.
  const at = async (P, id) => P.evaluate(id => { const el = document.querySelector(`#mapWorld .mnode[data-nid="${id}"]`); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, id);
  let p = await at(B, n);
  await B.mouse.move(p.x, p.y); await B.mouse.down(); await B.mouse.move(p.x + 80, p.y + 60, { steps: 6 }); await B.mouse.up(); await sleep(300);
  const lineB = () => B.evaluate(([j, n]) => withJ(j, () => S.wc.split("\n").find(l => l.includes("#id-" + n))), [j, n]);
  check(/#at-100,200( |$)/.test(await lineB()), "dragging does not move it for the ally");
  check(await B.evaluate(() => { MAPV.sel = [...MAPV.model.nodes.keys()][0]; mapSelect(curMap()); return !$("mapNodePin"); }), "no Pinned in the details");
  // A client that writes a position anyway: no reader takes it; its renaming counts.
  await B.evaluate(([j, n]) => mapChange(j, n, x => { x.text = "Big tent"; x.tags = x.tags.filter(t => t.dim !== "at"); x.tags.push({ dim: "at", val: "900,900,pinned" }); }), [j, n]);
  await syncB(); await syncA();
  const inA = await A.evaluate(([j, n]) => { const x = v4Read.get(j).entries.get(n); return x.entry.text + " " + get(x.entry, "at"); }, [j, n]);
  check(inA === "Big tent 100,200", "the owner reads the renaming, not the position " + inA);
  await syncB();
  check(/^Big tent .*#at-100,200( |$)/.test(await lineB()), "the ally's own device reads the same " + await lineB());
  // A new node of the ally keeps its first position.
  const m = await B.evaluate(() => snow());
  await B.evaluate(async ([j, m]) => { await withJAsync(j, async () => { S.wc += `\nStove #facet-none #at-300,300 #id-${m}`; }); }, [j, m]);
  await syncB(); await syncA();
  check(await A.evaluate(([j, m]) => get(v4Read.get(j).entries.get(m).entry, "at") === "300,300", [j, m]), "a new node of the ally keeps its first position");
  // The owner moves; unlocked, the ally moves again.
  await A.evaluate(([j, n]) => mapMoveNode(j, n, 150, 250), [j, n]); await syncA();
  await A.evaluate(() => { MAP.menu = true; renderMap(); });
  check(await A.evaluate(() => $("mapLayoutGo").textContent === "Unlock the layout"), "Unlock the layout");
  await A.evaluate(() => $("mapLayoutGo").click()); await sleep(200); await syncA();
  await syncB();
  await B.evaluate(() => { MAPV.sig = ""; renderMap(); }); await sleep(300);
  check(/#at-150,250,pinned/.test(await lineB()) && await B.evaluate(() => !!$("mapArrangeOpen") && !$("mapLock")), "the owner's move arrives; the ally has Arrange again");
  p = await at(B, n);
  await B.mouse.move(p.x, p.y); await B.mouse.down(); await B.mouse.move(p.x + 80, p.y + 60, { steps: 6 }); await B.mouse.up(); await sleep(300);
  await syncB(); await syncA();
  check(await A.evaluate(([j, n]) => get(v4Read.get(j).entries.get(n).entry, "at") !== "150,250,pinned", [j, n]), "with a free layout the ally's move counts");
  await A.close(); await B.close();
}
