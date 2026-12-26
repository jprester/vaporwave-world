import { useCallback } from "react";
import { BufferAttribute, ExtrudeGeometry, LatheGeometry, Shape, SphereGeometry, TorusGeometry, Vector2, type BufferGeometry } from "three";
import { KitMeshes, type Kit, type V3 } from "../motel/kit";
import { buildCallPlate, buildLiftDoors } from "./Lift";
import type { Materials } from "./materials";
import * as C from "./constants";

// One lobby, from the mirror (z = 0) to the lift (z = LENGTH). The world
// draws it twice, the second time turned inside out along z: that one is the
// reflection.

const SLAT = 0.034;
const BAND: [number, number] = [1.16, 1.44]; // the black strip along the walls
const FACE = 0.045; // how far the slats stand out from the wall

export default function Lobby({ m, coatYaw }: { m: Materials; coatYaw: number }) {
  const shell = useCallback((kit: Kit) => buildShell(kit, m), [m]);
  const furniture = useCallback((kit: Kit) => buildFurniture(kit, m), [m]);
  const coat = useCallback((kit: Kit) => buildCoat(kit, m), [m]);
  return (
    <>
      <KitMeshes name="lobby-shell" build={shell} />
      <KitMeshes name="lobby-furniture" build={furniture} />
      {/* The same way round on both sides of the glass. */}
      <group position={[0.1, C.TABLE.h, C.TABLE.z]} rotation={[0, coatYaw, 0]}>
        <KitMeshes name="coat" build={coat} />
      </group>
      {[3.4, 7, 10.6].map((z) => (
        <pointLight key={z} position={[0, 2.15, z]} color="#ffdcae" intensity={13} distance={5.2} decay={1.6} />
      ))}
      {/* A little red, from behind the curtain. */}
      <pointLight position={[-C.HALF_W - 0.35, 1.7, C.CURTAIN_Z]} color="#ff3a30" intensity={2.2} distance={2.1} decay={1.2} />
    </>
  );
}

// A length of wall in the XY plane facing +z, its foot at the origin:
// slats above and below a strip of black glass, lit from underneath.
function slatted(kit: Kit, m: Materials, x0: number, x1: number, y1 = C.SOFFIT_Y) {
  const w = x1 - x0;
  const mid = (x0 + x1) / 2;
  if (w < 0.03) return;
  const n = Math.max(1, Math.floor(w / C.SLAT_PITCH));
  const inset = (w - (n - 1) * C.SLAT_PITCH) / 2;
  const row = (y0: number, top: number) => {
    kit.box(m.groove, [w, top - y0, 0.03], [mid, (y0 + top) / 2, 0.0]);
    for (let i = 0; i < n; i++)
      kit.box(m.slat, [SLAT, top - y0, FACE], [x0 + inset + i * C.SLAT_PITCH, (y0 + top) / 2, FACE / 2 + 0.012]);
  };
  row(0.13, BAND[0]);
  row(BAND[1], y1);
  kit.box(m.blackGlass, [w, BAND[1] - BAND[0] + 0.02, 0.02], [mid, (BAND[0] + BAND[1]) / 2, 0]);
  kit.box(m.brass, [w, 0.012, FACE + 0.012], [mid, BAND[0] + 0.006, FACE / 2 + 0.006]);
  // The light under the wall.
  kit.box(m.ledStrip, [w, 0.02, 0.01], [mid, 0.115, 0.03]);
  kit.box(m.gap, [w, 0.1, 0.02], [mid, 0.05, -0.02]);
  kit.plane(m.spill, w, 0.75, [mid, 0.008, 0.375], [-Math.PI / 2, 0, 0]);
}

// Smooth white stones on the ledge of the black strip.
function stones(kit: Kit, m: Materials, at: number[]) {
  at.forEach((x, i) => {
    const g = new SphereGeometry(0.052, 20, 14);
    g.scale(0.9 + (i % 3) * 0.12, 1.25 - (i % 2) * 0.35, 0.5);
    kit.add(m.porcelain, g, [x, BAND[0] + 0.07 - (i % 2) * 0.018, 0.035], [0, 0, (i % 3) * 0.12]);
  });
}

// An opening's lining, back to `depth`, and what's over it.
function opening(kit: Kit, m: Materials, x: number, depth: number) {
  const [w, h] = [C.OPENING_W, C.OPENING_H];
  for (const s of [-1, 1]) {
    kit.box(m.blackGlass, [0.03, h, depth], [x + s * (w / 2 + 0.005), h / 2, -depth / 2 + 0.02]);
    kit.box(m.lift.chrome, [0.022, h, 0.03], [x + s * (w / 2 + 0.005), h / 2, FACE + 0.02]);
  }
  kit.box(m.blackGlass, [w + 0.04, 0.03, depth], [x, h + 0.005, -depth / 2 + 0.02]);
  kit.box(m.granite, [w, 0.02, depth + 0.05], [x, 0.0, -depth / 2 + 0.025]);
  const over = C.SOFFIT_Y - h;
  kit.box(m.wood, [w + 0.04, over, 0.05], [x, h + over / 2 + 0.015, 0.02]);
}

function wall(kit: Kit, m: Materials, length: number, openings: { at: number; curtain?: boolean }[]) {
  let x = 0;
  for (const { at, curtain } of [...openings].sort((a, b) => a.at - b.at)) {
    slatted(kit, m, x, at - C.OPENING_W / 2 - 0.02);
    opening(kit, m, at, curtain ? C.THROAT : C.RECESS);
    if (!curtain)
      kit.at([at, 0.01, -C.RECESS + 0.05], 0, () => buildLiftDoors(kit, m.lift, C.OPENING_W, C.OPENING_H - 0.02));
    x = at + C.OPENING_W / 2 + 0.02;
  }
  slatted(kit, m, x, length);
}

function buildShell(kit: Kit, m: Materials) {
  const { HALF_W, LENGTH, SOFFIT_Y, TRAY_Y, TRAY_HALF_W, TRAY_Z, LIFT_ZS, CURTAIN_Z } = C;
  kit.plane(m.carpet, HALF_W * 2, LENGTH, [0, 0, LENGTH / 2], [-Math.PI / 2, 0, 0]);

  // West wall: along its own x, z runs down from the south end.
  const west = LIFT_ZS.map((z) => ({ at: z, curtain: z === CURTAIN_Z }));
  kit.at([-HALF_W, 0, LENGTH], Math.PI / 2, () => {
    wall(kit, m, LENGTH, west.map((o) => ({ ...o, at: LENGTH - o.at })));
    stones(kit, m, [LENGTH - 6.6, LENGTH - 6.85, LENGTH - 7.3, LENGTH - 3.1, LENGTH - 2.8, LENGTH - 2.2, LENGTH - 1.2]);
  });
  // East wall.
  kit.at([HALF_W, 0, 0], -Math.PI / 2, () => {
    wall(kit, m, LENGTH, LIFT_ZS.map((z) => ({ at: z })));
    stones(kit, m, [1.4, 1.7, 2.6, 3.5, 3.75, 7.1, 7.45, 10.5, 10.75]);
    // The floor's number beside each lift, and the buttons under it.
    for (const z of LIFT_ZS) {
      kit.plane(m.floorNumber, 0.16, 0.16, [z - 1.12, 1.72, FACE + 0.03]);
      kit.box(m.wood, [0.2, 0.2, 0.02], [z - 1.12, 1.72, FACE + 0.015]);
      buildCallPlate(kit, m.lift, z - 1.12, 1.02, FACE + 0.012, false);
    }
  });
  // South wall, and the lift that works. Its doors stand flush, on the level's
  // own door collider.
  kit.at([HALF_W, 0, LENGTH], Math.PI, () => {
    const w = C.OPENING_W;
    slatted(kit, m, 0, HALF_W - w / 2 - 0.02);
    slatted(kit, m, HALF_W + w / 2 + 0.02, HALF_W * 2);
    opening(kit, m, HALF_W, C.RECESS);
    kit.at([HALF_W, 0.01, -C.RECESS + 0.05], 0, () => buildLiftDoors(kit, m.lift, w, C.OPENING_H - 0.02));
    const side = HALF_W + 1.12;
    kit.box(m.wood, [0.2, 0.2, 0.02], [side, 1.72, FACE + 0.015]);
    kit.plane(m.floorNumber, 0.16, 0.16, [side, 1.72, FACE + 0.03]);
    buildCallPlate(kit, m.lift, side, 1.02, FACE + 0.012, true);
    kit.box(m.blackGlass, [0.62, 0.2, 0.02], [HALF_W, 2.5, 0.06]);
    kit.plane(m.liftSign, 0.6, 0.18, [HALF_W, 2.5, 0.072]);
  });

  // The ceiling: a dropped edge, and the tray, with light in the slot round it.
  const [z0, z1] = TRAY_Z;
  const edge = HALF_W - TRAY_HALF_W;
  for (const s of [-1, 1])
    kit.plane(m.ceiling, edge, LENGTH, [s * (TRAY_HALF_W + edge / 2), SOFFIT_Y, LENGTH / 2], [Math.PI / 2, 0, 0]);
  kit.plane(m.ceiling, TRAY_HALF_W * 2, z0, [0, SOFFIT_Y, z0 / 2], [Math.PI / 2, 0, 0]);
  kit.plane(m.ceiling, TRAY_HALF_W * 2, LENGTH - z1, [0, SOFFIT_Y, (z1 + LENGTH) / 2], [Math.PI / 2, 0, 0]);
  const slot = 0.16; // the ceiling's lip, which hides the lamps
  const [tw, tl, tz] = [TRAY_HALF_W * 2 + slot * 2, z1 - z0 + slot * 2, (z0 + z1) / 2];
  kit.plane(m.tray, tw, tl, [0, TRAY_Y, tz], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) {
    kit.box(m.plaster, [0.04, 0.17, z1 - z0 + 0.04], [s * (TRAY_HALF_W + 0.02), SOFFIT_Y + 0.09, tz]);
    kit.box(m.plaster, [TRAY_HALF_W * 2 + 0.04, 0.17, 0.04], [0, SOFFIT_Y + 0.09, s < 0 ? z0 - 0.02 : z1 + 0.02]);
    kit.box(m.cove, [0.02, TRAY_Y - SOFFIT_Y, tl], [s * (tw / 2), (SOFFIT_Y + TRAY_Y) / 2 + 0.015, tz]);
    kit.box(m.cove, [tw, TRAY_Y - SOFFIT_Y, 0.02], [0, (SOFFIT_Y + TRAY_Y) / 2 + 0.015, tz + (s * tl) / 2]);
  }
  // Downlights: a rim and a bright disc.
  const spot = (x: number, y: number, z: number) => {
    kit.plane(m.pool, 1.9, 1.9, [x * 0.94, 0.006, z], [-Math.PI / 2, 0, 0]);
    kit.add(m.plaster, new TorusGeometry(0.062, 0.011, 8, 28), [x, y - 0.002, z], [Math.PI / 2, 0, 0]);
    kit.rod(m.lamp, 0.052, 0.008, [x, y - 0.004, z], undefined, 24);
  };
  for (const z of [1.9, 4.6, 7.3, 10, 12.4]) for (const x of [-2.62, 2.62]) spot(x, SOFFIT_Y, z);
  for (const z of [3.2, 6.4, 9.6]) for (const x of [-1, 1]) spot(x, TRAY_Y, z);
  spot(-1.4, SOFFIT_Y, 0.55);
  spot(1.4, SOFFIT_Y, 0.55);
  // The smoke detector.
  kit.rod(m.plaster, 0.075, 0.03, [0, TRAY_Y - 0.015, 4.8], undefined, 28);
  kit.rod(m.plaster, 0.05, 0.03, [0, TRAY_Y - 0.042, 4.8], undefined, 28);
}

// A side table with turned-up ends and splayed legs.
function altarTable(kit: Kit, m: Materials) {
  const { w, d, h } = C.TABLE;
  const a = w / 2;
  const s = new Shape();
  s.moveTo(-a, h + 0.1);
  s.quadraticCurveTo(-a + 0.05, h, -a + 0.32, h);
  s.lineTo(a - 0.32, h);
  s.quadraticCurveTo(a - 0.05, h, a, h + 0.1);
  s.lineTo(a - 0.03, h + 0.1);
  s.quadraticCurveTo(a - 0.1, h - 0.05, a - 0.34, h - 0.05);
  s.lineTo(-a + 0.34, h - 0.05);
  s.quadraticCurveTo(-a + 0.1, h - 0.05, -a + 0.03, h + 0.1);
  kit.add(m.redwood, new ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 14 }), [0, 0, -d / 2]);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const p: V3[] = [
        [x * (a - 0.36), h - 0.05, z * (d / 2 - 0.05)],
        [x * (a - 0.34), h * 0.6, z * (d / 2 - 0.05)],
        [x * (a - 0.27), 0.22, z * (d / 2 - 0.045)],
        [x * (a - 0.13), 0.0, z * (d / 2 - 0.04)],
      ];
      kit.tube(m.redwood, p, 0.026, 18, 8);
    }
  for (const z of [-1, 1]) kit.box(m.redwood, [w - 0.72, 0.07, 0.022], [0, h - 0.085, z * (d / 2 - 0.05)]);
}

// A low armchair: a thin dark frame round a bent plywood seat.
function loungeChair(kit: Kit, m: Materials) {
  kit.soft(m.ebony, [0.56, 0.026, 0.56], [0, 0.36, 0.02], 0.012, [0.1, 0, 0]);
  kit.soft(m.ebony, [0.56, 0.46, 0.026], [0, 0.6, -0.31], 0.012, [-0.3, 0, 0]);
  for (const s of [-1, 1]) {
    const x = s * 0.31;
    kit.soft(m.ebony, [0.032, 0.6, 0.032], [x, 0.3, 0.29], 0.006);
    kit.soft(m.ebony, [0.032, 0.62, 0.032], [x, 0.3, -0.26], 0.006, [-0.12, 0, 0]);
    kit.soft(m.ebony, [0.045, 0.026, 0.66], [x, 0.605, 0.0], 0.008);
  }
  for (const z of [0.27, -0.22]) kit.soft(m.ebony, [0.6, 0.03, 0.03], [0, 0.32, z], 0.006);
}

function buildFurniture(kit: Kit, m: Materials) {
  const blot = (x: number, z: number, w: number, d: number) =>
    kit.plane(m.shade, w, d, [x, 0.012, z], [-Math.PI / 2, 0, 0]);
  kit.at([0, 0, C.TABLE.z], 0, () => altarTable(kit, m));
  blot(0, C.TABLE.z, C.TABLE.w + 0.5, C.TABLE.d + 0.6);
  for (const c of C.LOUNGE_CHAIRS) {
    kit.at([c.x, 0, c.z], Math.PI / 2, () => loungeChair(kit, m));
    blot(c.x, c.z, 1.5, 1.5);
  }
  // On the table: a card, folded, and the guest book, open, with its pen.
  kit.at([0.62, C.TABLE.h, C.TABLE.z + 0.12], 0.16, () => {
    kit.box(m.paper, [0.27, 0.17, 0.004], [0, 0.082, 0], [-0.22, 0, 0]);
    kit.plane(m.card, 0.26, 0.16, [0, 0.082, 0.004], [-0.22, 0, 0]);
    kit.box(m.paper, [0.27, 0.17, 0.004], [0, 0.082, -0.042], [0.22, 0, 0]);
  });
  kit.at([-0.62, C.TABLE.h, C.TABLE.z + 0.06], -0.1, () => {
    kit.box(m.ebony, [0.46, 0.012, 0.31], [0, 0.007, 0]);
    for (const s of [-1, 1]) kit.soft(m.paper, [0.215, 0.018, 0.29], [s * 0.109, 0.021, 0], 0.006);
    kit.plane(m.guestBook, 0.42, 0.28, [0, 0.032, 0], [-Math.PI / 2, 0, 0]);
    kit.rod(m.brass, 0.005, 0.15, [0.05, 0.039, 0.05], [0, 0.5, Math.PI / 2], 8);
  });
}

// Squash a round shape front to back.
function flat<T extends BufferGeometry>(g: T, z: number) {
  g.scale(1, 1, z);
  g.computeVertexNormals();
  return g;
}

// An usher's jacket on a stand, buttoned up, with its cap where the head
// would be. Nobody is in it. Faces -z.
function buildCoat(kit: Kit, m: Materials) {
  kit.rod(m.brass, 0.12, 0.02, [0, 0.01, 0], undefined, 32);
  kit.rod(m.brass, 0.012, 0.5, [0, 0.25, 0]);
  kit.at([0, 0.3, 0], Math.PI, () => {
    const profile: [number, number][] = [
      [0.165, 0], [0.15, 0.08], [0.142, 0.16], [0.155, 0.26], [0.182, 0.38], [0.195, 0.46], [0.185, 0.53], [0.13, 0.58], [0.075, 0.6], [0.07, 0.655],
    ];
    kit.add(m.usher, flat(new LatheGeometry(profile.map((p) => new Vector2(...p)), 40), 0.68));
    kit.add(m.gap, flat(new LatheGeometry([new Vector2(0.001, 0.625), new Vector2(0.069, 0.625)], 32), 0.68));
    // Sleeves, hanging, with a gold cuff; and a brush of gold on each shoulder.
    for (const s of [-1, 1]) {
      kit.tube(m.usher, [[s * 0.155, 0.525, 0], [s * 0.225, 0.44, 0], [s * 0.245, 0.26, 0.012], [s * 0.232, 0.05, 0.05]], 0.052, 24, 14);
      kit.rod(m.brass, 0.056, 0.035, [s * 0.232, 0.065, 0.047], [0.18, 0, 0], 20);
      kit.soft(m.brass, [0.12, 0.016, 0.095], [s * 0.185, 0.553, 0], 0.007, [0, 0, s * -0.42]);
      for (let i = 0; i < 9; i++)
        kit.rod(m.brass, 0.005, 0.05, [s * 0.243, 0.505, -0.044 + i * 0.011], [0, 0, s * 0.1], 5);
      // Two rows of buttons.
      for (let i = 0; i < 5; i++) {
        const y = 0.1 + i * 0.085;
        const x = 0.045 + i * 0.008;
        const r = 0.146 + Math.max(0, i - 1) * 0.013;
        kit.add(m.brass, new SphereGeometry(0.0105, 10, 8), [s * x, y, 0.68 * Math.sqrt(r * r - x * x) + 0.003]);
      }
    }
    kit.add(m.brass, flat(new TorusGeometry(0.0735, 0.005, 8, 40).rotateX(Math.PI / 2) as TorusGeometry, 0.68), [0, 0.65, 0]);
    kit.add(m.brass, flat(new TorusGeometry(0.166, 0.007, 8, 48).rotateX(Math.PI / 2) as TorusGeometry, 0.68), [0, 0.012, 0]);
    // The cap, a pillbox, a little to one side.
    kit.rod(m.brass, 0.008, 0.3, [0, 0.72, 0]);
    kit.at([0.008, 0.86, 0], 0, () => {
      kit.rod(m.usher, 0.092, 0.075, [0, 0, 0], [0.04, 0, -0.12], 40);
      kit.add(m.brass, new TorusGeometry(0.0925, 0.006, 8, 40).rotateX(Math.PI / 2), [0.004, -0.03, 0], [0.04, 0, -0.12]);
      kit.add(m.brass, new SphereGeometry(0.011, 12, 8), [0.005, 0.043, 0]);
    });
    // The pocket badge.
    kit.plane(m.badge, 0.07, 0.024, [0.1, 0.405, 0.119], [0, 0.42, 0]);
  });
}

// A drape along z, hung in folds: from z0 to z1 in the plane x = 0.
export function drapeGeometry(length: number, height: number, plane: (w: number, h: number, sx: number) => BufferGeometry) {
  const g = plane(length, height, Math.ceil(length / 0.022));
  const p = g.attributes.position as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i);
    p.setZ(i, 0.062 * Math.sin(s * 23 + 1.3 * Math.sin(s * 2.7)) + 0.022 * Math.sin(s * 57 + 2));
  }
  g.computeVertexNormals();
  return withFold(g, (i) => (p.getZ(i) + 0.084) / 0.168);
}

// How far each vertex stands out toward the front, 0 to 1. The drape's
// material darkens the backs of the folds with it (materials.ts).
export function withFold(g: BufferGeometry, out: (i: number) => number) {
  const fold = new Float32Array(g.attributes.position.count).map((_, i) => out(i));
  return g.setAttribute("fold", new BufferAttribute(fold, 1));
}
