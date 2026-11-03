import { frame, cancelFrame } from 'motion';
import { CLASS, POOL, ROW2_POOL } from './scene/shape.js';
import { gap, corridor } from './touch.js';
import { MORPHS } from './scene/verbs.js';

// The bullets (MOBILE-SPEC.md, round two; the owner's answers of 2026-10-16): each bullet speaks once, holds long enough to be read,
// then steps back, its exit the entrance reversed. They stay words (no roles, no focus, no lasting selection): a demonstration, not a
// menu. One record per bullet runs idle -> (gate) -> live -> exit -> idle; the cage side is src/scene/verbs.js (the thread, then the
// signature's reversible clock), the caption is labels.js (bulletShow / bulletOut), the ink is text-motion's hold.
// All durations in milliseconds.
export const BULLET = {
  // mode: 'speak' (the owner's choice; the only one built). 'select' (MOBILE-SPEC 7.2) would add a key here.
  dwellMs: 250, dwellPxPerMs: 0.25, speedWindowMs: 100,   // the desktop gate (both rows): the pointer's speed over the last 100 ms
  touchMinMs: 1800,                               // touchdown -> earliest exit (tap or hold)
  settleTouchMs: 700, settleMouseMs: 300,         // entrance end -> earliest exit
  readTouchMs: 900, readMouseMs: 600,             // caption fully decoded -> earliest exit
  liftLingerMs: 900,                              // a held finger lifted
  graceMs: 400, corridorCapMs: 4000,              // mouse leave / finger slid off; extended toward or over the cage
  slideHandoffMs: 180,                            // a held finger resting on a neighbour
  handoffRate: 1.6, panelRate: 2,                 // the old signature's exit on a hand-off; a panel opening
  rowIntent: 0.1,                                 // engagement while a finger's bullet speaks (round one 0.5, MOBILE-SPEC 0.25: at .25 it was the six's common mode, 10.2);
                                                  // a mouse's adds none (its pointer's own nearness to the cage already engages it)
  pullGain: 0.25,                                 // a held bullet's signature light x (1 + 0.25 P) under the finger's pull
  corridorPx: 96, cageMarginPx: 24,               // the mouse's corridor to the cage (touch.js's geometry: R at the word, the disc at the cage)
  activityMs: 1000,                               // while a bullet speaks, the idle drift's clock is reset this often (it never starts)
  staticTapMs: 100, staticLingerMs: 600,          // the static tier (no cage): the ink leaves on round one's tap and linger
};
const DEG = Math.PI / 180;
// The thread's start longitudes (deg) come from the word, on every layout (MOBILE-SPEC 4.1): row 1 at its class anchors (Pentest ..
// Spatial), row 2 between them. Keyed by data-verb (index.html: on all 13), never by text.
const LON = { probe: -55, route: -35, seal: -17, watch: 2, cue: 21, relays: 40, section: 58, resolve: -45, aperture: -26, compose: -7.5, toolpath: 11.5, frame: 30.5, key: 30.5, edit: 49 };   // key: Media's Key light (test builds, ?media=key)
const P0_LAT = -70 * DEG;

// elements: the 13 .service spans. text: text-motion (hold). labels: the readouts (bulletShow / bulletOut / bulletInfo). model: the
// scene model (verbs, shape, cam). still(): reduced motion, ?still or the pause. ready(): the page has entered and has a scene.
// captions(): the readouts layer shows the bullets' captions (the static tier's phones too: labels.js places them above the still);
// cageLive(): a renderer draws the cage (not the static tier).
// setIntent(v): the shared engagement while a bullet speaks.
// noteActivity(): the idle drift's clock. cage: the cage's element (the mouse corridor). lists: the two .services lists (the bullet
// block: no dead taps inside it; a mouse in it is not on its way to the cage). settled(): every bullet is idle again.
export function createBullets({ elements, text, labels, model, still, ready, captions, cageLive, setIntent, noteActivity, cage, lists, settled }) {
  const verbs = () => (cageLive() ? model.verbs : null);
  const shape = model.shape;
  const records = new Map();
  const at = (i) => [shape.nodes[i * 3], shape.nodes[i * 3 + 1], shape.nodes[i * 3 + 2]];
  const rim = (lon) => [Math.cos(P0_LAT) * Math.sin(lon), Math.sin(P0_LAT), Math.cos(P0_LAT) * Math.cos(lon)];
  const near = (p) => { let n = 0, bd = Infinity; for (let i = 0; i < 64; i++) { const q = at(i), d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (d < bd) { bd = d; n = i; } } return n; };
  [...elements].forEach((el) => {
    const row = el.dataset.row === '1' ? 1 : 2, cls = el.dataset.class;
    const verb = el.dataset.verb, lon = (LON[verb] ?? 0) * DEG;
    const front = [Math.sin(lon), 0, Math.cos(lon)];
    let node = -1;
    if (row === 1) node = shape.anchors[CLASS[cls]];   // until its signature names the node it lands on (speak)
    else node = near(front);   // row 2: until its signature names its start point (speak)
    records.set(el, {
      el, verb, row, lon, node, p0: rim(lon), p1: row === 1 ? at(node) : front,
      name: el.dataset.service.toUpperCase(), pool: row === 1 ? POOL[CLASS[cls]] : ROW2_POOL[verb],
      phase: 'idle', mode: null, input: null, finger: false, hovering: false,
      downAt: 0, liftAt: 0, leaveAt: 0, startAt: 0, gateAt: 0, enterEnd: 0, exitAt: Infinity, corridorUntil: 0,
      visits: 0, reads: 0, variant: 0, reading: '', box: null,
    });
  });
  const all = [...records.values()];   // the thirteen, fixed from here
  const samples = [];   // the pointer's recent path [t, x, y] (the gate's speed and the corridor)
  let looping = false, timer = 0, noted = 0, lastTick = 0;
  const now = () => performance.now();
  const isStill = () => Boolean(still());

  // ---- the lifecycle ----
  function speak(rec, input, { nextReading = true } = {}) {
    const t = now(), V = verbs(), quiet = isStill();
    const others = all.filter((o) => o !== rec && o.phase === 'live');   // a hand-off: they step back at once (below), never a cut
    const resume = rec.phase === 'live' || rec.phase === 'exit';
    // variants (MOBILE-SPEC 5.3): a visit after the last has gone shows the next. Row 2's reading names its variant; a touch while lit
    // reads on, and moves a MORPHS signature (row 2's four; Route, Cue, Section) to its next variant (the next visit goes on from there). Row 2's next visit never
    // repeats the motion or the reading just shown (a touch while lit reads on without moving Resolve, Compose or Toolpath)
    if (!resume) {
      let n = rec.visits; const L = rec.pool.length;
      if (rec.row === 2 && n) while (n % L === rec.variant % L || n % L === (rec.reads - 1) % L) n++;
      rec.variant = n; rec.visits = n + 1; if (rec.row === 2) rec.reads = n;
    }
    else if (nextReading && MORPHS.has(rec.verb)) rec.visits = ++rec.variant + 1;
    if (nextReading || !resume) rec.reads++;
    rec.reading = rec.pool[(rec.reads - 1) % rec.pool.length].replace('#', model.verbs?.legs ?? 2);
    rec.input = input;
    if (!resume) { rec.startAt = t; rec.enterEnd = 0; }
    else if (V && V.has(rec.verb) && V.level(rec.verb) < 0.999) rec.enterEnd = 0;   // turned forward mid-exit: its entrance ends again at full
    rec.phase = 'live'; rec.exitAt = Infinity; rec.leaveAt = 0; rec.corridorUntil = 0;
    if (V && !quiet) {   // row 2's desktop reading prints beside the node nearest the signature's own start (MOBILE-SPEC 6.1)
      const s = V.enter(rec.verb, { lon: rec.lon, forward: model.cam.forward, thread: resume ? null : { p0: rec.p0, p1: rec.p1 }, variant: rec.variant });
      if (s?.node >= 0) rec.node = s.node; else if (rec.row === 2 && s?.p1) rec.node = near(s.p1);   // row 1 (R2.3): the node its signature lands on
    } else rec.enterEnd = rec.enterEnd || t;   // a still page: the cage shows nothing new; the windows still run, so there is time to read
    if (captions()) labels.bulletShow(rec.el, { name: rec.name, reading: rec.reading, node: rec.node, instant: quiet });
    text.hold(rec.el, true, { dots: input === 'mouse' });
    if (!quiet) setIntent(input === 'mouse' ? 0 : BULLET.rowIntent);
    for (const o of others) stepBack(o, BULLET.handoffRate, 'snap');   // after the new caption took the phone's place: theirs re-decodes, never leaves
    noteActivity();
    wake();
  }
  // The exit: the signature reversed at rate (1, 1.6 on a hand-off, 2 for a panel), the caption's clock back, the ink leaving with it.
  function stepBack(rec, rate = 1, pace = null) {
    if (rec.phase !== 'live') { if (rec.phase === 'gate') rec.phase = 'idle'; return; }
    rec.phase = 'exit'; rec.exitAt = Infinity; rec.finger = false;
    verbs()?.exit(rec.verb, rate);
    labels.bulletOut(rec.el, rate, isStill());
    text.hold(rec.el, false, { pace });
    if (!all.some((o) => o.phase === 'live')) setIntent(0);
    noteActivity();
    wake();
  }
  function clearNow(rec) {   // still, a hidden tab, a rotation: at once
    if (rec.phase === 'idle') return;
    if (rec.phase === 'live' || rec.phase === 'exit') { labels.bulletOut(rec.el, 1, true); text.hold(rec.el, false); }
    rec.phase = 'idle'; rec.finger = false; rec.hovering = false; rec.exitAt = Infinity;
  }

  // The earliest exit (MOBILE-SPEC 3): undefined until the entrance has ended and the caption has been read in full.
  function exitTime(rec) {
    if (rec.finger || rec.hovering) return Infinity;
    if (!cageLive() && !(captions() && labels.bulletInfo(rec.el))) return rec.mode === 'tap' ? rec.liftAt + BULLET.staticTapMs : rec.mode === 'lift' ? rec.liftAt + BULLET.staticLingerMs : rec.leaveAt;   // no cage and no caption: round one's ink (a static phone's caption holds the windows below, the ink with it)
    if (rec.mode === 'release') return rec.leaveAt + BULLET.graceMs;   // slid off: a 400 ms grace, then the exit (from wherever the entrance is)
    if (!rec.enterEnd) return Infinity;
    const info = captions() ? labels.bulletInfo(rec.el) : null, decoded = info ? info.__decodedAt : rec.startAt;
    if (info && !decoded) return Infinity;
    if (rec.mode === 'tap') return Math.max(rec.downAt + BULLET.touchMinMs, rec.enterEnd + BULLET.settleTouchMs, decoded + BULLET.readTouchMs);
    if (rec.mode === 'lift') return Math.max(rec.liftAt + BULLET.liftLingerMs, rec.downAt + BULLET.touchMinMs, rec.enterEnd + BULLET.settleTouchMs, decoded + BULLET.readTouchMs);
    if (rec.mode === 'leave') return Math.max(rec.leaveAt + BULLET.graceMs, rec.enterEnd + BULLET.settleMouseMs, decoded + BULLET.readMouseMs, rec.corridorUntil);
    return Infinity;
  }
  function tick() {
    const t = now(), V = verbs(), quiet = isStill(), dt = looping && lastTick ? Math.min(34, t - lastTick) : 0;   // the frame's length: the gate speaks a frame ahead, so the cage shows it at 250 ms
    lastTick = t;
    let busy = false;
    for (const rec of all) {
      if (rec.phase === 'idle') continue;
      busy = true;
      if (rec.phase === 'gate') {
        if (t - rec.gateAt >= BULLET.dwellMs - dt && speed(t) < BULLET.dwellPxPerMs) speak(rec, rec.input === 'free' ? 'free' : 'mouse', { nextReading: true });
        continue;
      }
      if (rec.phase === 'live') {
        if (rec.mode === 'leave' && rec.input === 'mouse' && rec.box && samples.length) {   // a mouse resting in the corridor or on the cage holds it too
          const s = samples[samples.length - 1];   // (a sample from before the leave, or a pointer gone from the page, never does)
          if (s[0] >= rec.leaveAt && towardCage(rec, s[1], s[2])) rec.corridorUntil = Math.min(rec.leaveAt + BULLET.corridorCapMs, t + BULLET.graceMs);
        }
        if (!rec.enterEnd) {
          if (quiet || !V || !V.has(rec.verb)) rec.enterEnd = t;
          else if (V.started(rec.verb) && V.level(rec.verb) >= 0.999) rec.enterEnd = t;
        }
        rec.exitAt = exitTime(rec);
        if (t >= rec.exitAt) stepBack(rec, 1);
        continue;
      }
      if (rec.phase === 'exit' && !(V && !quiet && V.has(rec.verb)) && !labels.bulletInfo(rec.el)) { rec.phase = 'idle'; noteActivity(); }
    }
    if (!busy) { sleep(); settled?.(); }
    else { if (t - noted >= BULLET.activityMs) { noted = t; noteActivity(); } if (quiet) schedule(); }
  }
  // Frames while anything is under way (the exits land on the frame after their time); a still page has no frames: a timer instead.
  function wake() {
    if (isStill()) { if (looping) { cancelFrame(tick); looping = false; } schedule(); return; }
    clearTimeout(timer); timer = 0;
    if (!looping) { looping = true; frame.update(tick, true); }
  }
  function sleep() { if (looping) { cancelFrame(tick); looping = false; } clearTimeout(timer); timer = 0; lastTick = 0; }
  function schedule() {
    clearTimeout(timer);
    const t = now(); let next = Infinity;
    for (const rec of all) {
      if (rec.phase === 'gate') next = Math.min(next, rec.gateAt + BULLET.dwellMs);
      else if (rec.phase === 'live') { const e = exitTime(rec); next = Math.min(next, Number.isFinite(e) ? e : t + 100); }
      else if (rec.phase === 'exit') next = Math.min(next, t + 50);
    }
    timer = Number.isFinite(next) ? setTimeout(tick, Math.max(0, next - t) + 1) : 0;
  }

  // ---- the pointer's speed and the corridor ----
  function speed(t) {
    if (!samples.length) return 0;
    const last = samples[samples.length - 1];
    if (t - last[0] >= BULLET.speedWindowMs) return 0;   // no move for a whole window: at rest
    let ref = samples[0];
    for (const s of samples) { if (s[0] <= t - BULLET.speedWindowMs) ref = s; else break; }
    return Math.hypot(last[1] - ref[1], last[2] - ref[2]) / BULLET.speedWindowMs;
  }
  function measureCorridor(rec) {
    const b = rec.el.getBoundingClientRect(), c = cage.getBoundingClientRect();
    rec.box = { bx: b.left + b.width / 2, by: b.top + b.height / 2, cx: c.left + c.width / 2, cy: c.top + c.height / 2, cageR: c.height / 2 + BULLET.cageMarginPx, blk: block() };
  }
  // the bullet block: the union of the two lists' boxes (the gaps between them included)
  function block() {
    const r = lists.map((l) => l.getBoundingClientRect());
    return [Math.min(...r.map((q) => q.left)), Math.min(...r.map((q) => q.top)), Math.max(...r.map((q) => q.right)), Math.max(...r.map((q) => q.bottom))];
  }
  const inside = (k, x, y) => x >= k[0] && x <= k[2] && y >= k[1] && y <= k[3];
  // touch.js's hold region: the cage disc, and the corridor from the word to it (R wide at the word, the disc's width at the cage); resting on a
  // neighbour, or between the rows, is not heading for the cage
  const towardCage = ({ box: k }, x, y) => Boolean(k) && !inside(k.blk, x, y) && corridor(k.bx, k.by, k.cx, k.cy, k.cageR, BULLET.corridorPx, x, y);

  const api = {
    // desktop (mouse, pen with hover) and a free finger (touch.js's hover): ink at once (text-motion); the cage after the gate
    hover(el, on, input = 'mouse') {
      const rec = records.get(el); if (!rec) return;
      if (on) {
        rec.hovering = true;
        if (rec.phase === 'live') { rec.leaveAt = 0; rec.corridorUntil = 0; rec.mode = rec.mode === 'leave' || rec.mode === 'release' ? 'hover' : rec.mode; }   // back on the word: the exit is off
        else if (rec.phase === 'exit') { rec.mode = 'hover'; speak(rec, rec.input || input, { nextReading: false }); }   // mid-exit: the clock turns forward
        else if (ready()) { rec.phase = 'gate'; rec.gateAt = now(); rec.input = input; rec.mode = 'hover'; wake(); }
      } else {
        rec.hovering = false;
        if (rec.phase === 'gate') rec.phase = 'idle';   // a brush is a brush
        else if (rec.phase === 'live' && !rec.finger) { rec.mode = 'leave'; rec.leaveAt = now(); rec.corridorUntil = 0; if (rec.input === 'mouse') measureCorridor(rec); wake(); }
      }
    },
    // a finger on a bullet (touch.js's bullet kind). how: 'down' | 'handoff' | 'hover' (a free finger crossing it)
    touchDown(el, how) {
      const rec = records.get(el); if (!rec) return;
      if (how === 'hover') { api.hover(el, true, 'free'); return; }
      if (!ready()) return;
      rec.finger = true; rec.hovering = false; rec.downAt = now(); rec.mode = 'held';
      speak(rec, 'touch', { nextReading: true });
    },
    // how: 'tap' | 'lift' (the finger rose), 'release' (slid off: a 400 ms grace, then its exit), 'snap' (a hand-off's old
    // one: the new one's speak steps it back), 'normal' (a free finger left it, a pinch, a cancel)
    touchLeave(el, how) {
      const rec = records.get(el); if (!rec) return;
      if (!rec.finger) { if (how === 'normal' || how === 'release') api.hover(el, false, 'free'); return; }
      rec.finger = false;
      if (rec.phase !== 'live') return;
      const t = now();
      if (how === 'tap') { rec.mode = 'tap'; rec.liftAt = t; }
      else if (how === 'release') { rec.mode = 'release'; rec.leaveAt = t; rec.corridorUntil = 0; rec.box = null; }
      else if (how === 'snap') stepBack(rec, BULLET.handoffRate, 'snap');
      else { rec.mode = 'lift'; rec.liftAt = t; }
      wake();
    },
    pointerGone() { samples.length = 0; },   // the mouse left the page: nothing is resting in the corridor
    pull(el, P) { const rec = records.get(el); if (rec?.phase === 'live' && rec.finger) verbs()?.setGain(rec.verb, 1 + BULLET.pullGain * P); },
    // every pointer move (CSS px, event time): the gate's speed; a mouse heading for the cage holds a lit word's exit (capped)
    pointerAt(x, y, t, type) {
      const tt = now();
      samples.push([tt, x, y]);
      while (samples.length > 2 && samples[1][0] < tt - 400) samples.shift();
      if (type !== 'mouse' && type !== 'pen') return;
      for (const rec of all) {
        if (rec.phase !== 'live' || rec.mode !== 'leave' || rec.input !== 'mouse' || rec.hovering) continue;
        if (towardCage(rec, x, y)) rec.corridorUntil = Math.min(rec.leaveAt + BULLET.corridorCapMs, tt + BULLET.graceMs);
      }
    },
    // a touchdown anywhere but a bullet: the lit one steps back at once (a cage tap also plays its own wave and readings)
    elsewhere() { for (const rec of all) { if (rec.phase === 'live') stepBack(rec, 1); else if (rec.phase === 'gate') rec.phase = 'idle'; } },
    // 'modal': a panel retires a lit bullet at 2x. 'still' | 'hidden' | 'rotate': at once.
    cancel(reason) {
      if (reason === 'modal') {   // an exit already under way (a touchdown on the trigger began it at 1x) is hurried to 2x as well
        for (const rec of all) {
          rec.finger = false; rec.hovering = false;
          if (rec.phase === 'live') stepBack(rec, BULLET.panelRate);
          else if (rec.phase === 'exit') { verbs()?.exit(rec.verb, BULLET.panelRate); labels.bulletOut(rec.el, BULLET.panelRate, isStill()); }
          else if (rec.phase === 'gate') rec.phase = 'idle';
        }
        return;
      }
      const any = all.some((r) => r.phase !== 'idle');
      for (const rec of all) clearNow(rec);
      if (any) { verbs()?.clear(); setIntent(0); }
      sleep();
    },
    holds: (el) => records.get(el)?.phase === 'live',   // touch.js's holds(): true until the exit begins
    // no dead taps: a point inside the union of the two lists' boxes (the band between them too) belongs to the nearest bullet (box
    // distance, then centre distance)
    nearestAt(x, y) {
      if (!inside(block(), x, y)) return null;
      let best = null, bd = Infinity, bc = Infinity;
      for (const rec of all) {
        const r = rec.el.getBoundingClientRect(); if (!r.width) continue;
        const d = gap(r, x, y), c = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
        if (d < bd - 1e-6 || (Math.abs(d - bd) <= 1e-6 && c < bc)) { best = rec.el; bd = d; bc = c; }
      }
      return best;
    },
  };
  // Idle-time precompute (MOBILE-SPEC 5.1): every word's variants are prepared between frames, so no touch frame computes a cell or a path
  // (a busy page still gets them: after 2 s without idle time, one job per callback)
  const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 2000 }) : (f) => setTimeout(() => f({ timeRemaining: () => 8 }), 200);
  const jobs = all.flatMap((r) => [0, 1, 2].map((v) => [r.verb, r.lon, v]));
  const work = (d) => { do { const [n, l, v] = jobs.shift(); verbs()?.prepare(n, l, v); } while (jobs.length && d.timeRemaining() > 1); if (jobs.length) idle(work); };
  idle(work);
  document.addEventListener('visibilitychange', () => { if (document.hidden) api.cancel('hidden'); });
  matchMedia('(orientation: landscape) and (max-height: 600px)').addEventListener('change', () => api.cancel('rotate'));
  addEventListener('orientationchange', () => api.cancel('rotate'));
  // development and test builds only: compiled out of production
  if (import.meta.env.DEV || import.meta.env.VITE_DEBUG_HOOKS === '1') Object.defineProperty(api, 'state', { get: () => all.map((r) => ({
    service: r.el.dataset.service, verb: r.verb, phase: r.phase, mode: r.mode, input: r.input, finger: r.finger, hovering: r.hovering, visits: r.visits, variant: r.variant,
    reading: r.reading, downAt: r.downAt, liftAt: r.liftAt, leaveAt: r.leaveAt, startAt: r.startAt, enterEnd: r.enterEnd, exitAt: r.exitAt, corridorUntil: r.corridorUntil,
    decodedAt: labels.bulletInfo(r.el)?.__decodedAt ?? 0, lon: r.lon, node: r.node,
  })) });
  return api;
}
