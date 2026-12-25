import { useCallback } from "react";
import {
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Path,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { Kit, KitMeshes, type V3 } from "./kit";
import type { Assets } from "./MotelWorld";
import * as C from "./constants";

// The motel's building: walls with real openings in them, the windows and
// doors set back in those openings, the balcony, the stair and the gate.

type Mats = Assets["mats"];
interface Opening { x: number; y: number; w: number; h: number }

const F = C.MOTEL_FRONT_Z;
const WALL = 0.2;
const TRIM = 0.09;
// Where doors and window frames sit: in the depth of the wall.
const INSET = F - 0.1;

// A wall seen from +z, with its front face at z = 0. Doors reach the floor,
// so they are notches in its outline; windows are holes.
function wall(x0: number, x1: number, y0: number, y1: number, doors: Opening[], windows: Opening[]) {
  const s = new Shape();
  s.moveTo(x0, y0);
  for (const d of [...doors].sort((a, b) => a.x - b.x)) {
    s.lineTo(d.x - d.w / 2, y0);
    s.lineTo(d.x - d.w / 2, y0 + d.h);
    s.lineTo(d.x + d.w / 2, y0 + d.h);
    s.lineTo(d.x + d.w / 2, y0);
  }
  s.lineTo(x1, y0);
  s.lineTo(x1, y1);
  s.lineTo(x0, y1);
  s.closePath();
  for (const w of windows) {
    const p = new Path();
    p.moveTo(w.x - w.w / 2, w.y);
    p.lineTo(w.x - w.w / 2, w.y + w.h);
    p.lineTo(w.x + w.w / 2, w.y + w.h);
    p.lineTo(w.x + w.w / 2, w.y);
    p.closePath();
    s.holes.push(p);
  }
  return new ExtrudeGeometry(s, { depth: WALL, bevelEnabled: false }).translate(0, 0, -WALL);
}

const windowIn = (bay: number, y: number): Opening => ({ x: bay + C.WINDOW_DX, y: y + C.WINDOW_SILL, w: C.WINDOW_W, h: C.WINDOW_H });
const doorIn = (bay: number): Opening => ({ x: bay + C.DOOR_DX, y: 0, w: C.DOOR_W, h: C.DOOR_H });
const OFFICE_WINDOW: Opening = { x: C.OFFICE_WINDOW_X, y: 0.9, w: C.OFFICE_WINDOW_W, h: 1.8 };
const OFFICE_DOOR: Opening = { x: C.OFFICE_DOOR_X, y: 0, w: 1, h: 2.2 };

// Hanging cloth, in folds. Its top edge is at y = 0.
function folds(w: number, h: number, count: number, depth = 0.035) {
  const g = new PlaneGeometry(w, h, count * 8, 1).translate(0, -h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getX(i) / w + 0.5) * count * Math.PI * 2;
    p.setZ(i, depth * (Math.sin(t) + 0.3 * Math.sin(t * 2.3 + 1)));
  }
  g.computeVertexNormals();
  return g;
}

function windowUnit(k: Kit, m: Mats, o: Opening, panes: number) {
  const { x, y, w, h } = o;
  const cy = y + h / 2;
  // An aluminium frame in the reveal, a plaster trim round it, a sloped sill.
  for (const s of [-1, 1]) {
    k.box(m.frame, [0.06, h, 0.08], [x + s * (w / 2 - 0.03), cy, INSET]);
    k.box(m.frame, [w, 0.06, 0.08], [x, cy + s * (h / 2 - 0.03), INSET]);
    k.soft(m.cream, [TRIM, h + TRIM * 2, 0.06], [x + s * (w / 2 + TRIM / 2), cy, F + 0.015], 0.015);
  }
  k.soft(m.cream, [w + TRIM * 2, TRIM, 0.07], [x, y + h + TRIM / 2, F + 0.02], 0.015);
  k.soft(m.cream, [w + 0.3, 0.07, 0.24], [x, y - 0.035, F + 0.02], 0.02, [0.12, 0, 0]);
  for (let i = 1; i < panes; i++) k.box(m.frame, [0.05, h, 0.07], [x - w / 2 + (i / panes) * w, cy, INSET + 0.01]);
  k.plane(m.mirrorGlass, w, h, [x, cy, INSET + 0.02]);
}

function roomWindow(k: Kit, m: Mats, bay: number, y: number, kind: "warm" | "tv" | "dark") {
  const o = windowIn(bay, y);
  windowUnit(k, m, o, 2);
  const top = o.y + o.h + 0.06;
  const drop = o.h + 0.14;
  // Drawn across in the empty rooms, open where someone left a light on.
  if (kind === "dark") {
    const gap = 0.06 + 0.1 * Math.abs(Math.sin(bay * 3.7 + y));
    const half = (o.w + 0.2 - gap) / 2;
    for (const s of [-1, 1]) k.add(m.drape, folds(half, drop, 9), [o.x + s * (gap / 2 + half / 2), top, F - 0.3]);
    k.box(m.dark, [o.w + 0.3, drop, 0.02], [o.x, top - drop / 2, F - 0.42]);
    return;
  }
  for (const s of [-1, 1]) k.add(m.drape, folds(0.48, drop, 5), [o.x + s * (o.w / 2 - 0.17), top, F - 0.3]);
  k.plane(kind === "warm" ? m.roomWarm : m.roomTv, 3.2, 2, [o.x, o.y + o.h / 2, F - 0.75]);
}

function roomDoor(k: Kit, m: Mats, bay: number, y: number, hanger: boolean) {
  k.at([bay + C.DOOR_DX, y, INSET], 0, () => {
    const W = C.DOOR_W;
    const H = C.DOOR_H;
    k.box(m.doorTeal, [W, H, 0.05], [0, H / 2, 0]);
    // Two raised panels, each a moulding round a field.
    for (const [cy, h] of [[1.5, 0.78], [0.62, 0.62]]) {
      k.soft(m.teal, [W - 0.26, h, 0.03], [0, cy, 0.03], 0.012);
      k.soft(m.doorTeal, [W - 0.36, h - 0.1, 0.03], [0, cy, 0.04], 0.012);
    }
    k.soft(m.brass, [W - 0.12, 0.2, 0.012], [0, 0.14, 0.03], 0.005);
    // Handle, lock and spyhole.
    k.soft(m.brass, [0.055, 0.2, 0.015], [W / 2 - 0.1, 1.0, 0.032], 0.006);
    k.rod(m.brass, 0.013, 0.06, [W / 2 - 0.1, 1.03, 0.06], [Math.PI / 2, 0, 0]);
    k.soft(m.brass, [0.13, 0.024, 0.02], [W / 2 - 0.15, 1.03, 0.085], 0.009);
    k.rod(m.brass, 0.014, 0.02, [0, 1.98, 0.03], [Math.PI / 2, 0, 0]);
    for (const hy of [0.3, 1.75]) k.rod(m.brass, 0.014, 0.12, [-W / 2 + 0.012, hy, 0.035]);
    if (hanger) k.plane(m.disturb, 0.24, 0.12, [W / 2 - 0.13, 0.9, 0.1]);
    // Architrave and threshold.
    for (const s of [-1, 1]) k.soft(m.cream, [TRIM, H + TRIM, 0.07], [s * (W / 2 + TRIM / 2), (H + TRIM) / 2, 0.12], 0.015);
    k.soft(m.cream, [W + TRIM * 2, TRIM, 0.08], [0, H + TRIM / 2, 0.125], 0.015);
    k.soft(m.cream, [W + 0.24, 0.06, 0.42], [0, 0.03, 0.2], 0.015);
  });
}

// A brass bracket and a glass globe, and the pool of light it throws.
function porchLight(k: Kit, m: Mats, bay: number, y: number) {
  k.at([bay + C.DOOR_DX - C.DOOR_W / 2 - 0.32, y + 1.95, F], 0, () => {
    k.plane(m.wallGlow, 1.5, 1.7, [0, -0.05, 0.012]);
    k.rod(m.brass, 0.06, 0.03, [0, 0.02, 0.015], [Math.PI / 2, 0, 0], 16);
    k.tube(m.brass, [[0, 0.02, 0.02], [0, 0.05, 0.09], [0, 0.12, 0.13], [0, 0.17, 0.15]], 0.011, 10, 6);
    k.add(m.brass, new ConeGeometry(0.1, 0.07, 18, 1, true), [0, 0.17, 0.15]);
    k.add(m.porch, new SphereGeometry(0.065, 14, 10), [0, 0.09, 0.15]);
  });
}

function airConditioner(k: Kit, m: Mats, bay: number, y: number) {
  k.at([bay + C.WINDOW_DX, y + 0.66, F], 0, () => {
    k.soft(m.enamelCream, [0.94, 0.4, 0.36], [0, 0, 0.2], 0.035);
    k.box(m.dark, [0.6, 0.29, 0.01], [-0.12, 0, 0.38]);
    for (let i = 0; i < 8; i++) k.box(m.steel, [0.6, 0.012, 0.025], [-0.12, -0.126 + i * 0.036, 0.39], [0.5, 0, 0]);
    k.box(m.frame, [0.17, 0.29, 0.012], [0.33, 0, 0.38]);
    for (const dy of [0.07, -0.05]) k.rod(m.steel, 0.026, 0.02, [0.33, dy, 0.392], [Math.PI / 2, 0, 0], 14);
    for (const s of [-1, 1]) k.box(m.frame, [0.03, 0.03, 0.36], [s * 0.36, -0.215, 0.18]);
  });
}

function buildFacade(k: Kit, m: Mats) {
  const S = C.STOREY_Y;
  const ground = C.BAY_XS.slice(1);
  const at: V3 = [0, 0, F];
  k.add(m.wallLow, wall(-C.HALF_W, C.HALF_W, 0, S, [OFFICE_DOOR, ...ground.map(doorIn)], [OFFICE_WINDOW, ...ground.map((b) => windowIn(b, 0))]), at);
  k.add(m.wallUp, wall(-C.HALF_W, C.HALF_W, S, C.PARAPET_Y, C.BAY_XS.map(doorIn), C.BAY_XS.map((b) => windowIn(b, S))), at);

  // Cornice: a string course at roof level, and a stepped cap.
  const long = C.HALF_W * 2;
  k.soft(m.cream, [long + 0.1, 0.12, 0.16], [0, C.ROOF_Y + 0.05, F + 0.02], 0.03);
  k.box(m.cream, [long + 0.1, 0.06, 0.09], [0, C.ROOF_Y - 0.05, F + 0.02]);
  k.soft(m.cream, [long + 0.2, 0.1, 0.5], [0, C.PARAPET_Y + 0.05, F - 0.08], 0.025);
  k.box(m.cream, [long + 0.1, 0.14, 0.1], [0, 7.72, F + 0.02]);

  // Tiled dado with a rail, from opening to opening.
  const dado = (x0: number, x1: number, y: number) => {
    const w = x1 - x0;
    const g = new PlaneGeometry(w, 0.8);
    const { uv } = g.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w + x0) / 0.8, uv.getY(i));
    k.add(m.dado, g, [(x0 + x1) / 2, y + 0.4, F + 0.03]);
    k.soft(m.cream, [w, 0.05, 0.07], [(x0 + x1) / 2, y + 0.815, F + 0.025], 0.015);
    k.box(m.frame, [w, 0.09, 0.05], [(x0 + x1) / 2, y + 0.045, F + 0.025]);
  };
  const edge = C.DOOR_W / 2 + TRIM;
  for (const y of [0, S]) {
    C.BAY_XS.forEach((bay, i) => {
      if (y === 0 && i === 0) {
        dado(-C.HALF_W, C.OFFICE_DOOR_X - 0.59, 0);
        dado(C.OFFICE_DOOR_X + 0.59, bay + 3.5, 0);
        return;
      }
      dado(i === 0 ? -C.HALF_W : bay - 3.5, bay + C.DOOR_DX - edge, y);
      dado(bay + C.DOOR_DX + edge, i === 5 ? C.HALF_W : bay + 3.5, y);
    });
    // Fins between the bays; the downpipe has the one by the office.
    for (const x of [-7, 0, 7, 14]) {
      const h = y ? C.ROOF_Y - S - 0.08 : S - 0.3;
      k.soft(m.cream, [0.22, h, 0.1], [x, y + h / 2, F + 0.05], 0.02);
      if (y) k.soft(m.teal, [0.08, h - 0.5, 0.03], [x, y + h / 2, F + 0.105], 0.01);
    }
  }

  ground.forEach((bay, i) => {
    const n = C.GROUND_ROOM_NUMBERS[i];
    roomWindow(k, m, bay, 0, n === C.LIT_ROOM ? "warm" : "dark");
    roomDoor(k, m, bay, 0, false);
    porchLight(k, m, bay, 0);
    if (n === 1 || n === 4) airConditioner(k, m, bay, 0);
  });
  C.BAY_XS.forEach((bay, i) => {
    const n = C.UPPER_ROOM_NUMBERS[i];
    roomWindow(k, m, bay, S, n === C.TV_ROOM ? "tv" : "dark");
    roomDoor(k, m, bay, S, n === 8);
    porchLight(k, m, bay, S);
    if (n === 6 || n === 10) airConditioner(k, m, bay, S);
  });

  // The office's window and glass door.
  windowUnit(k, m, OFFICE_WINDOW, 3);
  const dx = C.OFFICE_DOOR_X;
  for (const s of [-1, 1]) {
    k.box(m.frame, [0.08, 2.2, 0.07], [dx + s * 0.46, 1.1, INSET]);
    k.soft(m.cream, [TRIM, 2.2 + TRIM, 0.07], [dx + s * (0.5 + TRIM / 2), 1.1 + TRIM / 2, F + 0.02], 0.015);
  }
  for (const [y, h] of [[2.15, 0.1], [0.09, 0.18]]) k.box(m.frame, [0.92, h, 0.07], [dx, y, INSET]);
  k.soft(m.cream, [1 + TRIM * 2, TRIM, 0.08], [dx, 2.2 + TRIM / 2, F + 0.02], 0.015);
  k.plane(m.mirrorGlass, 0.86, 1.94, [dx, 1.14, INSET]);
  k.rod(m.steel, 0.018, 0.75, [dx + 0.36, 1.1, INSET + 0.09]);
  for (const y of [0.8, 1.4]) k.rod(m.steel, 0.012, 0.09, [dx + 0.36, y, INSET + 0.045], [Math.PI / 2, 0, 0]);

  // The downpipe, on brackets, with a hopper under the cornice.
  k.at([-14.02, 0, F + 0.11], 0, () => {
    k.rod(m.teal, 0.06, 6.7, [0, 3.35, 0], undefined, 14);
    k.soft(m.teal, [0.26, 0.24, 0.2], [0, 6.75, 0], 0.03);
    k.tube(m.teal, [[0, 0.3, 0], [0, 0.14, 0.02], [0, 0.07, 0.14], [0, 0.06, 0.24]], 0.06, 10, 12);
    for (const y of [1.2, 2.9, 5, 6.3]) k.soft(m.teal, [0.2, 0.05, 0.14], [0, y, -0.02], 0.012);
  });
}

// A towel over the rail: up the front, over, and down the back, hanging in
// slack folds. Its width runs along x.
function towel(front: number, back: number) {
  const g = new PlaneGeometry(0.62, 1, 14, 24);
  const p = g.attributes.position;
  const R = 0.045;
  const bend = Math.PI * R;
  const total = front + bend + back;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const s = (0.5 - p.getY(i)) * total;
    let y: number, z: number;
    if (s < front) [y, z] = [s - front, R];
    else if (s < front + bend) [y, z] = [Math.sin((s - front) / R) * R, Math.cos((s - front) / R) * R];
    else [y, z] = [-(s - front - bend), -R];
    const slack = Math.min(1, Math.max(0, -y) * 2.2);
    z += slack * (0.018 * Math.sin(x * 21 + s) + 0.012 * Math.sin(x * 37)) + Math.sign(z) * slack * 0.012;
    p.setXYZ(i, x * (1 - slack * 0.05), y, z);
  }
  g.computeVertexNormals();
  return g;
}

function buildBalcony(k: Kit, m: Mats) {
  const S = C.STOREY_Y;
  const long = C.HALF_W * 2;
  k.box(m.cream, [long, 0.18, C.BALCONY_DEPTH], [0, S - 0.09, F + C.BALCONY_DEPTH / 2]);
  k.soft(m.teal, [long, 0.36, 0.14], [0, S - 0.17, C.BALCONY_Z + 0.04], 0.03);
  k.soft(m.cream, [long, 0.05, 0.22], [0, S + 0.005, C.BALCONY_Z + 0.03], 0.02);
  // Joists under the slab, and the lamps between them.
  for (let x = -21; x <= 21; x += 2) k.box(m.cream, [0.14, 0.13, C.BALCONY_DEPTH - 0.06], [x, S - 0.24, F + C.BALCONY_DEPTH / 2 - 0.02]);
  for (const x of [-16, -8, 0, 8, 16]) {
    k.soft(m.steel, [1.4, 0.06, 0.18], [x, S - 0.21, C.BALCONY_Z - 0.9], 0.02);
    k.soft(m.bulb, [1.3, 0.04, 0.1], [x, S - 0.25, C.BALCONY_Z - 0.9], 0.018);
  }

  // The railing: a rounded handrail, a bottom rail, balusters and posts.
  const rail = (x0: number, x1: number) => {
    const w = x1 - x0;
    const cx = (x0 + x1) / 2;
    const z = C.BALCONY_Z + 0.02;
    k.soft(m.teal, [w, 0.06, 0.11], [cx, C.BALCONY_RAIL_Y + 0.03, z], 0.025);
    k.box(m.teal, [w, 0.035, 0.035], [cx, S + 0.13, z]);
    k.box(m.teal, [w, 0.025, 0.025], [cx, S + 0.8, z]);
    const posts = Math.max(1, Math.round(w / 2.6));
    for (let i = 0; i <= posts; i++) {
      const x = x0 + 0.03 + (i / posts) * (w - 0.06);
      k.box(m.teal, [0.06, 0.95, 0.06], [x, S + 0.475, z]);
      k.box(m.teal, [0.13, 0.02, 0.13], [x, S + 0.04, z]);
    }
    const n = Math.round(w / 0.16);
    for (let i = 1; i < n; i++) k.box(m.teal, [0.018, 0.68, 0.018], [x0 + (i / n) * w, S + 0.465, z]);
  };
  rail(-C.HALF_W, C.STAIR_X0);
  k.at([-C.HALF_W + 0.04, 0, F + C.BALCONY_DEPTH / 2], 0, () => {
    for (const y of [0.13, 0.8, 0.98]) k.box(m.teal, [0.04, 0.04, C.BALCONY_DEPTH], [0, S + y, 0]);
    for (let z = -1.1; z < 1.2; z += 0.16) k.box(m.teal, [0.018, 0.85, 0.018], [0, S + 0.55, z]);
  });

  C.TOWELS.forEach(([x, front, back], i) =>
    k.add([m.towelStripeA, m.towelStripeB][i % 2], towel(front, back), [x, C.BALCONY_RAIL_Y + 0.045, C.BALCONY_Z + 0.02]));

  // Posts: a base, a chamfered shaft and a flared head.
  for (const x of C.BALCONY_POSTS) {
    k.at([x, 0, C.BALCONY_POST_Z], 0, () => {
      const top = C.BALCONY_SOFFIT_Y;
      k.soft(m.frame, [0.32, 0.12, 0.32], [0, 0.06, 0], 0.02);
      k.soft(m.cream, [0.27, 0.12, 0.27], [0, 0.17, 0], 0.03);
      k.soft(m.cream, [0.2, top, 0.2], [0, top / 2, 0], 0.035);
      k.add(m.cream, new CylinderGeometry(0.27, 0.14, 0.26, 4).rotateY(Math.PI / 4), [0, top - 0.13, 0]);
      k.soft(m.teal, [0.25, 0.05, 0.25], [0, top - 0.3, 0], 0.015);
    });
  }
}

function buildStair(k: Kit, m: Mats) {
  const n = C.STAIR_STEPS;
  const run = C.STAIR_Z1 - C.STAIR_Z0;
  const tread = run / n;
  const w = C.STAIR_X1 - C.STAIR_X0;
  const cx = (C.STAIR_X0 + C.STAIR_X1) / 2;
  for (let i = 0; i < n; i++) {
    const top = C.STOREY_Y * (1 - i / n);
    const z = C.STAIR_Z0 + (i + 0.5) * tread;
    k.box(m.wallUp, [w, top - 0.06, tread + 0.001], [cx, (top - 0.06) / 2, z]);
    // A tread that oversails its riser, with a grip strip along the edge.
    k.soft(m.cream, [w + 0.08, 0.06, tread + 0.05], [cx, top - 0.03, z + 0.025], 0.02);
    k.box(m.teal, [w - 0.2, 0.008, 0.05], [cx, top + 0.003, z + tread / 2 - 0.03]);
  }
  const slope = Math.atan2(C.STOREY_Y, run);
  const length = Math.hypot(C.STOREY_Y, run);
  const mid = (C.STAIR_Z0 + C.STAIR_Z1) / 2;
  for (const x of [C.STAIR_X0 - 0.02, C.STAIR_X1 + 0.02]) {
    k.soft(m.teal, [0.1, 0.06, length + 0.1], [x, C.STOREY_Y / 2 + 0.98, mid], 0.025, [slope, 0, 0]);
    k.box(m.teal, [0.035, 0.035, length], [x, C.STOREY_Y / 2 + 0.18, mid], [slope, 0, 0]);
    for (let i = 0; i <= n * 3; i++) {
      const t = i / (n * 3);
      const y = C.STOREY_Y * (1 - t);
      const post = i % 9 === 0;
      const s = post ? 0.06 : 0.018;
      k.box(m.teal, [s, post ? 1 : 0.8, s], [x, y + (post ? 0.46 : 0.58), C.STAIR_Z0 + t * run]);
    }
  }
}

// The gate: one slab of wall with an arch cut in it for the door, so that
// nothing overlaps, and pilasters, arch and cornice laid on both faces.
function buildGate(k: Kit, m: Mats) {
  const H = C.GATE_HEIGHT;
  const half = C.GATE_WIDTH / 2;
  const r = 0.935;
  const spring = 4.03 - 0.955;
  k.at([C.HALF_W - 0.15, 0, C.MOTEL_DOOR_Z], -Math.PI / 2, () => {
    const s = new Shape();
    s.moveTo(-half, 0);
    s.lineTo(-r, 0);
    s.lineTo(-r, spring);
    s.absarc(0, spring, r, Math.PI, 0, true);
    s.lineTo(r, 0);
    s.lineTo(half, 0);
    s.lineTo(half, H);
    s.lineTo(-half, H);
    s.closePath();
    k.add(m.wallLow, new ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false, curveSegments: 32 }).translate(0, 0, -0.3));
    for (const f of [1, -1]) {
      const z = f * 0.3;
      for (const side of [-1, 1]) {
        const x = side * (half - 0.24);
        k.soft(m.wallUp, [0.42, H - 0.5, 0.12], [x, (H - 0.5) / 2, z + f * 0.03], 0.02);
        k.soft(m.frame, [0.5, 0.16, 0.2], [x, 0.08, z + f * 0.03], 0.02);
        k.soft(m.cream, [0.5, 0.16, 0.18], [x, 0.24, z + f * 0.03], 0.03);
        k.soft(m.cream, [0.5, 0.12, 0.2], [x, H - 0.55, z + f * 0.03], 0.03);
        // The straight part of the arch's moulding.
        k.soft(m.cream, [0.13, spring, 0.1], [side * (r + 0.085), spring / 2, z + f * 0.02], 0.025);
      }
      k.add(m.cream, new TorusGeometry(r + 0.085, 0.06, 10, 48, Math.PI), [0, spring, z + f * 0.01]);
      k.soft(m.cream, [0.2, 0.3, 0.16], [0, spring + r + 0.1, z + f * 0.03], 0.03);
      k.soft(m.cream, [C.GATE_WIDTH + 0.12, 0.1, 0.1], [0, H - 0.42, z + f * 0.03], 0.025);
      k.soft(m.frame, [2.36, 0.62, 0.06], [0, 4.62, z + f * 0.04], 0.015);
      k.plane(m.gateBoard, 2.28, 0.57, [0, 4.62, z + f * 0.075], [0, f === 1 ? 0 : Math.PI, 0]);
    }
    k.soft(m.cream, [C.GATE_WIDTH + 0.2, 0.1, 0.84], [0, H + 0.05, 0], 0.03);
    k.soft(m.cream, [C.GATE_WIDTH + 0.36, 0.08, 1], [0, H + 0.14, 0], 0.03);
    // Neon round the arch, clear of the board and the plaque, and one line
    // under the cornice.
    const n = r + 0.24;
    const arch: V3[] = [[-n, 0.12, 0.38]];
    for (let i = 0; i <= 24; i++) {
      const t = Math.PI * (1 - i / 24);
      arch.push([Math.cos(t) * n, spring + Math.sin(t) * (n - 0.06), 0.38]);
    }
    arch.push([n, 0.12, 0.38]);
    k.tube(m.neonFlat, arch, 0.022, 160, 8, 0);
    k.rod(m.neonFlat, 0.022, C.GATE_WIDTH - 0.1, [0, H - 0.2, 0.36], [0, 0, Math.PI / 2]);
    // The plaque, on the south pilaster.
    k.soft(m.brass, [0.4, 0.21, 0.02], [half - 0.24, 1.6, 0.395], 0.008);
    k.plane(m.golden, 0.36, 0.18, [half - 0.24, 1.6, 0.408]);
  });
}

export default function Architecture({ a }: { a: Assets }) {
  const m = a.mats;
  const facade = useCallback((k: Kit) => buildFacade(k, m), [m]);
  const balcony = useCallback((k: Kit) => { buildBalcony(k, m); buildStair(k, m); }, [m]);
  const gate = useCallback((k: Kit) => buildGate(k, m), [m]);
  return (
    <>
      <KitMeshes name="facade" build={facade} />
      <KitMeshes name="balcony" build={balcony} />
      <KitMeshes name="gate-wall" build={gate} />
      {[...C.GROUND_ROOM_NUMBERS, ...C.UPPER_ROOM_NUMBERS].map((n) => {
        const up = n >= 6;
        const bay = up ? C.BAY_XS[n - 6] : C.BAY_XS[n];
        return (
          <mesh key={n} position={[bay + C.DOOR_DX, C.NUMBER_Y + 0.02 + (up ? C.STOREY_Y : 0), F + 0.02]} material={m.numbers[n - 1]}>
            <planeGeometry args={[0.25, 0.25]} />
          </mesh>
        );
      })}
      <pointLight position={[0, 2.1, C.BALCONY_Z + 0.4]} color="#ffb27a" intensity={6} distance={13} decay={1.6} />
    </>
  );
}
