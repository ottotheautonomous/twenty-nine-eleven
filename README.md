# twenty nine eleven

A centered single page for security, bespoke technology and multidisciplinary design. **Sentinel**: a geodesic perimeter of cold silver light, ten great circles woven into a cage with real gaps, held around one small warm ember. The cage is the perimeter; the ember is what is kept. The visitor's cursor is the probe: where it rests, the lattice notices it; where it sweeps, the lattice tears open in fluid streams and the ember's warmth leaks through the breach; where it settles, hairlines lock onto nearby nodes and print what a penetration tester would read there (documentation-range addresses only). Integrity is a ledger: one fast pass costs about 0.11, a sustained attack can drive it below 0.2. A second after the hand stops, the perimeter re-forms: the readings retract, the deficit holds, releases once and then the corner instrument climbs slowly back to `INTEGRITY 0.998`. Once per visit, after two tears, one reading turns red: a finding on a test range.

Every scene input is a [Motion](https://motion.dev/) value and the render loop runs on Motion's frame scheduler. The capability rows are plain text with per-letter light that the scene answers; text never moves. No header or footer. The closing colophon, “Plans for hope and a future”, references Jeremiah 29:11; clicking it opens the full verse (New International Version; Biblica's copyright notice is in `public/third-party-notices.txt`) in a panel that springs from the ember. The ember exists before the walls and every tear heals.

**Website:** [ottotheautonomous.github.io/twenty-nine-eleven](https://ottotheautonomous.github.io/twenty-nine-eleven/)

The form submits directly to a Cloudflare Worker. The Worker checks the request (allowed origin, rate limits, bot check, validation) and stores the enquiry — the name, email address and message you typed, a random submission reference and the site it was sent from — in the owner's private Supabase database, where only the owner can read it. Nothing else is recorded: no IP address, no browser details, and the Worker keeps no log of enquiry contents. Visitors stay on the page. Success appears only after the database has accepted the enquiry; errors retain the draft. No email-app handoff, analytics or third-party font requests.

**Delivery status:** the frontend is ready; storing enquiries requires the Supabase project and the Worker deployment in [DEPLOY.md](DEPLOY.md) (full runbook: [docs/CONTACT-SUPABASE.md](docs/CONTACT-SUPABASE.md)). Do not call the form operational until a real submission appears in the owner's table.

## Run locally

```sh
npm ci
npm run dev
```

Node.js 22.12 or later is required. Production checks:

```sh
npm run check
npm run contact:check
npm run build
```

`check` exercises the contact backend with a stubbed database; `contact:check` packages the Worker without publishing. Neither stores anything. `build` produces the static site in `dist/`. The database migration has its own offline proof: `bash supabase/verify/offline-pg16.sh` (local PostgreSQL 16, no network).

The three-line **Resources** control beside the motion switch opens the field manual. The public destination is the Apple Security Guides site. To test the redesigned guide locally, start its preview on port 4173, then run this from the Twenty Nine Eleven checkout:

```sh
FIELD_MANUAL_URL=http://localhost:4173/ VITE_CONTACT_ENDPOINT=http://localhost:4191/api/contact npm run dev -- --port 4191 --strictPort
```

## Hosting

- The GitHub Pages workflow builds and publishes `dist/` on pushes to `main`.
- The Cloudflare Worker lives in `worker/index.mjs`; it answers at `https://twenty-nine-eleven-contact.twentynineeleven.workers.dev/api/contact` (ottotheautonomous Cloudflare account, `wrangler.jsonc`). Enquiries are stored in the owner's Supabase project (`supabase/migrations/`); its URL and key exist only as Cloudflare Worker secrets.
- The GitHub repository variables `CONTACT_ENDPOINT` and `TURNSTILE_SITE_KEY` feed the Pages build; after changing either, rerun the Pages workflow.
- No custom domain is attached to Pages yet. Domain DNS remains a separate setup step.

## Share with Michael

Open this repository while signed in as `MichaelJamesHofer` and choose **Fork**. In the new repository, open **Settings → Pages → Source → GitHub Actions**, then run **Actions → Publish GitHub Pages → Run workflow**. Relative assets and both accounts' contact origins are already supported. No transfer or Cloudflare change is required to preview from Michael's fork.

Once the fork is authoritative, use that copy for future changes and Cloudflare deployment. The contact server needs only one deployment.

## Adjust

- `index.html`: company copy, services, form labels, the corner instrument and the static poster.
- `src/style.css`: composition, type scale, colour tokens, readouts and fallback states.
- `src/main.js`: entrance, pointer/touch/keyboard/idle, press and tap, rows feeding the scene, pause, one dialog controller for the contact ("authorize") and verse ("purpose") panels, validation and submission.
- `src/verse-light.js`: wraps the verse into words so light can read across it.
- `src/scene-state.js`: the shader uniforms and the Motion values bound to them.
- `src/scene/constants.js`: every tuning constant (lag chain, exposure, orbit, ember, integrity, colours).
- `src/scene/shape.js`: the lattice (R2 order), the 64 nodes, their seven classes (one per row-1 word, anchored under it) and their readouts.
- `src/scene/model.js`: the GL-free interaction model (lag chain, trail grid, integrity, exposure, plexus, greet/lose, dwell, finding).
- `src/scene/webgl.js`, `particles.js`, `fluid.js`, `bloom.js`, `glsl/*`: the WebGL2 pipeline (fluid, GPGPU particles, trail, ember, bloom, composite).
- `src/scene/canvas2d.js`: the same scene drawn with Canvas2D sprites when WebGL2 is unavailable.
- `src/scene/sentinel.js`: tier selection, resolution budget and governor, the Motion frame loop, context loss.
- `src/text-motion.js`: per-letter Motion waves, label illumination, underlines and separator feedback.

QA flags: `?debug` (readout and `window.__tne`), `?gl=force` (use WebGL even on software renderers), `?tier=xe|uhd|android|iphone|c2d`, `?still=1` (the composed still), `?quality` (disable the governor), `?shape=0` (six-circle lattice).

The static poster `public/sentinel-still.webp` is the real settled WebGL frame, rendered headlessly with `?gl=force&still=1` and cropped to the anchor box plus 13 %. Regenerate it after changing the look.

Performance has not been measured on a real GPU yet. Open `tools/bench.html` on a typical laptop and phone (serve the folder, or open the file directly on the laptop) and run the quick sweep; its `points`-vs-count and `fluid`-vs-iterations rows set the start tiers in `src/scene/sentinel.js`. Third-party licences for the scene code are in `public/third-party-notices.txt`.
