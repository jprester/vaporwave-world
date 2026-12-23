// CRT screen material, in TSL (was src/shaders/crt.*.glsl): shows the live
// island feed through a curved, scanlined, slightly unstable tube. `mode`
// picks what the set is tuned to: the feed, static, or a blue "no signal".
import { DataTexture, MeshBasicNodeMaterial, Texture } from "three/webgpu";
import { tsl, type N } from "../tsl";

export const CRT_FEED = 0;
export const CRT_STATIC = 1;
export const CRT_NO_SIGNAL = 2;

const {
  Fn,
  dot,
  float,
  floor,
  fract,
  max,
  mix,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} = tsl;

// What an unset texture slot samples: transparent black. One per slot, never
// shared: three merges texture nodes that hold the same texture when a shader
// is built, and the two slots would then sample one texture for good.
function makeBlank() {
  const t = new DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  t.needsUpdate = true;
  return t;
}

// Uniforms every screen shares: the feed and its broadcast graphics, and one
// clock. Each screen's material reads these same nodes, so setting `.value`
// updates all sets (a null texture falls back to blank).
export interface SharedCrtUniforms {
  uFeed: { value: Texture | null };
  uOverlay: { value: Texture | null };
  uHasFeed: { value: number };
  uTime: { value: number };
  nodes: { feed: N; overlay: N; hasFeed: N; time: N };
}

function textureSlot(node: N) {
  const blank: Texture = node.value;
  return {
    get value(): Texture | null {
      return node.value === blank ? null : node.value;
    },
    set value(t: Texture | null) {
      node.value = t ?? blank;
    },
  };
}

export function createSharedCrtUniforms(): SharedCrtUniforms {
  const feed = texture(makeBlank());
  const overlay = texture(makeBlank());
  const hasFeed = uniform(0);
  const time = uniform(0);
  return {
    uFeed: textureSlot(feed),
    uOverlay: textureSlot(overlay),
    uHasFeed: hasFeed,
    uTime: time,
    nodes: { feed, overlay, hasFeed, time },
  };
}

const hash = Fn(([q]: [N]) => {
  let p = fract(q.mul(vec2(123.34, 456.21)));
  p = p.add(dot(p, p.add(45.32)));
  return fract(p.x.mul(p.y));
});

export function createCrtMaterial(shared: SharedCrtUniforms, seed: number, mode: number, brightness = 1.0) {
  const { feed, overlay, hasFeed, time } = shared.nodes;
  const material = new MeshBasicNodeMaterial({ toneMapped: false, fog: false });

  material.colorNode = Fn(() => {
    // Barrel distortion: the glass bulges toward the viewer.
    let c = uv().mul(2).sub(1);
    c = c.mul(dot(c, c).mul(0.06).add(1));
    const st = c.mul(0.5).add(0.5).toVar();
    const inside = step(0, st.x).mul(step(st.x, 1)).mul(step(0, st.y)).mul(step(st.y, 1));

    const t = time.add(seed * 17);
    // Horizontal sync wobble, strongest inside the rolling bar.
    const roll = fract(st.y.mul(0.6).sub(t.mul(0.07)));
    const bar = smoothstep(0, 0.08, roll).mul(smoothstep(0.08, 0.2, roll).oneMinus());
    st.x.addAssign(sin(st.y.mul(90).add(t.mul(7))).mul(0.0012).add(bar.mul(0.004)));

    let col: N;
    if (mode === CRT_FEED) {
      // Slight RGB misconvergence, broadcast graphics on top (lifted a
      // little to read against the HDR picture), a dim idle tube until the
      // feed exists. The feed is linear HDR, like the main view.
      // (A render target's v runs down from the top, on both backends.)
      const at = vec2(st.x, st.y.oneMinus());
      const r = feed.sample(at.add(vec2(0.0015, 0))).r;
      const g = feed.sample(at).g;
      const b = feed.sample(at.sub(vec2(0.0015, 0))).b;
      const graphics = overlay.sample(st);
      col = mix(vec3(r, g, b), graphics.rgb.mul(1.5), graphics.a);
      col = mix(vec3(0.02, 0.02, 0.03), col, hasFeed);
    } else if (mode === CRT_STATIC) {
      col = vec3(hash(floor(st.mul(vec2(160, 120))).add(floor(t.mul(24))))).mul(0.55);
    } else {
      col = vec3(0.05, 0.12, 0.85).mul(0.9);
    }

    // Scanlines, a brighter rolling band and fine grain.
    col = col.mul(sin(st.y.mul(Math.PI * 220)).mul(0.22).add(0.78));
    col = col.mul(bar.mul(0.18).add(1));
    col = col.add(hash(st.mul(400).add(t)).sub(0.5).mul(0.04));
    // Darkened tube edges.
    const e = smoothstep(vec2(0), vec2(0.045), st).mul(smoothstep(vec2(0), vec2(0.045), float(1).sub(st)));
    col = col.mul(e.x).mul(e.y);
    return vec4(max(col, 0).mul(brightness).mul(inside), 1);
  })();
  return material;
}
