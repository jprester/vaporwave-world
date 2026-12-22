---
name: surprise-round
description: Build the next "surprise round" of Plato's Cove — a new world (or a substantial new section of an existing one) joined to the others by a door, chosen by Claude from the world bible, built, verified in the browser, logged, and merged into main locally. Run only when the user types /surprise-round.
argument-hint: "[optional hint, e.g. 'something underwater' — or nothing for a full surprise]"
disable-model-invocation: true
---

# Surprise round

The user wants to be surprised when they next play. Don't ask them which idea
to build or show them a plan for approval: pick, build, verify, and report.
They don't read the code much, so the screenshots and the playable result are
what count. Spoilers in the final report are fine.

User's hint for this round (may be empty): $ARGUMENTS

## 1. Start clean

- `git status` must be clean and you must be on `main`. If it isn't, stop and
  tell the user what's uncommitted rather than stashing or discarding it.
- Read **all** of `docs/WORLD.md`: the concept, map, tone rules, technical
  rules, the **Pitfalls** list, and the whole log including every round's
  open threads. It's the bible; everything below assumes it.
- The round number N is one more than the last `### Round N` in the log.
  Create `claude/surprise-round-N` from `main`.

## 2. Choose the idea

- Pick something that is the next room in the same dream: it deepens the
  concept (the island as a manufactured shadow play, and the machinery
  behind or in front of it). Prefer pulling on an open thread from an
  earlier round; a fresh idea is fine if it fits better. Honour the hint if
  one was given.
- Usually that's a new world with a door from at least one existing world.
  It can also be a substantial new section of an existing world (a new
  floor, a back room, an outside area), or a change to an existing world
  that the new idea needs. Changing existing worlds is allowed; keep their
  doors, arrivals and tests working.
- Make it different from the last two rounds in light, palette, scale and
  sound (e.g. after the warm open motel, something enclosed, or cold, or
  vast). Re-use the island's props where it makes sense: the reuse is the
  point.
- Scope it to what you can build *and verify* well in one session: one
  world of roughly the mall's or motel's richness, not three thin ones.

## 2b. Concept art (before any code)

- Render the idea with `img` (it runs locally and takes seconds): 2–3
  `--wide` takes of the main view, plus one of any key detail. Put the
  prompt's palette in words (pink, lilac, teal, sunset gradient, neon,
  glossy tile, retro props) so the image is vaporwave and not just
  "a room".
- **Look at every image.** If it reads as plain realism (industrial,
  grey, cold with no colour), rework the idea or the palette before
  building: that drift is what the user flagged after round 4.
- Keep the best one as `docs/concept/round-N.jpg` (JPEG, ≤ 1280 px wide;
  `sips -Z 1280 -s format jpeg in.png --out docs/concept/round-N.jpg`)
  and build toward it. Scratch takes stay in the scratchpad.

## 3. Build

Follow the technical rules in the bible. In short, for a new world:

- `src/components/<world>/` with `constants.ts` (layout, doors, floors,
  colliders: the single source of every position), `<World>World.tsx`, and
  `textures.ts` for procedural canvas textures.
- Wire it through `worldStore.ts` (`WORLD_IDS`, `DOORS`, `DEFAULT_ORIGIN`,
  `notReady` if lazy), `levels.ts` (level, arrivals, doors), `Scene.tsx`
  (lazy mount behind `Suspense`, fog, camera near, acoustics, `IslandFeed`
  `others`), `Effects.tsx` (`GRADE`, if it needs one), `UI.tsx`
  (`FADE_BACKGROUND`), `musicStore.ts` (a new acoustic mode if it's a new
  kind of space), and the door in the world it's entered from (with its
  `DoorTrigger` and its entry in that level's doors).
- Lazy-load it like the mall and the motel, and call `markWorldReady`.
- **Assets** follow the bible's asset rule (formats, ≤ 2 MB per world,
  lazy loading, every file in `ASSETS.md` with model, prompt and seed).
  Surfaces stay procedural first. Use the local generators where they
  beat code:
  - **Sound, every round:** give the world its own ambience. Generate a
    20–40 s bed with `sa3 "<sound, not story>" 30 sm-sfx --seed S --out
    <scratch>/x.wav` (or `medium` for tonal drones), 2–3 seeds, plus any
    one-shots it needs (a door, a machine, a chime). Crossfade loops,
    encode to mono 96 kbps MP3, and wire them into the world's acoustic
    mode in `musicStore.ts`. A new boombox track is optional (one per
    round, `sm-music` or `medium`, instrumental vaporwave/lo-fi).
  - **Images:** `img` for posters, signs with text, paintings, screens,
    cover art. Check spelling in the image. 1K WebP.
  - **Normals:** `texmaps` only for a hero surface seen up close.
- Run `npx tsc --noEmit -p .` as you go.

Keep the **Pitfalls** list open while you build. They are the mistakes this
project has actually shipped: shared GLTF transforms, coplanar faces, the
2.4 m-wide player, open undersides, visuals and colliders drifting apart,
props hanging in the air.

## 4. Verify (don't skip any of this)

Start the dev server in the background (`npm run dev`, port 3000) and note
its PID so you can kill it by PID at the end. The QA scripts launch the
installed Chrome with the real GPU by default (see `scripts/browser.mjs`);
pass `SOFTWARE_GL=1` only when no GPU is available. Put screenshots and
scratch scripts in your scratchpad, not the repo.

1. `npm run lint` and `npm run build` pass.
2. `node scripts/door-test.mjs --only <world>`, plus `--only` each world
   whose doors you touched. All checks pass.
3. **Screenshots.** Write a small Playwright script (load
   `?qa=1&world=<world>`, wait for `render_game_to_text().ready`, then use
   `setPlayerPosition` and `setCameraOrientation`). Cover every area at
   eye level, every upper floor from on top of it, the arrival view, and
   views looking up at corners and joints. **Look at every image** and fix
   what's wrong: things floating, clipping, hanging off edges, z-fighting,
   text overflowing, black frames. Re-shoot after fixing.
4. **Walk tests.** In the same script, hold keys (`page.keyboard.down`)
   while pumping `advanceTime()` and read the player position back. Walk
   every stair and ramp up and along, walk into the underside of every
   raised thing from the ground, and walk the length of every walkway.
   Hold keys long enough (several seconds; longer with `SOFTWARE_GL=1`).
5. **Flicker.** `node scripts/qa-flicker.mjs --world <world> --x .. --z ..
   --yaw .. --pitch ..` on the busiest views, especially facades, corners
   and layered surfaces. A solid cluster in the heatmap is z-fighting; fix
   it. Thin edge outlines are just parallax.
6. If you changed an existing world, screenshot it too and rerun its door
   test.
7. `git diff --check` is clean.
8. **Audio and asset checks.** You can't hear, so measure: `ffmpeg -i f.mp3
   -af ebur128 -f null -` (ambience around -30 to -24 LUFS, one-shots
   under the music), confirm no clipping, confirm the loop point has no
   gap. `du -ch public/textures/<world> public/sounds/<world>` is within
   the 2 MB budget.

## 5. Log, commit, merge

- Add `### Round N: <name>` to the log in `docs/WORLD.md`, in the style of
  the earlier rounds: **Added** (what's there, detail by detail), **Why
  this one**, **Plumbing changed**, and **Open threads for future rounds**
  (three or four, so the next round has somewhere to go). Update the
  concept list, the map and the door table. If you hit a new kind of bug,
  add it to **Pitfalls**.
- Update `README.md`'s world list. If you like a screenshot, save one to
  `docs/screenshots/` (tracked) and use it in the README; `screenshots/` is
  scratch and gitignored, so images linked from there break on GitHub.
- Commit on the branch with a descriptive message (and the attribution
  trailer from the system's instructions), then merge into `main` locally
  with `git merge --no-ff`, so the user can just `npm run dev`. Keep the
  branch. **Don't push and don't open a PR** unless the user asks.
- Kill the dev server by PID.

## 6. Report

Tell the user, briefly and in plain words:

- What the new world is, where its door is, and how to get there from the
  island.
- Two or three things worth finding there.
- Anything you couldn't finish or verify, said plainly.
- The concept image (`docs/concept/round-N.jpg`) and each generated sound
  with its path, so the user can listen and ask for another seed.
- That it's merged into `main` locally (not pushed), and that
  `git revert -m 1 <merge commit>` undoes the whole round.
