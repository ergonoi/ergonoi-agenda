// Taken from ergonoi Map (ergonoi-map src/format.js, main 2e60201): the text form of a map and
// the reading of its former forms, so that a map file reads the same in both programs.
// Change it there first and copy it here.
// The text form of a map (docs/format.md), in the vocabulary of ergonoi Agenda: lines are
// entries with #id and #rev, links are #link-<kind>-<id> on both nodes, edge attributes
// #edge-<attribute>-<id>, groups are sets. Pure functions without DOM, used by the map and
// by tools/convert.mjs. Reads every former form (0.9.12: #id-<n> #link-<kind>; 0.9.13:
// #node-<n>, #with-/#to-/#from-/#both-<n>, #dashed, #label-"…", Group:, Map:) and writes
// only the present one.
const MapFormat = (() => {
  const EPOCH = 1704067200000n; // the epoch of the Snowflakes of ergonoi Agenda
  const SF = "(\\d{19})";
  const KINDS = ["with", "to", "from", "both"];

  // Snowflakes for one machine id (0-1023), as in ergonoi Agenda: a hybrid clock, never
  // lower than one given before nor than any #rev it was shown (observe), whatever the clock
  // of the device says.
  function snowflakes(machine, now = () => Date.now()) {
    let last = 0n, seq = 0n;
    const gen = () => {
      let ms = BigInt(now()) - EPOCH;
      if (ms <= last) { ms = last; seq = (seq + 1n) & 0xFFFn; if (seq === 0n) ms += 1n; } else seq = 0n;
      last = ms;
      return ((ms << 22n) | (BigInt(machine) << 12n) | seq).toString().padStart(19, "0");
    };
    gen.observe = rev => { if (/^\d{19}$/.test(String(rev || ""))) { const ms = BigInt(rev) >> 22n; if (ms > last) { last = ms; seq = 0xFFFn; } } };
    return gen;
  }

  const slug = t => String(t).trim().toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "group";
  const one = s => String(s).replace(/\s+/g, " ").trim();
  const noQuote = s => String(s).replace(/"/g, "'");
  const TOKENS = /#edge-label-\d+-"[^"]*"|#label-"[^"]*"|\S+/g;
  const isTag = t => /^#[a-z]+(-\S*)?$/.test(t) || /^#(edge-label-\d+-|label-)"/.test(t);

  // Splits a line into its text and the run of tags at its end.
  function split(line) {
    const toks = line.match(TOKENS) || [];
    let k = toks.length;
    while (k > 0 && isTag(toks[k - 1])) k--;
    return { text: toks.slice(0, k).join(" "), tags: toks.slice(k) };
  }

  const cmpVersion = (a, b) => { const x = String(a || "0.0.0").split(".").map(Number), y = String(b || "0.0.0").split(".").map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };

  // Parses the text. Returns { name, nameId, nameRev, journalId, kind, sets, nodes, meta,
  // errors }. Keys: a node or set from the present form is "s:<snowflake>", a node of a
  // former form "o:<n>", a former group "g:<key>".
  function parse(text) {
    const out = { name: "", nameId: "", nameRev: "", journalId: "", kind: "", facet: "", version: "", sets: [], nodes: [], meta: [], history: [], maxRev: "", errors: [] };
    const seeRev = r => { if (r && r > out.maxRev) out.maxRev = r; };
    const err = (ln, msg) => out.errors.push("line " + ln + ": " + msg);
    String(text).split(/\r?\n/).forEach((raw, i) => {
      const line = raw.trim(); if (!line) return;
      const ln = i + 1;
      let m;
      if ((m = /^Map:\s*(.*?)\s*$/.exec(line))) { out.name = m[1]; return; }
      if (/^Journal version:/.test(line)) { const v = (/^Journal version:\s*(\d+\.\d+\.\d+)/.exec(line) || [])[1] || ""; if (cmpVersion(v, out.version) > 0) out.version = v; return; }
      if (/^Journal name:/.test(line)) {
        const { text: t, tags } = split(line.replace(/^Journal name:\s*/, ""));
        let id = "", rev = "";
        for (const g of tags) { if ((m = new RegExp("^#id-" + SF + "$").exec(g))) id = m[1]; else if ((m = new RegExp("^#rev-" + SF + "$").exec(g))) rev = m[1]; }
        seeRev(rev);
        // several revisions: the highest applies, the others are history
        if (!out.name && !out.nameRev || (rev || "") > (out.nameRev || "")) { if (out.nameLine) out.history.push(out.nameLine); out.name = t; out.nameId = id; out.nameRev = rev; out.nameLine = line; }
        else out.history.push(line);
        return;
      }
      if ((m = /^Journal facet:\s*(\S+)/.exec(line))) { out.facet = m[1].replace(/^#facet-/, ""); return; }
      if (/^Journal id:/.test(line)) {
        const { text: t, tags } = split(line.replace(/^Journal id:\s*/, ""));
        out.journalId = t;
        for (const g of tags) if ((m = /^#journal-(\S+)$/.exec(g))) out.kind = m[1];
        return;
      }
      if ((m = /^Group:\s*(.*?)\s*#group-(\S+)(?:\s+#color-([0-9a-fA-F]{6}))?(\s+#stickers)?\s*$/.exec(line))) {
        out.sets.push({ key: "g:" + m[2].toLowerCase(), sid: "", rev: "", name: m[1], color: m[3] ? "#" + m[3].toUpperCase() : "", stickers: !!m[4], ln });
        return;
      }
      if (/^Set:/.test(line)) {
        const { text: t, tags } = split(line.replace(/^Set:\s*/, ""));
        const s = { key: "", sid: "", rev: "", name: t, color: "", stickers: false, ln, line, done: false };
        for (const g of tags) {
          if ((m = new RegExp("^#set-" + SF + "$").exec(g))) s.sid = m[1];
          else if ((m = new RegExp("^#id-" + SF + "$").exec(g))) s.sid = s.sid || m[1];
          else if ((m = new RegExp("^#rev-" + SF + "$").exec(g))) s.rev = m[1];
          else if ((m = /^#color-([0-9a-fA-F]{6})$/.exec(g))) s.color = "#" + m[1].toUpperCase();
          else if (g === "#stickers" || g === "#role-property") s.stickers = true;
          else if (/^#done-\d{4}-\d\d-\d\d$/.test(g)) s.done = true;
        }
        if (!s.sid) { err(ln, "a set needs #set-<id>"); return; }
        s.key = "s:" + s.sid;
        seeRev(s.rev);
        out.sets.push(s);
        return;
      }
      if (/(^|\s)#type-meta(\s|$)/.test(line)) { out.meta.push(line); return; }

      const { text: body, tags } = split(line);
      let title = body, note = "";
      const nm = /\{\{([\s\S]*)\}\}\s*$/.exec(title);
      if (nm) { note = nm[1].replace(/\\n/g, "\n"); title = title.slice(0, nm.index).trim(); }
      const node = { ln, line, key: "", sid: "", oldNum: null, rev: "", title: title || "…", note, facets: [], sets: [], links: [], at: null, pinned: false, done: false, extra: [] };
      // 0.9.12: #id-<n> first is the node, #id-<m> #link-<kind> a link.
      for (let q = 0; q < tags.length; q++) {
        const om = /^#id-(\d{1,18})$/.exec(tags[q]), ok = /^#link-(plain|to|from|both)$/.exec(tags[q + 1] || "");
        if (om && ok) tags.splice(q, 2, "#" + (ok[1] === "plain" ? "with" : ok[1]) + "-" + om[1]);
        else if (om && q === 0) tags[q] = "#node-" + om[1];
      }
      const edge = new Map(); // other snowflake -> { dashed, label }
      const OLD_LINK = /^#(with|to|from|both)-(\d{1,18})$/;
      let lastOld = null;
      tags.forEach(t => {
        if ((m = new RegExp("^#id-" + SF + "$").exec(t))) { if (node.sid) err(ln, "a second " + t); else node.sid = m[1]; }
        else if ((m = new RegExp("^#rev-" + SF + "$").exec(t))) node.rev = m[1];
        else if ((m = /^#node-(\d+)$/.exec(t))) { if (node.oldNum !== null) err(ln, "a second " + t); else node.oldNum = Number(m[1]); }
        else if ((m = /^#facet-(\S+)$/.exec(t))) { if (!node.facets.includes(m[1])) node.facets.push(m[1]); }
        else if ((m = new RegExp("^#set-" + SF + "$").exec(t))) node.sets.push("s:" + m[1]);
        else if ((m = /^#group-(\S+)$/.exec(t))) node.sets.push("g:" + m[1].toLowerCase());
        else if ((m = new RegExp("^#link-(with|to|from|both)-" + SF + "$").exec(t))) { node.links.push({ other: "s:" + m[2], kind: m[1], dashed: false, label: "" }); lastOld = null; }
        else if ((m = new RegExp("^#edge-dashed-" + SF + "$").exec(t))) { const a = edge.get(m[1]) || {}; a.dashed = true; edge.set(m[1], a); }
        else if ((m = new RegExp("^#edge-label-" + SF + '-"([^"]*)"$').exec(t))) { const a = edge.get(m[1]) || {}; a.label = m[2].trim(); edge.set(m[1], a); }
        else if ((m = OLD_LINK.exec(t))) { lastOld = { other: "o:" + m[2], kind: m[1], dashed: false, label: "" }; node.links.push(lastOld); }
        else if (t === "#dashed") { if (lastOld) lastOld.dashed = true; else err(ln, "#dashed without a link before it"); }
        else if ((m = /^#label-"([^"]*)"$/.exec(t))) { if (lastOld) lastOld.label = m[1].trim(); else err(ln, "#label without a link before it"); }
        else if ((m = /^#at-(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(,pinned)?$/.exec(t))) { node.at = { x: Number(m[1]), y: Number(m[2]) }; if (m[3]) node.pinned = true; }
        else if (t === "#pinned") node.pinned = true;
        else if (/^#done-\d{4}-\d\d-\d\d$/.test(t)) node.done = true;
        else if (/^#(id|link|rev|set|edge)-/.test(t)) err(ln, t.slice(0, 40) + " is not understood here");
        else node.extra.push(t); // a tag of ergonoi Agenda the map does not use: kept as it is
      });
      for (const l of node.links) {
        const a = l.other.startsWith("s:") && edge.get(l.other.slice(2));
        if (a) { l.dashed = !!a.dashed; l.label = a.label || ""; }
      }
      node.key = node.sid ? "s:" + node.sid : node.oldNum !== null ? "o:" + node.oldNum : "";
      out.nodes.push(node);
    });
    // Revisions as in a journal: of the lines of one id the one with the highest #rev applies;
    // the others are history, and a closed current line (#done) takes its node or set away.
    // One id twice with the same revision is an error.
    const current = (list, keyOf) => {
      const best = new Map(), keep = [];
      for (const x of list) {
        const k = keyOf(x); if (!k) { keep.push(x); continue; }
        seeRev(x.rev);
        const b = best.get(k);
        if (!b) { best.set(k, x); continue; }
        if ((x.rev || "") === (b.rev || "")) { if (x.line !== b.line) err(x.ln, "the id of this line is used on line " + b.ln + " already, with the same revision"); continue; }
        if ((x.rev || "") > (b.rev || "")) { out.history.push(b.line); best.set(k, x); } else out.history.push(x.line);
      }
      const res = [];
      for (const x of list) { const k = keyOf(x); if (!k) { res.push(x); continue; } if (best.get(k) === x) { if (x.done) out.history.push(x.line); else res.push(x); } }
      return res;
    };
    out.nodes = current(out.nodes, n => n.sid ? "s:" + n.sid : "");
    out.sets = current(out.sets, s => s.sid ? "s:" + s.sid : "");
    const seen = new Map();
    for (const n of out.nodes) if (n.key && !n.sid) { if (seen.has(n.key)) err(n.ln, "the id of this node is used on line " + seen.get(n.key) + " already"); else seen.set(n.key, n.ln); }
    delete out.nameLine;
    return out;
  }

  // One node line. node: { sid, rev, title, note, facets, sets (snowflakes), links
  // [{ other (snowflake), kind, dashed, label }], at, pinned, extra }. Without rev when
  // withRev is false (to compare versions).
  function nodeLine(n, withRev = true) {
    let line = one(n.title || "…");
    if (n.note) line += " {{" + n.note.replace(/\r?\n/g, "\\n").replace(/\}\}/g, "} }") + "}}";
    for (const f of n.facets && n.facets.length ? n.facets : ["none"]) line += " #facet-" + f;
    for (const s of n.sets || []) line += " #set-" + s;
    for (const t of n.extra || []) line += " " + t;
    for (const l of n.links || []) {
      line += " #link-" + l.kind + "-" + l.other;
      if (l.dashed) line += " #edge-dashed-" + l.other;
      if (l.label) line += " #edge-label-" + l.other + '-"' + noQuote(one(l.label)) + '"';
    }
    if (n.at) line += " #at-" + Math.round(n.at.x) + "," + Math.round(n.at.y) + (n.pinned ? ",pinned" : "");
    line += " #id-" + n.sid;
    if (withRev) line += " #rev-" + (n.rev || n.sid);
    return line;
  }

  // The version of the format, written as `Journal version:`, in the versions of ergonoi
  // Techo (the oldest version that reads it).
  const FORMAT = "0.9.82";
  function setLine(s) {
    return "Set: " + one(s.name || "") + " #set-" + s.sid + (s.color ? " #color-" + s.color.replace("#", "").toLowerCase() : "") + (s.stickers ? " #role-property" : "") + " #type-meta #id-" + s.sid + " #rev-" + (s.rev || s.sid);
  }
  function nameLine(model) { return "Journal name: " + one(model.name) + " #type-meta #id-" + model.nameId + " #rev-" + (model.nameRev || model.nameId); }
  // The whole text. model: { journalId, name, nameId, nameRev, sets [{ sid, rev, name,
  // color, stickers }], meta [lines], nodes [as nodeLine], history [lines] }. With
  // history: false only the current state (the Text view).
  function write(model, { history = true } = {}) {
    const out = [];
    out.push("Journal id: " + model.journalId + " #journal-map #type-meta");
    out.push("Journal version: " + (cmpVersion(model.version, FORMAT) > 0 ? model.version : FORMAT) + " #type-meta");
    out.push("Journal facet: " + (model.facet || "none") + " #type-meta");
    if (model.name) out.push(nameLine(model));
    for (const s of model.sets) out.push(setLine(s));
    for (const l of model.meta || []) out.push(l);
    for (const n of model.nodes) out.push(nodeLine(n));
    if (history) for (const l of model.history || []) out.push(l);
    return out.join("\n") + "\n";
  }
  // A closed revision of a line: the same line with #done-<date> and a new #rev.
  function closeLine(line, rev, date) {
    const t = String(line).replace(/\s#done-\d{4}-\d\d-\d\d/g, "").replace(/\s#rev-\d{19}/, "");
    return t + " #done-" + date + " #rev-" + rev;
  }
  // Compaction as in a journal: superseded revisions go; closed lines stay for `days` after
  // the day they were closed.
  function compact(history, today, days = 90) {
    const limit = new Date(Date.parse(today + "T00:00:00Z") - days * 86400000).toISOString().slice(0, 10);
    return (history || []).filter(l => { const m = /#done-(\d{4}-\d\d-\d\d)/.exec(l); return m && m[1] >= limit; });
  }

  // A parsed text as a model in the present form, without a former state: every node and
  // set without snowflake gets one, every link names its node by snowflake, a node without
  // facet gets the facet of the map (Journal facet:), else #facet-none. Used by the converter and when a file is opened fresh.
  function toModel(parsed, next, uuid) {
    const sidOf = new Map();
    const sets = parsed.sets.map(s => { const sid = s.sid || next(); sidOf.set(s.key, sid); return { sid, rev: s.rev || sid, name: s.name, color: s.color, stickers: s.stickers }; });
    for (const n of parsed.nodes) sidOf.set(n.key || ("new:" + n.ln), n.sid || next());
    const nodes = parsed.nodes.map(n => {
      const sid = sidOf.get(n.key || ("new:" + n.ln));
      const links = n.links.filter(l => sidOf.has(l.other) && sidOf.get(l.other) !== sid).map(l => ({ other: sidOf.get(l.other), kind: l.kind, dashed: l.dashed, label: l.label }));
      const memberOf = [...new Set(n.sets.map(k => { if (!sidOf.has(k)) { const s = next(); sidOf.set(k, s); sets.push({ sid: s, rev: s, name: k.replace(/^g:/, ""), color: "", stickers: false }); } return sidOf.get(k); }))];
      return { sid, rev: n.rev || sid, title: n.title, note: n.note, facets: n.facets.length ? n.facets : [parsed.facet || "none"], sets: memberOf, links, at: n.at, pinned: n.pinned, extra: n.extra };
    });
    // every link on both nodes
    const bySid = new Map(nodes.map(n => [n.sid, n]));
    const mirror = { with: "with", both: "both", to: "from", from: "to" };
    for (const n of nodes) for (const l of n.links) {
      const o = bySid.get(l.other);
      if (o && !o.links.some(k => k.other === n.sid)) o.links.push({ other: n.sid, kind: mirror[l.kind], dashed: l.dashed, label: l.label });
    }
    const nameId = parsed.nameId || (parsed.name ? next() : "");
    return { journalId: parsed.journalId || uuid(), facet: parsed.facet || "none", version: parsed.version, name: parsed.name, nameId, nameRev: parsed.nameRev || nameId, sets, meta: parsed.meta, history: parsed.history || [], nodes };
  }

  return { EPOCH, FORMAT, snowflakes, slug, split, parse, nodeLine, setLine, nameLine, closeLine, compact, cmpVersion, write, toModel, KINDS };
})();
if (typeof module !== "undefined") module.exports = MapFormat;
