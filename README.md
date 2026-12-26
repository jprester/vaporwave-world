# Plato's Cove

A first-person **vaporwave 3D experience** — a liminal poolroom platform drifting on an endless ocean at golden hour, with a recessed pool, doric columns, a marble bust on a pedestal, and a boombox playing lo-fi tracks. Walk around, jump, and let the chromatic-aberrated, bloom-soaked sunset wash over you.

![Sun over the ocean](docs/screenshots/hero.png)

## The experience

- **Endless ocean** — animated `three.js` `Water` stretching to the horizon
- **Procedural sky** — custom TSL shader with a low, hazy sun and graded vaporwave colors
- **Floating poolroom** — a tiled platform with a recessed pool of reflective water
- **Set dressing** — doric columns and a marble bust raised on a tall pedestal
- **Diegetic music** — a boombox plays vaporwave/lo-fi tracks; volume fades with your distance to it, and controls appear when you walk close
- **The door** — the freestanding door opens onto the cave: a closed-down hotel conference room where rows of empty chairs face a wall of CRTs tuned to _Plato TV_, a live broadcast of the island that cuts between shots of the sun, the statues, the pool and the door you came through, with captions, a ticker and the occasional stand-by card. The music follows you in, playing tinny out of the TVs over the room's hum and air handling
- **Further back** — the cave has more than one door. What's behind the second one is best found in person; the music follows you there too, in a room of its own. (Spoilers, and notes for contributors, are in [docs/WORLD.md](docs/WORLD.md).)
- **A door that doesn't belong** — the island, the cave and the stockroom also have a glass door that looks like it came from somewhere else entirely. They all lead to the same place, and from there you can get anywhere, upstairs included. It loads only when you first need it
- **The Sunset Motel** — a staff door in the cave's east wall opens onto a two-storey courtyard motel at permanent golden hour: a pool with a sun painted on the bottom, a diving board, one lit room, one room lit by a television, a maid's cart, a payphone, neon letters on the roof, festoon lights, a neon-grid desert beyond the wall, and a VACANCY sign that has been on for a while. It has its own short, dry courtyard acoustic
- **Door #11** — the stockroom has kept a spare door tagged "NOT YET HUNG, DESTINATION: TBC" since the first round. It has been hung now, and there's firelight under it. Behind it is where the golden hour comes from: a cold, high turbine hall with three generators, a control gallery up a steel stair, a spare moon on the crane, and at the far end the fire itself. It has its own long, dark acoustic over the hum of the machines
- **The pool plant** — a little stucco hut in the motel courtyard, aqua light under its door. Behind it, the Lido: white-tiled poolrooms with pastel bands, a long pool under a ceiling that is a sunset sky, and at the far end a sun that is only half there. The water supplies the other half. There are flooded rooms of piers that go on forever, changing cubicles, a sun terrace up the stairs and a slide that is closed. The music comes through underwater speakers into a long, bright, wet-tile reverb, over lapping water
- **Unit U09** — one of the to-let units on the mall's upper gallery has been let, and painted out in stars. Behind it is the night: a violet foyer with a ticket booth, and a dome over rings of pink velvet recliners where a star projector shows the sky over the island at 18:47, sunset held in the west. Look for the constellations; you will recognise them. It has its own soft, focused dome acoustic over the projector's fans
- **The hotel lift** — on the mall's concourse, a lift that serves floor 22 only, in a building with two. It's the way into the first world that isn't vaporwave: a hushed, wood-slatted lift lobby with a mirror that doesn't show you, and a red curtain where one of the lifts should be. Bring your sense of direction
- **First-person walk camera** — custom kinematic controller with acceleration, gravity, and jumping
- **Vaporwave grade** — bloom, chromatic aberration, film noise, and vignette, per world (not every world gets it)

|                                                      |                                             |
| ---------------------------------------------------- | ------------------------------------------- |
| ![Pool](docs/screenshots/pool.jpg)                   | ![Ocean](docs/screenshots/ocean.jpg)        |
| ![Neon](docs/screenshots/neon.jpg)                   | ![Sunset Motel](docs/screenshots/motel.jpg) |
| ![The powerhouse](docs/screenshots/powerhouse.jpg)   | ![The Lido](docs/screenshots/lido.jpg)      |
| ![The planetarium](docs/screenshots/planetarium.jpg) | ![Floor 22](docs/screenshots/intermission.jpg) |

## Tech stack

- **React 19** + **Vite 7** — fast dev server and build
- **Three.js r188** via **React Three Fiber** — 3D rendering with
  `WebGPURenderer` (WebGPU where the browser has it, WebGL2 otherwise;
  `?webgl` forces WebGL2). Every shader is written in TSL (three's node
  shading language), and post-processing (bloom, chromatic aberration,
  vignette, grain, SMAA) is a `RenderPipeline`
- **@react-three/drei** — R3F helpers (`useGLTF`, `useTexture`)
- **Leva** — dev-only tweak panel for lights and effects
- **Playwright** — headless screenshot capture

## Getting started

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

Then open http://localhost:3000 in your browser. Click the canvas to capture the mouse and look around.

Lint, typecheck, unit tests and build run in CI (`.github/workflows/ci.yml`); run them locally with `npm run lint`, `npm run typecheck`, `npm run test` and `npm run build`.

## Controls

| Key           | Action                    |
| ------------- | ------------------------- |
| W / ↑         | Move forward              |
| S / ↓         | Move backward             |
| A / ←         | Strafe left               |
| D / →         | Strafe right              |
| Mouse         | Look around               |
| Space         | Jump                      |
| Esc           | Release mouse             |
| P             | Play / pause music        |
| E             | Next track                |
| M             | Mute / unmute             |
| Click / Enter | Open a door you're facing |
| F             | Fullscreen                |

## Project structure

```
src/
├── main.tsx              # Entry point
├── App.tsx               # Canvas (WebGPURenderer), camera, Leva panel
└── components/
    ├── water/            # Pool water (TSL): caustics, refraction, steam, ripples
    ├── tsl.ts            # Untyped TSL facade for shader graphs
    ├── Scene.tsx         # Mounts every world via a data-driven WorldSlot
    │                     #   config; per-world fog, camera near plane, acoustics
    ├── worldStore.ts     # Current world, which door leads where, and the
    │                     #   transition between worlds (outside Canvas)
    ├── levels.ts         # Floors (and upper floors), bounds, colliders, spawn
    │                     #   and per-door arrival points for each world
    ├── DoorTrigger.tsx   # "At this door and looking at it" detection
    ├── IslandFeed.tsx    # "Plato TV": island shots + broadcast graphics for the CRTs
    ├── Effects.tsx       # Per-world post: bloom, chromatic aberration, vignette, noise
    ├── player/           # First-person walk controller
    ├── audio/            # Web Audio: impulse responses (spaces.ts) and mix
    │                     #   levels + ambience beds (levels.ts)
    ├── island/           # Ocean, sky, platform + pool, sign, props
    ├── cave/             # Conference room, procedural carpet/wallpaper,
    │                     #   CRT video wall, chairs, EXIT sign, staff door
    │                     #   (lazy-loaded; spoilers in docs/WORLD.md)
    ├── stockroom/        # The world behind the staff door: room shell,
    │                     #   stock, procedural textures, fitted model clones
    │                     #   (lazy-loaded; spoilers in docs/WORLD.md)
    ├── mall/             # The glass doors and the world behind them (lazy-loaded;
    │                     #   spoilers in docs/WORLD.md)
    ├── motel/            # The Sunset Motel: courtyard, pool, rooms, gate
    │                     #   (lazy-loaded; spoilers in docs/WORLD.md)
    ├── powerhouse/       # Behind door #11: the turbine hall, the fire, the
    │                     #   control gallery (lazy-loaded; spoilers in docs/WORLD.md)
    ├── lido/             # Behind the motel's pool plant: the poolrooms, the
    │                     #   half sun, the mirror (lazy-loaded; spoilers in docs/WORLD.md)
    ├── planetarium/      # Behind unit U09 in the mall: the foyer, the dome,
    │                     #   the projector (lazy-loaded; spoilers in docs/WORLD.md)
    ├── intermission/     # Up the mall's hotel lift: the lobby on floor 22, and
    │                     #   the curtain (lazy-loaded; spoilers in docs/WORLD.md)
    ├── MusicPlayer.tsx   # Boombox: distance-based volume, proximity detection
    ├── musicStore.ts     # Tracks, play/pause/mute, Web Audio graph + acoustics
    │                     #   per world (open air, TV speaker, PA + hall reverb,
    │                     #   ceiling speakers + atrium reverb, outdoor speaker +
    │                     #   courtyard slap, radio + turbine hall, underwater
    │                     #   speakers + wet tile) + ambience
    └── UI.tsx            # HUD, music controls, door prompt, fade overlay

docs/
└── WORLD.md              # World bible: concept, rules, pitfalls, log of each
                          #   round (spoilers)

.claude/skills/
└── surprise-round/       # /surprise-round: Claude Code builds the next world

public/
├── models/               # GLB props (bust, columns, boombox, ...)
├── textures/             # PBR textures (floor tiles, pool tiles, water normals)
├── sounds/music/         # Vaporwave / lo-fi tracks
└── fonts/                # Italianno display font
```

## Screenshots & QA

A headless capture tool renders the running scene to a PNG:

```bash
npm run dev                                            # serves :3000
npm run shot -- --out screenshots/sun.png --pitch 0.05 # capture a frame
```

Appending `?qa=1` to the URL hides the Leva panel and HUD for clean captures, and `?world=cave`, `?world=stockroom`, `?world=mall`, `?world=motel`, `?world=powerhouse`, `?world=lido`, `?world=planetarium` or `?world=intermission` starts in that world. In QA mode, `window.travel("cave")` (and so on) goes through a door from the console. See `scripts/shot.mjs` for all flags (`--yaw`, `--pitch`, `--x`/`--z`, `--frames`, etc.). The QA scripts drive the Google Chrome installed on the machine with the real GPU by default; set `BROWSER_CHANNEL=chromium` (after `npx playwright install chromium`), `CHROMIUM_PATH` for an explicit browser binary, or `SOFTWARE_GL=1` (or `--swiftshader`) to fall back to SwiftShader on machines without a GPU.

To check that every door works the way a player uses it (stand at it, look at it, open it, arrive in front of the right door on the other side), run the door test against the dev server:

```bash
node scripts/door-test.mjs
```

Surfaces that shimmer or fight for depth are hard to catch in a still. The flicker detector takes a few frames while nudging the camera by 2 mm, freezes the water/palms/neon and disables post-processing, then diffs them. Static geometry cancels out; z-fighting and texture crawl show up as a red cluster in a heatmap, while normal parallax only leaves thin edge outlines.

```bash
npm run flicker -- --preset stair     # one motel viewpoint
npm run flicker -- --all              # every motel hot spot
npm run flicker -- --x 16 --z -8 --yaw -1.15 --pitch 0.12
```

Presets: `stair`, `office`, `balcony`, `gate`, `pool`, `facade`, `roomfront`. The tool prints changed-area and eroded "solid" percentages plus the largest cluster, and writes `screenshots/flicker-<name>.png`. The `?nopost=1` and `?freeze=1` URL flags exist for this tool.

## Growing the world

New worlds arrive in "surprise rounds". Run the project skill in [Claude Code](https://claude.com/claude-code) from the repo root:

```bash
/surprise-round                      # Claude picks the next world
/surprise-round something underwater # or give it a nudge
```

Claude reads the world bible ([docs/WORLD.md](docs/WORLD.md)), picks the next room in the dream (usually pulling on an open thread from an earlier round), builds it on a `claude/surprise-round-N` branch, and checks it in headless Chromium: build, door test, screenshots, scripted walks and the flicker detector, fixing what it finds. Before building, it renders concept art locally with Z-Image Turbo to keep the look vaporwave, and it gives each world its own ambience and sounds made locally with Stable Audio 3 (small files, logged in [ASSETS.md](ASSETS.md)). It then logs the round in the bible and merges it into `main` locally (no push, no PR). `git revert -m 1 <merge commit>` undoes a round. A round is a large job, so run it when you have usage to spare. The skill is defined in `.claude/skills/surprise-round/SKILL.md`; the rules and known pitfalls it builds by live in the bible.

## Credits

### Music

all tracks generated with [Suno](https://suno.com/).

### 3D Models

- Boombox, garden chair, table, arched door, televisions and the mall's doors: made for this project. `scripts/models/build.sh` builds them from code in Blender.
- Doric column: [Doric Column](https://sketchfab.com/3d-models/doric-pillar-f5be847e525e401299f2a119372edd18) by [lcoyne](https://sketchfab.com/lcoyne) (CC Attribution)
- Helios Vaporwave Bust: [Helios Vaporwave Bust](https://sketchfab.com/3d-models/helios-vaporwave-bust-f7a0fdfc6bef44b497e33257658764c8) by [fil0s0v](https://sketchfab.com/fil0s0v) (CC Attribution)
- **Textures** — tile, water-normal, and surface maps. _TODO: confirm sources/licenses._
- **Font** — [Italianno](https://fonts.google.com/specimen/Italianno) (Google Fonts, SIL Open Font License).
- **Downloaded assets** — files from asset libraries such as [Poly Haven](https://polyhaven.com) (CC0) are listed, with source, author and license, in [ASSETS.md](ASSETS.md). There are none at the moment.

## License

Released under the [MIT License](LICENSE).

Note: third-party assets (music, 3D models, textures, fonts) listed above are covered by their own respective licenses, not the MIT license above.
