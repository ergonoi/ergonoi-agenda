// Taken from ergonoi Map (ergonoi-map src/map.src.html, main 2e60201, from layoutUntangle to the end of layoutByGroups): the
// layouts Untangle and By sets, so that the same map comes out the same in both programs.
// Change them there first and copy them here. state: { nodes: [{ id, x, y, pinned, color }],
// edges: [{ from, to, directed, both }], stickers: { <set id>: true }, spacing, radialCenter };
// sizeOf(node) -> { w, h }; HIDDEN: a set of set ids left out of By sets.
function MapLayout(state, sizeOf, HIDDEN) {
  const nodeById = id => state.nodes.find(n => n.id === id);
  const isSticker = n => !!(n && state.stickers && state.stickers[n.color]);
  const spacing = () => state.spacing || 1;
  // ---------- Untangle: few crossings, short links, compact ----------
  // Per connected part, from several roots (the best-connected nodes):
  //   1. a radial tree, sectors in proportion to the size of the subtrees (a tree drawn so
  //      has no crossings); the order of the children is then chosen recursively, from the
  //      root down, so that the links outside the tree cross as little as possible;
  //   2. springs and repulsion even the distances out;
  //   3. a local search moves single nodes or swaps two wherever that removes crossings,
  //      pass after pass until a pass changes nothing, no crossing is left or the time is up;
  //   4. compaction pulls every node towards its neighbours as far as that adds no crossing
  //      and no overlap.
  // The best root wins (fewest crossings, then shortest links). The parts are packed side by
  // side, nodes without links in rows below. With keepPinned, nodes placed by hand stay and
  // only the others are improved from where they are.
  function layoutUntangle(keepPinned) {
    const ns = state.nodes.filter(n => !isSticker(n)), out = new Map();
    if (!ns.length) return out;
    const T0 = performance.now(), BUDGET = 3500;
    const timeUp = () => performance.now() - T0 > BUDGET;
    const sz = new Map(ns.map(n => [n.id, sizeOf(n)]));
    const adj = new Map(ns.map(n => [n.id, []]));
    const es = state.edges.filter(e => adj.has(e.from) && adj.has(e.to) && e.from !== e.to);
    for (const e of es) { adj.get(e.from).push(e.to); adj.get(e.to).push(e.from); }
    const fixed = id => keepPinned && nodeById(id).pinned;
    const L = (36 + 0.85 * ns.reduce((s, n) => s + sz.get(n.id).w, 0) / ns.length) * spacing();
    const side = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const cross = (p, q, r, s) => (side(r, s, p) > 0) !== (side(r, s, q) > 0) && (side(p, q, r) > 0) !== (side(p, q, s) > 0);
    // components
    const comp = [], seen = new Set();
    for (const n of ns) {
      if (seen.has(n.id)) continue;
      const c = [], q = [n.id]; seen.add(n.id);
      while (q.length) { const v = q.shift(); c.push(v); for (const w of adj.get(v)) if (!seen.has(w)) { seen.add(w); q.push(w); } }
      comp.push(c);
    }
    const singles = comp.filter(c => c.length === 1).map(c => c[0]), parts = comp.filter(c => c.length > 1).sort((a, b) => b.length - a.length);
    const local = [];
    for (const c of parts) {
      const inC = new Set(c), ce = es.filter(e => inC.has(e.from)), ids = c;
      const incident = new Map(ids.map(v => [v, ce.filter(e => e.from === v || e.to === v)]));
      const crossingsIn = (P, list) => {
        let n = 0;
        for (const e of list) for (const f of ce) {
          if (e === f || e.from === f.from || e.from === f.to || e.to === f.from || e.to === f.to) continue;
          if (cross(P.get(e.from), P.get(e.to), P.get(f.from), P.get(f.to))) n++;
        }
        return n;
      };
      const allCross = P => { let n = 0; for (let i = 0; i < ce.length; i++) for (let j = i + 1; j < ce.length; j++) { const e = ce[i], f = ce[j]; if (e.from === f.from || e.from === f.to || e.to === f.from || e.to === f.to) continue; if (cross(P.get(e.from), P.get(e.to), P.get(f.from), P.get(f.to))) n++; } return n; };
      // length cost: squared in units of L, so that one long link weighs more than several short ones
      const lenOf = (P, list) => list.reduce((s, e) => { const d = Math.hypot(P.get(e.from).x - P.get(e.to).x, P.get(e.from).y - P.get(e.to).y) / L; return s + d * d; }, 0) * L;
      const score = P => allCross(P) * 1000 + lenOf(P, ce) / L;
      const overlaps = (P, v, p) => ids.some(w => w !== v && Math.abs(P.get(w).x - p.x) < (sz.get(w).w + sz.get(v).w) / 2 + 14 * spacing() && Math.abs(P.get(w).y - p.y) < (sz.get(w).h + sz.get(v).h) / 2 + 10 * spacing());

      // 2. springs and repulsion (nodes placed by hand do not move)
      const relax = (P, iters) => {
        for (let it = 0, T = L; it < iters; it++, T *= 0.985) {
          const F = new Map(ids.map(v => [v, { x: 0, y: 0 }]));
          for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
            const a = P.get(ids[i]), b = P.get(ids[j]);
            let dx = a.x - b.x, dy = a.y - b.y; const d = Math.hypot(dx, dy) || 0.1;
            const room = (sz.get(ids[i]).w + sz.get(ids[j]).w) / 2 + 18 * spacing();
            // repulsion only in the neighbourhood: a global one pushes thin branches and chains
            // far away from a dense part (the long straight runs after Loosen)
            const f = (d < 2.5 * L ? (L * L) / d * 0.6 * (1 - d / (2.5 * L)) : 0) + (d < room ? (room - d) * 4 : 0);
            dx /= d; dy /= d;
            F.get(ids[i]).x += dx * f; F.get(ids[i]).y += dy * f; F.get(ids[j]).x -= dx * f; F.get(ids[j]).y -= dy * f;
          }
          for (const e of ce) {
            const a = P.get(e.from), b = P.get(e.to);
            let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 0.1, f = (d * d) / L;
            dx /= d; dy /= d;
            F.get(e.from).x += dx * f; F.get(e.from).y += dy * f; F.get(e.to).x -= dx * f; F.get(e.to).y -= dy * f;
          }
          // a link that crosses another pulls its ends together a little more
          for (const v of ids) { if (fixed(v)) continue; const f = F.get(v), m = Math.hypot(f.x, f.y) || 1, s = Math.min(m, T) / m; P.get(v).x += f.x * s; P.get(v).y += f.y * s * 0.85; }
        }
      };
      const runFrom = root => {
        const P = new Map();
        // 1. radial tree with the order of the children chosen recursively
        const parent = new Map([[root, null]]), order = [root], kids = new Map(ids.map(v => [v, []]));
        for (let i = 0; i < order.length; i++) for (const w of adj.get(order[i])) if (!parent.has(w)) { parent.set(w, order[i]); kids.get(order[i]).push(w); order.push(w); }
        const leaves = new Map();
        for (const v of order.slice().reverse()) leaves.set(v, kids.get(v).length ? kids.get(v).reduce((s, k) => s + leaves.get(k), 0) : 1);
        const depth = new Map([[root, 0]]);
        for (const v of order) for (const k of kids.get(v)) depth.set(k, depth.get(v) + 1);
        const place = (v, a0, a1) => {
          const mid = (a0 + a1) / 2, r = depth.get(v) * L * 1.05;
          P.set(v, { x: Math.cos(mid) * r, y: Math.sin(mid) * r * 0.8 });
          let at = a0;
          for (const k of kids.get(v)) { const span = (a1 - a0) * leaves.get(k) / leaves.get(v); place(k, at, at + span); at += span; }
        };
        const layout = () => place(root, 0, Math.PI * 2);
        layout();
        // recursive: at every node from the root down, swap children while that lowers the
        // crossings (abort: no better order, or the time is up)
        const optimise = v => {
          const ks = kids.get(v);
          let improved = ks.length > 1;
          for (let round = 0; improved && round < 4 && !timeUp(); round++) {
            improved = false;
            for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
              const before = allCross(P);
              if (!before) return;
              [ks[i], ks[j]] = [ks[j], ks[i]]; layout();
              if (allCross(P) < before) improved = true; else { [ks[i], ks[j]] = [ks[j], ks[i]]; layout(); }
            }
          }
          for (const k of ks) if (kids.get(k).length && !timeUp()) optimise(k);
        };
        optimise(root);
        // With pinned nodes, the drawing is turned, mirrored and moved so that it fits the
        // pinned ones best (least squares), then they are set to where they are.
        const pins = ids.filter(fixed);
        if (pins.length) {
          const tgt = v => ({ x: nodeById(v).x, y: nodeById(v).y });
          let best = null;
          for (const mirror of [1, -1]) {
            const src = pins.map(v => ({ x: P.get(v).x * mirror, y: P.get(v).y })), dst = pins.map(tgt);
            const sc = src.reduce((a, q) => ({ x: a.x + q.x / pins.length, y: a.y + q.y / pins.length }), { x: 0, y: 0 });
            const dc = dst.reduce((a, q) => ({ x: a.x + q.x / pins.length, y: a.y + q.y / pins.length }), { x: 0, y: 0 });
            let num = 0, den = 0;
            src.forEach((q, i) => { const a = { x: q.x - sc.x, y: q.y - sc.y }, b = { x: dst[i].x - dc.x, y: dst[i].y - dc.y }; num += a.x * b.y - a.y * b.x; den += a.x * b.x + a.y * b.y; });
            const th = pins.length > 1 ? Math.atan2(num, den) : 0, co = Math.cos(th), si = Math.sin(th);
            const map = q => { const x = q.x * mirror - sc.x, y = q.y - sc.y; return { x: dc.x + x * co - y * si, y: dc.y + x * si + y * co }; };
            const err = pins.reduce((e, v, i) => { const m = map(P.get(v)); return e + Math.hypot(m.x - dst[i].x, m.y - dst[i].y); }, 0);
            if (!best || err < best.err) best = { err, map };
          }
          for (const v of ids) P.set(v, fixed(v) ? tgt(v) : best.map(P.get(v)));
        }
        relax(P, 220);
        return P;
      };
      // 3. local search until nothing improves (abort: no change in a pass, no crossings, time)
      const search = P => {
        for (let pass = 0; pass < 60 && !timeUp(); pass++) {
          let improved = false;
          const bad = ids.filter(v => !fixed(v) && crossingsIn(P, incident.get(v)) > 0);
          if (!bad.length) break;
          for (const v of bad) {
            if (timeUp()) break;
            const inc = incident.get(v), here = { ...P.get(v) };
            const cost = list => crossingsIn(P, list) * 1000 + lenOf(P, list) / L;
            const c0 = cost(inc);
            let best = null, gain = 0.01;
            const nb = adj.get(v), cx = nb.reduce((s, w) => s + P.get(w).x, 0) / nb.length, cy = nb.reduce((s, w) => s + P.get(w).y, 0) / nb.length;
            for (let k = 0; k < 24; k++) for (const r of [L * 0.7, L * 1.1, L * 1.6]) {
              const cand = { x: cx + Math.cos(k * Math.PI / 12) * r, y: cy + Math.sin(k * Math.PI / 12) * r * 0.8 };
              if (overlaps(P, v, cand)) continue;
              P.set(v, cand); const g = c0 - cost(inc); if (g > gain) { gain = g; best = { kind: "move", p: cand }; }
            }
            P.set(v, here);
            for (const u of ids) {
              if (u === v || fixed(u)) continue;
              const both = [...new Set([...inc, ...incident.get(u)])], b0 = cost(both), pu = P.get(u);
              P.set(u, here); P.set(v, pu); const g = b0 - cost(both); P.set(u, pu); P.set(v, here);
              if (g > gain) { gain = g; best = { kind: "swap", u }; }
            }
            if (best) { if (best.kind === "move") P.set(v, best.p); else { const pu = P.get(best.u); P.set(best.u, here); P.set(v, pu); } improved = true; }
          }
          if (!improved) break;
        }
      };
      // 4. compaction without new crossings or overlaps
      const tighten = P => {
        for (let pass = 0; pass < 12 && !timeUp(); pass++) {
          let moved = false;
          for (const v of ids) {
            if (fixed(v)) continue;
            const nb = adj.get(v), cx = nb.reduce((s, w) => s + P.get(w).x, 0) / nb.length, cy = nb.reduce((s, w) => s + P.get(w).y, 0) / nb.length;
            const here = { ...P.get(v) }, c0 = crossingsIn(P, incident.get(v));
            for (const f of [0.5, 0.25, 0.12]) {
              const cand = { x: here.x + (cx - here.x) * f, y: here.y + (cy - here.y) * f };
              if (Math.hypot(cand.x - here.x, cand.y - here.y) < 3 || overlaps(P, v, cand)) continue;
              // not closer than the spacing allows: links keep at least 80 % of their length L
              if (nb.some(w => Math.hypot(P.get(w).x - cand.x, P.get(w).y - cand.y) < 0.8 * L)) continue;
              P.set(v, cand);
              if (crossingsIn(P, incident.get(v)) <= c0) { moved = true; break; }
              P.set(v, here);
            }
          }
          if (!moved) break;
        }
      };
      let P;
      if (keepPinned) {
        // Around pinned nodes the same search runs: from the present layout and from every
        // root, each fitted to the pinned nodes; the best one wins. A part without pins keeps
        // its place in the map.
        const cur = new Map(ids.map(v => [v, { x: nodeById(v).x, y: nodeById(v).y }]));
        P = new Map([...cur].map(([k, v]) => [k, { ...v }]));
        relax(P, 160); search(P); tighten(P);
        let bestS = score(P);
        const roots = c.includes(state.radialCenter) ? [state.radialCenter] : c.slice().sort((a, b) => adj.get(b).length - adj.get(a).length).slice(0, 4);
        for (const root of roots) {
          if (timeUp()) break;
          const Q = runFrom(root); search(Q); tighten(Q);
          if (!ids.some(fixed)) {
            const qc = ids.reduce((a, v) => ({ x: a.x + Q.get(v).x / ids.length, y: a.y + Q.get(v).y / ids.length }), { x: 0, y: 0 });
            const cc = ids.reduce((a, v) => ({ x: a.x + cur.get(v).x / ids.length, y: a.y + cur.get(v).y / ids.length }), { x: 0, y: 0 });
            for (const v of ids) { const q = Q.get(v); Q.set(v, { x: q.x - qc.x + cc.x, y: q.y - qc.y + cc.y }); }
          }
          const sQ = score(Q);
          if (sQ < bestS) { bestS = sQ; P = Q; }
        }
      } else {
        const roots = c.includes(state.radialCenter) ? [state.radialCenter] : c.slice().sort((a, b) => adj.get(b).length - adj.get(a).length).slice(0, 4);
        let bestS = Infinity;
        for (const root of roots) {
          if (P && timeUp()) break;
          const Q = runFrom(root); search(Q); tighten(Q);
          const s = score(Q);
          if (s < bestS) { bestS = s; P = Q; }
          if (!allCross(P) && P) { /* a run without crossings: the other roots may still be shorter, if time allows */ }
        }
      }
      let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
      for (const v of ids) { const p = P.get(v), z = sz.get(v); x1 = Math.min(x1, p.x - z.w / 2); x2 = Math.max(x2, p.x + z.w / 2); y1 = Math.min(y1, p.y - z.h / 2); y2 = Math.max(y2, p.y + z.h / 2); }
      local.push({ P, ids, w: x2 - x1, h: y2 - y1, x1, y1 });
    }
    if (keepPinned) {
      for (const l of local) for (const v of l.ids) if (!fixed(v)) out.set(v, l.P.get(v));
      return out;
    }
    // packing: parts in rows, then the nodes without links
    let cx = 0, cy = 0; for (const n of ns) { cx += n.x; cy += n.y; } cx /= ns.length; cy /= ns.length;
    const GAPP = 50 * spacing();
    const total = local.reduce((s, l) => s + (l.w + GAPP) * (l.h + GAPP), 0) + singles.length * 140 * 50, rowW = Math.max(700, Math.sqrt(total) * 1.4);
    let x = 0, y = 0, rowH = 0;
    for (const l of local) {
      if (x > 0 && x + l.w > rowW) { x = 0; y += rowH + GAPP; rowH = 0; }
      for (const v of l.ids) { const p = l.P.get(v); out.set(v, { x: x + p.x - l.x1, y: y + p.y - l.y1 }); }
      x += l.w + GAPP; rowH = Math.max(rowH, l.h);
    }
    y += rowH + (local.length ? GAPP : 0); x = 0; rowH = 0;
    for (const v of singles) {
      const z = sz.get(v);
      if (x > 0 && x + z.w > rowW) { x = 0; y += rowH + 20; rowH = 0; }
      out.set(v, { x: x + z.w / 2, y: y + z.h / 2 }); x += z.w + 20; rowH = Math.max(rowH, z.h);
    }
    let mx = 0, my = 0; for (const p of out.values()) { mx += p.x; my += p.y; } mx /= out.size; my /= out.size;
    for (const p of out.values()) { p.x += cx - mx; p.y += cy - my; }
    return out;
  }
  // ---------- By groups: groups as areas, ranked by their arrows ----------
  // Two levels. Inside a group the nodes are laid out in rows: a node with arrows that only
  // go out stands at the top, every arrow leads one row down (longest chain; a cycle is
  // broken where the depth-first search meets it again); nodes joined by plain links only
  // follow their neighbours one row below; a group without arrows starts from its best-
  // connected node. The order within a row comes from repeated sweeps by the mean position
  // of the neighbours (fewer crossings). The groups are ranked the same way by the arrows
  // between them and set in rows; a row that grows too wide wraps. Finally the rows of all
  // groups are swept once more by the positions of all neighbours, also across groups.
  function layoutByGroups() {
    const ns = state.nodes.filter(n => !isSticker(n) && !HIDDEN.has(n.color)), out = new Map();
    if (!ns.length) return out;
    const sz = new Map(ns.map(n => [n.id, sizeOf(n)])), inNs = new Set(ns.map(n => n.id));
    const es = state.edges.filter(e => inNs.has(e.from) && inNs.has(e.to) && e.from !== e.to);
    const colorOf = id => nodeById(id).color;
    const GAPX = 26 * spacing(), GAPY = 70 * spacing(), PADG = 34 * spacing();
    // ranks from arrows: longest path from the sources; a cycle is broken where it is met
    const rankBy = (ids, arcs, plain) => {
      const outA = new Map(ids.map(v => [v, []])), inDeg = new Map(ids.map(v => [v, 0]));
      const state_ = new Map(), keep = [];
      const visit = v => { state_.set(v, 1); for (const w of arcs.filter(a => a[0] === v).map(a => a[1])) { if (state_.get(w) === 1) continue; keep.push([v, w]); if (!state_.get(w)) visit(w); } state_.set(v, 2); };
      for (const v of ids.slice().sort((a, b) => arcs.filter(x => x[1] === a).length - arcs.filter(x => x[1] === b).length)) if (!state_.get(v)) visit(v);
      for (const [a, b] of keep) { outA.get(a).push(b); inDeg.set(b, inDeg.get(b) + 1); }
      const rank = new Map(), q = ids.filter(v => !inDeg.get(v) && (outA.get(v).length));
      for (const v of q) rank.set(v, 0);
      const order = [];
      const deg = new Map(inDeg); const qq = ids.filter(v => !deg.get(v));
      while (qq.length) { const v = qq.shift(); order.push(v); for (const w of outA.get(v)) { deg.set(w, deg.get(w) - 1); if (!deg.get(w)) qq.push(w); } }
      for (const v of order) if (rank.has(v)) for (const w of outA.get(v)) rank.set(w, Math.max(rank.get(w) ?? 0, rank.get(v) + 1));
      // the rest follows plain links one row below a placed neighbour, else from the best-connected
      let changed = true;
      while (changed) {
        changed = false;
        for (const v of ids) if (!rank.has(v)) { const nb = plain(v).filter(w => rank.has(w)); if (nb.length) { rank.set(v, Math.min(...nb.map(w => rank.get(w))) + 1); changed = true; } }
        if (!changed) { const rest = ids.filter(v => !rank.has(v)); if (rest.length) { rest.sort((a, b) => plain(b).length - plain(a).length); rank.set(rest[0], 0); changed = true; } }
      }
      return rank;
    };
    // order within rows by barycentres, sweeping down and up
    const sweep = (rows, nbOf, posOf, times) => {
      for (let t = 0; t < times; t++) for (const r of (t % 2 ? rows.slice().reverse() : rows)) {
        const bc = new Map(r.map((v, i) => { const xs = nbOf(v).map(posOf).filter(x => x !== null); return [v, xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : i * 1000 / (r.length || 1)]; }));
        r.sort((a, b) => bc.get(a) - bc.get(b));
      }
    };
    // 1. inside each group
    const groupsOf = new Map();
    for (const n of ns) { if (!groupsOf.has(n.color)) groupsOf.set(n.color, []); groupsOf.get(n.color).push(n.id); }
    const boxes = new Map();
    for (const [c, ids] of groupsOf) {
      const set = new Set(ids), inner = es.filter(e => set.has(e.from) && set.has(e.to));
      const arcs = []; for (const e of inner) if (e.directed && !e.both) arcs.push([e.from, e.to]);
      const plain = v => inner.filter(e => e.from === v || e.to === v).map(e => e.from === v ? e.to : e.from);
      const rank = rankBy(ids, arcs, plain);
      const nRows = Math.max(...ids.map(v => rank.get(v))) + 1, rows = Array.from({ length: nRows }, () => []);
      for (const v of ids) rows[rank.get(v)].push(v);
      const local = new Map(); // v -> index position, refined below
      const place = () => {
        let w = 0; const rowW = rows.map(r => r.reduce((s, v) => s + sz.get(v).w, 0) + GAPX * Math.max(0, r.length - 1));
        w = Math.max(...rowW);
        let y = 0;
        rows.forEach((r, i) => {
          let x = (w - rowW[i]) / 2; const rh = Math.max(0, ...r.map(v => sz.get(v).h));
          for (const v of r) { local.set(v, { x: x + sz.get(v).w / 2, y: y + rh / 2 }); x += sz.get(v).w + GAPX; }
          y += rh + GAPY;
        });
        return { w, h: Math.max(0, y - GAPY) };
      };
      place();
      sweep(rows, plain, v => local.has(v) ? local.get(v).x : null, 6);
      const dim = place();
      boxes.set(c, { ids, rows, local: new Map(local), w: dim.w, h: dim.h, place });
    }
    // 2. groups ranked by the arrows between them
    const cols = [...groupsOf.keys()];
    const garcs = [], gw = new Map();
    for (const e of es) {
      const a = colorOf(e.from), b = colorOf(e.to); if (a === b) continue;
      const k = a < b ? a + "|" + b : b + "|" + a; gw.set(k, (gw.get(k) || 0) + 1);
      if (e.directed && !e.both) garcs.push([a, b]);
    }
    // a group pair counts as an arrow in the direction most of its arrows take
    const net = new Map(); for (const [a, b] of garcs) { const k = a + ">" + b; net.set(k, (net.get(k) || 0) + 1); }
    const gArcs = []; for (const [k, n] of net) { const [a, b] = k.split(">"); if (n > (net.get(b + ">" + a) || 0)) gArcs.push([a, b]); }
    const gPlain = c => cols.filter(d => d !== c && gw.get(c < d ? c + "|" + d : d + "|" + c));
    const grank = rankBy(cols, gArcs, gPlain);
    const totalArea = cols.reduce((s, c) => s + (boxes.get(c).w + 2 * PADG) * (boxes.get(c).h + 2 * PADG), 0);
    // a row takes at least the two widest groups side by side, so that groups of the same rank
    // do not end up above each other (where the links of one would cross the other)
    const widths = cols.map(c => boxes.get(c).w + 3 * PADG).sort((a, b) => b - a);
    const maxRow = Math.max(900, Math.sqrt(totalArea) * 1.8, (widths[0] || 0) + (widths[1] || 0));
    const gRows = [];
    for (const c of cols.slice().sort((a, b) => grank.get(a) - grank.get(b))) {
      const r = grank.get(c);
      let row = gRows.filter(x => x.rank === r).pop();
      const wNeed = boxes.get(c).w + 2 * PADG;
      if (!row || row.w + wNeed > maxRow) { row = { rank: r, list: [], w: 0 }; gRows.push(row); }
      row.list.push(c); row.w += wNeed + PADG;
    }
    const gpos = new Map();
    const placeGroups = () => {
      let y = 0; const W = Math.max(...gRows.map(r => r.list.reduce((s, c) => s + boxes.get(c).w + 3 * PADG, 0)));
      for (const r of gRows) {
        const rw = r.list.reduce((s, c) => s + boxes.get(c).w + 3 * PADG, 0) - PADG; let x = (W - rw) / 2; const rh = Math.max(...r.list.map(c => boxes.get(c).h));
        for (const c of r.list) { gpos.set(c, { x: x + PADG, y: y + (rh - boxes.get(c).h) / 2 }); x += boxes.get(c).w + 3 * PADG; }
        y += rh + 3 * PADG;
      }
    };
    placeGroups();
    sweep(gRows.map(r => r.list), gPlain, c => gpos.has(c) ? gpos.get(c).x + boxes.get(c).w / 2 : null, 4);
    placeGroups();
    // 3. one more sweep inside the groups, with the neighbours in other groups
    const nbAll = v => es.filter(e => e.from === v || e.to === v).map(e => e.from === v ? e.to : e.from);
    const globalX = v => { const c = colorOf(v), b = boxes.get(c); return gpos.get(c).x + b.local.get(v).x; };
    for (let round = 0; round < 4; round++) for (const [c, b] of boxes) { sweep(b.rows, nbAll, v => (boxes.has(colorOf(v)) ? globalX(v) : null), 1); b.place(); }
    // then swaps of neighbours in a row wherever they remove crossings, until none does
    const T0 = performance.now();
    const posOf = v => { const c = colorOf(v), g = gpos.get(c), q = boxes.get(c).local.get(v); return { x: g.x + q.x, y: g.y + q.y }; };
    const side = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const crossCount = () => { let n = 0; const P = new Map(ns.map(x => [x.id, posOf(x.id)])); for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) { const e = es[i], f = es[j]; if (e.from === f.from || e.from === f.to || e.to === f.from || e.to === f.to) continue; const p1 = P.get(e.from), q1 = P.get(e.to), r1 = P.get(f.from), s1 = P.get(f.to); if ((side(r1, s1, p1) > 0) !== (side(r1, s1, q1) > 0) && (side(p1, q1, r1) > 0) !== (side(p1, q1, s1) > 0)) n++; } return n; };
    let best = crossCount();
    for (let pass = 0; pass < 20 && best && performance.now() - T0 < 2000; pass++) {
      let improved = false;
      for (const b of boxes.values()) for (const r of b.rows) for (let i = 0; i + 1 < r.length; i++) {
        [r[i], r[i + 1]] = [r[i + 1], r[i]]; b.place();
        const c = crossCount();
        if (c < best) { best = c; improved = true; } else { [r[i], r[i + 1]] = [r[i + 1], r[i]]; b.place(); }
      }
      if (!improved) break;
    }
    // the area keeps its size after reordering; set the nodes
    let cx = 0, cy = 0; for (const n of ns) { cx += n.x; cy += n.y; } cx /= ns.length; cy /= ns.length;
    for (const [c, b] of boxes) for (const v of b.ids) { const p = b.local.get(v), g = gpos.get(c); out.set(v, { x: g.x + p.x, y: g.y + p.y }); }
    let mx = 0, my = 0; for (const p of out.values()) { mx += p.x; my += p.y; } mx /= out.size; my /= out.size;
    for (const [v, p] of out) { if (nodeById(v).pinned) { out.delete(v); continue; } p.x += cx - mx; p.y += cy - my; }
    return out;
  }
  return { layoutUntangle, layoutByGroups };
}
