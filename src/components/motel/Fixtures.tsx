import { useCallback } from "react";
import { CylinderGeometry, ExtrudeGeometry, LatheGeometry, Path, Shape, SphereGeometry, TorusGeometry, Vector2 } from "three";
import { Kit, KitMeshes, type V3 } from "./kit";
import type { Assets } from "./MotelWorld";
import * as C from "./constants";

// The courtyard's machines and furniture, modelled part by part. Each is
// built facing +z and turned to face the court.

type Mats = Assets["mats"];
const FACE_WEST = -Math.PI / 2;

function can() {
  return new LatheGeometry(
    ([[0.001, 0], [0.036, 0], [0.043, 0.012], [0.043, 0.128], [0.034, 0.145]] as const).map(([x, y]) => new Vector2(x, y)),
    16,
  );
}

function vending(k: Kit, m: Mats) {
  k.at([C.VENDING[0], 0, C.VENDING[1]], FACE_WEST, () => {
    const W = 1.36;
    // Feet, then a shell round a hollow: back, sides, top and base.
    for (const x of [-0.56, 0.56]) for (const z of [-0.28, 0.28]) k.rod(m.dark, 0.035, 0.1, [x, 0.05, z]);
    k.soft(m.enamelPink, [W, 1.92, 0.42], [0, 1.05, -0.19], 0.04);
    for (const s of [-1, 1]) k.soft(m.enamelPink, [0.09, 1.92, 0.78], [s * (W / 2 - 0.045), 1.05, 0], 0.035);
    k.soft(m.enamelPink, [W, 0.09, 0.78], [0, 1.965, 0], 0.035);
    k.soft(m.enamelPink, [W, 0.12, 0.76], [0, 0.15, 0], 0.03);
    k.soft(m.steel, [W + 0.03, 0.035, 0.8], [0, 1.72, 0.006], 0.012);

    // The lit header.
    k.soft(m.dark, [W - 0.16, 0.24, 0.3], [0, 1.83, 0.2], 0.02);
    k.plane(m.drinksSign, W - 0.2, 0.2, [0, 1.835, 0.354]);

    // The window: a lit back, shelves of cans, chrome round the glass.
    const x0 = -0.59;
    const x1 = 0.27;
    const cx = (x0 + x1) / 2;
    k.plane(m.shelfGlow, x1 - x0, 1.1, [cx, 1.13, 0.022]);
    for (let row = 0; row < 5; row++) {
      const y = 0.6 + row * 0.215;
      k.box(m.steel, [x1 - x0, 0.015, 0.24], [cx, y, 0.15]);
      k.box(m.enamelCream, [x1 - x0, 0.035, 0.008], [cx, y - 0.008, 0.274]);
      for (let col = 0; col < 7; col++) {
        const x = x0 + 0.07 + col * 0.12;
        k.box(m.dark, [0.045, 0.016, 0.004], [x, y - 0.008, 0.28]);
        // One flavour has sold out.
        if (row === 2 && (col === 3 || col === 4)) continue;
        const flavour = m.cans[(row * 2 + Math.floor(col / 2)) % m.cans.length];
        for (const z of [0.2, 0.1]) {
          k.add(flavour, can(), [x, y + 0.008, z], [0, col * 1.3, 0]);
          k.rod(m.steel, 0.034, 0.004, [x, y + 0.154, z], undefined, 14);
        }
      }
    }
    k.plane(m.soldOut, 0.2, 0.08, [x0 + 0.07 + 3.5 * 0.12, 1.12, 0.21]);
    for (const x of [x0, x1]) k.soft(m.steel, [0.03, 1.16, 0.04], [x, 1.13, 0.37], 0.01);
    for (const y of [0.565, 1.695]) k.soft(m.steel, [x1 - x0 + 0.03, 0.03, 0.04], [cx, y, 0.37], 0.01);
    k.plane(m.mirrorGlass, x1 - x0, 1.1, [cx, 1.13, 0.365]);

    // The control column: display, keypad, note slot, coin slot, return.
    const px = 0.445;
    k.soft(m.enamelCream, [0.31, 1.16, 0.4], [px, 1.13, 0.18], 0.025);
    k.soft(m.dark, [0.2, 0.09, 0.02], [px, 1.57, 0.385], 0.01);
    k.plane(m.display, 0.17, 0.06, [px, 1.57, 0.397]);
    for (let i = 0; i < 12; i++)
      k.soft(i === 9 ? m.enamelPink : i === 11 ? m.teal : m.steel, [0.042, 0.036, 0.02], [px - 0.058 + (i % 3) * 0.058, 1.45 - Math.floor(i / 3) * 0.052, 0.388], 0.008);
    k.soft(m.frame, [0.2, 0.07, 0.03], [px, 1.18, 0.385], 0.01);
    k.box(m.porthole, [0.13, 0.008, 0.004], [px, 1.18, 0.402]);
    k.soft(m.steel, [0.09, 0.13, 0.02], [px, 1.03, 0.385], 0.01);
    k.box(m.dark, [0.008, 0.055, 0.006], [px, 1.045, 0.396]);
    k.soft(m.dark, [0.13, 0.1, 0.02], [px, 0.72, 0.385], 0.015);
    k.soft(m.steel, [0.11, 0.05, 0.01], [px, 0.74, 0.398], 0.008, [-0.25, 0, 0]);

    // The hatch the cans drop into.
    k.box(m.enamelPink, [W - 0.16, 0.36, 0.3], [0, 0.37, 0.18]);
    k.soft(m.dark, [0.78, 0.24, 0.03], [cx, 0.38, 0.335], 0.02);
    k.soft(m.steel, [0.72, 0.17, 0.018], [cx, 0.4, 0.36], 0.01, [-0.16, 0, 0]);
    k.plane(m.push, 0.24, 0.06, [cx, 0.41, 0.373], [-0.16, 0, 0]);
    // Louvres down both flanks.
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) k.box(m.dark, [0.012, 0.014, 0.4], [s * (W / 2 + 0.001), 0.4 + i * 0.045, -0.1]);
  });
}

function iceMachine(k: Kit, m: Mats) {
  k.at([C.ICE[0], 0, C.ICE[1]], FACE_WEST, () => {
    const W = 1.12;
    for (const x of [-0.46, 0.46]) for (const z of [-0.32, 0.32]) k.rod(m.steel, 0.03, 0.14, [x, 0.07, z]);
    // The bin below, deeper than the ice maker standing on it.
    k.soft(m.enamelCream, [W, 0.86, 0.86], [0, 0.56, 0], 0.045);
    k.soft(m.steel, [W + 0.02, 0.05, 0.88], [0, 1.0, 0], 0.015);
    k.soft(m.enamelCream, [W, 0.98, 0.7], [0, 1.51, -0.08], 0.045);
    k.soft(m.teal, [W + 0.04, 0.07, 0.76], [0, 2.02, -0.08], 0.025);
    // The door, tipped back, on hinges, with a long handle.
    k.at([0, 0.62, 0.43], 0, () => {
      k.soft(m.frame, [0.92, 0.6, 0.03], [0, 0, 0], 0.03);
      k.soft(m.steel, [0.86, 0.54, 0.06], [0, 0, 0.025], 0.03, [-0.05, 0, 0]);
      k.rod(m.dark, 0.016, 0.6, [0, 0.17, 0.105], [0, 0, Math.PI / 2], 12);
      for (const s of [-1, 1]) {
        k.soft(m.dark, [0.035, 0.045, 0.07], [s * 0.27, 0.17, 0.075], 0.01);
        k.rod(m.steel, 0.02, 0.1, [s * 0.36, 0.29, 0.03], [0, 0, Math.PI / 2], 12);
      }
    });
    k.box(m.dark, [0.92, 0.1, 0.01], [0, 0.23, 0.426]);
    for (let i = 0; i < 3; i++) k.box(m.steel, [0.9, 0.012, 0.03], [0, 0.2 + i * 0.03, 0.43], [0.5, 0, 0]);
    // The lit sign, and a grille above it.
    k.soft(m.steel, [0.92, 0.5, 0.04], [0, 1.4, 0.275], 0.02);
    k.plane(m.iceSign, 0.86, 0.43, [0, 1.4, 0.297]);
    k.box(m.dark, [0.86, 0.2, 0.01], [0, 1.83, 0.272]);
    for (let i = 0; i < 6; i++) k.box(m.enamelCream, [0.88, 0.014, 0.035], [0, 1.75 + i * 0.033, 0.28], [0.6, 0, 0]);
    // The scoop, on a hook at the side the sun is on.
    k.rod(m.steel, 0.008, 0.06, [W / 2 + 0.03, 1.3, 0.1], [0, 0, Math.PI / 2]);
    k.rod(m.steel, 0.014, 0.2, [W / 2 + 0.05, 1.2, 0.1]);
    k.add(m.steel, new CylinderGeometry(0.055, 0.07, 0.18, 14, 1, false, 0, Math.PI), [W / 2 + 0.05, 1.02, 0.1]);
  });
}

// Breeze blocks: a ring held in a square by four spokes, laid in a frame.
function breezeWall(k: Kit, m: Mats) {
  const { x, z0, z1, rows } = C.BREEZE_WALL;
  const S = 0.4;
  const h = S / 2 - 0.004;
  const block = new Shape();
  block.moveTo(-h, -h);
  block.lineTo(h, -h);
  block.lineTo(h, h);
  block.lineTo(-h, h);
  block.closePath();
  const eye = new Path();
  eye.absarc(0, 0, 0.075, 0, Math.PI * 2, true);
  block.holes.push(eye);
  // Four openings between the ring and the frame, one to a corner.
  const e = h - 0.03;
  const r = 0.112;
  const g = 0.018;
  const a = Math.asin(g / r);
  for (let q = 0; q < 4; q++) {
    const turn = (px: number, py: number): [number, number] => {
      const c = Math.round(Math.cos((q * Math.PI) / 2));
      const s = Math.round(Math.sin((q * Math.PI) / 2));
      return [px * c - py * s, px * s + py * c];
    };
    const p = new Path();
    p.moveTo(...turn(e, g));
    p.lineTo(...turn(e, e));
    p.lineTo(...turn(g, e));
    for (let i = 0; i <= 8; i++) {
      const t = Math.PI / 2 - a - (i / 8) * (Math.PI / 2 - 2 * a);
      p.lineTo(...turn(Math.cos(t) * r, Math.sin(t) * r));
    }
    p.closePath();
    block.holes.push(p);
  }
  const one = new ExtrudeGeometry(block, { depth: 0.14, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -0.07);
  const cols = Math.round((z1 - z0) / S);
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++)
      k.add(m.block, one.clone(), [x, 0.12 + (j + 0.5) * S, z0 + (i + 0.5) * S], [0, FACE_WEST, 0]);
  one.dispose();
  const top = 0.12 + rows * S;
  const len = z1 - z0;
  const mid = (z0 + z1) / 2;
  k.box(m.wallLow, [0.2, 0.12, len], [x, 0.06, mid]);
  k.soft(m.cream, [0.28, 0.09, len + 0.4], [x, top + 0.045, mid], 0.025);
  for (const z of [z0 - 0.08, z1 + 0.08]) k.soft(m.wallUp, [0.22, top, 0.16], [x, top / 2, z], 0.02);
}

// A lounger: a bent steel tube frame strung with vinyl straps.
function lounger(k: Kit, m: Mats, i: number) {
  const profile: V3[] = [[0, 0.36, -0.95], [0, 0.37, -0.4], [0, 0.36, 0.3], [0, 0.44, 0.45], [0, 0.88, 0.92]];
  const at = (t: number): [number, number, number] => {
    // Along the frame, foot to head: height, z and slope.
    const f = t * (profile.length - 1);
    const j = Math.min(profile.length - 2, Math.floor(f));
    const u = f - j;
    const [p, q] = [profile[j], profile[j + 1]];
    return [p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u, Math.atan2(q[1] - p[1], q[2] - p[2])];
  };
  for (const s of [-1, 1]) k.tube(m.chrome, profile.map(([, y, z]) => [s * 0.31, y, z]), 0.02, 28, 8, 0.2);
  k.rod(m.chrome, 0.02, 0.62, [0, 0.36, -0.95], [0, 0, Math.PI / 2]);
  k.rod(m.chrome, 0.02, 0.62, [0, 0.88, 0.92], [0, 0, Math.PI / 2]);
  for (const z of [-0.7, 0.38])
    k.tube(m.chrome, [[-0.31, 0.35, z], [-0.34, 0.06, z], [-0.28, 0.02, z], [0.28, 0.02, z], [0.34, 0.06, z], [0.31, 0.35, z]], 0.017, 40, 8, 0.15);
  for (const s of [-1, 1]) {
    k.tube(m.chrome, [[s * 0.31, 0.78, 0.82], [s * 0.31, 0.36, 0.8], [s * 0.31, 0.2, 0.55]], 0.013, 12, 6);
    k.tube(m.enamelCream, [[s * 0.34, 0.37, 0.28], [s * 0.36, 0.56, 0.24], [s * 0.36, 0.58, 0], [s * 0.36, 0.56, -0.16], [s * 0.34, 0.37, -0.2]], 0.018, 20, 8);
  }
  for (let n = 0; n < 23; n++) {
    const [y, z, slope] = at(0.02 + (n / 22) * 0.96);
    k.soft(n % 4 === 3 ? m.vinylCream : i % 2 ? m.vinylTeal : m.vinylPink, [0.66, 0.012, 0.066], [0, y + 0.014, z], 0.005, [-slope, 0, 0]);
  }
  if (i === 1) {
    // Somebody's towel and magazine.
    k.soft(m.towelStripeA, [0.5, 0.025, 0.8], [0, 0.4, -0.2], 0.01, [0, 0.1, 0]);
    k.soft(m.enamelPink, [0.22, 0.012, 0.29], [0.06, 0.421, -0.05], 0.004, [0, 0.5, 0]);
  }
}

function payphone(k: Kit, m: Mats) {
  k.at([C.PAYPHONE[0], 0, C.PAYPHONE[1]], FACE_WEST, () => {
    k.soft(m.steel, [0.3, 0.03, 0.3], [0, 0.015, -0.12], 0.01);
    k.soft(m.steel, [0.12, 2, 0.08], [0, 1, -0.15], 0.02);
    // The hood: a back and two rounded wings under a lit cap.
    k.soft(m.teal, [0.7, 1.0, 0.04], [0, 1.6, -0.09], 0.015);
    for (const s of [-1, 1]) k.soft(m.teal, [0.035, 1.0, 0.4], [s * 0.34, 1.6, 0.08], 0.015);
    k.soft(m.teal, [0.74, 0.2, 0.44], [0, 2.13, 0.08], 0.03);
    k.plane(m.phone, 0.4, 0.17, [0, 2.13, 0.303]);
    k.soft(m.enamelCream, [0.6, 0.03, 0.3], [0, 1.1, 0.08], 0.012);
    // The phone: body, faceplate, keypad, slot, and the handset on its hook.
    k.soft(m.dark, [0.42, 0.62, 0.18], [0.02, 1.55, 0.02], 0.03);
    k.soft(m.steel, [0.25, 0.56, 0.02], [0.09, 1.55, 0.115], 0.015);
    for (let i = 0; i < 12; i++) k.soft(m.enamelCream, [0.04, 0.034, 0.02], [0.038 + (i % 3) * 0.052, 1.62 - Math.floor(i / 3) * 0.046, 0.13], 0.008);
    k.box(m.dark, [0.05, 0.007, 0.004], [0.14, 1.76, 0.127]);
    k.plane(m.display, 0.1, 0.03, [0.06, 1.71, 0.1275]);
    k.soft(m.dark, [0.09, 0.07, 0.015], [0.13, 1.34, 0.125], 0.01);
    k.tube(m.dark, [[-0.12, 1.42, 0.16], [-0.12, 1.48, 0.19], [-0.12, 1.56, 0.2], [-0.12, 1.64, 0.19], [-0.12, 1.7, 0.16]], 0.022, 16, 10);
    for (const y of [1.42, 1.7]) k.add(m.dark, new SphereGeometry(0.036, 14, 10).scale(1, 0.75, 1), [-0.12, y, 0.15]);
    const cord: V3[] = [];
    for (let i = 0; i <= 90; i++) {
      const t = i / 90;
      const y = 1.38 - Math.sin(t * Math.PI) * 0.2;
      cord.push([-0.12 + t * 0.14 + Math.cos(i * 1.4) * 0.011, y, 0.13 + Math.sin(i * 1.4) * 0.011]);
    }
    k.tube(m.steel, cord, 0.0045, 360, 5);
  });
}

function maidCart(k: Kit, m: Mats) {
  k.at([C.MAID_CART[0], 0, C.MAID_CART[1]], 0.2, () => {
    for (const x of [-0.5, 0.5]) for (const z of [-0.27, 0.27]) {
      k.rod(m.chrome, 0.016, 0.98, [x, 0.6, z]);
      k.rod(m.dark, 0.05, 0.035, [x, 0.05, z], [Math.PI / 2, 0, 0.2], 16);
    }
    for (const y of [0.17, 0.56, 0.95]) {
      k.soft(m.enamelCream, [1.06, 0.03, 0.6], [0, y, 0], 0.012);
      for (const z of [-0.29, 0.29]) k.rod(m.chrome, 0.009, 1, [0, y + 0.09, z], [0, 0, Math.PI / 2]);
    }
    // Folded towels in stacks, rolled ones above, bottles and rolls on top.
    for (const [x, n] of [[-0.32, 5], [0.02, 4], [0.34, 6]])
      for (let i = 0; i < n; i++) k.soft([m.towelPink, m.towelCream, m.vinylTeal][(i + n) % 3], [0.3, 0.045, 0.42], [x + (i % 2) * 0.01, 0.21 + i * 0.047, 0], 0.02);
    for (let i = 0; i < 7; i++) k.rod(i % 2 ? m.towelCream : m.towelPink, 0.062, 0.46, [-0.4 + i * 0.132, 0.64, 0], [Math.PI / 2, 0, 0], 16);
    for (let i = 0; i < 4; i++) {
      const x = -0.42 + i * 0.11;
      k.rod(m.cans[i], 0.035, 0.17, [x, 1.05, 0.14], undefined, 14);
      k.rod(m.enamelCream, 0.013, 0.05, [x, 1.16, 0.14]);
      k.soft(m.enamelCream, [0.02, 0.022, 0.06], [x, 1.19, 0.155], 0.008);
    }
    for (const [x, y] of [[0.12, 1.02], [0.24, 1.02], [0.18, 1.12]]) k.add(m.towelCream, new TorusGeometry(0.036, 0.022, 8, 18).scale(1, 1, 2.4), [x, y, 0.05]);
    // The laundry bag, off the end.
    k.add(m.vinylPink, new SphereGeometry(0.26, 18, 14).scale(0.75, 1.35, 1), [0.72, 0.6, 0]);
    k.add(m.chrome, new TorusGeometry(0.21, 0.013, 8, 24), [0.7, 0.93, 0], [Math.PI / 2, 0, 0]);
    k.rod(m.chrome, 0.014, 0.54, [-0.58, 1.08, 0], [Math.PI / 2, 0, 0]);
  });
}

export default function Fixtures({ a }: { a: Assets }) {
  const m = a.mats;
  const build = useCallback((k: Kit) => {
    vending(k, m);
    iceMachine(k, m);
    breezeWall(k, m);
    payphone(k, m);
    maidCart(k, m);
    C.LOUNGERS.forEach(([x, z], i) => k.at([x, 0, z], 0.02 * (i - 1.5), () => lounger(k, m, i)));
  }, [m]);
  return (
    <>
      <KitMeshes name="fixtures" build={build} />
      <pointLight position={[C.VENDING[0] - 1.5, 0.9, C.VENDING[1]]} color="#ffc2ea" intensity={1.8} distance={5} decay={2} />
      <pointLight position={[C.ICE[0] - 1.4, 1.2, C.ICE[1]]} color="#9fefff" intensity={1.1} distance={3.5} decay={2} />
    </>
  );
}
