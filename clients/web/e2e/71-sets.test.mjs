// Sets: a set is defined by a Set: line, its members carry #set-<id>; a chip at each member,
// the set in the side panel, the view of the set with search to add, a new entry joining the
// set from the add field, the order written as Set order by dragging, Before/After at the
// entry, a set line of the map (#role-property) read without a review flag, removing a set.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1500, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  const id = n => "039000000000000000" + n;
  await A.evaluate(ids => withJAsync("", async () => {
    S.wc += "\n" + ["Saw the boards", "Plane the boards", "Glue the frame", "Oil the top"].map((t, i) => toLine({ text: t, note: "", tags: [{ dim: "facet", val: "work" }, { dim: "date", val: today() }], id: ids[i], rev: ids[i] })).join("\n");
    render();
  }), [1, 2, 3, 4].map(id));
  const refOf = n => A.evaluate(i => entryById(i).ref, id(n));

  // A new set from the tag picker of the first entry.
  const sid = await A.evaluate(r => { const s = createSet("", "Table"); addToSet(r, s); return s; }, await refOf(1));
  await A.evaluate(([r, s]) => addToSet(r, s), [await refOf(3), sid]);
  for (let i = 0; i < 2; i++) { await A.evaluate(() => syncOne()); await settled(A); }
  const def = await A.evaluate(s => { const e = parseLines(S.wc).find(x => x.id === s); return e && toLine(e); }, sid);
  check(/^Set: Table #type-meta #color-[0-9a-f]{6} #set-\d{19} #id-/.test(def || "") && !/#review/.test(def), "the set line is written as meta, coloured, without a review flag: " + def);
  const chip = await A.evaluate(() => [...document.querySelectorAll("#agenda .chip[data-setc]")].map(c => c.textContent));
  check(chip.length === 2 && chip.every(t => t === "set:Table"), "each member shows the set's chip " + JSON.stringify(chip));
  const panel = await A.evaluate(() => { openPanel(true); renderPanel(); const b = document.querySelector("#fpanel [data-setv]"); return b ? b.textContent : ""; });
  check(/Table2/.test(panel), "the side panel lists the set with its count: " + panel);

  // The view of the set: members, then one added by search, one added from the add field.
  await A.evaluate(() => document.querySelector("#fpanel [data-setv]").click()); await sleep(200);
  let rows = await A.evaluate(() => [...document.querySelectorAll("#agenda .setview .setrow .item")].map(x => x.dataset.key));
  check(rows.length === 2 && await A.evaluate(() => !!document.querySelector("#agenda .setview .sethead h2")), "the set view shows its two members");
  await A.evaluate(() => { $("setFind").value = "plane"; $("setFind").dispatchEvent(new Event("input", { bubbles: true })); });
  const hit = await A.evaluate(() => [...document.querySelectorAll("#setHits button")].map(b => b.textContent));
  check(hit.length === 1 && /Plane the boards/.test(hit[0]), "the search offers the entry that is not a member " + JSON.stringify(hit));
  await A.evaluate(() => document.querySelector("#setHits button").click()); await sleep(200);
  await A.evaluate(() => { $("addLine").value = "Sand the legs #facet-work"; addLine($("addLine").value); }); await sleep(300);
  rows = await A.evaluate(() => [...document.querySelectorAll("#agenda .setview .setrow")].map(x => x.textContent));
  check(rows.length === 4 && rows.some(t => /Sand the legs/.test(t)) && rows.some(t => /Plane the boards/.test(t)), "added by search and from the add field: " + rows.length);
  for (let i = 0; i < 2; i++) { await A.evaluate(() => syncOne()); await settled(A); }

  // Drag the last row to the top: Set order is written.
  const order0 = await A.evaluate(() => [...document.querySelectorAll("#agenda .setview .setrow")].map(r => r.dataset.mid));
  const g = await A.evaluate(() => { const gs = document.querySelectorAll("#agenda .setview .grip"), r0 = gs[0].getBoundingClientRect(), r3 = gs[gs.length - 1].getBoundingClientRect(); return { x: r3.x + r3.width / 2, y: r3.y + r3.height / 2, top: r0.y + 4 }; });
  await A.mouse.move(g.x, g.y); await A.mouse.down(); await A.mouse.move(g.x, g.y - 20, { steps: 3 }); await A.mouse.move(g.x, g.top, { steps: 8 }); await A.mouse.up(); await sleep(300);
  const order1 = await A.evaluate(s => allSets().get(s).order, sid);
  check(order1 && order1[0] === order0[order0.length - 1] && order1.length === 4, "dragging writes Set order with the moved entry first " + JSON.stringify({ order0, order1 }));
  const shown = await A.evaluate(() => [...document.querySelectorAll("#agenda .setview .setrow")].map(r => r.dataset.mid));
  check(JSON.stringify(shown) === JSON.stringify(order1), "the view follows the order");
  for (let i = 0; i < 2; i++) { await A.evaluate(() => syncOne()); await settled(A); }

  // Before and After at a member of an ordered set.
  await A.evaluate(() => { setMode = ""; render(); });
  const second = order1[1];
  await A.evaluate(i => { const k = [...document.querySelectorAll("#agenda .item")].find(x => x.dataset.key.endsWith(i)); openItems.add(k.dataset.key); render(); }, second);
  await A.evaluate(i => { const it = [...document.querySelectorAll("#agenda .item")].find(x => x.dataset.key.endsWith(i)); it.querySelector(".chip[data-setc]").click(); }, second); await sleep(200);
  const menu = await A.evaluate(() => [...document.querySelectorAll("#pop button")].map(b => b.textContent));
  check(menu.includes("Open the set") && menu.some(t => t.startsWith("Before: ")) && menu.some(t => t.startsWith("After: ")) && menu.includes("Remove from the set"), "the chip offers the set, the entries before and after, and removal " + JSON.stringify(menu));
  await A.evaluate(() => closePop());

  // A set line as the map writes it is read, with #role-property, and gets no review flag.
  await A.evaluate(() => withJ("", () => { S.wc += "\nSet: Status #set-0390000000000000099 #color-218380 #role-property #type-meta #id-0390000000000000099 #rev-0390000000000000099"; render(); }));
  await A.evaluate(() => syncOne()); await settled(A);
  const st = await A.evaluate(() => { const s = allSets().get("0390000000000000099"); const e = parseLines(S.wc).find(x => x.id === "0390000000000000099"); return { s: s && [s.name, s.color, s.role], line: e && toLine(e) }; });
  check(st.s && st.s[0] === "Status" && st.s[2] === "property" && !/#review/.test(st.line), "a set line of the map is read without a review flag " + JSON.stringify(st));

  // Removing the set closes its lines and takes the tag from its members.
  await A.evaluate(s => openSet(s), sid); await sleep(200);
  await A.evaluate(() => { const b = document.querySelector("[data-setdel]"); b.click(); document.querySelector("[data-setdel]").click(); }); await sleep(300);
  const after = await A.evaluate(s => ({ set: allSets().has(s), members: parseLines(S.wc).filter(e => !isMeta(e) && e.tags.some(t => t.dim === "set" && t.val === s)).map(e => toLine(e)), mode: setMode }), sid);
  check(!after.set && after.members.length === 0 && after.mode === "", "removing the set leaves no member and no set " + JSON.stringify(after));
  // Today stands in full until it is folded; Show fewer folds it to five.
  await A.evaluate(() => withJ("", () => { for (let i = 0; i < 8; i++) S.wc += "\n" + toLine({ text: "Task " + i, note: "", tags: [{ dim: "facet", val: "work" }, { dim: "date", val: today() }], id: "", rev: "" }).trim(); render(); }));
  const full = await A.evaluate(() => ({ n: document.querySelectorAll('#agenda section[data-g="today"] .item').length, more: document.querySelector('#agenda section[data-g="today"] .more')?.textContent || "" }));
  check(full.n >= 11 && full.more === "Show fewer", "Today shows every entry, with Show fewer " + JSON.stringify(full));
  await A.evaluate(() => document.querySelector('#agenda section[data-g="today"] .more').click()); await sleep(200);
  const folded = await A.evaluate(() => ({ n: document.querySelectorAll('#agenda section[data-g="today"] .item').length, more: document.querySelector('#agenda section[data-g="today"] .more')?.textContent || "" }));
  check(folded.n < full.n && /^\+\d+ more$/.test(folded.more), "folded, Today shows five (and entries with a clock time) and +n more " + JSON.stringify(folded));
  await A.close();
}
