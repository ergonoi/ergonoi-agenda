// Map of Techo, stage 4 (plan 020): Arrange with the layouts of ergonoi Map. Untangle moves the
// nodes (pinned ones stay), By sets puts each set into an area, Unpin all frees the pins.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
const ID = n => "03880927812821647" + String(n).padStart(2, "0");
export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url); await settled(A);
  // Four nodes in a square whose links cross; one more pinned far away; two sets.
  const text = [
    "Journal name: Square #type-meta",
    `Set: Red #set-${ID(10)} #color-ff2e00 #type-meta #id-${ID(10)} #rev-${ID(10)}`,
    `Set: Blue #set-${ID(11)} #color-2b3bd6 #type-meta #id-${ID(11)} #rev-${ID(11)}`,
    `A #facet-none #set-${ID(10)} #link-with-${ID(23)} #at-0,0 #id-${ID(21)} #rev-${ID(21)}`,
    `B #facet-none #set-${ID(11)} #link-with-${ID(24)} #at-400,0 #id-${ID(22)} #rev-${ID(22)}`,
    `C #facet-none #set-${ID(10)} #link-with-${ID(21)} #at-400,400 #id-${ID(23)} #rev-${ID(23)}`,
    `D #facet-none #set-${ID(11)} #link-with-${ID(22)} #at-0,400 #id-${ID(24)} #rev-${ID(24)}`,
    `E #facet-none #link-with-${ID(21)} #at-3000,3000,pinned #id-${ID(25)} #rev-${ID(25)}`,
  ].join("\n");
  await A.evaluate(async t => { setView("map"); if ($("mapMyName")) $("mapMyName").value = "M"; await loadMap(t, "square.txt"); MAPV.sig = ""; renderMap(); }, text);
  await settled(A); await sleep(300);
  const pos = () => A.evaluate(() => Object.fromEntries([...MAPV.model.nodes.values()].map(n => [n.e.text, [n.x, n.y, n.pinned]])));
  const p0 = await pos();
  await A.evaluate(() => $("mapArrangeOpen").click()); await sleep(100);
  check(await A.evaluate(() => !!document.querySelector('#mapArrange [data-ar="untangle"]')), "Arrange offers Untangle, By sets, Unpin all");
  await A.evaluate(() => document.querySelector('#mapArrange [data-ar="untangle"]').click()); await sleep(800); await settled(A);
  const p1 = await pos();
  check(JSON.stringify(p1.E) === JSON.stringify(p0.E), "the pinned node stayed: " + JSON.stringify(p1.E));
  check(["A", "B", "C", "D"].some(k => p1[k][0] !== p0[k][0] || p1[k][1] !== p0[k][1]), "Untangle moved the others " + JSON.stringify(p1));
  await A.evaluate(() => { $("mapArrangeOpen").click(); }); await sleep(100);
  await A.evaluate(() => document.querySelector('#mapArrange [data-ar="sets"]').click()); await sleep(800); await settled(A);
  const p2 = await pos();
  const cx = ks => ks.reduce((s, k) => s + p2[k][0], 0) / ks.length, cy = ks => ks.reduce((s, k) => s + p2[k][1], 0) / ks.length;
  const red = [cx(["A", "C"]), cy(["A", "C"])], blue = [cx(["B", "D"]), cy(["B", "D"])];
  const spreadRed = Math.hypot(p2.A[0] - p2.C[0], p2.A[1] - p2.C[1]), gap = Math.hypot(red[0] - blue[0], red[1] - blue[1]);
  check(gap > 0 && spreadRed < gap * 1.5, "By sets keeps each set together " + JSON.stringify({ spreadRed, gap }));
  await A.evaluate(() => { $("mapArrangeOpen").click(); }); await sleep(100);
  await A.evaluate(() => document.querySelector('#mapArrange [data-ar="unpin"]').click()); await sleep(400); await settled(A);
  check(!(await pos()).E[2], "Unpin all freed the pinned node");
  await A.close();
}
