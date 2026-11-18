// Plain-text export from the journal dialog (architecture 8.6): encrypted by default, plain text
// on request; the plain file holds no line bound to the account; a new account brings it in
// with Import entries and shows the same entries, facets and colours.
import { device, newAccount, check, sleep } from "./lib.mjs";

const capture = p => p.evaluate(() => {
  window.__dl = [];
  const orig = URL.createObjectURL;
  URL.createObjectURL = b => { b.text().then(t => window.__dl.push(t)); return orig.call(URL, b); };
  HTMLAnchorElement.prototype.click = function () { window.__dlName = this.download; };
});

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1280, height: 900 });
  await newAccount(A, svc.url);
  await A.evaluate(() => {
    withJ("", () => { S.wc += "\nRestore check #facet-work #date-2026-12-20\nFacet: work #type-meta #color-218380"; });
    render(); sync();
  });
  await sleep(2500);
  await capture(A);
  await A.evaluate(() => openJournal("")); await sleep(300);
  await A.evaluate(() => $("jExport").click()); await sleep(100);
  check(await A.evaluate(() => !$("jExportBox").classList.contains("hidden") && !$("jExportPlain").checked), "the journal dialog offers the box, encrypted by default");
  await A.evaluate(() => $("jExportDownload").click()); await sleep(800);
  check(await A.evaluate(() => /\.enc$/.test(window.__dlName)), "default download is encrypted: " + await A.evaluate(() => window.__dlName));
  await A.evaluate(() => { window.__dl = []; $("jExport").click(); $("jExportPlain").checked = true; $("jExportDownload").click(); }); await sleep(800);
  const plain = await A.evaluate(() => window.__dl[0] || "");
  check(await A.evaluate(() => /\.txt$/.test(window.__dlName)), "plain download is a .txt");
  check(/Restore check/.test(plain) && /#id-\d+/.test(plain), "the plain file holds the entries with #id");
  check(!/^Journal (key|id|version|upgraded|handover|handed over)/m.test(plain), "no line bound to the account: " + plain.split("\n").filter(l => /^Journal/.test(l)).join(" | "));

  const B = await device(b, { width: 1280, height: 900 });
  await newAccount(B, svc.url);
  await B.evaluate(t => { openImport(); $("impText").value = t + "\nJournal id: 00000000-0000-0000-0000-000000000000 #type-meta #id-0388000000000000000 #rev-0388000000000000000"; $("impRead").click(); }, plain);
  await sleep(300);
  await B.evaluate(() => $("impKeep").click()); await sleep(2500);
  const st = await B.evaluate(() => withJ("", () => ({
    entry: S.wc.split("\n").find(l => /^Restore check/.test(l)) || "",
    ids: (S.wc.match(/^Journal id:/mg) || []).length,
    def: /^Facet: work .*#color-218380/m.test(S.wc)
  })));
  const orig = plain.split("\n").find(l => /^Restore check/.test(l)) || "";
  check(st.entry && st.entry.match(/#id-\d+/)[0] === orig.match(/#id-\d+/)[0], "the entry keeps its #id: " + st.entry);
  check(/#facet-work/.test(st.entry) && st.def, "facet and colour arrive");
  check(st.ids === 1, "the new journal keeps its own identity: " + st.ids);
  check(!A.errors.length && !B.errors.length, "no page errors " + A.errors.concat(B.errors).join(" | "));
}
