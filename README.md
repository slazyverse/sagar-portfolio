<div align="center">

# Dive into Sagar

**A portfolio you scroll down into: 3,800 metres of ocean, drawn live in your browser.**

*Sagar* means *ocean*. People touch the surface; I work on the layer underneath.

[![Live site](https://img.shields.io/badge/live-dive--into--sagar.vercel.app-0b7285?style=for-the-badge)](https://dive-into-sagar.vercel.app)

[![Build](https://github.com/slazyverse/sagar-portfolio/actions/workflows/build.yml/badge.svg)](https://github.com/slazyverse/sagar-portfolio/actions/workflows/build.yml)
![three.js r187](https://img.shields.io/badge/three.js-r187-000?logo=threedotjs)
![WebGL 2](https://img.shields.io/badge/WebGL-2-990000?logo=webgl)
![Vite 8](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
[![Code: MIT](https://img.shields.io/badge/code-MIT-2b8a3e)](LICENSE) [![Art: CC BY-NC 4.0](https://img.shields.io/badge/art-CC%20BY--NC%204.0-ef8f00)](LICENSES.md)

<img src="docs/media/trench.gif" alt="The trench: a glass DNA ring turns right to left as you scroll, carrying frosted project cards to the front." width="100%">

</div>

---

## What it is

The personal portfolio of **Sagar Tailor**, B.Tech Computer Science student at Lovely Professional University, working on backend, systems and AI / ML.

There are no pages. You scroll and you sink. Each part of the portfolio is a place at a different depth, and each one reacts to your pointer, your clicks and your scrolling. Everything is rendered in real time with three.js and hand-written GLSL shaders. Lighting is path traced in Blender and baked, and the whole site ships as static files.

## The dive

| Depth | Place | What happens there |
|---|---|---|
| 0–45 m | **The reef** | The S mark rises through a coral garden. Then a black-and-white portrait builds itself out of drifting dust; hover near it and it smiles. |
| 45–120 m | **The trench** | Project cards ride a glass DNA ring that turns right to left with your scroll. Their frost melts only at the front, and a pulse of light runs round the molecule as each one arrives. Open a card to step inside the project. |
| 120–300 m | **The engine room** | Slazyverse Studio's machine in a flooded submarine. The S inside is thousands of beads: move through them, press to scatter them. |
| 300–600 m | **Open water** | Skills as constellations that draw themselves star by star. Point at one and light runs along its lines to its neighbours; a fish school keeps out of your way. |
| 600–900 m | **The workshop** | A mechanical keyboard comes apart in five layers, one principle each, while a wave turns it from Ember to Bone. Type your name and the letters rise off the keys. |
| 900–1,400 m | **The tunnel** | The timeline. Each year has its own light; scroll fast and the tunnel stretches into warp streaks while an odometer rolls the year. |
| 1,400–2,200 m | **The ruins** | SLAZYVERSE STUDIO as colossal stone letters on the sea floor. Your pointer is the torch. Wake every letter and see what happens. |
| 2,200–3,800 m | **The abyss** | A bioluminescent swarm gathers into the S. Plankton drift in pulsing colonies and follow your light. |

<table>
<tr>
<td width="50%"><img src="docs/media/02-intro.jpg" alt="Intro: HELLO, MY NAME IS SAGAR beside a black-and-white portrait made of dust"><br><sub><b>The reef.</b> A portrait drawn from dust.</sub></td>
<td width="50%"><img src="docs/media/10-project.jpg" alt="An opened project: Cartograph's details beside its animated figure"><br><sub><b>A project, opened.</b> Real details, real numbers, links to the code.</sub></td>
</tr>
<tr>
<td><img src="docs/media/04-studio.jpg" alt="The engine room: an S made of beads inside a steel ring machine"><br><sub><b>The engine room.</b> Thousands of beads hold the letter.</sub></td>
<td><img src="docs/media/05-skills.jpg" alt="Open water: skills drawn as a constellation"><br><sub><b>Open water.</b> Skills as constellations.</sub></td>
</tr>
<tr>
<td><img src="docs/media/06-workshop.jpg" alt="The workshop: an exploded keyboard with the caption 04 DON'T BEND"><br><sub><b>The workshop.</b> Five layers, five principles.</sub></td>
<td><img src="docs/media/07-tunnel.jpg" alt="The tunnel: glowing arches over water with the year 2026"><br><sub><b>The tunnel.</b> The story, one year at a time.</sub></td>
</tr>
<tr>
<td><img src="docs/media/08-ruins.jpg" alt="The ruins: giant stone letters on the sea floor lit by a torch"><br><sub><b>The ruins.</b> Your pointer is the torch.</sub></td>
<td><img src="docs/media/09-abyss.jpg" alt="The abyss: a swarm of light forming the S, above SAY HELLO"><br><sub><b>The abyss.</b> The end. Or the start.</sub></td>
</tr>
</table>

## Projects inside

| Project | What it is | My part |
|---|---|---|
| [**AdityaNet**](https://github.com/Rexy-5097/AdityaNet) | Verifiable research platform for ISRO's Aditya-L1 solar X-ray archive. Took the team to the Bharatiya Antariksh Hackathon 2026 final. | HEL1OS instrument parsers: 389 of 391 orbits parse clean, up from 134. |
| [**Cartograph**](https://github.com/Rexy-5097/cartograph) | Cross-language code indexing engine in Rust: one call graph from the button to the database table, with evidence for every edge. | Edge lookups ~2,500× faster (O(n) scan → O(1) index), resolver correctness fixes, CI hardening. |
| [**deadlockd**](https://github.com/slazyverse/deadlockd) | Deadlock simulator: goroutine per process, Banker's algorithm, live graph over WebSockets. | Sole author. |
| [**AKASH**](https://github.com/slazyverse/AKASH-Atmospheric-Knowledge-AQI-from-Satellite-Harmonics-) | Satellite air-quality platform for India (Sentinel-5P, MODIS, ERA5). | Team lead; FastAPI + PostGIS backend and the GIS dashboard. |
| [**APIx**](https://github.com/slazyverse/apix) | Quality-adjusted airfare price index for India (MoSPI PS 26056). | The data ingestion layer and its fail-closed boundary. |

## How it's built

```mermaid
flowchart LR
    C[content.js<br/>every word on the site] --> M[main.js<br/>scroll timeline]
    M --> S[9 scenes<br/>reef → abyss]
    S --> L[stage.js<br/>lens blur, sharp text layer]
    L --> B[bloom.js<br/>mip-chain bloom]
    B --> G[composite.js<br/>swell transitions, film grade, grain]
    G --> X((screen))
    Q[quality.js<br/>measures GPU time] -. render scale .-> L
    F[fluid.js<br/>pointer-driven fluid] -. stirs .-> S
    V[media.js<br/>lazy video textures] -. plays on demand .-> S
```

**Rendering**
- Hand-written GLSL throughout: thin-film glass, caustics, baked-lightmap materials, distance-field text, GPU particle systems that keep no state on the CPU.
- A camera-lens blur pass that runs at half size and blends by how far out of focus each pixel is, with crisp text kept on its own layer after the blur.
- A small stable-fluids solver driven by the pointer. The dust, plankton and beads all feel your movement through it.
- Lighting for the engine room, tunnel and ruins is path traced in Blender Cycles and baked into colour channels, so the site can switch individual lights on and off at runtime.

**Performance**
- `quality.js` measures the real GPU time per frame and picks a render scale from it, so a weak laptop stays smooth and a strong one stays sharp.
- Phones get half-size lightmaps, fewer particles and a 1080p About video; large, sharp screens get it in 4K.
- Video textures download only when they're about to be seen and play only while on screen.
- JavaScript: 301 KB gzipped. On the development machine the GPU needs 3.5 ms per frame on desktop and 1.8 ms on a phone-sized view, well inside a 16.7 ms frame.

**Accessible by default**
- The real text of every section is in the page as HTML, for screen readers, search engines and browsers without WebGL. Without WebGL you get a clean, readable page.
- `prefers-reduced-motion` is respected.
- Sound is off until asked for, and it's original: ambient chords synthesised live with the Web Audio API.
- "Ask me anything" answers from a local list. Nothing you type leaves the page.

## Repository map

```
src/
  main.js          scroll timeline, input, routing (#/work/<project>), loading
  content.js       every word, project, link and chat answer on the site
  core/            renderer plumbing: lens blur, bloom, composite, fluid, quality, text, media
  objects/         things in the scenes: DNA, cards, keyboard, portrait, swarm, school, reef…
  scenes/          one file per place: hero, intro, work, chamber, skills, showcase, timeline, monument, ending
  ui/              loader, panel, chat, sound
public/
  models/          glTF models, baked lightmaps (full and half size), HDR environments
  media/           project loops and posters, portraits, the About video (4K + 1080p)
tools/
  blender/         Python scripts that build and path-trace the models, lightmaps and clips
  flows.mjs        52 automated checks: every way to move around, desktop, phone, reduced motion, no WebGL
  tour.mjs         screenshots of every section, plus GPU timing
docs/media/        images for this README
```

## Running it

Needs Node 20.19 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
npm run preview    # serve the build at http://localhost:4173
```

The checks drive a real Chrome on the real GPU, with the dev server running:

```bash
node tools/flows.mjs   # 52 checks, prints ALL 52 PASSED
node tools/tour.mjs out/ 390x844
```

Every push to `main` is built by GitHub Actions and deployed to Vercel.

## Licence

Three kinds of material, three licences. [LICENSES.md](LICENSES.md) says which file is which.

| | Licence | You may |
|---|---|---|
| **Code** | [MIT](LICENSE) | Use, change and share it, even commercially, keeping the copyright line and licence text. |
| **Art and media** (models, lightmaps, renders, project loops) | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) | Share and adapt them with credit, non-commercially. |
| **Personal material** (my photos, video and written content) | All rights reserved | Not use them. |

The names Sagar Tailor and Slazyverse Studio and the S logo aren't licensed by any of these. If you build on the code, make it your own. Third-party credits are in [NOTICE.md](NOTICE.md).

## Me

**Sagar Tailor**, B.Tech CSE at Lovely Professional University (2024–2028). Backend, systems and AI / ML.

[Portfolio](https://dive-into-sagar.vercel.app) · [GitHub](https://github.com/slazyverse) · [LinkedIn](https://www.linkedin.com/in/tailorsagar) · [Instagram](https://www.instagram.com/sag.frm/) · [Email](mailto:sagar885402@gmail.com)

<sub>Designed and built by Slazyverse Studio.</sub>
