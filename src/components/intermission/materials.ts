import { AdditiveBlending, Color, DoubleSide, Material, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Texture } from "three";
import { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial } from "three/webgpu";
import { tsl } from "../tsl";
import { makeLiftMaterials } from "./Lift";
import * as T from "./textures";
import * as C from "./constants";

// The Intermission's own colours, not the island's: walnut, black glass and
// brass in the lobby; oxblood and bone behind the curtain.
export function makeMaterials() {
  const std = (p: ConstructorParameters<typeof MeshStandardMaterial>[0]) => new MeshStandardMaterial(p);
  const world = <M extends Material>(m: M) => {
    m.userData.worldUv = true;
    return m;
  };
  const glow = (r: number, g: number, b: number) => new MeshBasicMaterial({ color: new Color(r, g, b), toneMapped: false });
  const walnut = T.makeWalnut();
  const velvet = T.makeVelvet();
  const waves = T.makeWaveFloor();
  const blot = T.makeBlot();
  const tray = T.makeTrayGlow(C.TRAY_HALF_W * 2, C.TRAY_Z[1] - C.TRAY_Z[0]);
  const interval = T.makeIntervalSign();
  const drapeGlow = T.makeDrapeGlow();
  // The walls' slats, and the board behind them. Far off or edge on, slats
  // finer than a few pixels would shimmer, so there both turn into one flat
  // surface of their average colour, facing the way the wall does.
  const slats = (shade: number) => {
    const { cameraPosition, cameraViewMatrix, float, mix, normalView, positionWorld, screenSize, smoothstep, texture, vec3 } = tsl;
    const side = positionWorld.x.abs().greaterThan(C.HALF_W - 0.1);
    const facing = side.select(vec3(positionWorld.x.sign().negate(), 0, 0), vec3(0, 0, positionWorld.z.sign().negate()));
    const eye = cameraPosition.sub(positionWorld);
    const dist = eye.length();
    // What a pixel covers of the wall (at the camera's 55 degrees), in slats.
    const pixel = dist.mul(1.04).div(screenSize.y).div(eye.div(dist).dot(facing).abs().max(0.02));
    const flat = smoothstep(0.1, 0.26, pixel.div(C.SLAT_PITCH));
    const mat = world(new MeshStandardNodeMaterial({ roughness: 0.45 }));
    mat.colorNode = texture(walnut).rgb.mul(mix(float(shade), float(0.55), flat));
    mat.normalNode = mix(normalView, facing.transformDirection(cameraViewMatrix), flat).normalize();
    return mat;
  };
  // A drape, lit a little from within so that every baffle looks the same
  // wherever it stands, and dark in the backs of its folds, on either side.
  const drape = new MeshPhysicalNodeMaterial({
    roughness: 0.85,
    sheen: 1,
    sheenColor: new Color("#d8403c"),
    sheenRoughness: 0.45,
    side: DoubleSide,
  });
  const { attribute, color, frontFacing, mix, smoothstep, texture } = tsl;
  const out = attribute("fold", "float");
  const near = smoothstep(0.05, 0.95, frontFacing.select(out, out.oneMinus()));
  drape.colorNode = color("#8a1218").mul(texture(velvet).rgb).mul(mix(0.3, 1.1, near));
  drape.emissiveNode = texture(drapeGlow).rgb.mul(mix(0.1, 0.72, near));
  const brassOnBlack = { bg: "#0b0908", fg: "#d8b271" };
  const m = {
    lift: makeLiftMaterials(),
    carpet: world(std({ map: T.makeStripeCarpet(), roughness: 1 })),
    wood: world(std({ map: walnut, color: "#5a4a42", roughness: 0.55 })),
    slat: slats(1),
    groove: slats(0.1),
    redwood: world(std({ map: walnut, color: "#ffc9a8", roughness: 0.28 })),
    ebony: std({ color: "#1d1512", roughness: 0.35 }),
    blackGlass: std({ color: "#0b0a0a", roughness: 0.08, metalness: 0.4 }),
    granite: world(std({ map: T.makeGranite(), roughness: 0.5 })),
    brass: std({ color: "#c69a52", roughness: 0.3, metalness: 0.65, emissive: "#3a2508", emissiveIntensity: 0.5 }),
    porcelain: std({ color: "#efe9df", roughness: 0.25, emissive: "#4a443c", emissiveIntensity: 0.5 }),
    gap: std({ color: "#050404", roughness: 1 }),
    ceiling: std({ color: "#b9a88f", roughness: 1, emissive: "#4c3d2a", emissiveIntensity: 0.55 }),
    plaster: std({ color: "#d9c9ac", roughness: 0.9, emissive: "#6b5230", emissiveIntensity: 0.5 }),
    tray: std({ color: "#5a4c3a", roughness: 1, emissiveMap: tray, emissive: "#ffffff", emissiveIntensity: 0.95 }),
    cove: glow(1.25, 0.86, 0.36),
    ledStrip: glow(1.5, 1.1, 0.62),
    lamp: glow(2.6, 2.3, 1.8),
    spill: new MeshBasicMaterial({ map: T.makeSpill(), color: new Color(0.5, 0.38, 0.22), transparent: true, blending: AdditiveBlending, depthWrite: false }),
    shade: new MeshBasicMaterial({ map: blot, color: "#000000", transparent: true, opacity: 1, depthWrite: false }),
    pool: new MeshBasicMaterial({ map: blot, color: new Color(0.17, 0.135, 0.09), transparent: true, blending: AdditiveBlending, depthWrite: false }),
    paper: std({ color: "#ece4d2", roughness: 0.9 }),
    usher: new MeshPhysicalMaterial({ color: "#6d1118", roughness: 0.8, sheen: 1, sheenColor: new Color("#e0605a"), sheenRoughness: 0.5, side: DoubleSide }),
    floorNumber: std({
      map: T.makeSign(256, 256, [{ text: "22", size: 190, y: 0.54 }], { bg: "#2a1810", fg: "#e6c78e" }),
      roughness: 0.5,
    }),
    liftSign: new MeshBasicMaterial({
      map: T.makeSign(640, 192, [{ text: "22", size: 92, y: 0.36, serif: true }, { text: "THIS LIFT: THE AGORA", size: 38, y: 0.76, spacing: 0.08 }], brassOnBlack),
    }),
    card: std({
      map: T.makeSign(
        832,
        512,
        [
          { text: "REFLECTIONS", size: 84, y: 0.24, serif: true, spacing: 0.06 },
          { text: "are a courtesy to registered guests.", size: 42, y: 0.45, serif: true },
          { text: "If you cannot see yours,", size: 42, y: 0.63, serif: true },
          { text: "kindly ask at the front desk.", size: 42, y: 0.74, serif: true },
        ],
        { bg: "#efe8d8", fg: "#2b1c14", border: "#b08a4c" },
      ),
      roughness: 0.9,
    }),
    guestBook: std({
      map: T.makeSign(
        1024,
        680,
        [
          { text: "GUESTS, 22ND FLOOR", size: 40, y: 0.1, serif: true, spacing: 0.08 },
          { text: "18:47   arrived                18:47   arrived", size: 38, y: 0.28, serif: true },
          { text: "18:47   arrived                18:47   arrived", size: 38, y: 0.42, serif: true },
          { text: "18:47   arrived                18:47   went back", size: 38, y: 0.56, serif: true },
          { text: "18:47   arrived                18:47   arrived", size: 38, y: 0.7, serif: true },
        ],
        { bg: "#efe6d0", fg: "#39465e" },
      ),
      roughness: 0.95,
    }),
    badge: std({
      map: T.makeSign(256, 88, [{ text: "USHER", size: 50, y: 0.54, spacing: 0.1 }], { bg: "#c69a52", fg: "#2a1406" }),
      roughness: 0.4,
      side: DoubleSide,
    }),
    mirror: std({ color: "#1c1a18", roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.16, depthWrite: false, side: DoubleSide }),
    // Behind the curtain.
    drape,
    waves: world(std({ map: waves, roughness: 0.32, emissiveMap: waves, emissive: "#ffffff", emissiveIntensity: 0.16 })),
    dark: std({ color: "#060303", roughness: 1 }),
    bone: new MeshPhysicalMaterial({ color: "#cbbb9b", roughness: 0.85, sheen: 0.6, sheenColor: new Color("#fff2d8"), sheenRoughness: 0.6 }),
    marble: std({ color: "#e6ddd0", roughness: 0.4 }),
    shadeLit: glow(1.75, 1.25, 0.7),
    glass: std({ color: "#f3ead6", roughness: 0.05, transparent: true, opacity: 0.3, depthWrite: false }),
    drink: std({ color: "#8a1c14", roughness: 0.1, emissive: "#3a0804" }),
    interval: std({ map: interval.map, roughness: 0.85, emissiveMap: interval.map, emissive: "#ffffff", emissiveIntensity: 0.25 }),
  };
  return Object.assign(m, { showMinutes: interval.show, drapeMaps: [velvet, drapeGlow] });
}
export type Materials = ReturnType<typeof makeMaterials>;

export function disposeMaterials(m: Materials) {
  for (const x of [...Object.values(m.lift), ...Object.values(m)]) {
    if (!(x instanceof Material)) continue;
    for (const v of Object.values(x)) if (v instanceof Texture) v.dispose();
    x.dispose();
  }
  m.drapeMaps.forEach((t) => t.dispose());
}
