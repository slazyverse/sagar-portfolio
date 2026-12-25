<div align="center">

# Dive into Sagar

**A portfolio you scroll down into: 3,800 metres of ocean, drawn live in your browser.**

*Sagar* means *ocean*. People touch the surface; I work on the layer underneath.

[![Live site](https://img.shields.io/badge/live-dive--into--sagar.vercel.app-0b7285?style=for-the-badge)](https://dive-into-sagar.vercel.app)

[![Build](https://github.com/slazyverse/sagar-portfolio/actions/workflows/build.yml/badge.svg)](https://github.com/slazyverse/sagar-portfolio/actions/workflows/build.yml)
![three.js r187](https://img.shields.io/badge/three.js-r187-000?logo=threedotjs)
![WebGL 2](https://img.shields.io/badge/WebGL-2-990000?logo=webgl)
![Vite 8](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![Licence](https://img.shields.io/badge/licence-all%20rights%20reserved-555)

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

You're not alone on the way down. Turtles, dolphins, a manta and small bright shoals wander through the open water, look around and move on. And one at a time come the giants. **Six kinds of shark** (great white, tiger, hammerhead, mako, thresher, blacktip): the light drains away, everything that can swim bolts, even the worms in the ruins pull back into their tubes, and life returns only when the shark has gone. Or a **humpback whale**, alone or with her calf, who sings if the sound is on and frightens nobody. The depth gauge names whoever is passing, and they all come when called: type `call the whale` or `call the hammerhead` in *Ask me anything*.

<table>
<tr>
<td width="50%"><img src="docs/media/02-intro.jpg" alt="Intro: HELLO, MY NAME IS SAGAR beside a black-and-white portrait made of dust"><br><sub><b>The reef.</b> A portrait drawn from dust.</sub></td>
<td width="50%"><img src="docs/media/10-project.jpg" alt="An opened project: Cartograph's details beside its animated figure"><br><sub><b>A project, opened.</b> Real details, real numbers, links to the code.</sub></td>
</tr>
<tr>
<td><img src="docs/media/04-studio.jpg" alt="The engine room: an S made of beads inside a steel ring machine"><br><sub><b>The engine room.</b> Thousands of beads hold the letter.</sub></td>
<td><img src="docs/media/05-skills.jpg" alt="Open water: skills drawn as a constellation, with a hammerhead shark coming past"><br><sub><b>Open water.</b> Skills as constellations.</sub></td>
</tr>
<tr>
<td><img src="docs/media/06-workshop.jpg" alt="The workshop: an exploded keyboard with the caption 02 FAIL EARLY"><br><sub><b>The workshop.</b> Five layers, five principles.</sub></td>
<td><img src="docs/media/07-tunnel.jpg" alt="The tunnel: glowing arches over water with the year 2026"><br><sub><b>The tunnel.</b> The story, one year at a time.</sub></td>
</tr>
<tr>
<td><img src="docs/media/08-ruins.jpg" alt="The ruins: giant stone letters on the sea floor lit by a torch"><br><sub><b>The ruins.</b> Your pointer is the torch.</sub></td>
<td><img src="docs/media/09-abyss.jpg" alt="The abyss: a swarm of light forming the S, above SAY HELLO"><br><sub><b>The abyss.</b> The end. Or the start.</sub></td>
</tr>
</table>

<img src="docs/media/11-phone.jpg" alt="The same dive on a phone: the reef, a project card, skills, the tunnel and the ending, with a shark passing the logo" width="100%">
<sub><b>On a phone.</b> Every place has its own layout, and the animals come along.</sub>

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
- Before opening, the site times a few real frames and starts each machine where it can stay smooth. `quality.js` then watches for frames that arrive late (a GPU's own clock misleads on laptops that are saving power) and gives things up in the order the eye minds least: extra sharpness, then lighter effects, and real sharpness only at the very end.
- Weaker chips get the same scenes for a third of the work: models with an eighth of the triangles (`tools/lod.mjs`, only a shorter index list over the same points), fewer but larger spheres, an edge filter instead of multisampling, and transitions that draw one scene per frame.
- Words stay sharp on every machine: when a scene is drawn small, its lettering goes on last, at the screen's own resolution (`ink.js`).
- However small the scenes are drawn, the last pass fills the screen's own pixels with an edge-following cubic filter and a touch of sharpening.
- The first three places open after about 3.5 MB. The deeper ones load, build and compile in the background while you look around; dive faster than they arrive and the page simply waits for them.
- Phones get their own layouts, half-size lightmaps and a 1080p About video; large, sharp screens get it in 4K and the project films in 1440p. A phone's address bar sliding away never moves or rebuilds the page.
- Video textures download only when they're about to be seen and play only while on screen.
- JavaScript: 320 KB gzipped, two thirds of it the 3D engine in its own long-cached file. Unpacking, building and shader preparation are spread out or moved to a worker, so scrolling doesn't stop for them. On a two-core built-in Radeon at 1080p, a full dive averages 56 frames a second.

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
  core/            renderer plumbing: lens blur, bloom, composite, fluid, quality, lighter models, text, media
  objects/         things in the scenes: DNA, cards, keyboard, portrait, sea animals (visitors.js, giants.js), swarm, school, reef…
  scenes/          one file per place: hero, intro, work, chamber, skills, showcase, timeline, monument, ending
  ui/              loader, panel, chat, sound
public/
  models/          glTF models, baked lightmaps (full and half size), HDR environments
  media/           project loops and posters, portraits, the About video (4K + 1080p)
tools/
  blender/         Python scripts that build and path-trace the models, lightmaps and clips
  giants.py        sculpts the sharks and the whale (numpy only); pack.mjs compresses them, lod.mjs makes the lighter versions
  flows.mjs        84 checks in five parts that run side by side: places, work, play, phone, and what goes wrong in real life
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
node tools/flows.mjs         # every check, about a minute
node tools/flows.mjs phone   # or just one part
node tools/tour.mjs out/ 390x844
```

Every push to `main` is built by GitHub Actions and deployed to Vercel.

## Licence

**All rights reserved.** This code is published so you can see how it's made, not so it can be reused.

- ✅ Read it, learn from it, link to it, and quote a few lines with credit.
- ❌ Copying it, remaking it, deploying it, using it as a template, or using it to train AI is not allowed without written permission.
- ❌ My name, face, video, the Slazyverse name and the S logo are never licensed.

Full terms are in [LICENSE](LICENSE), and third-party credits are in [NOTICE.md](NOTICE.md). To ask about using something, email **sagar885402@gmail.com**. Asking is welcome.

## Me

**Sagar Tailor**, B.Tech CSE at Lovely Professional University (2024–2028). Backend, systems and AI / ML.

[Portfolio](https://dive-into-sagar.vercel.app) · [GitHub](https://github.com/slazyverse) · [LinkedIn](https://www.linkedin.com/in/tailorsagar) · [Instagram](https://www.instagram.com/sag.frm/) · [Email](mailto:sagar885402@gmail.com)

<sub>Designed and built by Slazyverse Studio.</sub>
