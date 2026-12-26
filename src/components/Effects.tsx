import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { NoToneMapping, RenderPipeline, SRGBColorSpace, type WebGPURenderer } from "three/webgpu";
import { bloom } from "three/examples/jsm/tsl/display/BloomNode.js";
import { smaa } from "three/examples/jsm/tsl/display/SMAANode.js";
import { useControls } from "leva";
import { tsl } from "./tsl";
import { useDisposable } from "./useDisposable";
import type { WorldId } from "./worldStore";

// Post-processing per world, as a three.js RenderPipeline (TSL nodes on
// WebGPU, or WebGL2 where WebGPU is missing). Every world takes the
// vaporwave grade: bloom, chromatic aberration, vignette and film grain,
// tweakable from the Leva panel in dev, then SMAA. A world can
// adjust it here (the mall's neon blooms a little wider and its corners are
// darker).
interface Grade {
  bloom: number;
  radius: number;
  vignette: number;
  chroma?: number;
  grain?: number;
}
const GRADE: Partial<Record<WorldId, Grade>> = {
  // Soft dusk: a wide glow round the sun and the neon, and a clean picture.
  island: { bloom: 0.8, radius: 0.7, vignette: 0.22, chroma: 0.0008, grain: 0.03 },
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
  // Not vaporwave: a film still. No colour fringes, more grain, dark corners.
  intermission: { bloom: 0.5, radius: 0.45, vignette: 0.55, chroma: 0, grain: 0.12 },
};

// The bloom of three's BloomNode is stronger than postprocessing's for the
// same number; the grades above were tuned for the latter.
const BLOOM_SCALE = 0.3;

// QA escape hatch: ?nopost=1 renders without bloom/noise so screenshot
// tooling can diff raw geometry without film grain moving every pixel.
const NO_POST = new URLSearchParams(window.location.search).has("nopost");

export default function Effects({ world }: { world: WorldId }) {
  const effects = useControls("Effects", {
    bloomIntensity: { value: 0.5, min: 0, max: 5, step: 0.01 },
    bloomThreshold: { value: 1.2, min: 0, max: 3, step: 0.01 },
    bloomSmoothing: { value: 0.5, min: 0.01, max: 1, step: 0.01 },
    bloomRadius: { value: 0.4, min: 0, max: 1, step: 0.01 },
    chromaticOffset: { value: 0.002, min: 0, max: 0.009, step: 0.001 },
    modulationOffset: { value: 0.45, min: 0, max: 1, step: 0.01 },
    vignetteOffset: { value: 0.4, min: 0, max: 1, step: 0.01 },
    vignetteDarkness: { value: 0.35, min: 0, max: 1, step: 0.01 },
    noiseOpacity: { value: 0.09, min: 0, max: 1, step: 0.01 },
  });

  const { gl, scene, camera } = useThree();
  const renderer = gl as unknown as WebGPURenderer;

  const post = useMemo(() => {
    if (NO_POST) return null;
    const {
      convertToTexture, dot, float, fract, mix, pass, sin, renderOutput, screenCoordinate, screenSize, screenUV, smoothstep,
      uniform, vec2, vec3, vec4, time,
    } = tsl;
    const u = {
      bloom: uniform(0.5),
      radius: uniform(0.4),
      threshold: uniform(1.2),
      smoothing: uniform(0.5),
      chroma: uniform(0.002),
      chromaStart: uniform(0.45),
      vignetteOffset: uniform(0.4),
      vignette: uniform(0.35),
      grain: uniform(0.09),
    };

    const pipeline = new RenderPipeline(renderer);
    // The output transform happens in the chain (before the grain and SMAA,
    // which work on display values), not after it. Only sRGB, no tone
    // mapping: the worlds were graded under the old pmndrs composer, which
    // left frames untone-mapped (see docs/WORLD.md, Rendering).
    pipeline.outputColorTransform = false;

    // MSAA for the geometry; SMAA at the end takes what it leaves behind:
    // thin railings, window frames and the neon border crawl without both.
    const scenePass = pass(scene, camera, { samples: 4 });
    const color = scenePass.getTextureNode("output");

    // scene -> bloom -> chromatic aberration -> vignette (linear HDR)
    // Bloom from a clamped copy: a sun glint on glazed tile is far brighter
    // than anything else, and would otherwise flood the frame.
    const bloomPass = bloom(vec4(color.rgb.min(2.2), 1), 0.5, 0.4, 1.2);
    bloomPass.strength = u.bloom;
    bloomPass.radius = u.radius;
    bloomPass.threshold = u.threshold;
    bloomPass.smoothWidth = u.smoothing;
    const hdr = convertToTexture(color.add(bloomPass));
    // The aberration and the vignette are the pmndrs effects' formulas, which
    // the worlds were graded with. Red and blue split diagonally, and only
    // away from the middle of the frame.
    const d = screenUV.sub(0.5).length();
    const shift = vec2(1, screenSize.x.div(screenSize.y))
      .mul(u.chroma)
      .mul(d.mul(2).sub(u.chromaStart).max(0));
    const aberrated = vec3(
      hdr.sample(screenUV.add(shift)).r,
      hdr.sample(screenUV).g,
      hdr.sample(screenUV.sub(shift)).b,
    );
    const vignetted = aberrated.mul(
      smoothstep(u.vignetteOffset.mul(0.799), 0.8, d.mul(u.vignette.add(u.vignetteOffset))).oneMinus(),
    );

    // -> sRGB -> film grain (overlay) -> SMAA
    const ldr = renderOutput(vec4(vignetted, 1), NoToneMapping, SRGBColorSpace);
    // Per-pixel, per-frame noise for the grain.
    const seed = screenCoordinate.xy.add(time.mul(60).floor().mul(vec2(13.1, 71.7)));
    const n = fract(sin(dot(seed, vec2(12.9898, 78.233))).mul(43758.5453));
    const base = ldr.rgb;
    const overlay = base
      .lessThan(0.5)
      .select(base.mul(n).mul(2), float(1).sub(float(1).sub(base).mul(float(1).sub(n)).mul(2)));
    const grained = vec4(mix(base, overlay, u.grain), 1);
    const smaaPass = smaa(grained);
    pipeline.outputNode = smaaPass;
    // The pipeline's own dispose() leaves its nodes' render targets alone.
    const nodes: { dispose(): void }[] = [smaaPass, hdr, bloomPass, scenePass];
    return { pipeline, u, nodes };
  }, [renderer, scene, camera]);

  useEffect(() => {
    if (!post) return;
    const grade = GRADE[world];
    post.u.bloom.value = (grade?.bloom ?? effects.bloomIntensity) * BLOOM_SCALE;
    post.u.radius.value = grade?.radius ?? effects.bloomRadius;
    post.u.threshold.value = effects.bloomThreshold;
    post.u.smoothing.value = effects.bloomSmoothing;
    post.u.chroma.value = grade?.chroma ?? effects.chromaticOffset;
    post.u.chromaStart.value = effects.modulationOffset;
    post.u.vignetteOffset.value = effects.vignetteOffset;
    post.u.vignette.value = grade?.vignette ?? effects.vignetteDarkness;
    post.u.grain.value = grade?.grain ?? effects.noiseOpacity;
  }, [post, world, effects]);

  useDisposable(post, () => {
    post?.pipeline.dispose();
    post?.nodes.forEach((n) => n.dispose());
  });

  // Priority 1: take over the frame from R3F's default render.
  useFrame(() => {
    if (post) post.pipeline.render();
    else renderer.render(scene, camera);
  }, 1);

  return null;
}
