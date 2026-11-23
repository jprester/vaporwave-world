# Assets

Binary assets added to the repository: files downloaded from asset libraries
such as [Poly Haven](https://polyhaven.com) (CC0), and files generated locally
with Stable Audio 3, Z-Image Turbo and DeepBump. Rules, formats and the size
budget are in `docs/WORLD.md` (technical rules, **Assets**).

## Downloaded

Models and textures made in code (canvas textures, primitives, shaders) are
not listed. The older models credited in the README (Sketchfab, CC BY) are not
listed here either.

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

None yet.
