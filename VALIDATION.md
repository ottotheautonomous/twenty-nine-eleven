# Verification — 10 October 2026

The Sentinel revision replaces the Threshold doorway and grid floor with a geodesic perimeter of light around an ember, an interaction model built on igloo.inc's documented pointer behaviour, and non-interactive capability rows. Direction: a Fable-overseen research team, four competing Fable concepts, two judges and a Fable spec; implementation by Claude Opus. Prior versions remain in Git history.

- Production build: passed. One JS bundle, about 64 kB gzip (spec budget 75 kB). No new npm dependencies; the scene code is raw WebGL2 lifted from a reviewed kit with its licences in `public/third-party-notices.txt`.
- Backend tests: 18 passed, with stubbed email delivery. No test email sent.
- Form validation, payload, submission, success/error copy and "Send another" are byte-identical to the previous revision. Dialog markup is unchanged.
- Every scene input is a uniform written by Motion (`threeEffect`) or by the CPU model; the loop runs on Motion's `frame.update`/`frame.render`. No `requestAnimationFrame` in the source.
- WebGL2 (SwiftShader, `?gl=force`) and Canvas2D renders were inspected at 1440×900, 390×844 and 320×568: lattice centred on the DOM anchor, ember at the centre, no floor or grid, type on ink, no horizontal overflow, both rows on one line.
- Pointer: hairlines lock onto at most four nodes; at most three readouts decode in, unique, from the documentation-range pool only; the corner line switches to `TRACKING` and integrity dips and recovers. Integrity is a ledger (pure-model simulation at 30/60/120/144 Hz, within 0.013 of target): a slow 180 px/s pass stays 0.998 with no event; a press 0.915 and heals silently; one fast pass 0.886, a brisk one 0.860, two fast passes 0.737, a 3 s scrub 0.392, an 8 s scrub 0.142. One second after the last paint the reset fires, the deficit holds until 0.567 s later, releases 35 % in one step and heals with a 0.85 s half-life. The trail grid ticks at a fixed 60 Hz, so a gesture costs the same on 120/144 Hz screens. Row hover keeps its letter wave, underline and separator response, sends a ripple through the lattice, lights the asset class (row 1) or tightens the lattice (row 2).
- Rows: plain `span`s, `tabIndex -1`, no click handler; a click opens nothing; tab order is contact → verse → pause. Hover text never moves (0.000 px letter movement measured on every row; v1 lifted letters 3.18 px).
- Verse panel: the colophon is a button that opens Jeremiah 29:11 (Berean Standard Bible at the time, verified against the BSB's official text files; NIV wording since 2026-10-13, credit in public/third-party-notices.txt) in the contact panel's glass and spring. The ember warms and the lattice holds still; words take the light in reading order after the panel lands and move 0 px within it. Focus goes to the verse, Tab stays on the close button, Escape and backdrop close and return focus to the colophon. The colophon's glyphs sit exactly where they did (0.0 px at four viewports). The contact form code is byte-identical.
- Modal: the panel springs from the ember; the lattice breathes, dims and draws back; no slot or gate opens.
- Fallbacks forced in a test browser: without WebGL the Canvas2D tier draws the same lattice, ember, links and response; without any canvas the WebP poster of the real settled frame is shown and the pause control is hidden.
- Reduced motion: no entrance, idle, camera motion or pulses; one composed still; pause control hidden. Pause stops everything and resumes cleanly.
- Review round (Fable-overseen; 21 findings, each confirmed by an adversarial verifier, plus a Fable creative review) applied in 6837707: presence-gated proximity (the idle frame is at rest), tear = one fast pass (pure-model simulation: two fast swipes earn the finding at 60 and 30 Hz; slow 1.5 s sweeps never tear and integrity stays 0.998), unique readouts capped at three with AA plates, gesture uniforms that restart from keyframes, a governor that starts at the DPR cap and reads the real refresh, still frames that are seeded and clean, pinch-zoom kept, cheaper resize and style work.

- v1.2 (Fable-overseen acceptance; deterministic 60 fps captures on SwiftShader, pure-model simulations at 30-144 Hz):
  - Thickness: v1's chunky, distinct points at 262k. GL 1440x900 dpr 2: luma 28.1, tube FWHM 3.30 px, visible width 6.09, 273 resolvable points, HF .159 (v1 25.8 / 3.21 / 5.42 / 334 / .148; v1.1 had 134 points). Canvas2D FWHM 4.33 (v1 4.23).
  - The hand: measured across the view ray, so the face under the pointer feels it (v1.1 moved it 0.0 px). A 1000 px/s pass changes 958-4,745 px of the cage vs hand off (v1.1: 229-700); a 180 px/s reading pass 300-670 px.
  - Integrity ledger: slow pass .998 (no event), click .915 (silent at all 97 tested positions), fast pass .886, brisk .860, two passes .737, 3 s scrub .392, 8 s scrub .142, within .013 at 30/60/72/75/120/144 Hz. One second after the last stroke the reset fires: the ember flares, RESTORING decodes, a ring leaves the ember across the disc and seals the breach, the reading counts up once (35 % of the deficit) as it clears the limb, then heals with a 0.85 s half-life. An interrupted reset keeps what it healed. Tears and the finding are unchanged.
  - Bloom budget (HDR read-back, 4x4 blocks in the 0.5-1.2 R annulus): idle max 0.544 (ember only); brisk passes <= 2 blocks over 0.8; press <= 1; the reset ring <= 3; a governor row-shed changes light by <= 1.9 % per frame.
  - No text moves: every instrument field keeps one position through STANDBY, TRACKING, RESTORING, PURPOSE and the finding; row letters 0.000 px. Modals during a reset keep the word and never show a false "all clear". The contact form code is byte-identical.
  - Known: on GL the dimmed ring's centroid at the limb crossing measures 0.79 R (0.95 R on Canvas2D); it travels outward and reaches the limb as designed.

- Light pass (v1.3 candidate; Fable-overseen: igloo X-figure study, ember diagnosis, Fable spec and review, adversarial code review): the ember is a light inside the cage. Only particles nearer than it cover it, soft across its depth, read from this frame through a bounded-alpha penumbra; it lights the lattice on each grain's sphere normal; the halo's front half is glow in the air over the near struts. Measured (deterministic, 1440x900 dpr 2, vs v1.2): back struts let the ember through 100 % (v1.2 5 %), front struts 57-62 % (a dim, never a cut: floors core 19 %, halo 57 %); core visible 100 % through a brisk pass (v1.2 49 %); hard steps at the core 6/4 (v1.2 155/149 neighbouring-pixel jumps > 0.5); back-strut warmth R/B 1.18-1.41 (v1.2 0.74-0.94), near struts 0.72-0.77, rings beyond 0.42 R within +0.012 of v1.2; the reset flare raises the warmth behind the core by +0.10 to +0.21; a torn cage dims it (-0.11). Bloom budget, thickness (luma 28.4, sparks 249, HF .157), the ledger, the finding and the hand are unchanged; the sim shader's logic is untouched. Canvas2D mirrors it (core luma within 1 %). The no-JS poster and the local QA stills are re-baselined on this look (A6 re-baselined post-light).
- Rows update (2026-10-13; Fable spec, Opus build; production and `VITE_DEBUG_HOOKS=1` builds, Chrome on the RTX 4070 Ti): the owner's tagline and thirteen words, exact wording above 640 px. No horizontal overflow and no vertical scroll at 17 widths from 320x568 to 1920x1080 (incl. 800x600); one line per row from 1201 px (942 / 841 px), 4 + 3 and 3 + 3 lines from 641 to 1200 px, phone short forms at 640 px and below except Surveillance, which keeps the owner's word (row 1 then runs 3 + 2 + 2; 320x568 still does not scroll); every line centred to 0.01 px; no dangling dots. Each of the seven row-1 words lights its own 8 class nodes (WebGL2 and Canvas2D), u_classAmp reaches 1 in 204-272 ms, the 1440 row pins the anchors 40/13/44/50/24/48/22 and prints each class's own reading; leave clears all of it. Row-2 words tighten the lattice only. Text and dots move 0.000 px on hover and touch (1440, 1024, 390, 320). The finding still latches on a Surveillance (CAM) node after two tears, once per load (browser, and the pure model at 30/60 Hz; resting at each front node after two passes latches it at 22 of 25, as before). No console messages or CSP violations across hovers, both panels, ?still, reduced motion and phone taps; CSP unchanged; contact form code byte-identical. Phones up to 700 px tall use the compact layout (the caption keeps 24+ px above the cage at 375x667: 50 px, and 67 px at 360x700); 390x664 and 393x659 (iPhone 12-15 Safari with toolbars) no longer scroll.
- Short landscape (2026-10-13; Fable spec, Opus build; `VITE_DEBUG_HOOKS=1` and production builds, headless Chrome, Canvas2D): the page never scrolls at any size now. Landscape screens up to 600 px tall put the cage in a left column and the copy in a right one, each centred, the pair 10 px above the middle. No overflow and no page movement by wheel, script or touch pan at 31 sizes from 480x320 to 2560x600 (the real phone viewports 724x331, 750x346, 740x304, 808x370, 814x386, 851x337 among them; the layout fits from 280 px tall); cage = clamp(150, min(62svh, 38vw), 300) within 0.1 px; wordmark on one line; every copy line centred in its column within 0.02 px; short forms only at 640 px and below, full words as 3 + 2 + 2 / 3 + 3 to 1023 px and 4 + 3 / 3 + 3 above. One caption above the cage, at least 8 px inside the screen and left of the copy column at every size, for every row-1 reading (the longest are set as two lines below ~600 px wide). Text and dots 0.000 px on hover, tap and with either panel open; the contact panel scrolls by touch inside itself (the send button reachable at 304 px tall), the verse fits without scrolling, Escape and a tap outside close, focus returns. Portrait and desktop identical to release-interim (rects and styles of every stage element, `?still=1` screenshots byte for byte, 10 sizes); rotation and window resizes keep the cage on its anchor; no console messages or CSP violations; CSP unchanged. The contact fields are 16 px in this layout too (every iPhone held sideways is 724-932 px wide, past the <= 600 px rule, and iOS Safari zooms the page when a field under 16 px takes focus): 16 px at 12 landscape sizes from 480x320 to 1280x600, the surface 8 px longer, the send button still in view at its end; portrait and desktop unchanged. Not yet tried on a real iPhone.

**Not yet measured on real GPUs.** SwiftShader verifies the image, not the frame rate. Run `tools/bench.html` on a typical laptop and phone, and open the site with `?debug` to read fps, tier, backing scale and particle rows. The governor lowers resolution, then particle count, if frames run long.

- Contact backend, 13 October 2026 (branch `contact-supabase`): enquiries are stored in a private Supabase table instead of being emailed. Backend tests: 35 passed with a stubbed database (the 24 earlier tests adapted, 11 new), nothing stored. The migration was proved offline on PostgreSQL 16 with Supabase-like roles under both the 2026 and the older default grants (`supabase/verify/offline-pg16.sh`, output identical to `offline-expected.txt`), applied through Supabase CLI 2.120.0 `db push`, and linted with the CLI's security advisors (two expected INFO findings, no WARN or ERROR). After the security review the same day, `public.submit_enquiry` also refuses new enquiries once 300 arrived in 24 hours (SQLSTATE `PT429`); offline, a flood of 1,000 maximal enquiries stored 300 (about 5 MB) and refused 700, and `db push` plus the advisors gave the same results. The contact form code and copy in `src/main.js` are unchanged.

- Contact go-live, 13 October 2026 (live as `sentinel-v1.3.5-live`): the live lockdown checks pass (rows 1-14), the key-free probes are all ok, a deploy-check enquiry through the deployed Worker was stored exactly once and byte-exact and then deleted, a tokenless post is refused now that Turnstile is enforced, and network restrictions refuse direct Postgres while the SQL Editor still answers (details: `docs/CONTACT-SUPABASE.md`, As deployed). **Open:** one enquiry sent by the owner from a real browser on www.twentynineeleven.net and read back in the Table Editor (headless Chrome is given Cloudflare's interactive check).

- Round two, mobile: the bullets on phone and desktop (R2.5 independent verification, 18 October 2026; branch `claude/mobile` at `a2c3af8`
  against round one's accepted `claude-round1-20261017` = `45bcbe8`; MOBILE-SPEC 10 end to end with its binding owner answers of 16 October;
  nothing pushed, merged or deployed). Fresh production and `VITE_DEBUG_HOOKS=1` builds of the exported tree, byte-identical to the
  worktree's `dist` / `dist-debug`; real GPU (RTX 4070 Ti SUPER) through `gpu-run.sh` and SwiftShader / Canvas2D through `browser-run.sh`,
  one browser at a time, every run under 2 minutes. Evidence: `.review/mobile/round2/r25/` (`out/` logs and JSON, `tools/`, `owner/`, `blind/`).
  - Timing (10.1; real clock, real GPU; phone 390x844@3, desktop 1440x900@2; all 13): ink, underline, caption plate and thread on frame 1
    (14-18 ms); every entrance completes on a 134 ms tap; exits 1-19 ms after `max(down + 1800, end + 700, decoded + 900)` (taps), 2-18 ms
    after the hold formula (1 s holds), -3..+14 ms of `leave + 400` (2 s hovers); exit length = entrance + 15-34 ms on the real clock and
    entrance + 1 frame frame-locked, envelope r .999-1.000; desktop gate: plate and thread at 256-264 ms; sweeps at 500 px/s: 0 signatures,
    threads or captions, ink on all 13 words; corridor: exit at off + 400 (-10..+13 ms), never after leave + 4000; hand-offs: the new
    thread on the hand-off frame, its entrance at arrival (phone 0 ms, desktop 0-84 ms, cap 120), the old at 1.6x, the phone plate 1.000;
    slides: a 120 ms rest never hands off, 180 ms does (same line); slide-off exits at release + 400 (0-17 ms) and wakes no other bullet;
    captions decoded at full for 1317-1985 ms (touch) and 1767-1801 ms (mouse) before the reverse, the name line 50 % at 96-100 ms and full
    at 232-249 ms; a touch while lit never lowers the level and reads on; the dots stay dark and the camera still under a finger.
  - Distinctness and repetition (10.2; the audit's strips + analyze_strips, real GPU, frame-locked, the control pages identical): phone tap
    img median .094, max .471; four pairs over .35 (Media-Design .471, Code-CNC .400, Access-Automation .395, Spatial-Code .361); mot max .372
    (Vision-CNC); emap median .291, over .60: AI-Design .775, AI-Media .73, Vision-Design .625. Desktop `iso` img median .075, max .535
    (Media-Design, Vision-Media .47); mot median .507 over the whole window (59 pairs over .35), .148 before the control page's idle drift
    (8 over). `isotap` reads 0 everywhere: its 83 ms synthetic brush never passes the 250 ms gate (by design), so it measures nothing.
    Two taps 2.5 s apart (own light vs its muted twin): img -.04 to .52 (gate .60), a different caption every time. Brightest features: the
    nearest pair 0.087 R apart (Applied AI / Access control; gate 0.25), seven above +10 deg (Probe, Route, Seal's latch, Relays, Resolve,
    Aperture, and Edit's faint rise). Blind naming: not run (the verifier has read the spec); the caption-masked, shuffled pack is in `r25/blind/`, its key apart.
  - Visibility (10.3): own share of a phone tap 1.00 for all 13 (the hand is muted on the touch path). Phone floor (own light vs muted
    twin, 390x844@2, device px; real GPU, SwiftShader within 0.1 pt): Probe 4.8 % / 1100 ms, Route 5.1 / 1000, Seal 4.7 / 933, Watch 5.6 /
    800, Relays 4.4 / 1033, Section 4.6 / 1600, Resolve 29.5 / 2900, Aperture 5.0 / 1300, Compose 4.2 / 867, Frame 11.3 / 1867, Edit 18.1 /
    1733; **Toolpath 2.5 % (fails)**; at the 2:1 sample Watch and Compose hold 4 % for only 267 / 333 ms. Ceiling: none above 29.5 %.
    Cue: held luma +0.3 to +1.4 %, 0.2 % of the disc changed, ridge R/B shift +.16 (gate +.10 to +.40). Desktop iso snr .41-1.60 for all 13
    (gate 2.0-5.0: not met). Bloom: phone <= 1 HDR block held and passing, desktop 0. Canvas2D twins (phone): every word but Toolpath (2.4 %)
    above the floor.
  - Owner rules and hygiene (10.4): text 0.000 px in the spec's phone and desktop tours (13 taps, a hold, a slide, a slide-off, repeats, a
    hand-off, a gap tap; dwell, sweeps, corridor) in default, reduced motion, `?still=1` and pause, on GL (production and test builds, real
    GPU) and Canvas2D, and per word on every renderer and policy (GL phone and desktop, Canvas2D phone and desktop, static); 0 console
    messages, 0 CSP violations, 0 outside requests everywhere (production GL 1440, GL 390, Canvas2D 1440, static, still, reduced motion);
    CSP meta byte-identical to round one, no `style=` in the markup, every new duration named in ms; the production build ignores every test
    knob (`?media=key`, `?living`, `?tier`, `?gl`, `?debug`, `?quality`, `?notimer`, `?shield`, `?tune`: the same picture and caption) and
    has no `bullets.state`, `forceGov`, `TONE_K`, Key readings or tune lab; AX tree and Tab walk identical to round one (58 / 56 nodes),
    bullets with no role, tabindex or click listener, captions under `aria-hidden`; still / reduced / pause: the canvas unchanged through all
    13 taps, the caption at once and plain, held 1.8 s, gone after, no animation frame after the touchdown's one (round one requests the
    same one and changed the canvas on 3 of 13 taps); the canvas pixel-identical to round one at rest, under a desktop cage hover and after a
    phone cage tap (production GL on the GPU, production Canvas2D, test builds GL and Canvas2D); contact form (endpoint stubbed) and verse
    open and close; tilt keeps the lean through a bullet tap; the static tier's phones get the caption, desktops ink only; `npm run check`
    35/35. `git diff --stat` also lists `sentinel.js`, `style.css` and `vite.config.js` (recorded departures).
  - Centre light (10.5, real GPU, 900,280, each held vs none): whole core 1.0005-1.0066 of none, blurred split 0/36, ring_min .922-.930;
    own light inside 0.24 R 0 for six, Watch 0.7, Cue 0.2, Compose 1.9, Relays 3.1, Section 7.1 luma max (mean <= .04); Edit 13.6 max / -0.4 mean (its
    permitted grain size), Applied AI 42.9 / +1.6 (its motion term).
  - Budgets (10.6): RENDER program 192 uniform vectors (round one 126; limit 200); GL phone tier (real clock, timer query, 18 samples):
    rest +0.022 ms, two signatures held +0.038 / +0.056 ms (limit +0.30); the 1440@2 desktop is not resolvable on this machine (IQR 0.4 ms);
    main thread per touch: desktop max 1.9 ms, phone at 4x CPU max 4.6-6.3 ms (phone 1x p50 3.6-4.5 ms, round one 2.3-2.7); 30 s phone tour
    at 4x: no long task, no governor change (GL and Canvas2D, as round one); heap after 50 taps +704 KB (round one +686); Canvas2D twins
    0.05-0.24 ms a frame at 3000 sprites (7 of 78 moments over 0.2 ms); **bundle JS 115,958 + CSS 6,671 B gzip -9 = +9,638 B over round
    one (the +6 kB budget is exceeded by 3,494 B)**.
  - Also: the governor's freezes hold on phones at step >= 1 (hold motions still, entrance, exit and caption frame-identical), not on desktop;
    Canvas2D one-frame jumps as recorded by R2.4's fix (the seven tone twins 10,430, Route's strokes 19,315); 16-slot stress sessions (seeds 7,
    11): 0 invariant violations, idle after; interruptions (hidden tab, panel at 2x, rotation, pause) clear as specified; the claude/form merge
    (one two-line conflict in `canvas2d.js`, resolved as recorded) builds and plays all 13 (Canvas2D test build; GL and production spot checks) with 0 console
    messages, text 0.000 px.
  - Not met, for the lead: the bundle; Toolpath's phone floor; desktop snr; the img / emap pairs above (Media-Design .471 and AI-Design /
    AI-Media emap are past the +.05 band; the rest need the lead's by-eye sign-off); desktop `mot`; the peak-feature rules; the percussive
    steps over .05 a frame (Probe .56-.78, Relays .33-.53, Route's node flashes .07-.11, the thread's 50 ms ramp .5); the desktop GL budgets
    (unresolvable here); the Canvas2D cost at its edge; blind naming. No defect was found: every other difference from the spec is one of the
    departures recorded in `docs/ai/STATE.md`.
  - **The lead's review and rulings** (Opus lead, 18 October 2026; MOBILE-SPEC 10.2's by-eye sign-offs; evidence in
    `.review/mobile/round2/lead/`: own-light maps per word from the 13-up frames (each word against the median of all 13 at the same
    instant), native-resolution rest / held crops, and the lead's own short real-GPU run on the real clock, 390x844@3 with an iPhone UA, the
    debug build: tier iphone, WebGL2, 12 gestures, 0 console messages, 0 outside requests; clip `r25/owner/r25-lead-gpu-look-phone.mp4`).
    - By eye, the interaction is right: a tap is acknowledged at once, the caption names the service and holds legible, the cage answers,
      and everything leaves the way it came. Second visits show another route, cue or cut with a new reading; a touch while lit
      re-decodes in place; exits are graceful (Route retracts leaf to root, Cue cools, the caption decodes backwards). The 13 own-light
      maps are 13 different shapes. At phone size Route, Relays, Design, Watch, Cue, Section and Frame read clearly; Probe, Seal, Aperture
      and Compose are faint and carried by their lit node; Applied AI shows only in motion; **CNC & fabrication does not read** (its head
      sits at the same +1.0 cap as its cut, so there is no hot point, and the cut on the bright lower strands is faint).
    - Signed off by eye (inside the +.05 band): Code-CNC img .400 (a module of cell edges assembling, lower right, against a four-leg path
      at constant feed, lower centre), Access-Automation .395 (one closed ring against eight switched leads with their nodes),
      Spatial-Code .361 (a horizontal band against a module), Vision-CNC mot .372 (a ring round the light against a path below it),
      Vision-Design emap .625 (a ring brightening against six rings dimming).
    - Past the band, restated: Media-Design img .471, AI-Design emap .775 and AI-Media emap .73 are whole-field pairs the metrics read as
      one "mostly dimming" mode; by eye they differ (letterbox caps, a simpler drawing, a rolling texture). They pass on the lead's eye and
      go to the owner's; Key stays behind `?media=key` as Creative production's fallback.
    - Rulings: the bundle is re-budgeted to +10 kB (10,240 B) for mode `speak` (now +9,638 B); Canvas2D is not split into its own chunk.
      Toolpath is **not** accepted and the floor is not restated: its head becomes a crisp spark above the cap in the owner's tuning round
      (GL and its Canvas2D twin; target the floor). Desktop snr / mot: the desktop gains stand for this round (the harness's idle-drift
      artefact as R2.3 found it; by eye the desktop mosaic's maps differ). The +10 deg rule applies to a shared brightest point only:
      node-placed features (Seal's latch, Route's destination, Relays' nodes, Probe's first node) may sit high; Applied AI has no point
      feature, so its 0.087 R pair is noise. Percussive steps (Probe's knocks, Relays' switches, Route's node flashes, the thread's 50 ms
      ramp) are a recorded exception; smooth signatures stay within .05. `isotap` is dropped (the real touch path is hand-muted, so the
      tap gate covers it). 10.3 samples device pixels (Watch and Compose pass). Canvas2D's 0.22-0.24 ms moments are accepted as borderline,
      to watch on a real phone. The desktop GL timer gates move to a real-device check before release. `sentinel.js`, `style.css` and
      `vite.config.js` stay as recorded departures. Blind naming is still to run with a fresh reviewer (`r25/blind/`, key apart).
  - **R2.6, CNC & fabrication** (Opus implementer, 18 October 2026; `8992c10`; evidence in `.review/mobile/rc/cnc/` (`out/`, `tools/`,
    `owner/`); real GPU through `gpu-run.sh`, SwiftShader / Canvas2D through `browser-run.sh`, one browser at a time). The head is a
    crisp warm-white spark and the cut cools behind it (white-hot, dawn, a straw heat tint); all of Toolpath's light sits above the
    +1.0 cap; phone legs run through 2 or 3 crossings (4.6-5.0 rad) at 3.8 rad/s. Phone floor (10.3, 390x844@2, device px): **4.38 %
    for 900 ms** (R2.5: 2.50 %; SwiftShader 4.43 / 900); Canvas2D 6.55 % for 1967 ms (2.19 %), core 0. Bloom: phone 1 held / 2 passing,
    desktop 0 / 1 (the spark alone; the cut 0). 10.2 (CNC + control re-captured, the other twelve R2.5's identical bins, control
    byte-identical): tap img max .400 -> .381 (Code-CNC, inside the signed-off band), mot .372 -> .119 (Vision-CNC .059), emap .407 ->
    .421; desktop iso img .339 -> .302, mot .814 -> .663, emap .457 -> .397; repeat at 2.5 s img .511, new captions; brightest point
    (-0.34, -0.63) R, >= 0.45 R from the other twelve. 10.5: core 1.0005, nothing inside 0.24 R, ring_min .922, split 0/36. 10.1 (real
    clock): acknowledge 14-18 ms, exits at their formulas +1..+16 ms, exit = entrance + 1 frame (env r .9996-.9999), hand-offs within
    .05 a frame (Toolpath's head <= .039). 10.4: text 0.000 px, 0 console / CSP / outside on every renderer and policy tried, pixels
    identical to R2.5 at rest and under cage interaction, production ignores every knob. 10.6: RENDER 193 uniform vectors, phone GL
    two held +0.031 ms (= R2.5), Canvas2D 0.10-0.20 ms, **bundle +10,185 B (55 B under the +10,240 ruling)**. The claude/form merge:
    the same two conflicts (`docs/ai/STATE.md`, `canvas2d.js`), resolved as recorded, builds and plays (197 uniform vectors in the test
    build, CNC 4.83 % for 1067 ms). Departures and open items: `docs/ai/STATE.md`, R2.6.

- Release candidate v1.7, 18 October 2026 (branch `claude/rc-v1.7`: `claude/form` `9070709`, the v1.6 source, with round two at R2.6 merged
  and one integration fix; evidence in `.review/mobile/rc/integrator/`; real GPU through `gpu-run.sh`, SwiftShader / Canvas2D through
  `browser-run.sh`, one browser at a time):
  - The merge: the two recorded conflicts (`canvas2d.js`, the internal record), resolved as recorded. The fix: round two's node sprites
    (and CNC's spark) dim behind the form pass's smoked glass like the strands they sit on (a back node 153 -> 106 luma; front nodes
    within 1.2).
  - What the nearer camera can move: phone captions identical to round two at 390x844, 375x667, 320x568, 844x390 and 568x320, with and
    without safe-area insets (0 off screen, 0 over page text); thread start points <= 1.65 px, the 64 nodes <= 3.5 px, desktop readings
    <= 3.53 px with the same nodes, sides and hand-off frames; the cage's own readouts identical to v1.6.
  - The form pass holds: rest frames and depth splits pixel-identical to v1.6 (desk, phone, Canvas2D), front/back 1.10/1.15/1.20 (desk),
    flip-test dominance 1.761 desk (the clip identical to v1.6's) and 1.783 phone, front wins 100 %; the eclipse as v1.6 (desk whole .947,
    ring_min .859, 0/36 splits; phone ring_min .935); the centre light within +0.8 % with every signature held, splits 0/36.
  - Not met: the phone visibility floor (4 % of the cage for 700 ms). The smoked glass dims the light six signatures put on the back
    half: on WebGL2 Penetration testing 3.5 %, Access control 3.9, Surveillance 4.1 (100 ms), Automation 4.0 (33 ms), Spatial design 3.3,
    Computer vision 3.5 (round two alone: 4.4-5.6 %); on Canvas2D Surveillance, Applied AI and Computer vision. Smoke off restores them;
    the lead's ruling is pending.
  - Text 0.000 px and 0 console / CSP / outside requests on every renderer and motion policy tried; canvas and layout identical to v1.6
    at rest and under cage interaction; production carries no test hooks, its CSP meta is byte-identical to v1.6's, no `style=`;
    `npm run check` 35/35; RENDER uniforms 197 of 200; bundle JS 117,900 + CSS 6,671 B gzip -9 (v1.6 + 10,250 B).

- RC polish (R2.7), 18 October 2026 (branch `claude/rc-v1.7`, `e009d9b` on the RC `ccd7092`; evidence in `.review/mobile/rc-polish/opus/`;
  real GPU through `gpu-run.sh`, CPU browsers through `browser-run.sh`, one browser at a time). The lead's ruling on the phone floor: the
  signatures' own light takes the smoked glass at half its optical density (`FORM.sig` 0.5: x.49 at the back centre, the dust x.24), on
  WebGL2 (grain light, node sprites, CNC's spark) and Canvas2D (the twins, node sprites, and the spark, which had no glass before).
  - Phone floor (390x844@2, WebGL2, device px, vs a muted twin), the first and second variant of every word, at four phases of the dust's
    flow: **all twelve pass, 96 / 96 runs** (shortest 867 ms, peaks 4.3-24 %); the RC failed eleven of these (Penetration testing, Access
    control, Surveillance, Automation, Spatial design, Computer vision, Networks' and CNC's second variants). Cue keeps its own gate.
    Phones only: Surveillance dims its room a little more (0.33), Networks' line glow 2 px at 0.45, Automation's leads 1.0 rad, Spatial
    design's band 0.14 R; CNC's planner ranks every path (the first cut unchanged; the second off the limb). Canvas2D: six below (the RC
    nine; none new).
  - Depth: a back-half signature keeps 0.61-0.80 of its unglassed light on phones (0.65-0.79 desktop; the RC 0.37-0.66), a front-half
    one 0.97-1.00: still dimmer than its front twin. Desktop: no signature above round two alone x 1.07 (those three are the RC's camera).
  - Bloom within the gates and as the RC (phone at most 1 held / 2 passing, CNC); centre light: whole core within +0.8 %, splits 0/36,
    ring_min >= .923, no signature light inside 0.24 R for eleven (the mask now reads the grain's drawn, on-screen radius; Applied AI
    and Design keep R2.5's recorded motion / grain-size exceptions); hand-off steps as recorded; distinctness better than the RC (phone
    tap img pairs over .35: 4, the RC 8; max .515 Media-Design, as the RC), repeats at 2.5 s img <= .53 with new captions.
  - CNC: the planner's long task at load is gone (its first plan, cold, about 93 -> 24 ms at 4x CPU on a phone, 9.5 ms with the legs
    cached; idle callbacks <= 44.6 ms, no long task the RC does not also have); the spark fades out and in over ~200 ms passing the
    centre light (largest one-frame step .15, was .81).
  - Text 0.000 px, 0 console / CSP / outside requests on every renderer and motion policy tried; rest and cage-interaction pixels
    identical to the RC; production carries no test hooks and ignores every knob, CSP meta byte-identical, `index.html` as the RC;
    `npm run check` 35/35; RENDER 197 uniform vectors; bundle the RC + 560 B (round two's part 10,810 B over live, under the lead's raised
    +11,000). Open: Canvas2D's floor, the four phone re-tunes and CNC's new second cut for the lead's eye, blind naming, a real phone.
  - Verified (verify-r1, own builds of `53cc594`, byte-identical to the worktree's): PASS, no blockers. Phone floor on WebGL2 120 / 120
    runs at five phases (lowest sustained share 4.08 %, shortest run 867 ms); CNC's variant 2 holds 1067-1133 ms; no planner long task
    at load (idle callbacks 27-32 ms at 4x, the RC 94-98); the spark's largest one-frame step .153 (the RC .804), light added inside
    0.24 R by CNC 1 luma (the RC 30); every other gate as the RC or better.
  - Lead review (Opus; Fable unavailable), by eye on the 13-up and before / after clips, native-resolution crops of both, and one
    real-GPU look of the lead's own on 3119 (390x844@3, tier iphone, frame-locked, live vs a muted twin; Spatial design, Computer
    vision, Penetration testing, CNC): the signatures' light stays inside the strands (a band, a ring, a lit disc, node points, the
    spark), not laid over the glass; the RC and the polish are hard to tell apart at native size except that back-half light is a
    little stronger; a back-half signature still reads behind. CNC's spark fades out over ~100-150 ms going behind and comes back on
    another strand over ~100 ms, with no blink or pop. Accepted: `FORM.sig` 0.5 (the most glass that holds every word on both variants;
    0.6 drops Penetration testing and Spatial design, 0.4 thins the depth step).
  - Lead rulings on the verifier's findings: (1) the phone floor is gated on WebGL2, the renderer every current phone with a GPU gets;
    Canvas2D (no WebGL2, a software GPU, or a GL failure) is a fallback held to working, legible and no new regressions; six Canvas2D
    runs stay under the floor, none new; Applied AI v1 and Computer vision v1, which passed in round two alone, go to v1.8 (the
    signature share exempt from Canvas2D's doubled smoke, or their own Canvas2D gains). (2) The plan cost corrected above. (3) Thin
    margins (Penetration testing, Custom software, CNC v2, Access control at 4.08-4.30 %) accepted; a real phone decides, and phone
    gains only move if it reads under. (4) CNC's second visit (img .41-.53, gate .60) accepted on the numbers, for the owner's eye.
    (5) Surveillance's phone room dim 0.33 accepted: the room going dark round a searchlight is the signature. (6) Penetration testing
    adds up to +8 luma inside 0.24 R on phones (round two alone +7): recorded with the Applied AI and Design exceptions. (7) Networks'
    hairlines never take the glass (as the RC and round two): the boldest signature on phones, for the owner's eye; v1.8 may give them
    `F^sig` as the node sprites have. (8) The bundle: the +11,000 B cap is round two's own share over live (10,810 B, 190 B left); over
    round one 11,508 B, within the combined 11,000 + 750.
