// The cube: turning, checking, and both ways to solve it. Run from the app's folder: npm test
"use strict";
const C = require("../cube.js");
const { check, eq, section, done } = require("./check.js").suite();
const range = (n) => Array.from({ length: n }, (_, i) => i);
let seed = 11;
const rng = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const from = (text) => C.run(C.solved(), C.parse(text));

/** How many times some moves must be done to come back around: well-known numbers for well-known moves. */
function order(text) { const m = C.parse(text); let c = C.run(C.solved(), m), n = 1; while (!C.isSolved(c)) { c = C.run(c, m); n++; } return n; }

section("Turning", () => {
  check("four quarter turns come back around, on every side", range(18).every((m) => C.isSolved(C.run(C.solved(), [m, m, m, m]))));
  eq("R U comes back after 105 times", order("R U"), 105);
  eq("R U R' U' after 6", order("R U R' U'"), 6);
  eq("and R' D' R D after 6", order("R' D' R D"), 6);
  // Seen on a real cube: after a clockwise turn of the right side, the front's right column is what was on the bottom.
  const r = from("R");
  eq("R brings the bottom up to the front", [2, 5, 8].map((k) => r[18 + k]), [3, 3, 3]);
  eq("and the front up to the top", [2, 5, 8].map((k) => r[k]), [2, 2, 2]);
  eq("U sends the front's top row to the left", from("U").slice(36, 39), [2, 2, 2]);
  check("undoing goes all the way back", range(50).every(() => { const m = range(30).map(() => Math.floor(rng() * 18)); return C.isSolved(C.run(C.run(C.solved(), m), C.undo(m))); }));
  eq("turns of one side are joined", C.write(C.join(C.parse("R U"), C.parse("U U2 R'"))), "");
  eq("two quarters make a half", C.write(C.join(C.parse("R"), C.parse("R"))), "R2");
});

section("Checking the colors", () => {
  check("any cube you can turn to is fine", range(200).every(() => C.check(C.random(rng)).ok));
  const swap = (c, a, b) => { const d = c.slice(); [d[a], d[b]] = [d[b], d[a]]; return d; };
  const says = (cube, words) => { const r = C.check(cube); return !r.ok && r.text.includes(words); };
  const s = C.solved(), [corner] = C.CORNERS, [edge, other] = C.EDGES;
  const twisted = s.slice(); [twisted[corner[0]], twisted[corner[1]], twisted[corner[2]]] = [s[corner[1]], s[corner[2]], s[corner[0]]];
  check("a twisted corner", says(twisted, "a corner has been twisted"));
  check("a flipped edge", says(swap(s, edge[0], edge[1]), "an edge was put in"));
  check("two swapped edges", says(swap(swap(s, edge[0], other[0]), edge[1], other[1]), "two pieces were swapped"));
  check("a corner copied in a mirror", says(swap(s, corner[1], corner[2]), "wrong way around"));
  check("ten of one color", says(s.map((c, i) => (i === 0 ? 1 : c)), "There are 10 red"));
  check("a piece there isn't", says(swap(s, C.EDGES[0][1], C.EDGES[4][0]), "No edge is"));
  eq("and it counts what's still empty", C.check(s.map((c, i) => (i % 9 === 4 ? c : -1))).blank, 48);
});

section("The quick way", () => {
  const long = [];
  let wrong = 0;
  for (let k = 0; k < 25; k++) { const c = C.random(rng), m = C.solve(c, { ms: 120, enough: 20 }); if (!C.isSolved(C.run(c, m))) wrong++; long.push(m.length); }
  eq("it solves random cubes", wrong, 0);
  check("in about 20 moves", Math.max(...long) <= 24 && long.reduce((a, b) => a + b) / 25 < 21.5, long.join(" "));
  const near = range(20).map((k) => { let m = []; while (m.length < 1 + (k % 6)) m = C.join(m, [Math.floor(rng() * 18)]); const c = C.run(C.solved(), m), s = C.solve(c); return C.isSolved(C.run(c, s)) && s.length <= m.length; });
  check("a few turns away takes no more than a few turns", near.every(Boolean));
  eq("and a solved one none", C.solve(C.solved()), []);
});

section("The beginner's way", () => {
  const bad = new Set(), stages = ["White cross", "White corners", "Middle layer", "Yellow cross", "Yellow edges", "Yellow corners, places", "Yellow corners, turned"];
  let most = 0;
  for (let k = 0; k < 40; k++) {
    let c = C.random(rng), at = 0, n = 0;
    for (const s of C.beginner(c)) {
      const i = stages.indexOf(s.stage);
      if (i < at) bad.add("stages out of order");
      if (!s.moves.length || !s.why) bad.add("an empty step");
      at = Math.max(at, i);
      c = C.run(c, s.moves);
      n += s.moves.length;
    }
    if (!C.isSolved(c)) bad.add("not solved");
    most = Math.max(most, n);
  }
  eq("it solves random cubes, stage by stage", [...bad], []);
  check("in fewer than 200 moves", most < 200, most);
  check("held the other way up, top is bottom and left is right", ["U", "R'", "F2"].map((t) => C.MOVES[C.held(C.parse(t)[0])]).join() === "D,L',F2");
  check("and cubes a turn away work too", range(18).every((m) => { const c = C.move(C.solved(), m); return C.isSolved(C.run(c, C.beginner(c).flatMap((s) => s.moves))); }));
});

done();
