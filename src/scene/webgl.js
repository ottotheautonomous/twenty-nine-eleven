import { createGL, createProgram, createTarget, createPair, blit, bindTex, FULLSCREEN_VS } from './gl.js';
import { createFluid } from './fluid.js';
import { createParticles } from './particles.js';
import { createBloom } from './bloom.js';
import { loadBlueNoise, blueNoiseOffset } from './bluenoise.js';
import { createPlexusRenderer } from './plexus.js';
import { createGlyphs } from './glyphs.js';
import { frameRatio } from './damp.js';
import { COLORS, NODES, RESET, EMBER, EMBER_LIGHT, LAG, GLYPHS, FORM, DBG, hexRGB, linearRGB } from './constants.js';
import bnUrl from './bn64-rgb.png?url';
import noiseSrc from './glsl/noise.glsl?raw';
import trailSrc from './glsl/trail.glsl?raw';
import emberSrc from './glsl/ember.glsl?raw';
import compositeSrc from './glsl/composite.glsl?raw';
import { TONES } from './verbs.js';

// "GL or Canvas2D" is decided on a scratch canvas: a canvas that has handed out a WebGL context can never give a 2D one.
export function probeGPU() {
  const scratch = document.createElement('canvas');
  let ctx = null;
  try { ctx = createGL(scratch, { powerPreference: 'low-power' }); } catch { ctx = null; }
  if (!ctx) return { ok: false };
  const { gl, caps } = ctx;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  const software = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
  const ok = caps.rgba16f && caps.rg16f && caps.maxDrawBuffers >= 3;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return { ok, gpu, software, rgba32f: caps.rgba32f, parallel: !!caps.parallel, maxPointSize: caps.maxPointSize };
}

// The node sprites: each of the 64 nodes at its own amplitude (uNodeAmp, the bullets' signatures; MOBILE-SPEC 5.1); +4 = the dawn tone (Cue's fixtures).
// A 65th, Toolpath's spark (uSpark: home xyz, light): 10 CSS px across, a crisp warm-white core (~2.7 px) in a short dawn glow.
// FORM (FORM-SPEC 6c), RENDER_VS's far fade and smoked glass on the sprite's light (uForm: far, curve, smoke, sig): a node on the back half dims
// with the strands it sits on, so a lit point never reads in front of the glass; as signature light, at FORM.sig of the glass's density
// (F^sig, as RENDER_VS's signature share). The rim and the far tint stay the strands' own.
const CLASS_VS = `
layout(location = 0) in vec3 aPos;
uniform mat4 uViewProj, uView; uniform vec4 uNodeAmp[16], uSpark, uForm; uniform float uBacking; out float vA, vD, vS;
void main() { vS = float(gl_VertexID > 63); int i = min(gl_VertexID, 63); float a = mix(uNodeAmp[i / 4][i % 4], uSpark.w, vS); vD = step(3.5, a); vA = a - 4.0 * vD;
  vec3 P = mix(aPos, uSpark.xyz, vS), q = (uView * vec4(P, 1.0)).xyz, c = uView[3].xyz; float t = length(q), b = dot(q, c) / max(t, 1e-4), e = b * b - dot(c, c) + 1.0;
  vA *= pow((1.0 - uForm.x * pow(clamp(0.5 - 0.5 * (q.z - c.z), 0.0, 1.0), uForm.y)) * exp(-uForm.z * (e > 0.0 ? clamp(t - b + sqrt(e), 0.0, 2.0 * sqrt(e)) : 0.0)), uForm.w);
  gl_Position = uViewProj * vec4(P, 1.0); gl_PointSize = (4.0 + 6.0 * vS) * uBacking; if (vA <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`;
const CLASS_FS = `
in float vA, vD, vS; out vec4 o;
void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float r2 = dot(q, q); if (r2 > 1.0) discard;
  if (vS > 0.5) { o = vec4((vec3(1.0, 0.96, 0.9) * 1.3 * (1.0 - smoothstep(0.05, 0.1, r2)) + vec3(1.0, 0.7, 0.42) * 0.45 * exp(-8.0 * r2)) * vA, 0.0); return; }
  float a = (1.0 - smoothstep(0.5, 1.0, r2)) * vA * 0.6; o = vec4(mix(vec3(0.84, 0.91, 0.97), vec3(1.0, 0.69, 0.38), vD) * a * 2.0, 0.0); }`;

// Route's hairlines (Networks, MOBILE-SPEC 5.2): up to 16 straight segments (a re-route's crossfade) a -> b (world) through the cage, each a screen-space quad of
// w device px with antialiased edges and a soft glow (uG: its reach, device px, and its share of the line's light), glint, additive; the
// alpha (the eclipse's coverage) is untouched. Vertices from gl_VertexID alone.
const ROUTE_VS = `
uniform mat4 uViewProj; uniform vec4 uRA[16], uRB[16]; uniform vec2 uPx, uG; uniform float uK; out float vA, vS, vH;
void main() { int s = gl_VertexID / 6, c = gl_VertexID % 6; vec4 A = uViewProj * vec4(uRA[s].xyz, 1.0), B = uViewProj * vec4(uRB[s].xyz, 1.0);
  vec2 a = A.xy / A.w, b = B.xy / B.w, d = normalize((b - a) * uPx + vec2(1e-6, 0.0));
  float e = (c == 0 || c == 1 || c == 3) ? -1.0 : 1.0; vH = 0.5 * uRB[s].w * uK; vS = e * (vH + 1.0 + 1.5 * uG.x); vA = uRA[s].w;
  gl_Position = vec4(mix(a, b, (c == 1 || c == 2 || c == 4) ? 1.0 : 0.0) + vec2(-d.y, d.x) * vS * 2.0 / uPx, 0.0, 1.0); }`;
const ROUTE_FS = `
in float vA, vS, vH; uniform vec2 uG; out vec4 o;
void main() { float d = abs(vS), c = clamp(vH + 0.5 - d, 0.0, 1.0), q = max(d - vH, 0.0) / max(uG.x, 1e-3); o = vec4(vec3(0.84, 0.91, 0.97) * vA * (c + (1.0 - c) * uG.y * exp(-q * q)), 0.0); }`;

function createClassNodes(gl, caps, shape) {
  const program = createProgram(gl, caps, CLASS_VS, CLASS_FS);
  const data = new Float32Array(NODES * 4 + 4);   // + the spark's vertex (its position is a uniform)
  for (let i = 0; i < NODES; i++) data.set([shape.nodes[i * 3], shape.nodes[i * 3 + 1], shape.nodes[i * 3 + 2], shape.nodeClass[i]], i * 4);
  const vao = gl.createVertexArray(), vbo = gl.createBuffer();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 16, 12);
  gl.bindVertexArray(null);
  return {
    program,
    draw(cam, amps, backing, spark) {
      if (!program.ready()) return;
      const p = program.uniforms;
      gl.useProgram(program.program);
      gl.uniformMatrix4fv(p.uViewProj, false, cam.viewProj);
      gl.uniform4fv(p.uNodeAmp, amps); gl.uniform1f(p.uBacking, backing); gl.uniform4fv(p.uSpark, spark);
      gl.uniformMatrix4fv(p.uView, false, cam.view); gl.uniform4f(p.uForm, FORM.far, FORM.curve, FORM.smoke, FORM.sig);   // FORM: read every frame (the lab)
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      gl.bindVertexArray(vao); gl.drawArrays(gl.POINTS, 0, NODES + (spark[3] > 0 ? 1 : 0)); gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
    },
    dispose() { gl.deleteBuffer(vbo); gl.deleteVertexArray(vao); gl.deleteProgram(program.program); },
  };
}

// Linear HDR that displays ≈ #27303A after ACES + sRGB + lift (0.25 read as luma ~165 here). Canvas2D uses 0.25 in sRGB.
const HAIRLINE_HDR = 0.035;
// Light per particle vs. count, about the 131k reference: below it the light is conserved (fewer, brighter points);
// above it a doubled count keeps v1's chunky, bright points and adds ~40 % light (sqrt law), read as thicker tubes.
const countGain = (count) => { const k = 131072 / Math.max(1, count); return k >= 1 ? Math.min(4, k) : Math.sqrt(k); };

export function emberLevel(u, t, verbWarm = 0) {   // verbWarm: Spill (Creative production B) reads as u_warm
  return u.u_ember.value * Math.min(1.6, 1 + u.u_boostPress.value + u.u_boostGreet.value + 0.2 * u.u_engage.value + 0.4 * u.u_open.value + 0.2 * Math.max(u.u_warm.value, verbWarm))
    * (1 - 0.15 * u.u_tear.value) * (1 + 0.05 * Math.sin(1.9 * t) * u.u_idle.value);
}

export function createWebGLRenderer(canvas, uniforms, shape, model, { tier, probe }) {
  let ctx = null;
  try { ctx = createGL(canvas, { powerPreference: tier.mobile ? 'default' : 'high-performance' }); } catch { ctx = null; }
  if (!ctx) return null;
  const { gl, caps } = ctx;
  if (!caps.rgba16f || !caps.rg16f || !caps.maxDrawBuffers || caps.maxDrawBuffers < 3) return null;

  const fluid = createFluid(gl, caps, { simRes: tier.fluidRes, pressureIterations: tier.jacobi, curl: 0, velocityDecay: 0.96, splatRadius: 0.14, splatGain: 1.0, maxSplatGapMs: 150 });
  const packed = shape.homes.slice();
  for (let i = 0; i < packed.length / 4; i++) packed[i * 4 + 3] = shape.ring[i] + Math.min(packed[i * 4 + 3], 0.99999);   // exact ring index in int(w), random in fract(w)
  let particles = createParticles(gl, caps, { noiseSrc, side: tier.side, state32: tier.state32 && caps.rgba32f, homes: packed });
  if (!particles.mrtOk && tier.state32) {
    particles.dispose();
    particles = createParticles(gl, caps, { noiseSrc, side: tier.side, state32: false, homes: packed });
  }
  if (!particles.mrtOk) return null;
  particles.flow = model.flow;
  if (DBG && EMBER_LIGHT.simTube) particles.cfg.tube = EMBER_LIGHT.simTube;   // ?eclipse=raw (constants.js): the owner's link as 3114 drew it
  const bloom = createBloom(gl, caps, { levels: tier.bloomLevels, threshold: 0.8, smoothing: 0.03, radius: 0.85 });   // only the ember (HDR 3.0) blooms
  const trailP = createProgram(gl, caps, FULLSCREEN_VS, trailSrc);
  const emberP = createProgram(gl, caps, FULLSCREEN_VS, emberSrc);
  const compP = createProgram(gl, caps, FULLSCREEN_VS, compositeSrc);
  const plexus = createPlexusRenderer(gl, caps, createProgram, model.plexus);
  const classNodes = createClassNodes(gl, caps, shape);
  const routeP = createProgram(gl, caps, ROUTE_VS, ROUTE_FS), rA = new Float32Array(64), rB = new Float32Array(64);
  const colors = { colDark: linearRGB(COLORS.shadow), colLight: linearRGB(COLORS.hi), colFast: linearRGB(COLORS.rim), ember: linearRGB(COLORS.ember), hot: linearRGB(COLORS.hot) };
  const glyphs = GLYPHS.on ? createGlyphs(gl, { mobile: tier.mobile, set: shape.set }) : null;   // the glyph haze (WebGL tiers only)
  let glyphAmp = 0;
  let shield = null;   // test builds only (?shield=1): attachShield(module) builds Argon's shield renderer on demand; its program never gates ready()
  const programs = [trailP, emberP, compP, plexus.program, classNodes.program, routeP, ...Object.values(fluid.programs), ...Object.values(particles.programs), ...Object.values(bloom.programs)];

  // Dither: a flat 1x1 until the blue-noise PNG arrives.
  let blue = { texture: gl.createTexture(), size: 1 };
  gl.bindTexture(gl.TEXTURE_2D, blue.texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  loadBlueNoise(gl, bnUrl).then((b) => { if (!gl.isContextLost()) blue = b; }).catch(() => {});

  const hdrFmt = { internalFormat: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, filter: gl.LINEAR };
  const srgb = { ink: hexRGB(COLORS.ink), haze: hexRGB(COLORS.haze), slate: hexRGB(COLORS.slate), accent: hexRGB(COLORS.ember) };
  const glyphCol = hexRGB(COLORS.mid), glyphWarm = glyphCol.map((c, i) => c + (hexRGB(COLORS.ember)[i] - c) * GLYPHS.warm);
  const inkLinear = linearRGB(COLORS.ink);
  let W = 1, H = 1, hdr = [null, null], hdrIndex = 0, trail = null, rows = tier.rowsStart, stillSeeded = false, seedBuild = -1, lastError = 0, lastErrorAt = 0;
  let hdrScale = tier.hdrScale, lastW = 1, lastH = 1, forceRealloc = false;
  const bnOffset = [0, 0];
  let hazeReady = false, hazeX = 0, hazeY = 0;

  function resize(width, height) {
    lastW = width; lastH = height;
    const w = Math.max(1, Math.round(width * hdrScale)), h = Math.max(1, Math.round(height * hdrScale));
    // Trail texels no finer than 4 CSS px: at native hi-DPI backing a 1/5 target spread the breach ~24 % less than v1.
    const cssW = canvas.clientWidth || innerWidth, cssH = canvas.clientHeight || innerHeight;
    const tw = Math.max(1, Math.round(Math.min(w / 5, cssW / 4))), th = Math.max(1, Math.round(Math.min(h / 5, cssH / 4)));
    fluid.resize(width, height);                 // returns early itself when the sim size is unchanged
    if (!forceRealloc && hdr[0] && w === W && h === H && trail?.width === tw && trail?.height === th) return;    // no realloc, no trail/HDR wipe
    forceRealloc = false;
    W = w; H = h;
    hdr.forEach((t) => t?.dispose());
    hdr = [createTarget(gl, W, H, hdrFmt), createTarget(gl, W, H, hdrFmt)];
    trail?.dispose(); trail = createPair(gl, tw, th, hdrFmt);
    bloom.resize(W, H);
    stillSeeded = false;
    hazeReady = false;
  }
  const ok = () => programs.every((p) => p.ready());
  let warmed = false;
  function warmup() {
    if (warmed || !ok() || !hdr[0]) return;
    warmed = true;
    particles.reset();
    gl.bindFramebuffer(gl.FRAMEBUFFER, hdr[0].fbo); gl.viewport(0, 0, W, H);
    particles.draw(model.cam, 1, uniforms, drawOpts(0));             // ANGLE's gl.POINTS variant, paid before the canvas is visible
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  let gainS = -1, lightS = -1;   // a row-shed removes half the points in one frame: smooth the TOTAL light (count x gain), so the survivors carry it down over ~0.6 s
  const verbs = model.verbs, ringsU = verbs ? { n: verbs.ringN, e1: verbs.ringE1, e2: verbs.ringE2 } : null;
  const verbWarm = () => (verbs ? verbs.params(model.time).ember.warm : 0);
  function drawOpts(time) {
    const cam = model.cam, count = rows * tier.side[0];
    const rPx = cam.shellPx.r * hdrScale;
    const beadHi = DBG && particles.cfg.beadHi ? particles.cfg.beadHi : (count >= 262144 ? 2.6 : 1.85);
    const beadLo = count >= 262144 ? 0.2 : 0.45;
    return {
      trail: trail.read.texture, time, invRes: [1 / W, 1 / H],
      sizeK: particles.cfg.sizePx * (rPx / 135) * cam.dist * (tier.mobile ? 1.15 : 1),
      intensity: particles.cfg.intensity * (gainS >= 0 ? gainS : countGain(count)),
      bead: [beadLo, beadHi],   // the beads' range (RENDER_VS): skewed at 393k, milder on the 32-131k tiers (same mean 0.8)
      emberLevel: emberLevel(uniforms, time, verbWarm()), ...colors,
      verbs: verbs?.active() ? verbs.params(model.time) : null, rings: ringsU, tones: TONES,
    };
  }

  function stepTrail(ratio) {
    const t = model.trail, p = trailP.uniforms;
    gl.useProgram(trailP.program); gl.disable(gl.BLEND);
    gl.uniform1i(p.uPrev, bindTex(gl, 0, trail.read.texture));
    gl.uniform2f(p.uA, t.ax, t.ay); gl.uniform2f(p.uB, t.bx, t.by);
    gl.uniform1f(p.uRadius, t.pressDisc ? 0.06 : t.radius);
    gl.uniform1f(p.uAspect, W / H); gl.uniform1f(p.uDecay, Math.pow(LAG.trailDecay, ratio)); gl.uniform1f(p.uTime, model.time % 1000);
    gl.uniform1f(p.uGrow, 1 - Math.pow(1 - LAG.trailGrow, ratio)); gl.uniform1f(p.uRatio, t.pressDisc ? 1 : ratio);   // rate-independent: 120 Hz no longer tears twice as heavy
    const cam = model.cam, s = model.state, sealing = s.resetT >= 0 && s.ampS > 1e-3 && cam.ready;   // a ring fading after an abort no longer seals
    gl.uniform3f(p.uSeal, cam.shellPx.x / Math.max(1, cam.width), cam.shellPx.y / Math.max(1, cam.height), s.front * cam.shellPx.r / Math.max(1, cam.height));
    gl.uniform1f(p.uSealK, sealing ? 1 - Math.pow(1 - RESET.seal * s.ampS, ratio) : 0);
    gl.uniform1f(p.uHead, t.pressDisc ? 0 : 1); gl.uniform1f(p.uKeep, Math.pow(0.9, ratio));   // a press dents the trail but has no leading edge (as the CPU grid): no one-frame flash
    blit(gl, trail.write); trail.swap();
    t.pressDisc = false;
  }
  function clearTrail() {
    for (const target of [trail.read, trail.write]) { gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function drawEmber(prev, cam, u, time, dt) {
    const p = emberP.uniforms, s = hdrScale;
    const ex = cam.emberPx[0] * s, ey = cam.emberPx[1] * s, er = Math.max(1, cam.emberR * s);
    if (!hazeReady || dt <= 0 || EMBER.trailMs <= 0.1) {
      hazeX = ex; hazeY = ey; hazeReady = true;
    } else {
      const k = 1 - Math.exp(-(dt * 1000) / EMBER.trailMs);   // dt in s, trailMs in ms
      hazeX += (ex - hazeX) * k;
      hazeY += (ey - hazeY) * k;
    }
    const offX = hazeX - ex, offY = hazeY - ey;
    const pad = 3 * er + Math.hypot(offX, offY);
    const x0 = Math.max(0, Math.floor(ex - pad)), y0 = Math.max(0, Math.floor(ey - pad));
    const x1 = Math.min(W, Math.ceil(ex + pad)), y1 = Math.min(H, Math.ceil(ey + pad));
    if (x1 <= x0 || y1 <= y0) return;
    const moving = u.u_motion.value > 0;
    const lifeX = moving ? 1 + EMBER.life[0] * Math.sin((2 * Math.PI * time) / EMBER.lifeP[0]) : 1;
    const lifeY = moving ? 1 + EMBER.life[1] * Math.sin((2 * Math.PI * time) / EMBER.lifeP[1] + 1.7) : 1;
    gl.useProgram(emberP.program);
    gl.uniform1i(p.uPrevHdr, bindTex(gl, 0, prev.texture)); gl.uniform1i(p.uTrail, bindTex(gl, 1, trail.read.texture));
    gl.uniform2f(p.uEmberPx, ex, ey); gl.uniform1f(p.uEmberR, er);
    gl.uniform3fv(p.uEmberCol, colors.ember); gl.uniform3fv(p.uEmberHot, colors.hot);
    gl.uniform1f(p.uLevel, emberLevel(u, time, verbWarm())); gl.uniform1f(p.uFlicker, 0.08 * (1 - u.u_build.value));
    gl.uniform1f(p.uWarmMix, Math.max(u.u_warm.value, verbWarm())); gl.uniform1f(p.uTime, time % 1000); gl.uniform2f(p.uInvRes, 1 / W, 1 / H);
    { const L = EMBER_LIGHT; gl.uniform4f(p.uOcc, L.occCore, L.occBody, L.occHaze, L.keep); gl.uniform1f(p.uRedden, L.redden); }   // the amber eclipse
    gl.uniform4f(p.uLayer, EMBER.coreK, EMBER.body, EMBER.bodyK, EMBER.bodyMix);
    gl.uniform2f(p.uHazeOff, offX, offY);
    gl.uniform2f(p.uLife, lifeX, lifeY);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, x1 - x0, y1 - y0);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
  }

  // HDR read-back of the shell's box: 4x4 blocks (mean luma, linear) over 0.8 in the 0.5-1.2 R annulus, and the largest block.
  function hdrProbe(target, cam) {
    const sc = hdrScale, cx = cam.shellPx.x * sc, cy = cam.shellPx.y * sc, R = cam.shellPx.r * sc;
    const x0 = Math.max(0, Math.floor((cx - 1.25 * R) / 4) * 4), y0 = Math.max(0, Math.floor((cy - 1.25 * R) / 4) * 4);
    const w = Math.min(W - x0, Math.ceil(2.5 * R / 4) * 4), h = Math.min(H - y0, Math.ceil(2.5 * R / 4) * 4), buf = new Float32Array(w * h * 4);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target.fbo); gl.readPixels(x0, y0, w, h, gl.RGBA, gl.FLOAT, buf); gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    let over = 0, max = 0, maxIn = 0;
    for (let by = 0; by + 4 <= h; by += 4) for (let bx = 0; bx + 4 <= w; bx += 4) {
      let L = 0; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const i = ((by + y) * w + bx + x) * 4; L += 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2]; }
      L /= 16; const r = Math.hypot(x0 + bx + 2 - cx, y0 + by + 2 - cy) / R;
      if (r >= 0.5 && r <= 1.2) { if (L > 0.8) over++; if (L > maxIn) maxIn = L; }
      if (L > max) max = L;
    }
    window.__hdrStats = { over, maxIn, max };
  }

  function composite(cur, bloomTex, cam, u) {
    const p = compP.uniforms;
    gl.useProgram(compP.program);
    gl.uniform1i(p.uScene, bindTex(gl, 0, cur.texture)); gl.uniform1i(p.uBloom, bindTex(gl, 1, bloomTex)); gl.uniform1i(p.uBlue, bindTex(gl, 2, blue.texture));
    blueNoiseOffset(blue.size, bnOffset); gl.uniform2i(p.uBlueOffset, bnOffset[0], bnOffset[1]);
    gl.uniform1f(p.uBloomIntensity, 0.9); gl.uniform1f(p.uExposure, 1.0);
    gl.uniform3fv(p.uInk, srgb.ink); gl.uniform3fv(p.uHaze, srgb.haze); gl.uniform3fv(p.uSlate, srgb.slate); gl.uniform3fv(p.uAccent, srgb.accent);
    gl.uniform1f(p.uLift, 0.12); gl.uniform1f(p.uHighlightTint, 0.14); gl.uniform1f(p.uVignette, 0.25); gl.uniform1f(p.uDither, 1.0);
    gl.uniform3f(p.uShell, cam.shellPx.x, cam.shellPx.y, cam.shellPx.r);
    gl.uniform2f(p.uHazeLean, cam.hazePx[0], cam.hazePx[1]);
    gl.uniform1f(p.uGuardY, cam.guardY); gl.uniform1f(p.uGuardFeather, (tier.mobile ? 16 : 28) * (cam.scaleY || 1));
    gl.uniform1f(p.uDim, u.u_dim.value); gl.uniform1f(p.uCA, u.u_ca.value);
    gl.uniform1f(p.uGlyphAmp, glyphAmp);
    if (glyphAmp > 0) {
      const [gx, gy, gw, gh, cols, rows, per, arows] = glyphs.grid();
      gl.uniform1i(p.uGlyphCells, bindTex(gl, 3, glyphs.cells)); gl.uniform1i(p.uGlyphAtlas, bindTex(gl, 4, glyphs.atlas));
      gl.uniform4f(p.uGlyphGrid, gx, gy, gw, gh); gl.uniform4i(p.uGlyphDims, cols, rows, per, arows);
      gl.uniform3fv(p.uGlyphCol, glyphCol); gl.uniform3fv(p.uGlyphWarm, glyphWarm);
    }
    blit(gl, null);
  }

  function draw(view, dtMs) {
    if (gl.isContextLost() || !ok() || !hdr[0]) return false;
    const u = uniforms, motion = u.u_motion.value, cam = model.cam, s = model.state;
    const ratio = frameRatio(dtMs), dt = Math.min(dtMs, 1000 / 30) / 1000, time = view.time;
    const cur = hdr[hdrIndex], prev = hdr[hdrIndex ^ 1];
    if (motion === 0) {
      // The composed still: the cage exactly at home, built, no trail.
      if (!stillSeeded || u.u_build.value !== seedBuild) { particles.reset(); clearTrail(); particles.step(0, time, cam, fluid.texture, trail.read.texture, u, rows); stillSeeded = true; seedBuild = u.u_build.value; }
    } else {
      stillSeeded = false;
      if (dtMs > 0) {
        if (s.simulate) { fluid.step(dt); stepTrail(ratio); } else model.trail.pressDisc = false;
        particles.step(ratio, time, cam, fluid.texture, trail.read.texture, u, rows, verbs?.active() ? verbs.params(model.time) : null);
      }
    }
    const count = rows * tier.side[0], light = count * countGain(count);
    lightS = lightS < 0 || motion === 0 ? light : lightS + (light - lightS) * (1 - Math.pow(0.94, ratio));   // 90 % in 37 frames, <= 2 % per frame
    gainS = lightS / count;
    gl.bindFramebuffer(gl.FRAMEBUFFER, cur.fbo); gl.viewport(0, 0, W, H);
    gl.clearColor(inkLinear[0], inkLinear[1], inkLinear[2], 0); gl.clear(gl.COLOR_BUFFER_BIT);
    particles.draw(cam, rows * tier.side[0], u, drawOpts(time));
    shield?.draw(cam, u, (cam.scaleY || 1) * hdrScale);
    { const VP = verbs?.active() ? verbs.params(model.time) : null; if (VP && !VP.toolpath.on) VP.spark[3] = 0;   // the spark is Toolpath's own light (muted with it)
      if (VP && (VP.nodeMax > 0.001 || VP.spark[3] > 0)) classNodes.draw(cam, VP.nodeAmp, (cam.scaleY || 1) * hdrScale, VP.spark);
      if (VP?.route.on && VP.route.n) {   // Route's hairlines
        const p = routeP.uniforms, R = VP.route.seg;
        for (let i = 0; i < 16; i++) { rA.set(R.subarray(i * 8, i * 8 + 4), i * 4); rB.set(R.subarray(i * 8 + 4, i * 8 + 8), i * 4); }
        gl.useProgram(routeP.program); gl.uniformMatrix4fv(p.uViewProj, false, cam.viewProj); gl.uniform4fv(p.uRA, rA); gl.uniform4fv(p.uRB, rB);
        const k = (cam.scaleY || 1) * hdrScale; gl.uniform2f(p.uPx, W, H); gl.uniform1f(p.uK, k); gl.uniform2f(p.uG, VP.route.glow[0] * k, VP.route.glow[1]);
        gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.drawArrays(gl.TRIANGLES, 0, 6 * VP.route.n); gl.disable(gl.BLEND);
      } }
    if (model.linkAlpha > 0.001) plexus.draw(shape.nodes, cam.viewProj, [0.84, 0.91, 0.97], HAIRLINE_HDR * model.linkAlpha * Math.max(1, (cam.scaleY || 1) * hdrScale / 1.25));   // 1-device-px lines: keep v1's light per link at native DPI
    {   // the ember reads THIS frame's coverage (a texture cannot be sampled while it is drawn into): copy the ember's box of cur into
        // prev, which nothing else reads. The previous frame's coverage lagged moving particles by a frame (ghosts) and a still had none.
      const sc = hdrScale, ex = cam.emberPx[0] * sc, ey = cam.emberPx[1] * sc, er = Math.max(1, cam.emberR * sc) * 3.5 + 8;
      const bx0 = Math.max(0, Math.floor(ex - er)), by0 = Math.max(0, Math.floor(ey - er)), bx1 = Math.min(W, Math.ceil(ex + er)), by1 = Math.min(H, Math.ceil(ey + er));
      if (bx1 > bx0 && by1 > by0) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, cur.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, prev.fbo);
        gl.blitFramebuffer(bx0, by0, bx1, by1, bx0, by0, bx1, by1, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, cur.fbo);
      }
    }
    drawEmber(prev, cam, u, time, motion === 0 ? 0 : dt);
    if (DBG && view.readout && window.__hdrProbe) hdrProbe(cur, cam);   // test builds: the bloom-block read-back
    const bloomTex = bloom.render(cur.texture, W, H) || cur.texture;
    if (glyphs) {   // the glyph haze: its light and life for this frame (it breathes, flares and dims with the ember)
      const P = model.state;
      glyphAmp = glyphs.step(cam, view, motion === 0 ? 0 : dtMs, motion, emberLevel(u, time, verbWarm()), u.u_build.value, u.u_idle.value,
        P.inScene ? { x: (P.raw[0] * 0.5 + 0.5) * cam.width, y: (P.raw[1] * 0.5 + 0.5) * cam.height, present: P.present } : null);
    }
    composite(cur, bloomTex, cam, u);
    hdrIndex ^= 1;
    if (view.readout) { const t = performance.now(); if (t - lastErrorAt > 1000) { lastError = gl.getError(); lastErrorAt = t; } }   // debug only, ~1 Hz: getError waits on the GPU process
    return true;
  }

  const api = {
    type: 'webgl2', software: probe.software, gl, fluid,
    lost: () => gl.isContextLost(),
    ready: () => ok() && !!hdr[0],
    warmup, resize, draw,
    setRows(n) { rows = Math.max(1, Math.min(tier.side[1], Math.round(n))); },
    // Governor ladder: bloom levels, HDR scale, pressure iterations, fluid resolution. Rebuilds the affected targets.
    setQuality(q) {
      bloom.cfg.levels = q.bloomLevels; fluid.cfg.pressureIterations = q.jacobi; fluid.cfg.simRes = q.fluidRes;
      hdrScale = q.hdrScale; forceRealloc = true;
      if (hdr[0]) resize(lastW, lastH);
    },
    glError: () => lastError,
    glyphs,
    attachShield: DBG ? (m) => { if (!shield && model.shield) shield = m.createShieldRenderer(gl, caps, model.shield, colors); } : undefined,
    get rows() { return rows; },
    destroy() {
      if (gl.isContextLost()) return;
      fluid.dispose(); particles.dispose(); classNodes.dispose(); shield?.dispose(); glyphs?.dispose();
      hdr.forEach((t) => t?.dispose()); trail?.dispose();
      [trailP, emberP, compP, plexus.program, routeP].forEach((p) => gl.deleteProgram(p.program));
    },
  };
  if (DBG) api.particles = particles;
  return api;
}
