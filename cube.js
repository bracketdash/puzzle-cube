/*
 * The 3×3 cube: turning it, checking that one can be solved, a short solution, and the beginner's way. No page access,
 * so it works in Node too.
 *
 * A cube is 54 numbers, the color of each sticker: 0 to 5 for the sides U R F D L B (up, right, front, down, left,
 * back), or -1 for one that isn't filled in. Each side is read left to right, top to bottom, looking straight at it:
 * the top with the back edge at the top, the bottom with the front edge at the top. The middle of a side never moves,
 * so it's always that side's own color. Moves are written R (clockwise, looking at that side), R' (the other way), R2.
 */
(function (root) {
  "use strict";

  const FACES = "URFDLB";
  const NORMALS = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]]; // x right, y up, z toward you
  const MOVES = [...FACES].flatMap((f) => [f, f + "2", f + "'"]); // 0 to 17: side * 3 + quarter turns - 1
  const solved = () => Array.from({ length: 54 }, (_, i) => (i / 9) | 0);
  const isSolved = (cube) => cube.every((c, i) => c === ((i / 9) | 0));

  /** Where a sticker is: { at: [x, y, z], face }. */
  const PLACES = Array.from({ length: 54 }, (_, i) => {
    const face = (i / 9) | 0, r = ((i % 9) / 3) | 0, c = i % 3;
    const at = [[c - 1, 1, r - 1], [1, 1 - r, 1 - c], [c - 1, 1 - r, 1], [c - 1, -1, 1 - r], [-1, 1 - r, c - 1], [1 - c, 1 - r, -1]][face];
    return { at, face };
  });

  /** For each move, where each sticker comes from. Worked out from the places, not written by hand. */
  const FROM = (() => {
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const key = (at, n) => at.join() + "/" + n.join();
    const find = new Map(PLACES.map((p, i) => [key(p.at, NORMALS[p.face]), i]));
    const quarter = NORMALS.map((n) => {
      const spin = (v) => { const along = dot(v, n), c = cross(v, n); return v.map((_, k) => n[k] * along + c[k] + 0); }; // clockwise, seen from outside
      const from = Array.from({ length: 54 }, (_, i) => i);
      PLACES.forEach((p, i) => { if (dot(p.at, n) === 1) from[find.get(key(spin(p.at), spin(NORMALS[p.face])))] = i; });
      return from;
    });
    return quarter.flatMap((q) => { const two = q.map((i) => q[i]); return [q, two, two.map((i) => q[i])]; });
  })();

  const move = (cube, m) => FROM[m].map((i) => cube[i]);
  const parse = (text) => text.trim().split(/\s+/).filter(Boolean).map((t) => MOVES.indexOf(t.replace("’", "'")));
  const run = (cube, moves) => moves.reduce(move, cube);
  const undo = (moves) => moves.slice().reverse().map((m) => m - (m % 3) + (2 - (m % 3)));
  const write = (moves) => moves.map((m) => MOVES[m]).join(" ");
  /** Put moves together, joining turns of the same side: R then R is R2. */
  function join(list, more) {
    const out = list.slice();
    for (const m of more) {
      const last = out.at(-1);
      if (last !== undefined && ((last / 3) | 0) === ((m / 3) | 0)) {
        const turns = ((last % 3) + (m % 3) + 2) % 4;
        out.pop();
        if (turns) out.push(((m / 3) | 0) * 3 + turns - 1);
      } else out.push(m);
    }
    return out;
  }

  /* ---------- pieces ---------- */

  const at = (name) => FACES.indexOf(name[0]) * 9 + +name[1] - 1;
  const CORNERS = ["U9 R1 F3", "U7 F1 L3", "U1 L1 B3", "U3 B1 R3", "D3 F9 R7", "D1 L9 F7", "D7 B9 L7", "D9 R9 B7"].map((t) => t.split(" ").map(at));
  const EDGES = ["U6 R2", "U8 F2", "U4 L2", "U2 B2", "D6 R8", "D2 F8", "D4 L8", "D8 B8", "F6 R4", "F4 L6", "B6 L4", "B4 R6"].map((t) => t.split(" ").map(at));
  const faceOf = (i) => (i / 9) | 0;
  const PIECES = [...CORNERS, ...EDGES];
  const CORNER_KEYS = new Map(), EDGE_KEYS = new Map(); // colors, in order around the piece, to { piece, turn }
  CORNERS.forEach((p, piece) => { for (let t = 0; t < 3; t++) CORNER_KEYS.set([0, 1, 2].map((k) => faceOf(p[(k - t + 3) % 3])).join(), { piece, turn: t }); });
  EDGES.forEach((p, piece) => { for (let t = 0; t < 2; t++) EDGE_KEYS.set([0, 1].map((k) => faceOf(p[(k + t) % 2])).join(), { piece, turn: t }); });

  /** The cube as pieces: which one is in each place, and how it's turned. Null for a piece that doesn't exist. */
  function read(cube) {
    const get = (keys) => (p) => keys.get(p.map((i) => cube[i]).join()) || null;
    const c = CORNERS.map(get(CORNER_KEYS)), e = EDGES.map(get(EDGE_KEYS));
    return { c, e };
  }
  const odd = (perm) => { let n = 0; for (let i = 0; i < perm.length; i++) for (let j = i + 1; j < perm.length; j++) if (perm[i] > perm[j]) n ^= 1; return n; };

  const NAMES = ["white", "red", "green", "yellow", "orange", "blue"];
  const list = (names) => (names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

  /** What's wrong with these stickers: { ok, text, bad: [stickers to look at] }. */
  function check(cube) {
    const count = Array(6).fill(0);
    let blank = 0;
    for (const c of cube) if (c < 0) blank++; else count[c]++;
    const over = count.findIndex((n) => n > 9);
    if (over >= 0) return { ok: false, text: `There are ${count[over]} ${NAMES[over]} stickers. A cube has 9.`, bad: cube.flatMap((c, i) => (c === over && i % 9 !== 4 ? [i] : [])) };
    const pieces = PIECES.map((p) => p.map((i) => cube[i])), seen = new Map();
    for (let k = 0; k < PIECES.length; k++) {
      const colors = pieces[k], place = PIECES[k];
      if (colors.some((c) => c < 0)) continue;
      const found = (k < 8 ? CORNER_KEYS : EDGE_KEYS).get(colors.join());
      const said = list(colors.map((c) => NAMES[c]));
      if (!found) {
        const mirrored = k < 8 && CORNER_KEYS.get([colors[0], colors[2], colors[1]].join());
        return { ok: false, text: mirrored ? `The ${said} corner has its colors the wrong way around. Check that it was copied the right way up.` : `No ${k < 8 ? "corner" : "edge"} is ${said}.`, bad: place };
      }
      const id = (k < 8 ? "c" : "e") + found.piece;
      if (seen.has(id)) return { ok: false, text: `There are two ${said} ${k < 8 ? "corners" : "edges"}. A cube has one.`, bad: [...PIECES[seen.get(id)], ...place] };
      seen.set(id, k);
    }
    if (blank) return { ok: false, blank, text: "", bad: [] };
    const { c, e } = read(cube);
    const cant = "This cube can't be solved by turning it. Check the colors. If they're right,";
    if (c.reduce((a, x) => a + x.turn, 0) % 3) return { ok: false, text: `${cant} a corner has been twisted in its place.`, bad: [] };
    if (e.reduce((a, x) => a + x.turn, 0) % 2) return { ok: false, text: `${cant} an edge was put in the wrong way around.`, bad: [] };
    if (odd(c.map((x) => x.piece)) !== odd(e.map((x) => x.piece))) return { ok: false, text: `${cant} two pieces were swapped when it was put together.`, bad: [] };
    return { ok: true, text: "", bad: [] };
  }

  /** A cube in any position it could be in, each as likely as the next. */
  function random(rng = Math.random) {
    const deal = (n) => { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const cp = deal(8), ep = deal(12);
    if (odd(cp) !== odd(ep)) [ep[0], ep[1]] = [ep[1], ep[0]];
    const co = cp.map(() => Math.floor(rng() * 3)), eo = ep.map(() => Math.floor(rng() * 2));
    co[7] = (30 - co.slice(0, 7).reduce((a, b) => a + b, 0)) % 3;
    eo[11] = eo.slice(0, 11).reduce((a, b) => a + b, 0) % 2;
    const cube = solved();
    CORNERS.forEach((p, k) => p.forEach((i, s) => { cube[i] = faceOf(CORNERS[cp[k]][(s - co[k] + 3) % 3]); }));
    EDGES.forEach((p, k) => p.forEach((i, s) => { cube[i] = faceOf(EDGES[ep[k]][(s + eo[k]) % 2]); }));
    return cube;
  }

  /* ---------- a short solution: Herbert Kociemba's two-phase way ----------
     First get to where half turns of the sides, and any turns of the top and bottom, are enough. Then finish with those.
     Tables made once say how far off each part of the cube is, so the search only goes where it could still be short. */

  const CP = [], CO = [], EP = [], EO = []; // for each move, where each piece comes from and how much it turns
  for (let m = 0; m < 18; m++) {
    const { c, e } = read(move(solved(), m));
    CP.push(c.map((x) => x.piece)); CO.push(c.map((x) => x.turn)); EP.push(e.map((x) => x.piece)); EO.push(e.map((x) => x.turn));
  }
  const SECOND = [0, 1, 2, 9, 10, 11, 4, 7, 13, 16]; // the moves of the second part: U and D, and half turns of the rest

  const FACT = [1, 1, 2, 6, 24, 120, 720, 5040];
  function rank(p) { let r = 0; for (let i = 0; i < p.length; i++) { let n = 0; for (let j = i + 1; j < p.length; j++) if (p[j] < p[i]) n++; r += n * FACT[p.length - 1 - i]; } return r; }
  function unrank(r, n) { const left = Array.from({ length: n }, (_, i) => i), p = []; for (let i = 0; i < n; i++) { const f = FACT[n - 1 - i]; p.push(left.splice(Math.floor(r / f), 1)[0]); r %= f; } return p; }

  // The four places in the middle layer that its edges are in, as a number from 0 to 494
  const SLICES = [], SLICE_AT = new Int16Array(4096).fill(-1);
  for (let bits = 0; bits < 4096; bits++) { let n = 0; for (let k = 0; k < 12; k++) n += (bits >> k) & 1; if (n === 4) { SLICE_AT[bits] = SLICES.length; SLICES.push(bits); } }
  const HOME_SLICE = SLICE_AT[0b111100000000];

  let T = null;
  /** Make the tables, a piece at a time: call next() until it's done (about a third of a second in all). */
  function* prepare() {
    if (T) return;
    const t = { twist: new Uint16Array(2187 * 18), flip: new Uint16Array(2048 * 18), slice: new Uint16Array(495 * 18), cp: new Uint16Array(40320 * 10), ep: new Uint16Array(40320 * 10), sp: new Uint8Array(24 * 10) };
    const co = Array(8), eo = Array(12);
    for (let v = 0; v < 2187; v++) {
      let x = v, sum = 0;
      for (let i = 6; i >= 0; i--) { co[i] = x % 3; sum += co[i]; x = (x / 3) | 0; }
      co[7] = (21 - sum) % 3;
      for (let m = 0; m < 18; m++) { let r = 0; for (let i = 0; i < 7; i++) r = r * 3 + ((co[CP[m][i]] + CO[m][i]) % 3); t.twist[v * 18 + m] = r; }
    }
    for (let v = 0; v < 2048; v++) {
      let sum = 0;
      for (let i = 0; i < 11; i++) { eo[i] = (v >> (10 - i)) & 1; sum += eo[i]; }
      eo[11] = sum & 1;
      for (let m = 0; m < 18; m++) { let r = 0; for (let i = 0; i < 11; i++) r = r * 2 + ((eo[EP[m][i]] + EO[m][i]) & 1); t.flip[v * 18 + m] = r; }
    }
    for (let v = 0; v < 495; v++) for (let m = 0; m < 18; m++) { let bits = 0; for (let i = 0; i < 12; i++) if ((SLICES[v] >> EP[m][i]) & 1) bits |= 1 << i; t.slice[v * 18 + m] = SLICE_AT[bits]; }
    yield;
    for (const [table, from] of [[t.cp, CP], [t.ep, EP]]) {
      for (let v = 0; v < 40320; v++) { const p = unrank(v, 8); for (let k = 0; k < 10; k++) { const f = from[SECOND[k]]; table[v * 10 + k] = rank([p[f[0]], p[f[1]], p[f[2]], p[f[3]], p[f[4]], p[f[5]], p[f[6]], p[f[7]]]); } }
      yield;
    }
    for (let v = 0; v < 24; v++) { const p = unrank(v, 4); for (let k = 0; k < 10; k++) t.sp[v * 10 + k] = rank([8, 9, 10, 11].map((i) => p[EP[SECOND[k]][i] - 8])); }
    // How many moves each pair of numbers is from home, at least
    const far = (a, b, tableA, tableB, moves, startA, startB) => {
      const d = new Int8Array(a * b).fill(-1);
      let edge = [startA * b + startB];
      d[edge[0]] = 0;
      for (let depth = 1; edge.length; depth++) {
        const next = [];
        for (const x of edge) { const i = (x / b) | 0, j = x % b; for (let m = 0; m < moves; m++) { const y = tableA[i * moves + m] * b + tableB[j * moves + m]; if (d[y] < 0) { d[y] = depth; next.push(y); } } }
        edge = next;
      }
      return d;
    };
    t.twistFar = far(2187, 495, t.twist, t.slice, 18, 0, HOME_SLICE); yield;
    t.flipFar = far(2048, 495, t.flip, t.slice, 18, 0, HOME_SLICE); yield;
    t.cpFar = far(40320, 24, t.cp, t.sp, 10, 0, 0); yield;
    t.epFar = far(40320, 24, t.ep, t.sp, 10, 0, 0);
    T = t;
  }
  const isReady = () => !!T;

  /** A short solution, as moves. It keeps looking for a shorter one until `ms` have gone by
   *  or it has one of `enough` moves; one that is only a few turns away is always found. */
  function solve(cube, { enough = 0, ms = 250 } = {}) {
    if (isSolved(cube)) return [];
    if (!T) for (const step of prepare()) void step;
    const { c, e } = read(cube), until = performance.now() + ms;
    let twist = 0, flip = 0, bits = 0;
    for (let i = 0; i < 7; i++) twist = twist * 3 + c[i].turn;
    for (let i = 0; i < 11; i++) flip = flip * 2 + e[i].turn;
    e.forEach((x, i) => { if (x.piece > 7) bits |= 1 << i; });
    const cp0 = c.map((x) => x.piece), ep0 = e.map((x) => x.piece);
    let best = null, looked = 0, stop = false;
    const path = [];
    const blocked = (side, last) => side === last || (last >= 0 && side === last - 3); // R L is the same as L R, so look at one of them

    function second(cp, ep, sp, left, last) {
      if (!cp && !ep && !sp) return true;
      if (Math.max(T.cpFar[cp * 24 + sp], T.epFar[ep * 24 + sp]) > left) return false;
      for (let k = 0; k < 10; k++) {
        const side = (SECOND[k] / 3) | 0;
        if (blocked(side, last)) continue;
        path.push(SECOND[k]);
        if (second(T.cp[cp * 10 + k], T.ep[ep * 10 + k], T.sp[sp * 10 + k], left - 1, side)) return true;
        path.pop();
      }
      return false;
    }
    function first(tw, fl, sl, left, last) {
      if (stop) return;
      if (!left) {
        if (tw || fl || sl !== HOME_SLICE) return;
        if (!(++looked & 63) && best && performance.now() > until) { stop = true; return; }
        let cp = cp0, ep = ep0;
        for (const m of path) { cp = CP[m].map((i) => cp[i]); ep = EP[m].map((i) => ep[i]); }
        const a = rank(cp), b = rank(ep.slice(0, 8)), s = rank(ep.slice(8).map((x) => x - 8)), depth = path.length;
        const most = best ? best.length - 1 - depth : 18;
        for (let n = Math.max(T.cpFar[a * 24 + s], T.epFar[b * 24 + s]); n <= Math.min(most, best ? 11 : 18); n++) {
          if (second(a, b, s, n, last)) { best = path.slice(); path.length = depth; if (best.length <= enough) stop = true; return; }
        }
        return;
      }
      if (Math.max(T.twistFar[tw * 495 + sl], T.flipFar[fl * 495 + sl]) > left) return;
      for (let m = 0; m < 18; m++) {
        const side = (m / 3) | 0;
        if (blocked(side, last)) continue;
        path.push(m);
        first(T.twist[tw * 18 + m], T.flip[fl * 18 + m], T.slice[sl * 18 + m], left - 1, side);
        path.pop();
        if (stop) return;
      }
    }
    for (let depth = 0; depth < 21 && !stop && (!best || depth < best.length); depth++) {
      if (best && performance.now() > until) break;
      first(twist, flip, SLICE_AT[bits], depth, -1);
    }
    return join([], best);
  }

  /* ---------- the beginner's way ----------
     The cube is held with yellow on top and green toward you, and stays that way. Moves are the cube's own (white is
     U); held() says what to call them that way up. */

  const HELD = [3, 4, 2, 0, 1, 5];
  const held = (m) => HELD[(m / 3) | 0] * 3 + (m % 3);
  const RING = [2, 4, 5, 1]; // green, then the side to its right, and so on around, with yellow on top
  /** Moves as you'd write them holding side `k` of the ring in front. */
  function seen(text, k) {
    const sides = [3, RING[(k + 1) % 4], RING[k], 0, RING[(k + 3) % 4], RING[(k + 2) % 4]];
    return parse(text).map((m) => sides[(m / 3) | 0] * 3 + (m % 3));
  }
  const fine = (cube, piece) => piece.every((i) => cube[i] === faceOf(i));
  const has = (cube, places, piece) => places.find((p) => p.length === piece.length && p.every((i) => piece.some((j) => faceOf(j) === cube[i])));
  const [WHITE_CORNERS, YELLOW_CORNERS] = [CORNERS.slice(0, 4), CORNERS.slice(4)];
  const [WHITE_EDGES, YELLOW_EDGES, MIDDLE_EDGES] = [EDGES.slice(0, 4), EDGES.slice(4, 8), EDGES.slice(8)];
  const colors = (piece) => list(piece.map((i) => NAMES[faceOf(i)]).sort((a, b) => (b === "white") - (a === "white")));
  const TOP = [parse("D"), parse("D'"), parse("D2")];

  /** The fewest moves, out of these ways, that get to the goal: [moves] or null. Goes by the number of moves. */
  function reach(cube, goal, ways, most) {
    if (goal(cube)) return [];
    const queue = [[{ cube, moves: [] }]], met = new Set([cube.join("")]);
    for (let n = 0; n <= most; n++) {
      for (const x of queue[n] || []) {
        if (n && goal(x.cube)) return x.moves;
        for (const way of typeof ways === "function" ? ways(x.cube) : ways) {
          const next = run(x.cube, way), key = next.join("");
          if (met.has(key)) continue;
          met.add(key);
          (queue[n + way.length] ||= []).push({ cube: next, moves: [...x.moves, ...way] });
        }
      }
    }
    return null;
  }

  // Where a sticker goes with each move, to follow a few pieces without the rest of the cube
  const TO = FROM.map((from) => { const to = Array(54); from.forEach((i, k) => { to[i] = k; }); return to; });
  /** The fewest moves that bring these white edges home. */
  function crossMoves(cube, edges) {
    const start = edges.map((edge) => { const p = has(cube, EDGES, edge); return cube[p[0]] === 0 ? p[0] : p[1]; }), goal = edges.map((e) => e[0]).join();
    if (start.join() === goal) return [];
    const met = new Set([start.join()]);
    let line = [{ at: start, moves: [] }];
    for (;;) {
      const next = [];
      for (const x of line) for (let m = 0; m < 18; m++) {
        const now = x.at.map((i) => TO[m][i]), key = now.join();
        if (met.has(key)) continue;
        met.add(key);
        const moves = [...x.moves, m];
        if (key === goal) return moves;
        next.push({ at: now, moves });
      }
      line = next;
    }
  }

  /** The whole solution in stages: [{ stage, why, moves }]. */
  function beginner(cube) {
    const steps = [];
    const add = (stage, why, moves) => { steps.push({ stage, why, moves }); cube = run(cube, moves); };
    const least = (options) => options.filter((x) => x.moves).sort((a, b) => a.moves.length - b.moves.length)[0];

    // 1. White cross
    for (;;) {
      const done = WHITE_EDGES.filter((e) => fine(cube, e)), left = WHITE_EDGES.filter((e) => !fine(cube, e));
      if (!left.length) break;
      const { edge, moves } = least(left.map((x) => ({ edge: x, moves: crossMoves(cube, [...done, x]) })));
      add("White cross", `Bring the ${colors(edge)} edge to the bottom, so both of its colors match the middles beside them.`, moves);
    }
    // 2. White corners
    for (;;) {
      const keep = [...WHITE_EDGES, ...WHITE_CORNERS.filter((c) => fine(cube, c))], left = WHITE_CORNERS.filter((c) => !fine(cube, c));
      if (!left.length) break;
      const { piece, moves } = least(left.map((x) => {
        const ways = [0, 1, 2, 3].flatMap((k) => ["R U R'", "F' U' F", "R U2 R' U' R U R'"].map((t) => seen(t, k)));
        return { piece: x, moves: reach(cube, (c) => fine(c, x) && keep.every((p) => fine(c, p)), [...TOP, ...ways], 11) };
      }));
      const low = WHITE_CORNERS.includes(has(cube, CORNERS, piece));
      add("White corners", `${low ? "Bring the" : "Turn the top until the"} ${colors(piece)} corner ${low ? "up to the top, turn it over its place" : "is over its place"}, then drop it in.`, moves);
    }
    // 3. Middle layer
    const lower = [...WHITE_EDGES, ...WHITE_CORNERS];
    const inserts = [0, 1, 2, 3].flatMap((k) => ["U R U' R' U' F' U F", "U' L' U L U F U' F'"].map((t) => seen(t, k)));
    for (;;) {
      const keep = [...lower, ...MIDDLE_EDGES.filter((e) => fine(cube, e))], left = MIDDLE_EDGES.filter((e) => !fine(cube, e));
      if (!left.length) break;
      const { piece, moves } = least(left.map((x) => ({ piece: x, moves: reach(cube, (c) => fine(c, x) && keep.every((p) => fine(c, p)), [...TOP, ...inserts], 18) })));
      const stuck = MIDDLE_EDGES.includes(has(cube, EDGES, piece));
      add("Middle layer", `${stuck ? `The ${colors(piece)} edge is in the wrong place. Take it out, then put it back the right way.` : `Turn the top until the ${colors(piece)} edge matches a side, then move it down beside it.`}`, moves);
    }
    // 4. Yellow cross
    const up = (c, p) => c[p[0]] === 3;
    const cross = [0, 1, 2, 3].map((k) => seen("F R U R' U' F'", k));
    if (!YELLOW_EDGES.every((p) => up(cube, p))) {
      const right = YELLOW_EDGES.filter((p) => up(cube, p)).length;
      add("Yellow cross", `${right ? "Two yellow edges face up. These moves turn up the others." : "No yellow edge faces up yet. The same few moves, done from more than one side, turn them all up."} Never mind the corners for now.`, reach(cube, (c) => YELLOW_EDGES.every((p) => up(c, p)), cross, 18));
    }
    // 5. Yellow edges match the sides
    if (!YELLOW_EDGES.every((p) => fine(cube, p))) {
      const ways = [0, 1, 2, 3].map((k) => seen("R U R' U R U2 R'", k)), goal = (c) => YELLOW_EDGES.every((p) => fine(c, p)), moves = reach(cube, goal, [...TOP, ...ways], 26);
      add("Yellow edges", moves.length === 1 ? "Turn the top until its edges match the sides." : "The yellow edges go around in threes until each one matches its side.", moves);
    }
    // 6. Yellow corners in their places
    const placed = (c) => YELLOW_CORNERS.every((p) => has(c, [p], p));
    if (!placed(cube)) {
      const one = YELLOW_CORNERS.some((p) => has(cube, [p], p));
      add("Yellow corners, places", `${one ? "One corner is in the right place, so keep it and move the other three around." : "No corner is in the right place yet. Moving three around puts one right, and then the others follow."} Never mind which way they face.`, reach(cube, placed, [0, 1, 2, 3].map((k) => seen("U R U' L' U R' U' L", k)), 24));
    }
    // 7. Yellow corners turned
    if (!isSolved(cube)) {
      const tries = [0, 1, 2, 3].map((k) => {
        const spot = CORNERS.find((p) => [3, RING[k], RING[(k + 1) % 4]].every((f) => p.some((i) => faceOf(i) === f)));
        const turn = seen("R' D' R D R' D' R D", k), found = [];
        let c = cube, wait = [];
        for (let n = 0; n < 4; n++) {
          if (c[spot[0]] !== 3) {
            const moves = wait.slice(), first = !found.length;
            while (c[spot[0]] !== 3) { moves.push(...turn); c = run(c, turn); }
            found.push({ first, moves });
            wait = [];
          }
          wait = join(wait, seen("U", k));
          c = run(c, seen("U", k));
        }
        found.at(-1).moves.push(...wait);
        return { found, moves: found.flatMap((x) => x.moves) };
      });
      const { found } = least(tries);
      found.forEach((x, n) => add("Yellow corners, turned", `${x.first ? "Turn one corner until its yellow side is up, always at the same spot." : "Turn only the top to bring the next corner to the same spot, and turn that one."} ${n === found.length - 1 ? "Then the rest falls into place." : "The rest looks mixed up until the last corner is done."}`, x.moves));
    }
    // Turns of the same side that meet between two steps become one.
    const out = [];
    for (const s of steps) {
      const before = out.at(-1), moves = join([], s.moves);
      while (before && before.moves.length && moves.length && ((before.moves.at(-1) / 3) | 0) === ((moves[0] / 3) | 0)) moves.splice(0, 1, ...join([before.moves.pop()], [moves[0]]));
      out.push({ ...s, moves });
    }
    return out.filter((s) => s.moves.length);
  }

  const Cube = { FACES, NORMALS, MOVES, PLACES, NAMES, CORNERS, EDGES, solved, isSolved, move, run, undo, parse, write, join, read, check, random, prepare, isReady, solve, beginner, held, HELD };
  if (typeof module !== "undefined" && module.exports) module.exports = Cube;
  else root.Cube = Cube;
})(typeof window !== "undefined" ? window : globalThis);
