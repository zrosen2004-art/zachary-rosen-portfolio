# Zachary Rosen — Portfolio

A single-page portfolio site: product design, mechanical engineering, digital
fabrication, drawing, and graphic design. Static HTML/CSS/JS with three
hand-coded WebGL scenes behind the hero. No build step, no framework, no
runtime dependencies beyond a vendored copy of three.js.

## Structure

```
public/            → everything that gets deployed
  index.html       → the whole page
  styles.css       → design system + all section styles (dusk palette)
  main.js          → scroll reveals, progress bar, parallax, marquee
  scenes.js        → the hero's three switchable 3D scenes (ES module)
  favicon.svg
  assets/          → 48 project images
  vendor/          → three.js + BufferGeometryUtils
vercel.json        → static config: serves public/, cache + security headers
project/           → original Claude Design prototype (source of the design)
chats/             → design conversation that produced it
```

`project/` and `chats/` are kept for provenance and are **not** deployed —
`outputDirectory` in `vercel.json` points at `public/`, so the personal files
under `project/uploads/` never get published.

## Running locally

Needs a real server (the hero uses ES modules + an import map):

```bash
cd public && python3 -m http.server 8000
# → http://localhost:8000
```

## Deploying

Push to the connected Git repo, or:

```bash
npx vercel --prod
```

## Notes

- **Palette** is dusk: navy `#0a0e1d` with an amber `#ff9e64` accent, defined
  as custom properties at the top of `styles.css`. Changing `--accent` there
  restyles the whole site.
- **Hero scenes** live in `scenes.js`: `heroCityScene` (dusk metropolis, camera
  descends as you scroll), `heroFabScene` (fabrication lab with 3D models of
  the lithophane lamp, modular seat, and salt tool), and `heroGraphicScene`
  (carousel of the real graphic-design work). The pill buttons cross-fade
  between them. If WebGL is unavailable the canvas is replaced by a gradient.
- **Motion** respects `prefers-reduced-motion`; scenes render a single frame
  instead of animating.
- **Videos**: the LED Stadium and Modular Seating clips are Google Drive
  embeds. They must be shared as *Anyone with the link* or visitors will see a
  sign-in screen, and Drive's player cannot autoplay. Self-hosting the two MP4s
  under `public/assets/` and swapping the `<iframe>`s for
  `<video autoplay muted loop playsinline>` is the fix if autoplay matters.
- **Social preview** (`og:image`) points at `assets/p30-1.jpg` with a relative
  URL. Once the site has a real domain, make those `og:image`/`twitter:image`
  URLs absolute for reliable link unfurling.
