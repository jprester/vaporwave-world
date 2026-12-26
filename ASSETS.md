# Assets

Binary assets added to the repository: files downloaded from asset libraries
such as [Poly Haven](https://polyhaven.com) (CC0), and files generated locally
with Stable Audio 3, Z-Image Turbo and DeepBump. Rules, formats and the size
budget are in `docs/WORLD.md` (technical rules, **Assets**).

## Downloaded

Models and textures made in code (canvas textures, primitives, shaders) are
not listed. The older models credited in the README (Sketchfab, CC BY: the
column and the bust; the statue's source isn't recorded) are not listed here
either; they are stored compressed (Meshopt geometry, 1K WebP
textures).

| File | Asset | Source | Author | License | Processing |
| ---- | ----- | ------ | ------ | ------- | ---------- |

There are none at the moment. The two Poly Haven files that round 2's first
world used (a scanned marble bust and a studio HDRI) were removed with that
world; the mall that replaced it is built from canvas textures, primitives,
shaders and the game's existing models.

When you add one, record it here, compress meshes
(`npx @gltf-transform/cli optimize in.gltf out.glb --compress meshopt
--texture-compress webp --texture-size 1024`), use 1K textures, and load it
lazily with the world that uses it.

## Generated

Made on this machine. Stable Audio 3 is under the Stability AI Community
License, Z-Image Turbo under Apache 2.0; this project is non-commercial.
Record the full prompt and seed so any file can be regenerated.

| File | Tool / model | Prompt | Seed | Processing |
| ---- | ------------ | ------ | ---- | ---------- |
| `public/sounds/island/ambience.mp3` | Stable Audio 3, `sm-sfx` | calm ocean waves gently lapping against a tiled stone platform, soft warm evening breeze, very distant seagulls, peaceful, no music | 11 | 34 s → skip 0.5 s, 30 s loop with 3 s equal-power crossfade, 0.25 s wrapped pad each side, -24 LUFS, mono MP3 96 kbps (360 KB) |
| `public/sounds/cave/ambience.mp3` | Stable Audio 3, `sm-sfx` | empty hotel conference room tone, quiet air conditioning, faint high pitched CRT television whine and soft static hiss, no voices, no music | 12 | 34 s → skip 0.5 s, 30 s loop with 3 s equal-power crossfade, 0.25 s wrapped pad each side, -24 LUFS, mono MP3 96 kbps (360 KB) |
| `public/sounds/stockroom/ambience.mp3` | Stable Audio 3, `sm-sfx` | large empty warehouse ambience at night, distant ventilation rumble, faint fluorescent light buzz, occasional distant metal creak, no music | 13 | 34 s → skip 0.5 s, 30 s loop with 3 s equal-power crossfade, 0.25 s wrapped pad each side, -24 LUFS, mono MP3 96 kbps (360 KB) |
| `public/sounds/mall/ambience.mp3` | Stable Audio 3, `sm-sfx` | empty shopping mall atrium after closing, soft air handling, faint echoing trickle of a fountain, spacious and quiet, no music, no voices | 14 | 34 s → skip 0.5 s, 30 s loop with 3 s equal-power crossfade, 0.25 s wrapped pad each side, -24 LUFS, mono MP3 96 kbps (360 KB) |
| `public/sounds/motel/ambience.mp3` | Stable Audio 3, `sm-sfx` | summer evening outside a roadside motel, crickets, buzzing neon sign, distant highway traffic, ice machine hum, warm, no music | 15 | 34 s → skip 0.5 s, 30 s loop with 3 s equal-power crossfade, 0.25 s wrapped pad each side, -24 LUFS, mono MP3 96 kbps (360 KB) |
| `public/sounds/powerhouse/ambience.mp3` | Stable Audio 3, `sm-sfx` | huge turbine hall ambience, deep steady generator rumble, low machinery hum, distant metallic resonance, fire roaring in a boiler far away, no music | 16 | 34 s → skip 0.5 s, 30 s loop with 3 s equal-power crossfade, 0.25 s wrapped pad each side, -24 LUFS, mono MP3 96 kbps (360 KB) |
| `public/sounds/lido/ambience.mp3` | Stable Audio 3, `sm-sfx` | indoor swimming pool hall room tone, steady low hum of the pool filtration pump, soft continuous water circulating in pipes, large reverberant tiled hall, calm and even, no music, no voices (negative prompt: birds, chirping, tweeting, bubbles, splashes, voices, music, melody) | 23 | 34 s → skip 0.5 s, 30 s loop with 3 s equal-power crossfade, 0.25 s wrapped pad each side, -24 LUFS, mono MP3 96 kbps (360 KB) |
| `public/sounds/planetarium/ambience.mp3` | Stable Audio 3, `sm-sfx` | quiet planetarium dome interior room tone, soft steady hum of a star projector cooling fan, gentle air conditioning, faint slow whir of a projector motor turning, large smooth curved dome, calm and even, no music, no voices (negative prompt: music, melody, voices, birds, chirping, beeps, footsteps) | 32 | 34 s → skip 0.5 s, 30 s loop with 3 s equal-power crossfade, 0.25 s wrapped pad each side, -24 LUFS, mono MP3 96 kbps (360 KB) |
| `public/sounds/intermission/ambience.mp3` | Stable Audio 3, `sm-sfx` | quiet carpeted hotel lift lobby at night, soft steady air conditioning, faint low electrical hum, very distant muffled lift machinery, close dry room, calm and even, no music, no voices | 31 | 34 s → skip 0.5 s, 30 s loop with 3 s equal-power crossfade, 0.25 s wrapped pad each side, limited to -4.4 dBFS, -24 LUFS, mono MP3 96 kbps (367 KB) |
| `public/models/furniture/{door,chair,table,boombox,tv-dial,tv-button,mall-door}.glb` | Blender 5.3, `scripts/models/build.py` | modelled in code for this project, from no outside meshes, textures or fonts (lettering is Blender's built-in font, rendered into the texture) | none | `scripts/models/build.sh`: Meshopt geometry, WebP textures (676 KB in all) |
| `public/textures/mall/concourse.webp` | the game itself, `scripts/photograph-mall.mjs` | a picture of the mall's concourse, for the view through its glass doors | none | 1536 × 1024, WebP q84 |
| `public/textures/planetarium/poster.webp` | Z-Image Turbo (`img --tall`) | retro 1980s planetarium show poster, vaporwave style, deep indigo night sky full of stars over a small tropical island with palm trees, greek columns and a white classical statue, a pink and orange striped setting sun on the horizon, teal constellation lines, big chrome pink title text NIGHT at the top, smaller text NOW SHOWING at the bottom | 71 | 768 × 1344 → 585 × 1024, WebP q82 (52 KB); used in the planetarium's foyer and on its mall frontage |

Regenerate a bed with `sa3 "<prompt>" 34 sm-sfx --seed <seed> --out x.wav`, then process it the same way (looping and padding as `musicStore.ts` expects: `BED_PAD` 0.25 s, `BED_LOOP_SECONDS` 30).
