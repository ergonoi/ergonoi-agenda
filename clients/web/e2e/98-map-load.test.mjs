// Map of Techo (plan 020): a map is loaded from a file or from an address. The text of ergonoi
// Map becomes a new map journal: name and facet from its lines, the nodes with their ids, links,
// labels and sets; the lines of the journal's identity stay behind; earlier revisions and closed
// lines do not come along. A journal of another kind is refused.
import { device, newAccount, check, sleep, settled } from "./lib.mjs";
const ID = n => "03880927812821647" + String(n).padStart(2, "0");
const text = [
  `Journal id: 5d1f0c4e-9a7b-4e43-8f2a-0b6c1d2e3f40 #journal-map #type-meta`,
  `Journal version: 0.9.82 #type-meta`,
  `Journal facet: travel #type-meta`,
  `Journal name: Summer trip #type-meta #id-${ID(44)} #rev-${ID(44)}`,
  `Set: Places #set-${ID(36)} #color-218380 #type-meta #id-${ID(36)} #rev-${ID(36)}`,
  `Summer trip #facet-none #link-to-${ID(41)} #edge-label-${ID(41)}-"before July" #at-5222,4092 #id-${ID(39)} #rev-${ID(39)}`,
  `Pack the tnet #facet-none #set-${ID(36)} #link-from-${ID(39)} #at-5300,4300 #id-${ID(41)} #rev-${ID(41)}`,
  `Pack the tent {{bring the pegs}} #facet-none #set-${ID(36)} #link-from-${ID(39)} #edge-label-${ID(39)}-"before July" #at-5300,4300,pinned #id-${ID(41)} #rev-${ID(45)}`,
  `Old idea #facet-none #at-1,1 #done-2026-12-20 #id-${ID(42)} #rev-${ID(46)}`,
].join("\n");
export default async function ({ svc, b }) {
  const A = await device(b, { phone: true });
  await newAccount(A, svc.url); await settled(A);
  await A.evaluate(() => document.querySelector('#bnav [data-bv="map"]').click()); await sleep(200);
  check(await A.evaluate(() => !!$("mapLoadFile") && !!$("mapLoadUrl")), "without a map the tab offers loading one from a file or an address");
  // From a file.
  const fs = await import("node:fs"), path = "/tmp/e2e-summer-trip.txt";
  fs.writeFileSync(path, text);
  if (await A.evaluate(() => !!$("mapMyName"))) await A.evaluate(() => { $("mapMyName").value = "Markus"; });
  const input = await A.$("#mapLoadInput"); await input.uploadFile(path);
  for (let i = 0; i < 40 && !(await A.evaluate(() => mapJournals().length)); i++) await sleep(200);
  await settled(A);
  const j = await A.evaluate(() => curMap());
  const st = await A.evaluate(j => ({ name: journalName(j), facet: mapFacet(j), kind: journalKind(j), wc: withJ(j, () => S.wc) }), j);
  check(st.kind === "map" && st.name === "Summer trip" && st.facet === "travel", "name and facet from its lines " + JSON.stringify([st.name, st.facet]));
  check(st.wc.includes('Pack the tent {{bring the pegs}}') && !st.wc.includes("Pack the tnet") && !st.wc.includes("Old idea"), "the newest revision of each node, closed lines left out");
  check(/#edge-label-0388092781282164739-"before July"/.test(st.wc) && st.wc.includes(`#id-${ID(41)}`) && new RegExp(`^Set: Places .*#set-${ID(36)}`, "m").test(st.wc), "ids, labels and sets kept");
  check(!st.wc.includes("5d1f0c4e-9a7b") && (st.wc.match(/^Journal facet:/mg) || []).length === 1, "the identity of the file stays behind; one facet line");
  const rows = await A.evaluate(() => [...document.querySelectorAll("#viewMap .mrow")].length);
  check(rows === 2, "two nodes listed, got " + rows);
  // From an address: an https address whose server allows reading from elsewhere (answered here
  // by the test in place of a real server).
  const url = "https://maps.example.test/winter-trip.txt";
  await A.setRequestInterception(true);
  A.on("request", r => r.url() === url
    ? r.respond({ status: 200, contentType: "text/plain", headers: { "Access-Control-Allow-Origin": "*" }, body: text.replace(/Summer trip #type-meta/, "Winter trip #type-meta") })
    : r.continue());
  await A.evaluate(() => { $("mapName").click(); }); await sleep(100);
  await A.evaluate(() => $("mapLoadOpen").click()); await sleep(100);
  await A.evaluate(u => { $("mapLoadUrl").value = u; $("mapLoadGo").click(); }, url);
  for (let i = 0; i < 40 && (await A.evaluate(() => mapJournals().length)) < 2; i++) await sleep(200);
  await settled(A);
  check(await A.evaluate(() => mapJournals().length === 2 && journalName(curMap()) === "Winter trip"), "a second map from an address, opened");
  // A file of a former form of ergonoi Map (until 0.9.12: "Map:", "Group:", #id-<n> followed by
  // pairs #id-<n> #link-<kind>) is brought into the present form first.
  const former = [
    "Map: Workshop plan v1",
    "Group: Documents #group-documents #color-FFB400",
    "Group: People #group-people #color-B071C6 #stickers",
    "",
    "Websites #id-2 #group-documents #id-8 #link-plain #id-93 #link-from #at-5099,3127",
    "Website shop #id-8 #group-documents #id-2 #link-plain #at-5170,3274",
    "Working papers {{first line\\nsecond line}} #id-93 #group-documents #id-2 #link-to #at-5068,2964",
    "Children #id-44 #group-people #at-4389,2458",
  ].join("\n");
  const conv = await A.evaluate(async t => { const r = await loadMap(t, "workshop-v2.txt"); return { name: journalName(r.id), wc: withJ(r.id, () => S.wc), n: mapNodes(r.id).length }; }, former);
  check(conv.name === "Workshop plan v1" && conv.n === 4, "a former form: name from its Map: line, four nodes " + JSON.stringify([conv.name, conv.n]));
  check(/^Set: Documents .*#color-ffb400/m.test(conv.wc) && /^Set: People .*#role-property/m.test(conv.wc), "groups became sets, #stickers became #role-property");
  const web = (conv.wc.split("\n").find(l => l.startsWith("Websites ")) || "");
  check(/#link-with-\d{19}/.test(web) && /#link-from-\d{19}/.test(web) && /#set-\d{19}/.test(web) && !/#id-2 |#group-|#link-plain/.test(web), "links and sets in the present form with ids " + JSON.stringify(web.slice(0, 160)));
  check(/Working papers \{\{first line\\nsecond line\}\}/.test(conv.wc), "the note kept");
  // A journal of another kind is refused.
  const err = await A.evaluate(() => { try { readMapText("Journal id: x #journal-agenda #type-meta\nWork #facet-work", "x"); return ""; } catch (e) { return e.message; } });
  check(/kind agenda/.test(err), "an agenda journal is not loaded as a map: " + err);
  await A.close();
}
