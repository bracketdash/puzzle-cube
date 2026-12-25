/* Puzzle Cube: the page. The cube and both ways to solve it are in cube.js. */
(() => {
  "use strict";
  const C = window.Cube;
  const STORAGE_KEY = "puzzle-cube";
  const TURN = 340; // milliseconds a quarter turn takes to show
  const $ = (id) => document.getElementById(id);
  const stageEl = $("stage"), cubeEl = $("cube"), netEl = $("net"), planEl = $("plan");
  const rate = () => window.AnimationSpeed?.rate() ?? 1;
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SIDES = ["Top", "Right side", "Front", "Bottom", "Left side", "Back"];
  const LETTERS = ["W", "R", "G", "Y", "O", "B"];

  const isCube = (c) => Array.isArray(c) && c.length === 54 && c.every((x) => Number.isInteger(x) && x >= 0 && x < 6) && C.check(c).ok;
  const isDraft = (c) => Array.isArray(c) && c.length === 54 && c.every((x, i) => Number.isInteger(x) && x >= -1 && x < 6 && (i % 9 !== 4 || x === (i - 4) / 9));
  const same = (a, b) => a.every((x, i) => x === b[i]);

  const saved = Playset.store.read(STORAGE_KEY) || {};
  let cube = isCube(saved.cube) ? saved.cube : C.random();
  let way = saved.way === "beginner" ? "beginner" : "quick";
  let again = saved.again === true;
  let hints = saved.hints !== false;                  // show the way to solve it
  let entered = saved.entered === true;               // the cube came from the player's own colors
  let draft = isDraft(saved.draft) ? saved.draft : null; // the colors being put in, or null
  let paint = 0;                                      // the color to put in next
  const history = Playset.store.history(400, saved.history, (c) => (isCube(c) ? c : null));

  /*
   * The plan: { parts: [{ stage, why, moves }], start, at }: `at` counts the moves made. Null while there isn't one.
   * It's kept as long as the turns go along it, either way.
   */
  let plan = null, working = 0;

  function restore(p) {
    if (!p || !isCube(p.start) || !Array.isArray(p.parts)) return null;
    const good = p.parts.every((x) => x && typeof x.stage === "string" && typeof x.why === "string" && Array.isArray(x.moves) && x.moves.every((m) => Number.isInteger(m) && m >= 0 && m < 18));
    if (!good || !C.isSolved(C.run(p.start, p.parts.flatMap((x) => x.moves)))) return null;
    let c = p.start;
    const all = p.parts.flatMap((x) => x.moves);
    if (!(Number.isInteger(p.at) && p.at >= 0 && p.at <= all.length)) return null;
    for (let k = 0; k < p.at; k++) c = C.move(c, all[k]);
    return same(c, cube) ? p : null;
  }
  plan = restore(saved.plan);

  function save() {
    Playset.store.write(STORAGE_KEY, { cube, way, again, hints, entered, draft, plan, history: history.list }, { shrink: () => history.halve() });
  }

  const line = () => (plan ? plan.parts.flatMap((p) => p.moves) : []);
  const nextMove = () => (plan ? line()[plan.at] : undefined);

  /** Work out a new plan, once the turns have stopped for a moment. */
  function work(wait = 0) {
    clearTimeout(working);
    plan = null;
    const tables = C.prepare();
    const go = () => {
      if (way === "quick" && !C.isReady() && !tables.next().done) { working = setTimeout(go, 0); return; }
      working = 0;
      const parts = C.isSolved(cube) ? [] : way === "quick" ? [{ stage: "", why: "", moves: C.solve(cube, { ms: 200 }) }] : C.beginner(cube);
      plan = { parts, start: cube, at: 0 };
      save();
      render();
    };
    working = setTimeout(go, wait);
  }

  /* ---------- turning ---------- */

  /** Make a turn. A turn that isn't the next one makes a new plan, unless it's the same side. */
  function turn(m) {
    history.push(cube);
    cube = C.move(cube, m);
    if (plan) {
      const want = nextMove(), before = line()[plan.at - 1];
      if (want === m) plan.at++;
      else if (before !== undefined && C.undo([before])[0] === m) plan.at--;
      else if (want !== undefined && ((want / 3) | 0) === ((m / 3) | 0)) { // half of a half turn, or the wrong way: carry on from there
        let k = plan.at;
        const part = plan.parts.find((p) => (k < p.moves.length ? true : ((k -= p.moves.length), false)));
        part.moves.splice(k, 1, m, ...C.join(C.undo([m]), [want]));
        plan.at++;
      } else work(500);
    } else work(500);
    save();
    render();
    return spin(m);
  }

  /** Put another cube on the page. */
  function show(next, { keep = true } = {}) {
    if (keep) history.push(cube);
    stopMoving();
    cube = next;
    work();
    save();
    render();
  }

  let settled = 0; // when Auto may go on, after a new scramble
  const auto = Playset.autoplay($("auto"), {
    rate,
    step() {
      if (draft) return undefined;
      const left = settled - performance.now();
      if (left > 0) return left * rate();
      if (!plan) return 60;
      if (nextMove() === undefined) return undefined;
      return turn(nextMove()) * rate() + 130;
    },
    again: () => again && C.isSolved(cube),
    restart: scramble,
    pause: 2500,
    onChange(on) {
      if (on && C.isSolved(cube)) scramble();
      else render();
    },
  });
  function scramble() {
    entered = false;
    show(C.random());
    settled = performance.now() + 700;
  }

  /* ---------- the cube ---------- */

  // How each side of a small cube faces out, and where to put it. (On the page y goes down, so it's flipped.)
  const FACING = ["rotateX(90deg)", "rotateY(90deg)", "", "rotateX(-90deg)", "rotateY(-90deg)", "rotateY(180deg)"];
  const stickers = Array(54); // the element for each sticker
  const cubies = [];          // { el, at }
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    if (!x && !y && !z) continue;
    const el = document.createElement("div");
    el.className = "cubie";
    C.NORMALS.forEach((n, face) => {
      const i = C.PLACES.findIndex((p) => p.face === face && p.at[0] === x && p.at[1] === y && p.at[2] === z), side = document.createElement("div");
      const outside = n[0] * x + n[1] * y + n[2] * z === 1;
      side.className = "face";
      side.style.transform = `${FACING[face]} translateZ(calc(var(--s) / 2))`;
      if (outside && i >= 0) { side.innerHTML = `<i data-i="${i}"></i>`; stickers[i] = side.firstChild; }
      el.append(side);
    });
    const place = `translate3d(calc(var(--s) * ${x}), calc(var(--s) * ${-y}), calc(var(--s) * ${z}))`;
    el.style.transform = place;
    cubies.push({ el, at: [x, y, z], place });
    cubeEl.append(el);
  }

  let moving = [];
  const stopMoving = () => { moving.forEach((a) => a.cancel()); moving = []; };
  /** Show a turn that's just been made; returns how long it takes. */
  function spin(m) {
    if (still() || document.hidden || draft) return 0;
    stopMoving();
    const n = C.NORMALS[(m / 3) | 0], turns = [1, 2, -1][m % 3], time = (TURN * (turns === 2 ? 1.5 : 1)) / rate();
    const axis = `${n[0]}, ${-n[1]}, ${n[2]}`;
    for (const { el, at, place } of cubies) {
      if (at[0] * n[0] + at[1] * n[1] + at[2] * n[2] !== 1) continue;
      moving.push(el.animate([{ transform: `rotate3d(${axis}, ${-90 * turns}deg) ${place}` }, { transform: `rotate3d(${axis}, 0deg) ${place}` }], { duration: time, easing: "ease-in-out" }));
    }
    return time;
  }

  // The way it's held: yellow on top for the beginner's way. Dragging beside it looks around, and it comes back after.
  const over = () => way === "beginner";
  const VIEW = [-28, -32];
  let look = [0, 0];
  const viewText = () => `rotateX(${VIEW[0] + look[0]}deg) rotateY(${VIEW[1] + look[1]}deg) rotateZ(${over() ? 180 : 0}deg)`;
  const setView = () => { cubeEl.style.transform = viewText(); };
  /** A cube move by the name it has the way it's held, and the other way around. */
  const asHeld = (m) => (over() ? C.held(m) : m);

  let drag = null;
  stageEl.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    const i = e.target.dataset?.i;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, i: i === undefined ? -1 : +i, looking: false };
    stageEl.setPointerCapture(e.pointerId);
  });
  stageEl.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId || drag.done) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.looking) {
      if (Math.hypot(dx, dy) < 12) return;
      const m = drag.i < 0 ? -1 : dragged(drag.i, dx, dy);
      if (m >= 0) { drag.done = true; auto.stop(); turn(m); return; }
      drag.looking = true;
      cubeEl.classList.add("looking");
    }
    look = [Math.max(-62, Math.min(118, -dy * 0.6)), dx * 0.7];
    setView();
  });
  const endDrag = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    drag = null;
    look = [0, 0];
    cubeEl.classList.remove("looking");
    setView();
  };
  stageEl.addEventListener("pointerup", endDrag);
  stageEl.addEventListener("pointercancel", endDrag);

  /** The turn that takes a sticker the way it was dragged, or -1 when that's a middle layer. */
  function dragged(i, dx, dy) {
    const { at, face } = C.PLACES[i], view = new DOMMatrix(viewText());
    let best = -1, most = 0;
    for (let a = 0; a < 3; a++) {
      if (C.NORMALS[face][a]) continue;
      // Turning around this axis (the right-handed way) takes the sticker along axis × place.
      const u = [0, 1, 2].map((k) => +(k === a)), t = [u[1] * at[2] - u[2] * at[1], u[2] * at[0] - u[0] * at[2], u[0] * at[1] - u[1] * at[0]];
      t[C.NORMALS[face].findIndex((n) => n)] = 0; // (only the way along the side it's on)
      const p = view.transformPoint(new DOMPoint(t[0], -t[1], t[2])), long = Math.hypot(p.x, p.y);
      if (long < 0.05) continue;
      const along = (p.x * dx + p.y * dy) / long;
      if (Math.abs(along) <= Math.abs(most)) continue;
      most = along;
      const side = C.NORMALS.findIndex((n) => n[a] && n[a] === at[a]);
      best = side < 0 ? -1 : side * 3 + (along * at[a] > 0 ? 2 : 0);
    }
    return best;
  }

  /* ---------- putting in colors ---------- */

  const NET = [[1, 0], [2, 1], [1, 1], [1, 2], [0, 1], [3, 1]]; // where each side goes when the cube is unfolded
  const cells = Array(108).fill(null);
  for (let i = 0; i < 54; i++) {
    const [col, row] = NET[(i / 9) | 0], x = col * 3 + (i % 3), y = row * 3 + (((i % 9) / 3) | 0);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ps-plain cell";
    b.dataset.cell = i;
    b.style.gridArea = `${y + 1} / ${x + 1}`;
    b.style.setProperty("--dx", col);
    b.style.setProperty("--dy", row);
    if (i % 9 === 4) b.disabled = true;
    cells[y * 12 + x] = b;
  }
  netEl.append(...cells.filter(Boolean)); // in reading order, for the Tab key
  const cellOf = (i) => netEl.querySelector(`[data-cell="${i}"]`);
  $("palette").innerHTML = C.NAMES.map((name, c) => `<button type="button" class="ps-plain swatch" data-color="${c}"><i>${LETTERS[c]}</i><span></span></button>`).join("");

  function startEntry() {
    auto.stop();
    draft = entered ? cube.slice() : C.solved().map((c, i) => (i % 9 === 4 ? c : -1));
    paint = 0;
    save();
    render();
  }
  function put(i) {
    if (i % 9 === 4) return;
    draft = draft.slice();
    draft[i] = draft[i] === paint ? -1 : paint;
    save();
    render();
  }

  /* ---------- drawing ---------- */

  function render() {
    const entering = !!draft;
    $("panes").classList.toggle("is-entering", entering);
    $("solving").hidden = entering;
    $("entering").hidden = !entering;
    stageEl.hidden = entering;
    $("entry").hidden = !entering;
    if (entering) { renderEntry(); return; }
    cube.forEach((c, i) => { stickers[i].dataset.color = c; });
    setView();
    cubeEl.setAttribute("aria-label", C.isSolved(cube) ? "A solved cube" : `A cube held with ${over() ? "yellow" : "white"} on top and green in front`);

    const done = C.isSolved(cube), all = line(), m = nextMove(), hold = `Hold it with ${over() ? "yellow" : "white"} on top and green toward you.`;
    const quiet = !hints && !auto.on; // it's the player's to work out
    $("status").setAttribute("aria-live", auto.on ? "off" : "polite");
    $("hint").setAttribute("aria-live", auto.on ? "off" : "polite");
    $("status").textContent = done ? "Solved!" : quiet ? "Solve the cube" : m === undefined ? "Working it out…" : `Move ${plan.at + 1} of ${all.length}`;
    $("hint").textContent = done ? "Scramble it, or enter the colors of your own cube." : quiet ? "Drag a sticker to turn its side." : plan && !plan.at ? hold : m === undefined ? hold : say(m);
    $("next").textContent = done ? "Solved" : m === undefined ? "Next" : `Next: ${C.MOVES[asHeld(m)]}`;
    $("next").hidden = $("way").hidden = !hints;
    $("next").disabled = m === undefined || auto.on;
    $("back").disabled = !history.canUndo();
    $("reset").disabled = done;
    $("again").checked = again;
    $("hints").checked = hints;
    $("way").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.way === way)));
    renderPlan(done);
  }
  const say = (m) => { const h = asHeld(m); return `${SIDES[(h / 3) | 0]}, ${["clockwise", "a half turn", "counterclockwise"][h % 3]}.`; };

  function renderPlan(done) {
    planEl.hidden = !hints || !plan || !plan.parts.length;
    if (planEl.hidden) return;
    let k = 0, now = null;
    const parts = plan.parts.map((p) => { const from = k; k += p.moves.length; const part = { ...p, from, to: k }; if (plan.at >= from && plan.at < k) now = part; return part; });
    const chips = (p) => `<div class="moves">${p.moves.map((m, i) => { const n = p.from + i; return `<button type="button" class="ps-plain move${n < plan.at ? " past" : n === plan.at ? " now" : ""}" data-to="${n + 1}" aria-label="Move ${n + 1}: ${say(m).slice(0, -1)}"${n === plan.at ? ' aria-current="step"' : ""}>${C.MOVES[asHeld(m)]}</button>`; }).join("")}</div>`;
    if (way === "quick") { planEl.innerHTML = chips(parts[0]); return; }
    // The beginner's way shows the part it's on, and how far along the stages that is.
    const names = [...new Set(parts.map((p) => p.stage))], part = now || parts.at(-1), at = names.indexOf(part.stage);
    planEl.innerHTML = `<h2>${done ? "All done" : part.stage}</h2><p>${done ? "That's every stage. Scramble it and go again." : part.why}</p>${done ? "" : chips(part)}
      <ol class="stages" aria-label="Stages">${names.map((name, n) => `<li class="${done || n < at ? "past" : n === at ? "now" : ""}"><span class="ps-sr-only">${name}${done || n < at ? ", done" : ""}</span></li>`).join("")}</ol>`;
  }

  function renderEntry() {
    const found = C.check(draft), bad = new Set(found.bad), left = (c) => 9 - draft.filter((x) => x === c).length;
    draft.forEach((c, i) => {
      const el = cellOf(i);
      if (c < 0) delete el.dataset.color; else el.dataset.color = c;
      el.textContent = c < 0 ? "" : LETTERS[c];
      el.classList.toggle("bad", bad.has(i));
      const side = C.NAMES[(i / 9) | 0];
      el.setAttribute("aria-label", i % 9 === 4 ? `Middle of the ${side} side` : `${side} side, row ${(((i % 9) / 3) | 0) + 1}, column ${(i % 3) + 1}: ${c < 0 ? "empty" : C.NAMES[c]}`);
    });
    $("palette").querySelectorAll("button").forEach((b, c) => {
      b.setAttribute("aria-pressed", String(c === paint));
      b.setAttribute("aria-label", `${C.NAMES[c]}, ${Math.max(0, left(c))} left`);
      b.lastChild.textContent = Math.max(0, left(c));
    });
    $("status").textContent = "Your cube's colors";
    $("hint").classList.toggle("wrong", !found.ok && !!found.text);
    $("hint").textContent = found.ok ? "That's a cube that can be solved." : found.text || (found.blank === 48 ? "White on top, green toward you. Pick a color, then tap where it goes." : `${found.blank} to go.`);
    $("done").disabled = !found.ok;
    $("clear").disabled = !draft.some((c, i) => c >= 0 && i % 9 !== 4);
  }

  /* ---------- taps and keys ---------- */

  $("turns").innerHTML = [0, 1, 2, 3, 4, 5].flatMap((f) => [f * 3, f * 3 + 2]).map((m) => `<button type="button" data-turn="${m}" aria-label="${SIDES[(m / 3) | 0]}, ${m % 3 ? "counterclockwise" : "clockwise"}" title="${SIDES[(m / 3) | 0]}, ${m % 3 ? "counterclockwise" : "clockwise"}">${C.MOVES[m]}</button>`).join("");
  $("turns").addEventListener("click", (e) => {
    const b = e.target.closest("[data-turn]");
    if (b) { auto.stop(); turn(asHeld(+b.dataset.turn)); }
  });
  $("next").addEventListener("click", () => { if (nextMove() !== undefined) turn(nextMove()); });
  $("back").addEventListener("click", () => {
    if (!history.canUndo()) return;
    auto.stop();
    const was = cube, before = history.undo();
    cube = before;
    // One turn back shows as a turn; anything else just changes.
    const back = C.MOVES.findIndex((_, m) => same(C.move(was, m), before));
    if (plan && plan.at && back >= 0 && C.undo([line()[plan.at - 1]])[0] === back) plan.at--;
    else work();
    save();
    render();
    if (back >= 0) spin(back); else stopMoving();
  });
  planEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-to]");
    if (!b || !plan) return;
    auto.stop();
    const to = +b.dataset.to, all = line();
    if (to === plan.at + 1) turn(all[plan.at]);
    else {
      history.push(cube);
      stopMoving();
      cube = C.run(plan.start, all.slice(0, to));
      plan.at = to;
      save();
      render();
    }
    (planEl.querySelector(`[data-to="${to}"]`) || planEl.querySelector("[data-to]") || $("back")).focus({ preventScroll: true });
  });
  $("way").addEventListener("click", (e) => {
    const b = e.target.closest("[data-way]");
    if (!b || b.dataset.way === way) return;
    way = b.dataset.way;
    stopMoving();
    work();
    save();
    render();
  });
  $("scramble").addEventListener("click", () => { const on = auto.on; auto.stop(); scramble(); if (on) auto.start(); });
  $("reset").addEventListener("click", () => { auto.stop(); entered = false; show(C.solved()); });
  $("enter").addEventListener("click", startEntry);
  $("again").addEventListener("change", (e) => { again = e.target.checked; save(); });
  $("hints").addEventListener("change", (e) => { hints = e.target.checked; save(); render(); });

  $("palette").addEventListener("click", (e) => {
    const b = e.target.closest("[data-color]");
    if (b) { paint = +b.dataset.color; render(); }
  });
  netEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-cell]");
    if (b && !b.disabled) put(+b.dataset.cell);
  });
  Playset.grid.keys(netEl, { cells: () => cells.map((b) => (b && !b.disabled ? b : null)), cols: 12 });
  $("clear").addEventListener("click", () => { draft = C.solved().map((c, i) => (i % 9 === 4 ? c : -1)); save(); render(); });
  $("cancel").addEventListener("click", () => { draft = null; if (!plan) work(); save(); render(); $("enter").focus(); });
  $("done").addEventListener("click", () => {
    if (!C.check(draft).ok) return;
    const next = draft;
    draft = null;
    entered = hints = true; // (they asked for the way to solve it)
    show(next, { keep: !same(next, cube) });
    $("next").focus({ preventScroll: true });
    $("status").scrollIntoView({ block: "nearest" });
  });

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]") || e.target.closest?.("input")) return;
    if (draft) {
      const c = "123456".indexOf(e.key) >= 0 ? +e.key - 1 : LETTERS.indexOf(e.key.toUpperCase());
      if (c < 0) return;
      paint = c;
      const cell = e.target.closest?.("[data-cell]"); // on a sticker, a letter puts that color in
      if (cell && draft[+cell.dataset.cell] !== c) put(+cell.dataset.cell); else render();
      return;
    }
    const f = C.FACES.indexOf(e.key.toUpperCase());
    if (f < 0 || e.key.length > 1) return;
    auto.stop();
    turn(asHeld(f * 3 + (e.shiftKey ? 2 : 0)));
  });

  window.CubeApp = { get cube() { return cube; }, get plan() { return plan; }, get draft() { return draft; }, get way() { return way; }, turn, show, auto, put, setPaint(c) { paint = c; }, run: (text) => show(C.run(C.solved(), C.parse(text))) };
  if (!plan) work();
  render();
})();
