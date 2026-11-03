// The bullets' cage signatures (MOBILE-SPEC section 5), keyed by data-verb: row 2's six (LIVING-SPEC §4, with R2.2's values, variants
// and Frame) and row 1's seven (R2.3, each its own primitive: R1 below).
// One reversible entrance clock per signature (tau, ms): an exit is the entrance played backwards at the same rate (x1.6 on a
// hand-off, x2 for a panel, x3 on overflow), so every exit mirrors its entrance exactly. A separate settle (0 -> 1 after the
// entrance, frozen during an exit) carries the "holds at N %" step-downs, so an exit never re-brightens. Hold oscillations read the
// page clock phi (1.9 rad/s) and fade in over the last 15 % of the entrance (and out with it). All light is placed in home space
// (Aperture and Frame in view space: screen ideas), and none of it lands on the centre light (the ember mask, 0.24-0.32 R).
// The thread (section 4.1): before a signature's clock starts, a point of light runs the great-circle arc from the rim under the word
// (P0) to the signature's own start point (P1) at 6 rad/s (160-280 ms), then fades in place over 200 ms as the signature takes its
// light. A hand-off's new clock starts at thread arrival or once the old one is <= 0.6 of its entrance, never > 120 ms after arrival.
// Every amplitude curve is shaped so a signature reversing at 1.6x, settled or mid-entrance, steps by <= .05 a frame (10.1.6).
import { AX3, tiltMatrix } from './shape.js';
import { linearRGB, hexRGB, COLORS } from './constants.js';
import { projectPx } from './camera.js';

// Test builds only (compiled out of production): Creative production's Key light (?media=key, the owner's Frame / Key A/B) and Spill.
const DBG = import.meta.env.DEV || import.meta.env.VITE_DEBUG_HOOKS === '1';
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, w) => a + (b - a) * w;
const TAU = Math.PI * 2;
const wrap = (x) => ((x % TAU) + TAU) % TAU;
// cubic-bezier(x1, y1, x2, y2) as CSS/Motion evaluate it
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = (t) => ((ax * t + bx) * t + cx) * t, Y = (t) => ((ay * t + by) * t + cy) * t, dX = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) { const e = X(t) - x, d = dX(t); if (Math.abs(e) < 1e-6 || Math.abs(d) < 1e-6) break; t -= e / d; }
    return Y(clamp(t));
  };
}
const EASE = bezier(0.22, 1, 0.36, 1);
const SOFT = bezier(0.3, 0.5, 0.3, 1);              // the same soft landing with a gentle start (slope 1.67): no light starts or ends on a jump
// a linear ramp with soft ends (peak slope 1.25): an amplitude A over D ms steps <= .05 a frame at 1.6x when D >= 667 A
const ramp = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.2 ? x * x / 0.32 : x > 0.8 ? 1 - (1 - x) * (1 - x) / 0.32 : (x - 0.1) / 0.8);
const PHI = 1.9;                                    // the ember's breath, rad/s
// phi with a seeded offset, roughened by the scene's flicker law (never in lockstep)
const osc = (t, a, b) => Math.sin(PHI * t + a) * (0.75 + 0.25 * Math.sin(0.8 * t + b) * Math.sin(1.73 * t + 2 * b));

export const ROW1_VERBS = ['probe', 'route', 'seal', 'watch', 'cue', 'relays', 'section'];
export const VERBS = [...ROW1_VERBS, 'resolve', 'aperture', 'compose', 'toolpath', 'frame', 'edit'];
export const MORPHS = new Set(['aperture', 'frame', 'edit', 'compose', 'route', 'cue', 'section']);   // a touch while lit moves these to the next variant in place (10.2: a repeat is a new picture)
const ROW1 = new Set(ROW1_VERBS);
// The thread and the shared timing (ms; MOBILE-SPEC section 3's BULLET, the parts the engine needs): speed rad/s, clamp, fade, the
// tail's two samples behind the head (rad) and their weights; the hand-off's level and cap; at most two signatures render.
// gain: the head's light (x the grain's own; 1.5 as round one's packet: at +1.0 the head barely showed on a 179 px phone cage).
export const THREAD = { radPerS: 6.0, minMs: 160, maxMs: 280, fadeMs: 200, rampMs: 50, tail: [0.12, 0.24], tailW: [0.5, 0.25], gain: 1.5 };
const HANDOFF = { rate: 1.6, level: 0.6, capMs: 120, maxActive: 2, overflowRate: 3 };
const PULL_RELAX_MS = 120;   // a pull's light relaxes to 1 over ~120 ms once its signature is on the way out
const MORPH_MS = 400;   // a touch while lit: the move to the next variant, as long as the caption's re-decode
const FREEZE_MS = 600;   // phones under the governor (step >= 1, MOBILE-SPEC 9): the hold motions settle still over 600 ms (and come back as gently)
const XFADE_MS = 600;   // Compose's: the next module crossfades in (a ramp: <= .035 a frame)
// Row 2 (MOBILE-SPEC 5.2-5.4). Pairs are [desktop, phone]; lights are added grain light; durations in ms; R in cage radii.
// Variants (5.3) index the lists by the per-visit counter; each moves the shape, not only a number (10.2: a repeat is a new picture).
// Compose builds a module: a lattice triangle below the centre light and the three cells across its edges (seed: the triangle's
// (lon offset, lat) in rad from the word's front, -7.5 deg, which lies over the light): lower right, then left, then low, three places
// two visits in a row never share, clear of Toolpath's best cut (lower centre). Toolpath starts at a front crossing clear of the light
// and below the equator. On phones both are sized for the visibility floor (10.3): a few rad of lit strand.
const R2 = {
  resolve: { enterMs: [1560, 1300], crest: [0.18, 0.25], crestRamp: 0.2, side: [0, 0.384, -0.384] },   // the front (2.4 / 2.9 rad/s) reaches the antipode (pi + its 0.6 rad feather); side: 22 deg
  aperture: { enterMs: 700, light: [0.65, 1], sigma: [0.05, 0.12], hold: [0.6, 1], radius: [0.46, 0.72, 0.36] },   // the light rises over the whole entrance (ramp)
  compose: { light: [0.6, 1], build: 0.64, hold: [0.85, 1], bleed: [0.33, 0.6], stepMs: 80, riseMs: 440, okMs: 360, seed: [[1.004, -0.622], [-0.237, -0.459], [0.035, -1.02]] },   // build: each part to 64 %, then the whole module to full ("BUILD OK"); bleed: the light running on past its corners (0.35 rad)
  // spark: the cutting head's own point of light (a crisp warm-white sprite, webgl.js / cpuLines); head: the strand's light under it;
  // cut: the cut's light and hot: more just behind the head, fading over hotMs; all of Toolpath's light sits above the +1.0 cap (the
  // lead's ruling, R2.5: the head; R2.6: the cut too, for the phone floor). The cut's tone cools from white-hot through dawn to a straw
  // heat tint (half the dawn) over coolMs; park: the head's level held (the hold's step-down, settle), the cut cooling on as it parks
  toolpath: { legs: [2, 4], skip: [[1], [2, 3]], cut: [0.18, 1.9], rampMs: 680, feed: [1.6 / 1000, 3.8 / 1000], plungeMs: 90, dwellMs: 60, spark: [0.85, 1], head: [0.6, 0.8], hot: [0.4, 0.8], hotMs: 240, coolMs: 900, park: 0.5, fadeMs: 100 },   // feed rad/ms (the phone cage is a third the size: the head's screen speed stays the desktop's); skip: the counts of crossings a leg may run straight through
  frame: { enterMs: 800, half: [[0.42, 1.15], [1.15, 0.5625], [0.62, 0.62]], from: 1.15, dim: 0.38, line: 0.12 },   // [half-height, half-width]: 2.39 : 1, 9 : 16 and 1 : 1 about the ember (1.15: open)
  edit: { enterMs: 600, dim: [0.5, 0.6], gain: 0.08 },
};
// Row 1 (MOBILE-SPEC 5.2-5.4, R2.3): what is protected, the perimeter's rings, planes, sectors, points and links. Pairs are [desktop,
// phone]; lights are added grain light; durations ms; R cage radii; rad along a ring. Nodes are the class's own eight (shape.js), picked
// per variant (5.3) from where they sit; every node light rises on a ramp of >= 667 A ms (10.1.6), the percussive ones aside (Probe, Relays).
const R1 = {
  // Seal: two arcs (draw) close up both sides of the ring behind bright heads, which meet at the top as the latch (two beads, +0.9); then
  // the latched ring powers up (hold) and the latch rests as a breathing bead (headHold); the summed light is capped at +1.0. tube: the
  // ring's light reaches the strands crossing it (sigma R from its plane). Rings 4, 2, then 5 (the spec's 5, 2, 4 reordered: ring 5 is the
  // outline, where every ring is tangent and the limb nodes' stretches lie, 10.2; 4 and 2 stay >= 0.56 R clear of the centre light).
  seal: { enterMs: 700, closeMs: 640, rampMs: 600, rings: [4, 2, 5], draw: [0.55, 0.55], hold: [0.85, 0.9], head: 0.45, headHold: 0.25, node: 0.6, tube: [0.03, 0.05] },
  // Watch: a searchlight from the ember (view space, crisp edges, deg) opens low on one side, pans, then narrows onto a front camera node;
  // the cage either side of the beam (to ~70 deg) dims a little (dim), the room around a searchlight. Phones: a wider beam (10.3). Edges: 1.2 deg (GLSL).
  // R2.7 (RC polish, the phone floor behind the smoked glass): phones dim the room a little more (0.25 -> 0.33), the beam unchanged.
  watch: { enterMs: 950, rampMs: 680, light: [0.9, 1], wide: [24, 38], narrow: [8, 18], pan: 110, dim: [0.18, 0.33], node: 0.6 },
  // Cue: a lighting cue. The class's fixtures fire dawn, the dimmer dips the dust, then it crossfades from silver toward tungsten at equal
  // luminance while the level comes back up past full, and settles at the cue's level. Variants (the cue's focus too): a 3200 K wash at
  // full; 2700 K from the right (side: the level's slope across the cage, per R of view x); 4000 K white from the left; each cue fires its
  // own third of the rig (geo). A touch while lit plays the next cue in place: its fixtures, tone, level and focus crossfade in.
  cue: { enterMs: 1200, mix: [0.35, 0.5, 0.3], white: [0, 0, 1], level: [1, 0.97, 1.02], side: [0, 0.12, -0.1], dip: 0.82, peak: 1.06, node: 0.6 },
  // Probe: three knocks at a front PT node (tiny view-space rings grow out of it, each fading), then the perimeter breaks there: the node
  // goes dark (core R, to floor) and the break runs in from it along every strand it meets (view space: a disc of reach R about a point
  // inset R inward of the node, never nearer the centre than 0.64 R; its light fades over the outer half), a lit fracture from a dark point
  // on the outline into the face, breathing. Percussive by design (5.2): a knock rises in 30 ms.
  probe: { enterMs: 560, atMs: [0, 130, 260], amp: [[0.5, 0.75, 1], [0.5, 0.75, 1]], knockMs: 90, fadeMs: 160, knockR: [0.12, 0.24], sigma: [0.03, 0.05], openAtMs: 360, openMs: 200, reach: [0.32, 0.5], inset: [0.2, 0.3], crack: [0.9, 1], core: [0.03, 0.05], floor: [0.35, 0.25], node: 0.8 },
  // Route: straight hairlines hop node to node (any class; chord <= 0.6 R, each >= 0.34 R clear of the light) from the NET anchor to a
  // NET node, forking on the last hop; a hop draws in 120 ms and pauses 60; its end node flashes, then rests; a bead runs it every 600 ms.
  // light: HDR glint per line (the plexus's 0.035); width CSS px; flash / rest: the node light (phones: under 5.1's bloom gate, <= 1 block held).
  // A touch while lit re-routes in place: the route in hand fades as the next one draws from the anchor.
  // glow: [reach CSS px, share of the line's light] (phones: a soft glow about the crisp line, so the route reads at 179 px, 10.3; R2.7: 2 px
  // at 0.45, so the second visit's four-hop route holds the floor too, the crisp line unchanged).
  route: { hopMs: 120, pauseMs: 60, chord: 0.6, clear: 0.34, light: [0.2, 0.26], width: [1, 1.25], glow: [[0, 0], [2, 0.45]], bead: 2, beadMs: 600, flash: [0.6, 0.5], rest: [0.3, 0.2] },
  // Relays: the class's eight nodes switch on round the vertical axis (azimuth order) exactly 90 ms apart, each a 50 ms linear rise
  // (switched, not eased: 5.2), lighting its node and len rad of its strand, run from the node toward the front (a lead onto the face, never
  // along the limb, where Seal's ring is); in the hold a scan ticks the eight in order every 1440 ms: each lead brightens by tick and runs
  // reach further out. Phones: 0.9 rad at the +1.0 ceiling (10.3), so their tick is all reach; the node under 5.1's bloom gate. R2.7: phones'
  // leads 1.0 rad (the four on the back read through the smoked glass at its signature strength).
  relays: { stepMs: 90, riseMs: 50, len: [0.6, 1.0], light: [0.8, 1], node: [0.35, 0.3], tick: [0.2, 0], reach: [0.25, 0.4], tickMs: 120, cycleMs: 1440 },
  // Section: a damped rise (zeta, omega per ms) from the floor; phones: a 0.12 R band for the floor (10.3; R2.7: 0.14 R, its back half
  // through the smoked glass and the centre light's mask now read at the drawn radius). Cuts at -0.34, +0.40 (above the light: the mask
  // applies), -0.52 R: two visits in a row cut far apart; a touch while lit moves the plane to the next cut on the same curve.
  section: { enterMs: 900, rampMs: 640, y: [-0.34, 0.4, -0.52], light: [0.85, 0.95], sigma: [0.06, 0.14], tick: 0.15, zeta: 0.8, omegaPerMs: 0.007 },
};
const LATCH = bezier(0.3, 0.1, 0.55, 0.8);   // Seal's arcs: a gentle start, then they close at speed (end slope 0.44): the heads meet and lock
const CLEAR = 0.34;   // the view-plane radius (R) a cell or a toolpath start keeps from the centre light
const VIS_STEP = 0.01;   // rad: the spark's light table along its path (sparkVis)
const SPRITE_REACH = 0.05;   // Canvas2D: a sprite's skirt (4.75 CSS px, ~0.05 R on a phone's cage): the twins' ember mask sits out by it (a lit lead's sprite reached 0.237 R, +84 luma)
const LINE_K = 3.5;   // Canvas2D: Route's HDR line light as stroke alpha (the GL line's core tone-maps near white; 0.26 -> .91)
// Canvas2D: the twins' tone (MOBILE-SPEC 9, round one's pop guards). canvas2d.js's sprite tones by luma (Rec. 709 of the sRGB tone):
// shadow .19, mid .65, hi .80, rim .90, 4 (hi toward the ember by .45) .75. A twin's tone is a colour step (shadow to rim: 4.8x), so it
// comes as a glow: the sprite's colour luma Lc ramps from its own tone's (L0) toward the twin's by g, and the step it adds, (Lc - L0) x the
// sprite's own intensity, sits beside the twin's light, (1 + add) x mul on L0, which follows at once as on GL. g follows the twin's light
// (smooth over TONE_K[0..1], in units of its old threshold: row 1 and Compose 0.08, Toolpath's head 0.15 and cut 0.06, the thread 0.15),
// each sprite's g moving at most 1 / (TONE_K[3] x 0.6-1.4, its own) a ms, both ways: the exit mirrors the entrance, and neighbours' intensity
// buckets do not step on one frame. The drawn tone climbs through the silver tones between (never shadow straight to rim) and holds within an
// 8 % dead band (TONE_K[2]) about the geometric mean of two steps (a step to a dimmer tone, the warm one over hi or rim, is a hue change at
// equal luma, at g .5 +- .08); the intensity is scaled to the step held, so the light drawn is the same whichever holds.
const TL = [COLORS.shadow, COLORS.mid, COLORS.hi, COLORS.rim].map(hexRGB);
TL.push(TL[2].map((c, i) => c + (hexRGB(COLORS.ember)[i] - c) * 0.45));   // canvas2d.js's TONES[4]
TL.forEach((c, i) => { TL[i] = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; });
const TONE_STEPS = [];   // [base * 5 + to]: the tones from a sprite's own to the twin's
for (let b = 0; b < 5; b++) for (let to = 0; to < 5; to++) { const c = [b]; for (let k = b + 1; b < 3 && k < 3 && TL[k] < TL[to]; k++) c.push(k); if (to !== b) c.push(to); TONE_STEPS.push(c); }
const TONE_K = [0.5, 2.5, 0.08, 300];   // g's smooth from, to; the dead band; ms for a sprite's g to swing 0 <-> 1 (x its own 0.6-1.4)
export const TONES = { glint: linearRGB('#E8F0F6'), white: linearRGB('#FFF6EA'), dawn: linearRGB('#FFD8A6'), warm: linearRGB('#FFEBD0') };
const SETTLE = { resolve: 1, aperture: 400, compose: 400, toolpath: 300, frame: 1, key: 1, spill: 1, edit: 1, seal: 400, section: 1, watch: 1, cue: 1, probe: 1, route: 1, relays: 1 };   // ms (1 = none)
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lerp3 = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const slerp = (a, b, w, u) => {   // the point at fraction u of the great-circle arc a -> b (w: the arc's angle)
  if (w < 1e-4) return [a[0], a[1], a[2]];
  const s = Math.sin(w), ka = Math.sin((1 - u) * w) / s, kb = Math.sin(u * w) / s;
  return [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
};

// The ten great circles in world space (shape.js builds homes on these frames, then tilts them).
export function ringFrames() {
  const T = tiltMatrix();
  return AX3.map((n0) => { const a = Math.abs(n0[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; const e1 = norm(cross(n0, a)), e2 = cross(n0, e1); return { n: T.apply(n0), e1: T.apply(e1), e2: T.apply(e2) }; });
}

// gov(): the governor's step (sentinel.js: the rungs shed); phones at step >= 1 freeze the hold motions (MOBILE-SPEC 9).
export function createVerbs({ mobile = false, spill = false, shape = null, gov = () => 0 } = {}) {
  const M = mobile ? 1 : 0;
  const rings = ringFrames();
  const ringN = new Float32Array(30), ringE1 = new Float32Array(30), ringE2 = new Float32Array(30);
  rings.forEach((r, k) => { ringN.set(r.n, k * 3); ringE1.set(r.e1, k * 3); ringE2.set(r.e2, k * 3); });
  const onRing = (k, th) => { const { e1, e2 } = rings[k]; const c = Math.cos(th), s = Math.sin(th); return [e1[0] * c + e2[0] * s, e1[1] * c + e2[1] * s, e1[2] * c + e2[2] * s]; };
  const angleOn = (k, p) => Math.atan2(dot(p, rings[k].e2), dot(p, rings[k].e1));
  const crossings = [];
  for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) { const c = norm(cross(rings[i].n, rings[j].n)); for (const s of [1, -1]) crossings.push({ p: c.map((x) => x * s), rings: [i, j] }); }
  const rv = (p) => Math.hypot(p[0], p[1]);           // the view-plane radius of a home point (the camera looks down -z at the ember)
  const alias = (n) => (DBG && n === 'key' && spill ? 'spill' : n);

  // Compose: a lattice cell (the arrangement's face with these ring sides), its edges ordered round the cell from the lowest. Each
  // edge is exact: on ring k, every other ring's side is a half circle of angles, and the edge is their intersection (an arc or none).
  function cell(sgn) {
    const edges = [];
    for (let k = 0; k < 10; k++) {
      let lo = -Infinity, hi = Infinity, m = 0;
      for (let j = 0; j < 10 && lo < hi; j++) {
        if (j === k) continue;
        const n = rings[j].n, c0 = Math.atan2(dot(n, rings[k].e2), dot(n, rings[k].e1)) + (sgn[j] > 0 ? 0 : Math.PI);
        const c = lo === -Infinity ? c0 : m + wrap(c0 - m + Math.PI) - Math.PI;   // the copy of its centre nearest the arc so far
        lo = Math.max(lo, c - Math.PI / 2); hi = Math.min(hi, c + Math.PI / 2); m = (lo + hi) / 2;
      }
      if (hi - lo < 1e-3) continue;
      const a0 = wrap(lo), l = hi - lo;
      edges.push({ k, a0, len: l, mid: onRing(k, a0 + l / 2) });
    }
    const cx = edges.reduce((s, e) => s + e.mid[0], 0) / edges.length, cy = edges.reduce((s, e) => s + e.mid[1], 0) / edges.length;
    edges.forEach((e) => { e.ang = Math.atan2(e.mid[1] - cy, e.mid[0] - cx); });
    const low = edges.reduce((b, e) => (e.mid[1] < b.mid[1] ? e : b), edges[0]);
    edges.forEach((e) => { e.order = wrap(e.ang - low.ang); });
    return edges.sort((x, y) => x.order - y.order);   // counter-clockwise on screen, from the lowest edge: assembled from the base up
  }
  // Toolpath: from a front crossing clear of the centre light and at or below the equator, `legs` cuts, each along one ring straight
  // through one of the `skip` counts of crossings to the next (phones: 2 or 3, so the legs vary), turning onto the other ring there (a
  // square turn at a crossing), never along a ring twice. A path scores the cut a phone can see (its on-screen length off the light,
  // weighed down toward the limb, where the strands stack and shine: R2.6), less what crosses the light, climbs above +10 deg or runs on
  // the far side. Every path from the eight crossings nearest the word's front is ranked; the variants run the best three that share at
  // most half their rings (a repeat cuts somewhere new). R2.7: all paths, not each start's best (the same first cut; the phone's second
  // ran 64 % on the limb, under the floor).
  // R2.7 (RC polish, F2): the same search and the same scores without the long task (95 ms at 4x CPU on a phone at load): each crossing
  // keeps its legs (the crossing ahead per ring, direction and skip, and the leg's sample terms, once per page), and the search carries
  // its sums down the tree, adding them in the original order, so every path's score is bit for bit the old one's.
  const legOf = (c, k, dir, sk) => {   // the leg on ring k from crossing c in direction dir through sk others: its terms (memo on c)
    const m = c.legs || (c.legs = {}), key = k * 8 + (dir > 0 ? 4 : 0) + sk;
    if (m[key]) return m[key];
    const t0 = angleOn(k, c.p), ds = crossings.filter((x) => x.rings.includes(k)).map((x) => [wrap(dir * (angleOn(k, x.p) - t0)), x]).filter((d) => d[0] > 1e-3).sort((x, y) => x[0] - y[0]);
    const [len, e] = ds[Math.min(sk, ds.length - 1)], L = { k, th0: t0, dir, len, end: e.p }, sv = [];
    let minR = Infinity, maxY = -1, nf = 0, q0 = null;
    for (let q = 0; q <= 16; q++) { const p = onRing(k, t0 + dir * len * (q / 16)), r = rv(p); minR = Math.min(minR, r); maxY = Math.max(maxY, p[1]); if (q && p[2] > 0 && r > 0.32) sv.push(Math.hypot(p[0] - q0[0], p[1] - q0[1]) * Math.min(1, p[2] / 0.5) * (1 - smooth(0.8, 0.97, r))); if (q && p[2] < 0) nf++; q0 = p; }
    return (m[key] = { L, e, sv, minR, maxY, nf });
  };
  function toolpath(a, legs, v) {
    const all = [];   // every path from every start (R2.7: not only each start's best, so a repeat need not fall back to a limb-bound cut)
    const plan = (start) => {
      const acc = [];
      (function grow(at, prevRing, seen, far, minR, maxY) {
        if (acc.length === legs) { all.push({ start: start.p, legs: acc.slice(), score: seen - 6 * Math.max(0, CLEAR - minR) - 12 * Math.max(0, maxY - 0.17) - 1.5 * far }); return; }
        for (const k of at.rings) {
          if (acc.some((L) => L.k === k) || k === prevRing) continue;   // never back along a ring already cut
          for (const dir of [1, -1]) for (const sk of R2.toolpath.skip[M]) {
            const g = legOf(at, k, dir, sk); let s = seen, f = far;
            for (const x of g.sv) s += x;
            for (let i = 0; i < g.nf; i++) f += g.L.len / 16;
            acc.push(g.L); grow(g.e, k, s, f, Math.min(minR, g.minR), Math.max(maxY, g.maxY)); acc.pop();
          }
        }
      })(start, -1, 0, 0, Infinity, -1);
    };
    const ranked = once(`r${legs}:${a[0].toFixed(4)}`, () => {
      crossings.filter((c) => c.p[2] > 0.3 && c.p[1] <= 0.1 && rv(c.p) >= CLEAR + 0.02).sort((x, y) => dot(y.p, a) - dot(x.p, a)).slice(0, 8).forEach(plan);
      return all.sort((x, y) => y.score - x.score).reduce((out, t) => (out.length < 3 && out.every((o) => t.legs.filter((L) => o.legs.some((m) => m.k === L.k)).length <= legs / 2) ? [...out, t] : out), []);
    });
    return ranked[v % ranked.length];
  }

  const slots = new Map();
  let ver = 0, pver = -1;                           // params() is computed once per change (step/enter/exit/clear), however often it is read
  const memo = new Map();                           // cells and toolpaths per word and variant (home space: computed once, in idle time)
  const once = (key, fn) => { if (!memo.has(key)) memo.set(key, fn()); return memo.get(key); };
  const front = (lon) => [Math.sin(lon), 0, Math.cos(lon)];
  const legsN = R2.toolpath.legs[M];
  // Compose's module: the face holding the variant's seed point (its edges, steps 0-2), then the cells across them (each one step,
  // its own edges together); g: the step
  const cellOf = (lon, v) => once(`c${lon.toFixed(4)}:${v}`, () => {
    const [o, l] = R2.compose.seed[v], p = [Math.cos(l) * Math.sin(lon + o), Math.sin(l), Math.cos(l) * Math.cos(lon + o)];
    const sg = rings.map((r) => Math.sign(dot(r.n, p)) || 1), core = cell(sg), out = core.map((e, g) => ({ ...e, g }));
    core.forEach((e, i) => { sg[e.k] *= -1; for (const n of cell(sg)) if (n.k !== e.k) out.push({ ...n, g: core.length + i }); sg[e.k] *= -1; });
    return out.slice(0, 18);   // two modules (a crossfade) fill RENDER_VS's 36
  });
  // The spark's light along its path (rad from the start, VIS_STEP apart, as the head's s): its far-side and centre-light fades (the sprite
  // has no depth: world z -0.15..0.2; view radius 0.29-0.37 R), opened by the fade's reach either side (a min over +-w, w = feed x fadeMs),
  // then blurred twice over +-w/2: it fades out and in over ~2 fadeMs with soft ends, never brighter than the fades allow anywhere (so
  // never on the light), and the same both ways along the path (the exit, which retraces it, mirrors the entrance). R2.7: F3, the spark
  // went out in 1-2 frames passing the light and came back in 2.
  const sparkVis = (legs) => {
    const S = legs.reduce((t, L) => t + L.len, 0), n = Math.ceil(S / VIS_STEP) + 1, w = Math.max(1, Math.round(R2.toolpath.feed[M] * R2.toolpath.fadeMs / VIS_STEP));
    const m = new Float32Array(n), g = new Float32Array(n), h = new Float32Array(n);
    const at = (L, u) => { const q = onRing(L.k, L.th0 + L.dir * Math.min(u, L.len)); return smooth(-0.15, 0.2, q[2]) * smooth(0.29, 0.37, rv(q)); };
    for (let i = 0; i < n; i++) { let u = i * VIS_STEP, j = 0; while (j < legs.length - 1 && u > legs[j].len) u -= legs[j++].len; m[i] = at(legs[j], u); }
    for (let j = 0, B = 0; j < legs.length - 1; j++) { B += legs[j].len; const c = at(legs[j], legs[j].len); for (const i of [Math.floor(B / VIS_STEP), Math.ceil(B / VIS_STEP)]) if (i < n) m[i] = Math.min(m[i], c); }   // a turn's corner (the head dwells there) between samples
    const run = (src, dst, r, f) => { for (let i = 0; i < n; i++) { let a = f ? Infinity : 0, c = 0; for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++, c++) a = f ? Math.min(a, src[j]) : a + src[j]; dst[i] = f ? a : a / c; } };
    const r2 = w >> 1; run(m, g, 2 * r2 + 1, 1); run(g, h, r2, 0); run(h, g, r2, 0);
    return g;
  };
  const pathOf = (lon, v) => once(`t${lon.toFixed(4)}:${v}`, () => { const tp = toolpath(front(lon), R2.toolpath.legs[M], v); return { ...tp, vis: sparkVis(tp.legs) }; });
  // Row 1's geometry per variant (home space, computed once): the start point p1 its thread runs to, the node its reading prints from,
  // and what the signature needs. Classes as shape.js CLASS (0 PT .. 6 SPACE).
  const nodeAt = (i) => [shape.nodes[i * 3], shape.nodes[i * 3 + 1], shape.nodes[i * 3 + 2]];
  const cls = (c) => [...Array(64).keys()].filter((i) => shape.nodeClass[i] === c);
  const nearest = (list, f) => list.reduce((b, i) => (f(nodeAt(i)) < f(nodeAt(b)) ? i : b), list[0]);
  const on = (p) => { const k = rings.reduce((b, r, q) => (Math.abs(dot(r.n, p)) < Math.abs(dot(rings[b].n, p)) ? q : b), 0); return [k, angleOn(k, p)]; };   // the ring a node sits on, its angle along it
  const geo = (name, v, lon) => once(`${name}${v}`, () => {
    if (name === 'seal') {   // the ring's lowest point (screen and world: the camera's up is the world's); the ACC node nearest the latch
      const k = R1.seal.rings[v], r = rings[k], b = Math.atan2(-r.e2[1], -r.e1[1]), top = onRing(k, b + Math.PI);
      return { k, b, p1: onRing(k, b), node: nearest(cls(2), (p) => -dot(p, top)) };
    }
    if (name === 'section') {   // the floor; the SPACE node nearest the cut circle, the front preferred
      const y = R1.section.y[v], rh = Math.sqrt(1 - y * y);
      return { y, p1: norm([0, -1, 0.25]), node: nearest(cls(6), (p) => Math.abs(p[1] - y) + Math.abs(Math.hypot(p[0], p[2]) - rh) + 0.3 * Math.max(0, -p[2])) };
    }
    if (name === 'watch') {   // the front camera nodes clear of the light, lowest first (v0 the second, v1 the third, v2 the lowest); the pan starts on the lower side
      const c = cls(3).filter((i) => { const p = nodeAt(i), r = Math.hypot(p[0], p[1]); return p[2] > 0.2 && r > 0.4 && r < 1; }).sort((a, b) => nodeAt(a)[1] - nodeAt(b)[1]);
      const n = c[[1, 2, 0][v] % c.length], q = nodeAt(n), f = Math.atan2(q[1], q[0]), D = R1.watch.pan * Math.PI / 180, s0 = Math.sin(f + D) < Math.sin(f - D) ? f + D : f - D;
      return { node: n, f, s0, p1: norm([0.9 * Math.cos(s0), 0.9 * Math.sin(s0), 0.42]) };
    }
    if (name === 'probe') {   // the front PT nodes clear of the light, highest first (v0's break then lies in the upper cage, where no other row-1 first visit
      // answers: low on the left it shared Watch's and Section's ground, 10.2)
      const c = cls(0).filter((i) => { const p = nodeAt(i), r = Math.hypot(p[0], p[1]); return p[2] > -0.15 && r > 0.45 && r < 1.02; }).sort((a, b) => nodeAt(b)[1] - nodeAt(a)[1]);
      const n = c[v % c.length];
      return { node: n, p1: nodeAt(n) };
    }
    if (name === 'route') {   // shortest ways over the 64 nodes from the NET anchor (Dijkstra, + 0.05 a hop); v0 / v1 the farthest NET nodes
      const Q = R1.route, root = shape.anchors[1];   // four or more hops away, v2 v0's node by another way; the fork: the nearest NET node, else any
      const clr = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(-(a[0] * dx + a[1] * dy) / (dx * dx + dy * dy || 1)); return Math.hypot(a[0] + dx * t, a[1] + dy * t); };
      const ok = (i, j, ban) => i !== j && !ban.has(i) && !ban.has(j) && nodeAt(i)[2] > -0.25 && nodeAt(j)[2] > -0.25 && d3(nodeAt(i), nodeAt(j)) <= Q.chord && clr(nodeAt(i), nodeAt(j)) >= Q.clear;
      const way = (to, ban = new Set()) => {
        const dist = Array(64).fill(Infinity), prev = Array(64).fill(-1), done = []; dist[root] = 0;
        for (;;) {
          let u = -1; for (let i = 0; i < 64; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
          if (u < 0) break; done[u] = 1;
          for (let w = 0; w < 64; w++) if (ok(u, w, ban)) { const c = dist[u] + d3(nodeAt(u), nodeAt(w)) + 0.05; if (c < dist[w]) { dist[w] = c; prev[w] = u; } }
        }
        const path = []; for (let u = to; u >= 0; u = prev[u]) path.unshift(u); return path[0] === root && path.length > 4 ? path.slice(0, 7) : null;
      };
      const dests = cls(1).filter((i) => i !== root && nodeAt(i)[2] > -0.15).map((i) => way(i)).filter(Boolean).sort((a, b) => d3(nodeAt(b.at(-1)), nodeAt(root)) - d3(nodeAt(a.at(-1)), nodeAt(root)));
      const path = (v === 2 && way(dests[0].at(-1), new Set(dests[0].slice(1, -1)))) || dests[v % dests.length], pen = path.at(-2);
      const fork = [...Array(64).keys()].filter((i) => !path.includes(i) && ok(pen, i, new Set())).sort((a, b) => (shape.nodeClass[b] === 1) - (shape.nodeClass[a] === 1) || d3(nodeAt(a), nodeAt(pen)) - d3(nodeAt(b), nodeAt(pen)))[0] ?? -1;
      return { path, fork, node: path.at(-1), p1: nodeAt(root), T: (path.length - 1) * (Q.hopMs + Q.pauseMs) - Q.pauseMs };
    }
    if (name === 'relays') {   // the AUTO nodes by azimuth from the one nearest the word's front: v1 the other way round with its leads run back, v2 from the next, leads centred
      const Q = R1.relays, az = (i) => Math.atan2(nodeAt(i)[0], nodeAt(i)[2]), c = cls(5).sort((a, b) => az(a) - az(b)), L = c.length;
      const st = c.indexOf(nearest(c, (p) => -dot(p, front(lon)))) + (v === 2 ? 1 : 0), order = c.map((_, i) => c[(((st + (v === 1 ? -i : i)) % L) + L) % L]);
      const lead = (n) => { const [k, th] = on(nodeAt(n)), r = rings[k]; return [k, th, (Math.sign(r.e2[2] * Math.cos(th) - r.e1[2] * Math.sin(th)) || 1) * [1, -1, 0][v]]; };   // v0: the stretch runs from the node onto the face (most sit near the limb); a repeat moves the picture
      return { order, seg: order.map(lead), node: order[0], p1: nodeAt(order[0]), T: (L - 1) * Q.stepMs + Q.riseMs };
    }
    if (name === 'cue') {   // each cue its own fixtures (the class's, clear of the light, left to right in thirds: v0 the centre, v1 the right, v2 the left; two cues in a row share none); the thread's: the one nearest the rim under the word
      const lit = cls(4).filter((i) => Math.hypot(nodeAt(i)[0], nodeAt(i)[1]) >= 0.32).sort((a, b) => nodeAt(a)[0] - nodeAt(b)[0]), a = Math.floor(lit.length / 3), b = lit.length - a;
      const nodes = [lit.slice(a, b), lit.slice(b), lit.slice(0, a)][v], r = [Math.sin(lon), -2.75, Math.cos(lon)], n = nearest(nodes, (p) => -dot(p, norm(r)));
      return { node: n, nodes, p1: nodeAt(n) };
    }
    return null;
  });
  // a hand-off waits while an older signature is still above 0.6 of its entrance on its way out, never more than 120 ms after arrival
  const handoffWait = (s) => s.since < HANDOFF.capMs && [...slots.values()].some((o) => o !== s && o.rate < 0 && o.tau / o.T > HANDOFF.level);
  const rendering = (s) => [...slots.values()].filter((o) => o !== s && o.tau > 0).length;
  let clock = 0;                                    // ms of scene time (oscillations)
  let toneDt = 0, toneTail = 0, G = new Float32Array(0), GT = new Uint8Array(0);   // Canvas2D: the frame's ms, the twins' tone tail (ms), each sprite's g and tone (cpuLight)
  let motion = 1, roll = 0;                         // the hold motions' share (0: settled still under the governor) and Resolve's roll clock (ms, slowing with it)
  // Edit's sets: the ten rings by |n . v| (v toward the camera), the six most edge-on fall back (variant v: offset by three per step, so
  // two visits in a row share at most three of the six)
  function editSets(s, forward, v) {
    const vv = forward.map((x) => -x), order = rings.map((r, k) => [Math.abs(dot(r.n, vv)), k]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
    s.dim = [...order, ...order].slice(3 * v, 3 * v + 6); s.gain2 = order.filter((k) => !s.dim.includes(k));
  }
  // A touch while lit (MORPHS): the live signature moves to variant v over MORPH_MS, from wherever it is (never back, never a cut).
  function morph(s, v, forward) {
    const w = smooth(0, MORPH_MS, s.mT);   // a second touch mid-blend starts from the blend, not from its target
    if (s.name === 'compose') {   // the module in hand fades as the next builds in its own place, in the other bank of 18 (one crossfade at a time)
      if (s.prev) return;
      s.prev = s.edges; s.bank ^= 1; s.edges = cellOf(s.lon, v % 3); s.mT = 0; s.variant = v; ver++; return;
    }
    if (R1[s.name]) {   // row 1: Route re-routes (the route in hand fades, frozen where it is, as the next draws from the anchor: one at a time);
      if (s.prev) return;   // Section's plane moves to the next cut, Cue's tone and level crossfade to the next cue (from wherever a blend is)
      const g = geo(s.name, v % 3, s.lon);
      if (s.name === 'route') { s.prev = s.g; s.pT = s.hc; s.pB = s.bk; s.rT = 0; }
      else if (s.name === 'section') { s.m0 = s.yEnd == null ? s.g.y : mix(s.m0, s.yEnd, s.yw); s.yEnd = g.y; }
      else { s.m0 = s.m0 ? s.m0.map((q, i) => mix(q, s.cue[i], w)) : s.cue; s.cue = cueOf(v); }
      s.gPrev = s.g; s.g = g; s.node = g.node; s.mT = 0; s.variant = v; ver++; return;
    }
    if (s.name === 'edit') { const L = editLight(s, 1); s.m0 = Float32Array.from(L, (l, k) => (s.m0 ? mix(s.m0[k], l, w) : l)); }
    else if (s.name === 'frame') s.m0 = s.m0 ? s.m0.map((h, i) => mix(h, s.half[i], w)) : s.half;
    else s.m0 = s.m0 ? mix(s.m0, s.rEnd, w) : s.rEnd;
    s.mT = 0; s.variant = v; ver++;
    if (s.name === 'aperture') s.rEnd = R2.aperture.radius[v % 3];
    else if (s.name === 'frame') s.half = R2.frame.half[v % 3];
    else editSets(s, forward, v % 3);
  }
  const editL = new Float32Array(10);
  function editLight(s, e) {   // Edit's per-ring light at entrance e, before a morph's blend
    editL.fill(0);
    for (const k of s.dim) editL[k] = -R2.edit.dim[M] * e;
    for (const k of s.gain2) editL[k] = R2.edit.gain * e;
    return editL;
  }
  // name: a data-verb. lon: the word's fixed longitude (MOBILE-SPEC section 4.1: from its index, on every layout). thread: { p0, p1 }
  // (home space) or null; every signature replaces p1 with its own start.
  // variant: the per-visit counter (5.3).
  function enter(name, { lon = 0, forward = [0, 0, -1], thread = null, variant = 0 } = {}) {
    name = alias(name);
    ver++;
    for (const o of slots.values()) {               // hand-off: every other signature reverses at 1.6x (a faster exit already under way keeps its rate)
      if (o.name === name) continue;
      o.rate = Math.min(o.rate, -HANDOFF.rate);
      if (o.wait && o.tau === 0) o.thDying = true;  // one still in its thread: the light fades in place
    }
    const had = slots.get(name);
    if (had) {                                      // the same word, still lit: it continues forward from where it is
      had.rate = 1; had.thDying = false;
      if (MORPHS.has(name) && variant !== had.variant) morph(had, variant, forward);
      return had;
    }
    const v = variant % 3, a = front(lon + (name === 'resolve' ? R2.resolve.side[v] : 0));   // the anchor: the front point of the word's meridian (Resolve's 22 deg aside on v1 / v2)
    const s = { name, kind: name, lon, theta: lon / 1.15, a, tau: 0, rate: 1, settle: 0, T: 600, wait: true, born: clock, gain: 1, pullK: 0, variant,
      thMs: 0, thT: 0, thAmp: 0, thDying: false, since: 0, p0: null, p1: null, w: 0, mT: XFADE_MS, m0: 0, bank: 0 };
    let p1 = thread ? thread.p1 : null;
    if (R1[name]) { s.g = geo(name, v, lon); s.T = s.g.T || R1[name].enterMs; p1 = s.g.p1; s.node = s.g.node; s.cue = cueOf(v); s.hc = 0; }   // row 1: its own start, node and clock
    else if (name === 'resolve') { s.T = R2.resolve.enterMs[M]; p1 = a; }
    else if (name === 'aperture') { s.T = R2.aperture.enterMs; s.rEnd = R2.aperture.radius[v]; }
    else if (name === 'compose') { const C = R2.compose; s.edges = cellOf(lon, v); s.okAt = C.stepMs * s.edges[s.edges.length - 1].g + C.riseMs; s.T = s.okAt + C.okMs; const e0 = s.edges[0]; p1 = onRing(e0.k, e0.a0 + e0.len / 2); }
    else if (name === 'toolpath') {
      const tp = pathOf(lon, v), Q = R2.toolpath; s.legs = tp.legs; s.vis = tp.vis; p1 = tp.start;
      s.T = Q.plungeMs + s.legs.reduce((t, L) => t + L.len / Q.feed[M], 0) + Q.dwellMs * (s.legs.length - 1);
    } else if (name === 'frame') {                  // the thread ends on the front at the bottom matte's height (or, for a tall frame, at the side matte)
      const [hy, hx] = s.half = R2.frame.half[v], c = Math.sqrt(1 - hy * hy); s.T = R2.frame.enterMs;
      p1 = hy < 1 ? [c * a[0], -hy, c * a[2]] : [hx, -0.2, Math.sqrt(0.96 - hx * hx)];
    }
    else if (name === 'edit') { s.T = R2.edit.enterMs; editSets(s, forward, v); }   // chosen once, so the set never swaps mid-hover
    else if (DBG && (name === 'key' || name === 'spill')) s.T = 900;
    if (thread) {
      let p0 = norm(thread.p0), q1 = norm(p1), c = Math.hypot(q1[0], q1[2]);
      if (q1[1] > 0.15 && c > 1e-3) q1 = [q1[0] * 0.989 / c, 0.15, q1[2] * 0.989 / c];   // a start above the thread's +10 deg mask: it ends there, on the start's meridian
      const w = Math.acos(clamp(dot(p0, q1), -1, 1));
      Object.assign(s, { p0, p1: q1, w, thMs: clamp(w / THREAD.radPerS * 1000, THREAD.minMs, THREAD.maxMs) });
    }
    // overflow: a third signature makes the oldest one on its way out run at 3x; the newest waits for it to clear (step)
    if ([...slots.values()].filter((o) => o.tau > 0 || o.thAmp > 0).length >= HANDOFF.maxActive) {
      let oldest = null; for (const o of slots.values()) if (o.rate < 0 && (!oldest || o.born < oldest.born)) oldest = o;
      if (oldest) oldest.rate = Math.min(oldest.rate, -HANDOFF.overflowRate);
    }
    slots.set(name, s);
    return s;
  }
  function exit(name, rate = 1) {
    name = alias(name);
    ver++;
    const s = slots.get(name); if (!s) return;
    if (s.wait && s.tau === 0) s.thDying = true;    // left before its clock started: the thread fades in place (never a cut)
    s.rate = Math.min(s.rate, -rate);               // a faster exit already under way is never slowed
  }
  function setGain(name, g) { const s = slots.get(alias(name)); if (s && s.gain !== g) { s.gain = g; ver++; } }
  function step(dtMs) {
    clock += dtMs; ver++; toneDt = dtMs;
    const calm = mobile && (DBG && api.forceGov != null ? api.forceGov : gov()) >= 1;   // test builds: forceGov stands in for the governor's step
    motion = clamp(motion + (calm ? -dtMs : dtMs) / FREEZE_MS); roll += dtMs * motion;
    for (const s of [...slots.values()]) {
      if (s.thMs) {                                  // the thread: ramps in, travels, then fades in place (or fades early if it is left)
        s.thT += dtMs;
        if (s.thDying) s.thAmp = Math.max(0, s.thAmp - dtMs / THREAD.fadeMs);
        else if (s.thT < s.thMs) s.thAmp = Math.min(1, s.thT / THREAD.rampMs);
        else s.thAmp = Math.max(0, Math.min(s.thAmp, 1 - (s.thT - s.thMs) / THREAD.fadeMs));
      }
      if (s.mT < XFADE_MS) s.mT = Math.min(XFADE_MS, s.mT + dtMs);
      else s.prev = null;
      if (s.wait) {
        if (s.rate <= 0) { if (s.thAmp <= 0) slots.delete(s.name); continue; }
        if (s.thT < s.thMs) continue;                // the signature's clock starts when its thread arrives ...
        s.since = s.thT - s.thMs;
        if (handoffWait(s)) continue;                // ... or once the old one is <= 0.6 of its entrance (capped at 120 ms)
        if (rendering(s) >= HANDOFF.maxActive) continue;   // overflow: the oldest exiting one clears first (at 3x)
        s.wait = false; s.startedAt = clock;
      }
      if (s.rate < 0 && s.gain !== 1) s.gain += (1 - s.gain) * Math.min(1, dtMs / PULL_RELAX_MS);   // a released pull relaxes on its own clock, never with the exit's hold step
      s.tau = clamp(s.tau + dtMs * s.rate, 0, s.T);
      if (s.rT != null && s.rate > 0) s.rT += dtMs;  // Route re-routed: the next route's own hop clock (frozen in an exit)
      if (s.rate > 0) s.pullK = smooth(0.85, 1, s.tau / s.T);   // the pull's share comes in with the entrance's end; an exit freezes it (no step up as it begins)
      if (s.rate > 0 && s.tau >= s.T) s.settle = Math.min(1, s.settle + dtMs / SETTLE[s.kind]);
      if (s.rate < 0 && s.tau <= 0 && s.thAmp <= 0) slots.delete(s.name);
    }
    toneTail = slots.size ? 1.4 * TONE_K[3] : Math.max(0, toneTail - dtMs);   // Canvas2D draws the twins on until every sprite's g is home
  }

  // Per-frame values for both renderers (memoised: the verbs' own clock drives them; the argument is ignored).
  const P = {
    resolve: { on: 0, front: 0, band: 0, crest: 0, a: [0, 0, 1] },
    aperture: { on: 0, radius: 1.05, light: 0, att: 0, sigma: 0.05 },
    compose: { on: 0, edges: new Float32Array(144), bleed: 0, n: 0, byRing: new Int8Array(360), cnt: new Int8Array(10) },   // byRing / cnt: Canvas2D, each ring's edges
    toolpath: { on: 0, legs: new Float32Array(20), s: 0, head: 0, tau: 0, plunge: R2.toolpath.plungeMs, dwell: R2.toolpath.dwellMs, feed: R2.toolpath.feed[M], n: 0, cut: 0, hot: 0, hotMs: 1, coolMs: 1, off: 0 },
    spark: new Float32Array(4),                                                    // Toolpath's spark: the head's point (home xyz) and its light (0 = none)
    frame: { on: 0, half: 1.15, halfX: 1.15, dim: 0, line: 0 },
    key: { yaw: 0, warm: 0 }, ember: { reach: 1, light: 1, warm: 0 },
    edit: { on: 0, light: new Float32Array(10), size: new Float32Array(10).fill(1) },
    thread: new Float32Array(8), threadTail: new Float32Array(16), threadOn: 0,   // two heads (xyz, amp) and their tails (xyz, weight)
    nodeAmp: new Float32Array(64), nodeMax: 0, ringMask: 0,                        // per node light (+4: the dawn tone); each signature lights its own; ringMask: Canvas2D (below)
    seal: { on: 0, u: new Float32Array(8) }, section: { on: 0, u: new Float32Array(4) }, watch: { on: 0, u: new Float32Array(4), c: 1, s: 0 }, cue: { on: 0, u: new Float32Array(4) },
    probe: { on: 0, u: new Float32Array(16), B: 0 }, route: { on: 0, n: 0, seg: new Float32Array(128), glow: R1.route.glow[M] }, relays: { on: 0, u: new Float32Array(32) },   // row 1: the uniforms as RENDER_VS reads them (particles.js); route: per hairline (a xyz, light, b xyz, width CSS px), webgl.js's line pass
  };
  const cueOf = (v) => ['mix', 'white', 'level', 'side'].map((k) => R1.cue[k][v % 3]);
  const nodes = (s, a, mw) => { if (s.gPrev && mw < 1) node(s.gPrev.node, a * (1 - mw)); node(s.g.node, a * mw); };   // a morph: the old variant's node fades as the next lights
  const node = (n, a, dawn = 0) => {   // a node over the centre light (view-plane radius < 0.32 R at rest) never lights (10.5)
    const c = P.nodeAmp[n]; if (shape && Math.hypot(shape.nodes[n * 3], shape.nodes[n * 3 + 1]) < 0.32) return;
    if (a > (c >= 4 ? c - 4 : c)) P.nodeAmp[n] = dawn ? a + 4 : a; if (a > P.nodeMax) P.nodeMax = a;
  };
  const live = [];
  function params() {
    if (pver === ver) return P;
    pver = ver;
    const clockS = clock / 1000;
    P.resolve.on = 0; P.aperture.on = 0; P.compose.on = 0; P.toolpath.on = 0; P.spark[3] = 0; P.frame.on = 0; P.edit.on = 0;
    P.key.yaw = 0; P.key.warm = 0; P.ember.reach = 1; P.ember.light = 1; P.ember.warm = 0;
    P.nodeAmp.fill(0); P.nodeMax = 0; P.seal.on = 0; P.section.on = 0; P.watch.on = 0; P.cue.on = 0; P.probe.on = 0; P.route.on = 0; P.route.n = 0; P.relays.on = 0;
    threads();
    for (const s of slots.values()) {
      const x = s.tau / s.T, hold = smooth(0.85, 1, x), hm = hold * smooth(0, 1, motion), e = EASE(x), G = 1 + (s.gain - 1) * s.pullK;   // G: a held finger's pull, once the entrance is in; hm: a hold motion's share (frozen under the governor)
      const mw = smooth(0, MORPH_MS, s.mT);   // a touch while lit: the blend to its next variant
      if (s.name === 'seal') {                // two arcs close up both sides of the ring from its lowest point; their heads meet at the top (the latch)
        const S = R1.seal, f = ramp(s.tau / S.rampMs) * G, g = s.g;
        P.seal.on = 1; P.seal.u.set([g.k, g.b, Math.PI * LATCH(Math.min(1, s.tau / S.closeMs)), f * mix(S.draw[M], S.hold[M], s.settle), S.head * f * mix(1, S.headHold, s.settle) * (1 + 0.1 * hm * osc(clockS, 0.4, 1.3)), S.tube[M]]);
        node(g.node, S.node * ramp((s.tau - 300) / 400) * G);
      } else if (s.name === 'section') {             // a horizontal plane rises from the floor (damped, overshoot <= .02 R) and lights where it cuts the strands; a touch while lit moves it to the next cut on the same curve
        const S = R1.section, z = S.zeta, w = S.omegaPerMs, q = Math.sqrt(1 - z * z), st = (t) => 1 - Math.exp(-z * w * t) * (Math.cos(w * q * t) + z / q * Math.sin(w * q * t));
        const Y = s.yEnd == null ? s.g.y : mix(s.m0, s.yEnd, s.yw = st(s.mT) / st(XFADE_MS));
        P.section.on = 1; P.section.u.set([-1 + (Y + 1) * st(s.tau) / st(s.T), S.light[M] * ramp(s.tau / S.rampMs) * G, S.sigma[M], S.tick * hold * G]);
        nodes(s, 0.6 * ramp((s.tau - 500) / 400) * G, mw);
      } else if (s.name === 'watch') {               // the beam opens (120 ms), pans to the node (120-680, in-out), narrows onto it (680-950); it hunts +-1.5 deg at 0.3 Hz
        const W = R1.watch, t = s.tau, g = s.g, D = Math.PI / 180, half = (t < 680 ? W.wide[M] * smooth(0, 120, t) : mix(W.wide[M], W.narrow[M], smooth(680, 950, t))) * D / 2;
        P.watch.on = 1; P.watch.u.set([mix(g.s0, g.f, smooth(120, 680, t)) + 1.5 * D * hm * Math.sin(TAU * 0.3 * clockS), half, W.light[M] * ramp(t / W.rampMs) * G, W.dim[M] * ramp(t / W.rampMs)]);
        P.watch.c = Math.cos(P.watch.u[0]); P.watch.s = Math.sin(P.watch.u[0]);   // Canvas2D: the beam's direction
        node(g.node, W.node * ramp((t - 550) / 400) * G);
      } else if (s.name === 'probe') {               // knocks at 0 / 130 / 260 (each grows 0 -> knockR in 90 ms, then fades); the break runs out at 360-560
        const Q = R1.probe, t = s.tau, g = s.g, o = ramp((t - Q.openAtMs) / Q.openMs), u = P.probe.u, q = nodeAt(g.node);
        u.set([q[0], q[1], q[2], Q.reach[M] * SOFT(clamp((t - Q.openAtMs) / Q.openMs))]);
        for (let i = 0; i < 3; i++) { const d = t - Q.atMs[i]; u[4 + i] = Q.knockR[M] * smooth(0, Q.knockMs, d); u[8 + i] = d > 0 ? Q.amp[M][i] * Math.min(1, d / 30) * (1 - smooth(Q.knockMs, Q.knockMs + Q.fadeMs, d)) * G : 0; }
        u[7] = Q.sigma[M]; u[11] = Q.crack[M] * o * (1 + 0.1 * hm * osc(clockS, 2.1, 0.4)) * G; u[12] = mix(1, Q.floor[M], o); u[13] = Q.core[M];
        const r = Math.hypot(q[0], q[1]) || 1, k = (Math.max(0.64, r - Q.inset[M]) - r) * SOFT(clamp((t - Q.openAtMs) / Q.openMs)) / r; u[14] = q[0] * k; u[15] = q[1] * k;   // the break runs in toward the face
        P.probe.on = 1; node(g.node, Q.node * ramp((t - 200) / 360) * G);
        P.probe.B = Math.max(u[8] + u[9] + u[10] > 0 ? Math.max(u[4], u[5], u[6]) + 4 * u[7] : 0, u[11] > 0 ? Math.hypot(u[14], u[15]) + u[3] : 0, u[12] < 1 ? u[13] + 0.03 : 0);   // Canvas2D: the view radius about the node beyond which nothing of Probe's lands
      } else if (s.name === 'route') {               // hops draw and pause; the fork draws with the last; end nodes flash, then rest; the bead runs it in the hold
        const Q = R1.route; P.route.glow = Q.glow[M]; const g = s.g, seg = P.route.seg, wd = Q.width[M], hc = s.hc = s.rT == null ? s.tau : Math.min(s.rT, s.tau * g.T / s.T);   // re-routed: the next route's hop clock
        const line = (A, B, l, w) => { if (P.route.n < 16) seg.set([A[0], A[1], A[2], l, B[0], B[1], B[2], w], 8 * P.route.n++); };
        const draw = (g, t, k, b) => {   // a route at hop clock t, its light x k, its bead x b
          const H = g.path.length - 1, L = Q.light[M] * G * k;
          node(g.path[0], Q.rest[M] * ramp(t / 200) * G * k);
          for (let i = 0; i < H; i++) {
            const t0 = t - i * (Q.hopMs + Q.pauseMs), p = clamp(t0 / Q.hopMs), a = p * mix(Q.flash[M], Q.rest[M], smooth(Q.hopMs, Q.hopMs + 300, t0)) * G * k, A = nodeAt(g.path[i]);
            if (p <= 0) break;
            line(A, lerp3(A, nodeAt(g.path[i + 1]), p), L, wd); node(g.path[i + 1], a);
            if (i === H - 1 && g.fork >= 0) { line(A, lerp3(A, nodeAt(g.fork), p), L, wd); node(g.fork, a); }
          }
          if (b > 0.001) {   // the bead: root -> leaf, the branches alternating
            const n = Math.floor(clock / Q.beadMs), w = n % 2 && g.fork >= 0 ? [...g.path.slice(0, -1), g.fork] : g.path, ls = w.slice(1).map((m, i) => d3(nodeAt(w[i]), nodeAt(m)));
            let at = ((clock % Q.beadMs) / Q.beadMs) * ls.reduce((x, y) => x + y, 0), i = 0;
            while (i < ls.length - 1 && at > ls[i]) at -= ls[i++];
            const A = nodeAt(w[i]), B = nodeAt(w[i + 1]);
            line(lerp3(A, B, Math.max(0, (at - 0.04) / ls[i])), lerp3(A, B, Math.min(1, (at + 0.04) / ls[i])), Q.bead * L * b, 2 * wd);
          }
        };
        if (s.prev) draw(s.prev, s.pT, 1 - ramp(s.mT / XFADE_MS), s.pB);   // the route in hand fades where it is
        draw(g, hc, 1, s.bk = Math.min(hm, smooth(g.T - 200, g.T, hc)));
        P.route.on = 1;
      } else if (s.name === 'relays') {              // switched on in order (stepMs apart, riseMs linear); the scan ticks them in the hold (30 ms up, 120 down)
        const Q = R1.relays, t = s.tau, g = s.g;
        g.order.forEach((n, i) => {
          const a = clamp((t - i * Q.stepMs) / Q.riseMs), d = (((clock - i * Q.stepMs) % Q.cycleMs) + Q.cycleMs) % Q.cycleMs, k = hm * clamp(d / 30) * (1 - clamp((d - 30) / Q.tickMs));
          const [r, th, dir] = g.seg[i], h = Q.len[M] * (1 + Q.reach[M] * k) / 2;
          P.relays.u.set([r, th + dir * h, h, (Q.light[M] * a + Q.tick[M] * k) * G], i * 4); node(n, (Q.node[M] * a + Q.tick[M] * k) * G * (0.35 + 0.65 * smooth(-0.6, 0.3, nodeAt(n)[2])));   // a back node reads dimmer, as its strand does
        });
        P.relays.on = 1;
      } else if (s.name === 'cue') {                 // fixtures (0-300), the dimmer's dip (150-330), the crossfade and the level past full (330-1050), settle (1050-1200)
        const C = R1.cue, t = s.tau, w = SOFT(clamp((t - 330) / 720)), q = s.m0 ? s.m0.map((a, i) => mix(a, s.cue[i], mw)) : s.cue, pk = C.peak * q[2];   // a touch while lit: the next cue's tone and level crossfade in
        P.cue.on = 1; P.cue.u.set([q[0] * w, t < 330 ? mix(1, C.dip, smooth(150, 330, t)) : t < 1050 ? mix(C.dip, pk, w) : mix(pk, q[2], smooth(1050, 1200, t)), q[1], q[3] * w]);
        const fx = C.node * ramp(t / 400) * G;   // a touch while lit: the cue in hand's fixtures fade as the next cue's come up
        if (s.gPrev && mw < 1) for (const n of s.gPrev.nodes) node(n, fx * (1 - mw), 1);
        for (const n of s.g.nodes) node(n, fx * mw, 1);
      } else if (s.name === 'resolve') {             // the crests behind the front come in over its first fifth (never a switch)
        Object.assign(P.resolve, { on: 1, front: (Math.PI + 0.6) * s.tau / R2.resolve.enterMs[M], band: PHI * (roll / 1000), a: s.a, crest: R2.resolve.crest[M] * smooth(0, R2.resolve.crestRamp, x) * G });
      } else if (s.name === 'aperture') {            // the ring brightens as it closes (a ramp over the whole entrance); it holds at 60 % (desktop)
        const A = R2.aperture, rEnd = mix(s.m0, s.rEnd, mw), r = (1.05 - (1.05 - rEnd) * e) * (1 + 0.03 * hm * osc(clockS, 1.1, 0.7)), f = ramp(x);
        Object.assign(P.aperture, { on: 1, radius: r, light: A.light[M] * f * mix(1, A.hold[M], s.settle) * G, att: 0.06 * f, sigma: A.sigma[M] });
      } else if (s.name === 'compose') {             // the parts come in, step by step, to 64 %; then the whole module to full; it holds (85 % desktop)
        const E = P.compose.edges, C = R2.compose, ok = (1 - C.build) * ramp((s.tau - s.okAt) / C.okMs), down = mix(1, C.hold[M], s.settle); E.fill(-1);
        const xw = s.prev ? ramp(s.mT / XFADE_MS) : 1;   // a touch while lit: the next module crossfades in (each module keeps its bank: no edge changes slot)
        const put = (edges, at, w) => edges.forEach((ed, i) => {
          const a = (C.build * ramp((s.tau - C.stepMs * ed.g) / C.riseMs) + ok) * w;
          E.set([ed.k, ed.a0, ed.len, C.light[M] * a * down * G * (1 + 0.04 * hm * osc(clockS, 0.9 * ed.g, 0.37 * ed.g))], (at + i) * 4);
        });
        put(s.edges, 18 * s.bank, xw); if (s.prev) put(s.prev, 18 - 18 * s.bank, 1 - xw);
        Object.assign(P.compose, { on: 1, bleed: C.bleed[M] * ramp(s.tau / C.riseMs), n: s.bank || s.prev ? 36 : s.edges.length });
      } else if (s.name === 'toolpath') {            // the head heats over its first 680 ms (a ramp), then parks (park, breathing +-10 %); the spark rides it
        const Q = R2.toolpath, F = Q.feed[M]; let tt = s.tau - Q.plungeMs, head = 0, lg = s.legs[0], u = 0; const L = P.toolpath.legs; L.fill(0);
        s.legs.forEach((g, i) => L.set([g.k, g.th0, g.dir, g.len], i * 4));
        for (const g of s.legs) {                    // head position along the path (rad), un-eased: constant feed; lg, u: its leg, and how far along it
          lg = g; u = 0;
          if (tt <= 0) break;
          const run = g.len / F;
          if (tt < run) { u = tt * F; head += u; tt = 0; break; }
          u = g.len; head += g.len; tt -= run + Q.dwellMs;
        }
        const f = ramp(s.tau / Q.rampMs) * mix(1, Q.park, s.settle) * G * (1 + 0.1 * hm * osc(clockS, 1.7, 0.9)), q = onRing(lg.k, lg.th0 + lg.dir * u);
        const vi = clamp(head / VIS_STEP, 0, s.vis.length - 1), i0 = Math.floor(vi), vis = mix(s.vis[i0], s.vis[Math.min(i0 + 1, s.vis.length - 1)], vi - i0);
        P.spark.set([q[0], q[1], q[2], f * Q.spark[M] * vis]);   // it fades on the far side (the sprite has no depth) and, a sprite's reach out, on the centre light, smoothly (sparkVis)
        Object.assign(P.toolpath, { on: 1, feed: F, s: head, head: f * Q.head[M], tau: s.tau, n: s.legs.length, cut: Q.cut[M], hot: Q.hot[M], hotMs: Q.hotMs, coolMs: Q.coolMs, off: Q.coolMs * s.settle });
      } else if (s.name === 'frame') {               // soft mattes close on the frame (top and bottom, the sides, or all four); they darken as they close
        const F = R2.frame, f = SOFT(x), h = mw < 1 ? s.m0.map((q, i) => mix(q, s.half[i], mw)) : s.half;
        Object.assign(P.frame, { on: 1, half: mix(F.from, h[0], f), halfX: mix(F.from, h[1], f), dim: F.dim * f, line: F.line * f * G });
      } else if (s.name === 'edit') {                // six rings fall back, the four face-on ones gain a little (a symmetric ease)
        P.edit.on = 1; const f = x * x * (3 - 2 * x), Lt = editLight(s, f);
        for (let k = 0; k < 10; k++) { const l = mw < 1 ? mix(s.m0[k] * f, Lt[k], mw) : Lt[k]; P.edit.light[k] = l > 0 ? l * G : l; P.edit.size[k] = 1 + (0.08 / R2.edit.dim[M]) * Math.min(0, l); }
      } else if (DBG && s.name === 'key') {
        const Y = (40 * Math.PI / 180) * Math.sign(s.theta || 1) * Math.max(0.5, Math.abs(s.theta));
        P.key.yaw = Y * e + (6 * Math.PI / 180) * hm * Math.sin(TAU * 0.12 * clockS);
        P.key.warm = 0.10 * e; P.ember.reach = 1 + 0.3 * e; P.ember.light = 1 / (P.ember.reach * P.ember.reach);
      } else if (DBG && s.name === 'spill') {
        P.ember.warm = e; P.ember.reach = 1 + 0.5 * e; P.ember.light = 1 / (P.ember.reach * P.ember.reach);
      }
    }
    // Canvas2D: the rings whose grains need their angle along the ring (Compose's edges, Toolpath's legs, Relays' leads)
    let m = 0; const bit = (k) => { if (k >= 0) m |= 1 << k; };
    if (P.compose.on) { const C = P.compose; C.cnt.fill(0); for (let i = 0; i < C.n; i++) { const k = C.edges[i * 4]; if (k >= 0) { bit(k); C.byRing[k * 36 + C.cnt[k]++] = i; } } }
    if (P.toolpath.on) for (let i = 0; i < P.toolpath.n; i++) bit(P.toolpath.legs[i * 4]);
    if (P.relays.on) for (let i = 0; i < 32; i += 4) bit(P.relays.u[i]);
    P.ringMask = m;
    return P;
  }
  // The two newest live threads: the head on the arc P0 -> P1 at its constant speed, the tail samples behind it (they run on into P1
  // as the head fades there); a sample not yet on the arc weighs nothing.
  function threads() {
    const T = P.thread, L = P.threadTail; T.fill(0); L.fill(0);
    live.length = 0; for (const s of slots.values()) if (s.thAmp > 0) live.push(s);
    live.sort((a, b) => b.born - a.born);
    P.threadOn = Math.min(2, live.length);
    for (let i = 0; i < P.threadOn; i++) {
      const s = live[i], u = s.thT / s.thMs, h = slerp(s.p0, s.p1, s.w, Math.min(1, u));
      T.set([h[0], h[1], h[2], s.thAmp * THREAD.gain], i * 4);
      for (let k = 0; k < 2; k++) {
        const uk = s.w > 1e-4 ? u - THREAD.tail[k] / s.w : 1, q = slerp(s.p0, s.p1, s.w, clamp(uk));
        L.set([q[0], q[1], q[2], THREAD.tailW[k] * smooth(0, 0.08, uk)], (i * 2 + k) * 4);
      }
    }
  }
  // The key light's swing about the world vertical (test builds: ?media=key): positive yaw moves it toward the right of the screen.
  function applyKey(cam) {
    if (!DBG) return;
    const a = P.key.yaw; if (!a) return;
    const d = cam.lightDir, c = Math.cos(a), s = Math.sin(a);
    const x = d[0] * c - d[2] * s, z = d[0] * s + d[2] * c; cam.lightDir = [x, d[1], z];
    const V = cam.view, lx = V[0] * x + V[4] * d[1] + V[8] * z, ly = V[1] * x + V[5] * d[1] + V[9] * z, lz = V[2] * x + V[6] * d[1] + V[10] * z, l = Math.hypot(lx, ly, lz) || 1;
    cam.lightView = [lx / l, ly / l, lz / l];
  }
  // The Canvas2D twin of the RENDER_VS terms, per sprite (home h, random r, view-space offset from the ember dx, dy, the scalar
  // flicker it would have, its own ring index, the view matrix V). Returns [light multiplier, flicker, tone, g, the added light's share of the
  // light (RENDER_VS's sw: FORM.sig's glass)] with tone 0 = keep, 3 = the
  // cool glint (row 1's glint and warm-white light too), 4 = warm, reached through cpuTone by g (TL above). What is not a grain's own light has its own twin: Route's hairlines
  // (cpuLines) and Cue's warm cast (cpuTint), both drawn by canvas2d.js.
  const tw = [1, 1, 0, 0, 0];
  const pi = (x) => x - TAU * Math.floor((x + Math.PI) / TAU);   // GLSL's mod(x + pi, 2 pi) - pi (a floor, not two float %: ~12x cheaper per grain)
  // Canvas2D's angles: an atan2 to 1.2e-5 rad and an acos to 2e-8 (polynomials; ~4x and ~1.7x cheaper than Math's, invisible at the
  // twins' finest edge, 0.02 rad)
  const atan2 = (y, x) => {
    const ax = Math.abs(x), ay = Math.abs(y), a = Math.min(ax, ay) / (Math.max(ax, ay) || 1), s = a * a;
    let t = ((((0.0208351 * s - 0.085133) * s + 0.180141) * s - 0.3302995) * s + 0.999866) * a;
    if (ay > ax) t = Math.PI / 2 - t; if (x < 0) t = Math.PI - t; return y < 0 ? -t : t;
  };
  const acos = (x) => {
    const ax = Math.min(1, Math.abs(x)), t = Math.sqrt(1 - ax) * (1.570796305 + ax * (-0.2145988016 + ax * (0.0889789874 + ax * (-0.0501743046 + ax * (0.030891881 + ax * (-0.0170881256 + ax * (0.0066700901 + ax * -0.0012624911)))))));
    return x < 0 ? Math.PI - t : t;
  };
  const g3 = (h, A, o) => Math.exp(-100 * ((h[0] - A[o]) ** 2 + (h[1] - A[o + 1]) ** 2 + (h[2] - A[o + 2]) ** 2));   // the thread's sigma 0.10 R about A[o..o+2]
  function cpuLight(h, r, dx, dy, flick, time, ring = -1, V = null, i = 0) {
    let add = 0, mul = 1, w3 = 0, w4 = 0, k = -1, th = 0;   // w3, w4: the glint's and the warm tone's weights (cpuTone)
    const rs = Math.sqrt(dx * dx + dy * dy), em = smooth(0.24 + SPRITE_REACH, 0.32 + SPRITE_REACH, rs);   // the ember mask, out by a sprite's reach: no signature light on the centre light
    let s1 = 0;   // row 1's light: the rim tone once it shows (as Compose's); every term below skips its exp where it is < 1e-6
    if (P.compose.on || P.toolpath.on || P.edit.on || P.relays.on) {
      k = ring;   // the grain's own ring (shape.ring, exact): a nearest-ring guess was wrong for 6.5 % and popped as the flow crossed rings
      if (k < 0) { let bd = 1e9; for (let q = 0; q < 10; q++) { const d = Math.abs(h[0] * ringN[q * 3] + h[1] * ringN[q * 3 + 1] + h[2] * ringN[q * 3 + 2]); if (d < bd) { bd = d; k = q; } } }
      if (P.ringMask >> k & 1) th = atan2(h[0] * ringE2[k * 3] + h[1] * ringE2[k * 3 + 1] + h[2] * ringE2[k * 3 + 2], h[0] * ringE1[k * 3] + h[1] * ringE1[k * 3 + 1] + h[2] * ringE1[k * 3 + 2]);
    }
    if (P.resolve.on) {
      const a = P.resolve.a, l = Math.sqrt(h[0] * h[0] + h[1] * h[1] + h[2] * h[2]) || 1, gc = acos((h[0] * a[0] + h[1] * a[1] + h[2] * a[2]) / l);
      const c = smooth(0, 0.6, P.resolve.front - gc) * em;
      if (c > 0) {   // beyond the front nothing changes (the flicker stays the renderer's own)
        const x = 2.4 * gc - P.resolve.band, m = x - TAU * Math.floor(x / TAU);
        if (r < 0.22 || (m > Math.PI / 6 && m < 5 * Math.PI / 6)) {   // the rest carry only the crest, where the band passes .5 (sin > .5 on (pi/6, 5 pi/6))
          const band = Math.sin(x);
          if (r < 0.08) flick = 0.6 + 0.4 * ((1 - c) * Math.sin(0.8 * time + 97 * r) * Math.sin(1.73 * time + 31 * r) + c * band);
          else if (r < 0.22) mul *= 1 + 0.4 * c * band;
          add += P.resolve.crest * c * smooth(0.5, 1, band);
        }
      }
    }
    if (P.aperture.on) {
      const A = P.aperture;
      const e = (rs - A.radius) / A.sigma; if (e * e < 14) add += A.light * Math.exp(-e * e) * (1 - 0.5 * smooth(0.7, 1, rs));
      mul *= 1 - A.att * smooth(A.radius, A.radius + 0.08, rs);
    }
    if (P.compose.on) {
      const C = P.compose, E = C.edges; let co = 0;
      for (let j = 0, nk = k >= 0 ? C.cnt[k] : 0; j < nk; j++) {   // the grain's own ring's edges
        const i = C.byRing[k * 36 + j];
        const len = E[i * 4 + 2], u = pi(th - E[i * 4 + 1]); if (u < -0.35 || u > len + 0.35) continue;   // beyond the bleed's reach: nothing
        const inside = smooth(-0.025, 0, u) * (1 - smooth(len, len + 0.025, u)), o = Math.max(-u, u - len), bl = o > 0 ? 1 - smooth(0, 0.35, o) : 0;
        co += E[i * 4 + 3] * (inside + P.compose.bleed * bl * bl * (1 - inside));
      }
      add += Math.min(co, 1); w3 = co * em / 0.08;   // a tone, like the light, never on the centre light (RENDER_VS's tint x em)
    }
    let hot = 0;   // Toolpath's light, above the cap: the head's strand and the cut (hot just behind the head)
    if (P.toolpath.on) {
      const T = P.toolpath, L = T.legs; let U = 0, tAt = T.plunge;
      for (let i = 0; i < T.n; i++) {
        if (L[i * 4] === k) {
          const len = L[i * 4 + 3], u = pi(L[i * 4 + 2] * (th - L[i * 4 + 1]));
          if (u > -0.15 && u < len + 0.15) {
            const uu = U + u, head = T.head * Math.exp(-(((uu - T.s) / 0.035) ** 2));
            const m = T.tau > T.plunge ? smooth(-0.02, 0, u) * (1 - smooth(len, len + 0.02, u)) * (1 - smooth(T.s - 0.012, T.s + 0.012, uu)) : 0;
            const age = T.tau + T.off - (tAt + clamp(u, 0, len) / T.feed), h = Math.exp(-Math.max(age, 0) / T.hotMs), cw = m * T.cut * (1 - 0.5 * smooth(0, T.coolMs, age));
            hot += head + m * (T.cut + T.hot * h); w3 = Math.max(w3, em * (head + cw * h) / 0.15); w4 = Math.max(w4, em * cw * (1 - h) / 0.06);   // white-hot (the glint tone), then dawn
          }
        }
        tAt += L[i * 4 + 3] / T.feed + T.dwell; U += L[i * 4 + 3];
      }
    }
    if (P.frame.on) {   // Frame: grains beyond the frame fall to 62 % (a soft 0.04 R edge); the matte's edge carries a faint line
      const F = P.frame, o = Math.max(Math.abs(dy) - F.half, Math.abs(dx) - F.halfX);
      mul *= 1 - F.dim * smooth(-0.04, 0.04, o); if (o * o < 0.0126) add += F.line * Math.exp(-o * o / 0.0009);
    }
    if (P.edit.on && k >= 0) mul *= 1 + P.edit.light[k] * em;
    if (P.seal.on) {   // Seal: its ring's tube (its own grains and the strands crossing it), the two arcs from the ring's lowest point, their heads
      const u = P.seal.u, q = Math.round(u[0]) * 3, dn = (h[0] * ringN[q] + h[1] * ringN[q + 1] + h[2] * ringN[q + 2]) / u[5];
      if (dn * dn < 12) {
        const v = pi(atan2(h[0] * ringE2[q] + h[1] * ringE2[q + 1] + h[2] * ringE2[q + 2], h[0] * ringE1[q] + h[1] * ringE1[q + 1] + h[2] * ringE1[q + 2]) - u[1]), R = u[2], a = pi(v - R), b = pi(v + R);
        s1 += Math.min(1, u[3] * (1 - smooth(R - 0.03, R + 0.03, Math.abs(v))) + u[4] * (Math.exp(-a * a / 0.0016) + Math.exp(-b * b / 0.0016))) * Math.exp(-dn * dn);
      }
    }
    if (P.section.on) {   // Section: the strands where the plane cuts them, the ticks where it meets the limb, a faint poche below
      const u = P.section.u, d = h[1] - u[0], e = Math.abs(h[0]) - Math.sqrt(Math.max(0, 1 - u[0] * u[0]));
      if (d * d < 14 * u[2] * u[2]) s1 += u[1] * Math.exp(-d * d / (u[2] * u[2]));
      if (d * d < 0.084) s1 += u[3] * Math.exp(-(e * e + d * d + h[2] * h[2]) / 0.006);
      add += 0.06 * u[1] * (1 - smooth(-u[2], u[2], d));
    }
    if (P.probe.on && V) {   // Probe: the knocks (view-space rings about the node), then the break (a dark point, the strands about it lit)
      const u = P.probe.u, ex = h[0] - u[0], ey = h[1] - u[1], ez = h[2] - u[2], vx = V[0] * ex + V[4] * ey + V[8] * ez, vy = V[1] * ex + V[5] * ey + V[9] * ez, d = Math.sqrt(vx * vx + vy * vy);
      if (d < P.probe.B) {   // within the knocks' rings, the break's reach and the dark core
        const c = u[13], hh = u[3] + 1e-3; if (u[11] > 0) s1 += u[11] * smooth(c, c + 0.04, d) * (1 - smooth(0.5 * hh, hh, Math.sqrt((vx - u[14]) ** 2 + (vy - u[15]) ** 2)));
        for (let i = 0; i < 3; i++) if (u[8 + i] > 0) { const e = (d - u[4 + i]) / u[7]; s1 += u[8 + i] * Math.exp(-e * e); }
        mul *= mix(1, u[12], (1 - smooth(c - 0.02, c + 0.02, d)) * em);
      }
    }
    if (P.relays.on) {   // Relays: each switched node's lead of its strand
      const L = P.relays.u;
      for (let i = 0; i < 32; i += 4) if (L[i] === k) s1 += L[i + 3] * (1 - smooth(L[i + 2] - 0.02, L[i + 2] + 0.02, Math.abs(pi(th - L[i + 1]))));
    }
    if (P.watch.on && rs > 0.3 && rs < 1.06 && dx * P.watch.c + dy * P.watch.s > -0.03 * rs) {   // Watch: the beam (a view-space wedge from the ember, crisp edges); either side of it (to 1.6 rad) the cage dims a little
      const u = P.watch.u, a = Math.abs(pi(atan2(dy, dx) - u[0])), rad = smooth(0.3, 0.36, rs) * (1 - smooth(0.98, 1.06, rs)), b = 1 - smooth(u[1] - 0.021, u[1] + 0.021, a);
      s1 += u[2] * b * rad; mul *= 1 - u[3] * (1 - b) * rad * (1 - smooth(0.9, 1.6, a));
    }
    add += s1; w3 = Math.max(w3, s1 * em / 0.08);
    if (P.cue.on) mul *= mix(1, P.cue.u[1] + P.cue.u[3] * dx, em);   // Cue: the level (its focus a slope across the view); its tone is cpuTint's
    add = (Math.min(add, 1) + hot) * em;
    if (P.threadOn) {   // the thread (RENDER_VS's twin): a head of sigma 0.10 R and two tail samples, never on the light, never above +10 deg
      const T = P.thread, L = P.threadTail; let t = 0;
      for (let i = 0; i < P.threadOn; i++) {   // the tails lie within 0.24 of the head: a grain 0.6 from it gets < 1e-5
        const j = i * 8, q = i * 4;
        if ((h[0] - T[q]) ** 2 + (h[1] - T[q + 1]) ** 2 + (h[2] - T[q + 2]) ** 2 < 0.36) t += T[q + 3] * (g3(h, T, q) + L[j + 3] * g3(h, L, j) + L[j + 7] * g3(h, L, j + 4));
      }
      t *= em * (1 - smooth(0.17, 0.22, h[1]));
      add += t; w4 = Math.max(w4, t / 0.15);
    }
    if (i >= G.length) { G = new Float32Array(4096); GT = new Uint8Array(4096); }
    const w = Math.max(w3, w4); let g = G[i];
    if (w > TONE_K[0] || g > 0) {   // only where a tone twin's light is, or its glow is still going
      const gt = smooth(TONE_K[0], TONE_K[1], w), st = toneDt / (TONE_K[3] * (0.6 + 0.8 * ((r * 37.1) % 1)));
      g = G[i] = gt > g ? Math.min(gt, g + st) : Math.max(gt, g - st);
      if (w > TONE_K[0]) GT[i] = w4 > w3 ? 4 : 3;
    }
    tw[0] = (1 + add) * mul; tw[1] = flick; tw[2] = g > 0 ? GT[i] : 0; tw[3] = g; tw[4] = add / (1 + add);
    return tw;
  }
  // The twin's tone for a sprite whose own tone is b (prev: its tone last frame), after cpuLight: [, , tone, intensity factor] (TL above): the
  // sprite draws L0 (1 + add) mul + Lc - L0 times its own intensity, in the step held.
  function cpuTone(b, prev) {
    const to = tw[2], g = tw[3], c = TONE_STEPS[b * 5 + to], L0 = TL[b], Lc = L0 + Math.max(0, TL[to] - L0) * g, pk = c.indexOf(prev), h = TONE_K[2], V = Math.max(tw[0], 0.05);
    let k = 0;
    for (; k + 1 < c.length; k++) { const a = TL[c[k]], n = TL[c[k + 1]], e = pk > k ? -h : h; if (n > a ? Lc < Math.sqrt(a * n) * (1 + e) : g < 0.5 + e) break; }
    tw[2] = c[k]; tw[3] = (L0 * V + Lc - L0) / (V * TL[c[k]]);
    return tw;
  }
  // Route's hairlines on the Canvas2D emissive layer (additive): the GL line pass's twin, each a crisp stroke of its own width (CSS px x k,
  // the backing scale) in the glint, its light as alpha (LINE_K), under a soft glow where the phones' lines carry one.
  // Toolpath's spark there too: a crisp warm-white core in a short dawn glow (webgl.js's sprite, 10 CSS px x k across), behind the glass by
  // fk (canvas2d.js: FORM at the spark, F^sig, as CLASS_VS).
  const pa = [0, 0, 0], pb = [0, 0, 0];
  function cpuLines(ctx, VP, W, H, k, fk = 1) {
    const a = P.toolpath.on ? Math.min(1, P.spark[3]) * fk : 0;   // the spark is Toolpath's own light (muted with it)
    if (a > 0.004) {
      projectPx(VP, P.spark, W, H, pa); const x = pa[0], y = H - pa[1], r = 5 * k, g = ctx.createRadialGradient(x, y, 0, x, y, r);
      for (const [o, c, v] of [[0.2, '255,248,238', 1], [0.32, '255,216,166', 0.3], [1, '255,216,166', 0]]) g.addColorStop(o, `rgba(${c},${a * v})`);
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const R = P.route; if (!R.on || !R.n) return;
    const S = R.seg, gr = R.glow[0], gs = R.glow[1];
    ctx.lineCap = 'round'; ctx.strokeStyle = '#D7E9F7';
    for (let o = 0; o < 8 * R.n; o += 8) {
      const a = Math.min(1, S[o + 3] * LINE_K); if (a < 0.004) continue;
      projectPx(VP, S.subarray(o, o + 3), W, H, pa); projectPx(VP, S.subarray(o + 4, o + 7), W, H, pb);
      ctx.beginPath(); ctx.moveTo(pa[0], H - pa[1]); ctx.lineTo(pb[0], H - pb[1]);
      if (gs > 0) { ctx.globalAlpha = a * gs; ctx.lineWidth = (S[o + 7] + 2 * gr) * k; ctx.stroke(); }
      ctx.globalAlpha = a; ctx.lineWidth = S[o + 7] * k; ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // Cue's warm cast on the Canvas2D page (opaque, after the bloom): the 'color' blend (hue and saturation from the cue's tone, luminance
  // kept: RENDER_FS's tint) over the cage, clear of the centre light (the ember mask, 0.24-0.32 R), gone past the limb. Its weight is the
  // cue's x 0.5: the blend works in sRGB at the tone's full saturation, and at x 0.5 the lit ridge's R/B moves about as GL's does (+.17).
  function cpuTint(ctx, cam, H) {
    const u = P.cue.u, w = 0.5 * u[0]; if (!P.cue.on || w < 1e-3) return;
    const ex = cam.emberPx[0], ey = H - cam.emberPx[1], R = 1.15 * cam.shellPx.r, c = [255, Math.round(mix(216, 246, u[2])), Math.round(mix(166, 234, u[2]))].join(), g = ctx.createRadialGradient(ex, ey, 0, ex, ey, R);
    for (const [at, a] of [[0, 0], [0.24, 0], [0.32, w], [1, w], [1.15, 0]]) g.addColorStop(at / 1.15, `rgba(${c},${a})`);   // the dawn (#FFD8A6) toward warm white (#FFF6EA)
    ctx.globalCompositeOperation = 'color'; ctx.fillStyle = g; ctx.fillRect(ex - R, ey - R, 2 * R, 2 * R); ctx.globalCompositeOperation = 'source-over';
  }
  // Idle-time precompute (MOBILE-SPEC 5.1): the heavy home-space parts of a word's variants (Compose's cells, Toolpath's paths, row 1's nodes and Route's ways), so
  // nothing heavy runs on the touch frame. The camera-dependent parts (Edit's ring order) are a sort of ten and run at the touch.
  function prepare(name, lon, v) {
    if (name === 'compose') cellOf(lon, v % 3);
    else if (name === 'toolpath') pathOf(lon, v % 3);
    else if (R1[name] && shape) geo(name, v % 3, lon);   // row 1: its nodes, rings and Route's ways
  }
  const api = {
    cpuLight, cpuTone, cpuLines, cpuTint, prepare,
    rings, ringN, ringE1, ringE2, crossings, cell, toolpath, onRing, angleOn,
    enter, exit, setGain, step, params, applyKey,
    clear() { slots.clear(); ver++; params(); toneTail = 0; G.fill(0); },
    c2dActive: () => slots.size > 0 || toneTail > 0,   // Canvas2D: the twins' tones still settling home
    has: (name) => slots.has(alias(name)),
    started: (name) => { const s = slots.get(alias(name)); return Boolean(s && !s.wait); },
    active: () => slots.size > 0,
    level: (name) => { const s = slots.get(alias(name)); return s ? s.tau / s.T : 0; },
    slots, legs: legsN, mobile, get spill() { return spill; },
    ...(DBG ? { R2, R1, memo, forceGov: null, TONE_K } : {}),   // test builds: the rows' tables (tuning sweeps; clear memo after changing a geometry value); forceGov: a governor step to act on (null: the governor's own)
  };
  if (DBG) Object.defineProperty(api, 'motion', { get: () => motion });   // test builds: the hold motions' share
  return api;
}
