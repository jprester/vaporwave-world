// The view through the Agora's glass doors: the mall's own concourse, in
// depth. A photograph of it (scripts/photograph-mall.mjs) is projected onto a
// plain box the size of the hall, and each pixel follows its line of sight
// through the glass to where it meets that box. So the view shifts as you walk
// past, as it would through a real door, for one texture read.
import { DoubleSide, MeshBasicNodeMaterial, SRGBColorSpace, type Texture } from "three/webgpu";
import { tsl } from "../tsl";

export const CONCOURSE_PHOTO = "/textures/mall/concourse.webp";

// The hall seen from the doors: half width, height, depth. It's drawn at half
// its width and depth (not height, so its floor still meets the door's), which
// brings the neon on its side walls into view from further away.
const NEAR = 0.5;
const HALL = { w: 16 * NEAR, h: 11.5, d: 47 * NEAR };
// Where the photo was taken: its height, how far outside the doors, and the
// tangents of its half angles. Keep in step with scripts/photograph-mall.mjs.
const EYE = 1.7;
const BACK = 1.4;
const TAN_Y = Math.tan((92 / 2) * (Math.PI / 180));
const TAN_X = TAN_Y * 1.5;

// For a plane in the door's own space, facing z, whose y starts at the floor.
export function createConcourseMaterial(photo: Texture) {
  const { Fn, abs, cameraPosition, float, max, min, mix, modelWorldMatrixInverse, normalize, positionGeometry, sign, smoothstep, texture, vec2, vec3, vec4 } = tsl;
  photo.colorSpace = SRGBColorSpace;
  photo.anisotropy = 4;
  const material = new MeshBasicNodeMaterial({ side: DoubleSide, toneMapped: false });
  material.colorNode = Fn(() => {
    const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz;
    // From behind, the same view, so that the signs still read.
    const side = sign(eye.z);
    const turn = vec3(side, 1, side);
    const p = positionGeometry.mul(turn);
    const d = normalize(p.sub(eye.mul(turn)));
    const ahead = max(d.z.negate(), 1e-4);
    // The nearest of the walls, the floor or roof, and the far end.
    const wall = float(HALL.w).sub(p.x.mul(sign(d.x))).div(max(abs(d.x), 1e-4));
    const level = d.y.greaterThan(0).select(float(HALL.h).sub(p.y), p.y).div(max(abs(d.y), 1e-4));
    const hit = p.add(d.mul(min(min(wall, level), float(HALL.d).div(ahead))));
    // Into the photo.
    const z = hit.z.negate().div(NEAR).add(BACK);
    const uv = vec2(hit.x.div(NEAR).div(z.mul(TAN_X)), hit.y.sub(EYE).div(z.mul(TAN_Y))).mul(0.5).add(0.5);
    const c = texture(photo, uv.clamp(0.002, 0.998)).rgb;
    // Lift the night a little, and let the neon run over into the bloom.
    const neon = smoothstep(0.25, 0.9, max(max(c.r, c.g), c.b));
    const lit = c.mul(neon.mul(1.6).add(1.5));
    // Neon haze, thicker with distance: pink over the floor, violet above.
    // What's darkest in the photo (palms, fountain) stands out against it.
    const haze = mix(vec3(0.95, 0.2, 0.55), vec3(0.2, 0.14, 0.62), smoothstep(0.5, 8, hit.y));
    const depth = smoothstep(0.15, 1, hit.z.negate().div(HALL.d));
    const shade = smoothstep(0, 0.035, max(max(c.r, c.g), c.b)).mul(0.7).add(0.3);
    return vec4(lit.add(haze.mul(depth.mul(shade).mul(0.34))), 1);
  })();
  return material;
}
