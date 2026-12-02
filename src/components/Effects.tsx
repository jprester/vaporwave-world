import { useMemo } from "react";
import {
  Bloom,
  ChromaticAberration,
  EffectComposer,
  Noise,
  SMAA,
  Vignette,
} from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import { Vector2 } from "three";
import { useControls } from "leva";
import type { WorldId } from "./worldStore";

// Post-processing per world. Every world so far takes the vaporwave grade:
// bloom, chromatic aberration, vignette and film noise, tweakable from the
// Leva panel in dev. A world can adjust it here (the mall's neon blooms a
// little wider and its corners are darker), or render its own composer
// instead; keep a world's heavy post libraries in its own lazy chunk.
const GRADE: Partial<Record<WorldId, { bloom: number; radius: number; vignette: number }>> = {
  mall: { bloom: 0.75, radius: 0.55, vignette: 0.5 },
  // The courtyard is brightest of all; let the neon and the low sun flare.
  motel: { bloom: 0.9, radius: 0.62, vignette: 0.42 },
  // A dark hall with one fire in it: let the fire flare, close the corners.
  powerhouse: { bloom: 0.85, radius: 0.6, vignette: 0.55 },
  // Bright tile and water: a soft, wide glow, the corners barely closed.
  lido: { bloom: 0.7, radius: 0.65, vignette: 0.3 },
  // A dark dome full of points of light: let the stars and the cove glow,
  // close the corners like a cinema.
  planetarium: { bloom: 0.9, radius: 0.5, vignette: 0.55 },
};

export default function Effects({ world }: { world: WorldId }) {
  const effects = useControls("Effects", {
    bloomIntensity: { value: 0.5, min: 0, max: 5, step: 0.01 },
    bloomThreshold: { value: 1.2, min: 0, max: 3, step: 0.01 },
    bloomSmoothing: { value: 0.5, min: 0, max: 1, step: 0.01 },
    bloomRadius: { value: 0.4, min: 0, max: 1, step: 0.01 },
    chromaticOffset: { value: 0.002, min: 0, max: 0.009, step: 0.001 },
    modulationOffset: { value: 0.45, min: 0, max: 1, step: 0.01 },
    vignetteOffset: { value: 0.4, min: 0, max: 1, step: 0.01 },
    vignetteDarkness: { value: 0.35, min: 0, max: 1, step: 0.01 },
    noiseOpacity: { value: 0.09, min: 0, max: 1, step: 0.01 },
  });

  const chromaticAberrationOffset = useMemo(
    () => new Vector2(effects.chromaticOffset, effects.chromaticOffset),
    [effects.chromaticOffset],
  );

  const grade = GRADE[world];
  // QA escape hatch: ?nopost=1 renders without bloom/noise so screenshot
  // tooling can diff raw geometry without film grain moving every pixel.
  const noPost = new URLSearchParams(window.location.search).has("nopost");
  if (noPost) return null;

  return (
    <EffectComposer enableNormalPass={false} multisampling={4}>
      <Bloom
        mipmapBlur
        intensity={grade?.bloom ?? effects.bloomIntensity}
        luminanceThreshold={effects.bloomThreshold}
        luminanceSmoothing={effects.bloomSmoothing}
        radius={grade?.radius ?? effects.bloomRadius}
      />
      <ChromaticAberration
        offset={chromaticAberrationOffset}
        radialModulation
        modulationOffset={effects.modulationOffset}
      />
      <Vignette
        eskil={false}
        offset={effects.vignetteOffset}
        darkness={grade?.vignette ?? effects.vignetteDarkness}
      />
      <Noise
        blendFunction={BlendFunction.OVERLAY}
        opacity={effects.noiseOpacity}
      />
      {/* SMAA cleans up the geometry edges MSAA leaves behind: thin railings,
          window frames and the neon border crawl while walking without it. */}
      <SMAA />
    </EffectComposer>
  );
}
