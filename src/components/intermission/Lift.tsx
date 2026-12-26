import { useMemo } from "react";
import { CanvasTexture, Color, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace } from "three";
import { mulberry32 } from "../cave/textures";
import { useDisposable } from "../useDisposable";
import type { Kit } from "../motel/kit";

// The hotel's lifts: black glass doors with a hill country etched into them
// in brass. Used on floor 22 and for the lift's front in the mall, so this
// file is in the main bundle; keep it light.

export function makeLiftMaterials() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext("2d")!;
  // Black glass, with a little of a lit room in it.
  const g = ctx.createLinearGradient(0, 0, 512, 1024);
  g.addColorStop(0, "#14100d");
  g.addColorStop(0.45, "#070606");
  g.addColorStop(0.55, "#120e0b");
  g.addColorStop(1, "#040404");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 1024);
  const r = mulberry32(22);
  for (let i = 0; i < 34; i++) {
    const base = 120 + i * 27;
    const [a, b, p] = [18 + r() * 26, 6 + r() * 14, r() * 6];
    ctx.strokeStyle = `rgba(196,152,88,${0.12 + r() * 0.34})`;
    ctx.lineWidth = 1 + r() * 1.4;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 8)
      ctx.lineTo(x, base + Math.sin(x / 95 + p) * a + Math.sin(x / 31 + p * 2) * b);
    ctx.stroke();
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return {
    glass: new MeshStandardMaterial({
      map,
      emissiveMap: map,
      emissive: new Color("#ffffff"),
      emissiveIntensity: 0.55,
      roughness: 0.12,
      metalness: 0.3,
    }),
    chrome: new MeshStandardMaterial({ color: "#a39a90", roughness: 0.25, metalness: 0.7 }),
    gap: new MeshStandardMaterial({ color: "#020202", roughness: 1 }),
    button: new MeshBasicMaterial({ color: new Color(2.4, 1.5, 0.6), toneMapped: false }),
  };
}
export type LiftMaterials = ReturnType<typeof makeLiftMaterials>;

export function useLiftMaterials() {
  const m = useMemo(makeLiftMaterials, []);
  useDisposable(m, () => {
    m.glass.map?.dispose();
    Object.values(m).forEach((x) => x.dispose());
  });
  return m;
}

// A pair of doors facing +z, standing on y = 0, their front face at z = 0.
export function buildLiftDoors(kit: Kit, m: LiftMaterials, w: number, h: number) {
  const leaf = w / 2 - 0.006;
  for (const s of [-1, 1]) kit.box(m.glass, [leaf, h, 0.04], [s * (leaf / 2 + 0.006), h / 2, -0.02]);
  kit.box(m.gap, [0.02, h, 0.02], [0, h / 2, -0.035]);
}

// The call buttons: a brass plate with a lit one.
export function buildCallPlate(kit: Kit, m: LiftMaterials, x: number, y: number, z: number, lit: boolean) {
  kit.soft(m.chrome, [0.09, 0.2, 0.014], [x, y, z + 0.007], 0.004);
  kit.rod(lit ? m.button : m.gap, 0.018, 0.012, [x, y + 0.035, z + 0.016], [Math.PI / 2, 0, 0], 16);
  kit.rod(m.gap, 0.018, 0.012, [x, y - 0.035, z + 0.016], [Math.PI / 2, 0, 0], 16);
}
