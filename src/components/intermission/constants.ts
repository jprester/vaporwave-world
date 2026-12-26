// Layout of the Intermission: the lift lobby on the hotel's 22nd floor, and
// the curtained rooms behind it. x across, z along, floor at 0.
//
// The lobby runs from its mirror (z = 0) south to the lift (z = 14). The
// mirror is not one: behind the glass is a second lobby, the first one built
// back to front (z = 0 to -14). In each, where one of the west wall's lifts
// should be, there's a red curtain.
//
// Behind a curtain is a zigzag passage between drapes, a "baffle", and the
// room. There is one room, with a baffle at either end. All the baffles are
// the same, and from the middle of one neither of its ends can be seen, so
// that's where the player is moved from one to another (see step()).

import type { DoorSpot, Footprint } from "../levels";

// The level uses a slimmer player: a hotel's worth of furniture.
export const PLAYER_RADIUS = 0.3;

// ── The lobby ────────────────────────────────────────────────────────────
export const HALF_W = 3.2;
export const LENGTH = 14;
export const SOFFIT_Y = 2.7; // the dropped edge of the ceiling
export const TRAY_Y = 3.15; // the lit tray in the middle of it
export const TRAY_HALF_W = 2.05;
export const TRAY_Z: [number, number] = [1.1, 12.9];
export const OPENING_W = 1.5;
export const OPENING_H = 2.3;
export const RECESS = 0.45; // how far a lift's doors stand back
export const THROAT = 1; // and the curtain
export const LIFT_ZS = [5.6, 9, 12.2]; // along both side walls,
export const CURTAIN_Z = 9; // but on the west wall this one's a curtain
export const SLAT_PITCH = 0.062; // from one slat of the walls to the next
export const TABLE = { z: 1.15, w: 2.3, d: 0.55, h: 0.8 };
export const LOUNGE_CHAIRS: { x: number; z: number }[] = [
  { x: -2.35, z: 2.3 },
  { x: -2.35, z: 3.7 },
];
export const LOUNGE_CHAIR = 0.72; // its footprint

// The way back to the mall, in the middle of the south wall; and the same
// lift on the other side of the mirror.
export const DOORS: DoorSpot[] = [
  { to: "mall", x: 0, z: LENGTH, normal: [0, -1] },
  { to: "mall", x: 0, z: -LENGTH, normal: [0, 1] },
];

// ── The baffle ───────────────────────────────────────────────────────────
// In its own terms: in through the first drape at x = 0 and out through the
// second at x = -BAFFLE_D. The first is open at z = -GAP, the second at
// z = +GAP, and two fins stand between them, each reaching FIN_L across.
export const BAFFLE_D = 3.2;
export const BAFFLE_HALF = 3.3;
export const GAP = 2.55;
export const GAP_W = 1.5;
export const FIN_X = 1; // the fins' distance either side of the middle
export const FIN_L = 2;
export const DRAPE = 0.24; // what a drape takes up
export const DRAPE_H = 4;

// ── The room ─────────────────────────────────────────────────────────────
export const ROOM_L = 9;
export const ROOM_HALF_W = 4.6;
const ROOM_EAST = -33.2;
export const ROOM_X = ROOM_EAST - ROOM_L / 2; // its middle; z = 0

export type Baffle = "front" | "behind" | "in" | "on";
export const BAFFLES: Record<Baffle, [number, number]> = {
  // From the lobby, and from the one behind the mirror.
  front: [-HALF_W - THROAT, CURTAIN_Z + GAP],
  behind: [-HALF_W - THROAT, -CURTAIN_Z + GAP],
  // The room's east end, the way you come in, and its west end, the way on.
  in: [ROOM_EAST + BAFFLE_D, 0],
  on: [ROOM_EAST - ROOM_L, 0],
};
// How far it is from a point in the room's west baffle to the same point in
// its east one. The floor's pattern has to repeat over it.
export const LOOP = BAFFLES.in[0] - BAFFLES.on[0];
export const FLOOR_TILE = LOOP / 10;

// ── Going round ──────────────────────────────────────────────────────────
export interface Walk {
  // How many rooms on you are.
  room: number;
  // The side of the mirror you came in from.
  side: "front" | "behind";
}

// Which baffle a point is in, if any.
export function baffleAt(x: number, z: number): Baffle | null {
  for (const [name, [bx, bz]] of Object.entries(BAFFLES)) {
    if (x < bx && x > bx - BAFFLE_D && Math.abs(z - bz) < BAFFLE_HALF) return name as Baffle;
  }
  return null;
}

// Crossing the middle of a baffle. Going on, there's always another room.
// Turn back, and you're out again at once, however far on you were; but from
// anywhere past the first room, on the other side of the mirror.
export function step(walk: Walk, x: number, z: number): { walk: Walk; dx: number; dz: number } | null {
  const at = baffleAt(x, z);
  if (!at) return null;
  const inward = z > BAFFLES[at][1];
  const go = (to: Baffle, next: Walk) => ({
    walk: next,
    dx: BAFFLES[to][0] - BAFFLES[at][0],
    dz: BAFFLES[to][1] - BAFFLES[at][1],
  });
  if ((at === "front" || at === "behind") && inward) return go("in", { room: 0, side: at });
  if (at === "on" && inward) return go("in", { ...walk, room: walk.room + 1 });
  if (at === "in" && !inward) {
    const other = walk.side === "front" ? "behind" : "front";
    const side = walk.room === 0 ? walk.side : other;
    return go(side, { room: 0, side });
  }
  return null;
}

// ── What's in the room ───────────────────────────────────────────────────
// Positions are from the room's middle. Yaw 0 faces +z.
export interface Placed {
  x: number;
  z: number;
  yaw: number;
}
export interface Scene {
  chairs: Placed[];
  lamp: boolean; // its light stays on either way
  ceiling: boolean; // the furniture is on it
  statue: boolean;
  model: boolean; // a model of the room, on the table
}
export const SET_TABLE = { x: -1.5, z: 2.5, r: 0.36, h: 0.56 };
export const LAMP = { x: -2.75, z: 3.3, h: 1.75 };
export const STATUE = { x: 1.1, z: -2.9, yaw: Math.PI, h: 1.35, plinth: 1.3 };
export const SIGN = { x: -3.85, z: -0.95 };
export const CLUB_CHAIR = 0.86;
const LEFT: Placed = { x: -2.6, z: 1.75, yaw: -Math.PI / 2 };
const RIGHT: Placed = { x: -0.4, z: 3.1, yaw: 0 };
const BASE: Scene = { chairs: [LEFT, RIGHT], lamp: true, ceiling: false, statue: false, model: false };
const toStatue = (c: Placed): Placed => ({ ...c, yaw: Math.atan2(STATUE.x - c.x, STATUE.z - c.z) });
const SCENES: Scene[] = [
  BASE, // two armchairs, looking at the curtains
  { ...BASE, chairs: [LEFT, { ...RIGHT, yaw: Math.PI / 2 }] }, // one has turned to the door
  { ...BASE, lamp: false },
  { ...BASE, chairs: [LEFT, RIGHT, { x: 1.6, z: 3.55, yaw: 0 }] },
  { ...BASE, ceiling: true },
  { ...BASE, statue: true, chairs: [toStatue(LEFT), toStatue(RIGHT)] },
  { ...BASE, model: true },
];
// After the last they come round again, all but the first.
export function sceneOf(room: number): Scene {
  return SCENES[room < SCENES.length ? room : 1 + ((room - 1) % (SCENES.length - 1))];
}
export function minutesLeft(room: number) {
  return 15 - room;
}

// ── Colliders ────────────────────────────────────────────────────────────
export const BOUNDS = {
  minX: BAFFLES.on[0] - BAFFLE_D - 1,
  maxX: HALF_W,
  minZ: -LENGTH,
  maxZ: LENGTH,
};

// A box from its edges.
const box = (x0: number, x1: number, z0: number, z1: number): Footprint => ({
  cx: (x0 + x1) / 2,
  cz: (z0 + z1) / 2,
  w: x1 - x0,
  d: z1 - z0,
});

function lobby(side: 1 | -1): Footprint[] {
  const west = (z0: number, z1: number) =>
    box(-HALF_W - THROAT, -HALF_W, Math.min(z0 * side, z1 * side), Math.max(z0 * side, z1 * side));
  return [
    west(0, CURTAIN_Z - OPENING_W / 2),
    west(CURTAIN_Z + OPENING_W / 2, LENGTH),
    { cx: 0, cz: TABLE.z * side, w: TABLE.w, d: TABLE.d },
    ...LOUNGE_CHAIRS.map((c) => ({ cx: c.x, cz: c.z * side, w: LOUNGE_CHAIR, d: LOUNGE_CHAIR })),
  ];
}

// `half`: how far the drapes run to either side.
function baffle(name: Baffle, half: number): Footprint[] {
  const [x, z] = BAFFLES[name];
  const t = DRAPE / 2;
  const drape = (at: number, gap: number) => [
    box(at - t, at + t, z - half, z + gap - GAP_W / 2),
    box(at - t, at + t, z + gap + GAP_W / 2, z + half),
  ];
  const end = BAFFLE_HALF;
  return [
    ...drape(x, -GAP),
    ...drape(x - BAFFLE_D, GAP),
    box(x - FIN_L, x, z - FIN_X - t, z - FIN_X + t),
    box(x - BAFFLE_D, x - BAFFLE_D + FIN_L, z + FIN_X - t, z + FIN_X + t),
    box(x - BAFFLE_D, x, z - end - 0.3, z - end),
    box(x - BAFFLE_D, x, z + end, z + end + 0.3),
  ];
}

// The furniture's colliders move with it: placeRoom() rewrites these. A
// place not in use waits out of reach.
const AWAY = -1000;
const furniture: Footprint[] = Array.from({ length: 6 }, () => ({ cx: AWAY, cz: AWAY, w: 0.1, d: 0.1 }));
export function placeRoom(room: number) {
  const s = sceneOf(room);
  const at: [number, number, number][] = [];
  if (!s.ceiling) {
    for (const c of s.chairs) at.push([c.x, c.z, CLUB_CHAIR]);
    at.push([SET_TABLE.x, SET_TABLE.z, SET_TABLE.r * 1.7]);
    if (s.lamp) at.push([LAMP.x, LAMP.z, 0.3]);
  }
  if (s.statue) at.push([STATUE.x, STATUE.z, STATUE.plinth]);
  furniture.forEach((f, i) => {
    const [x, z, size] = at[i] ?? [AWAY, AWAY, 0.1];
    Object.assign(f, { cx: at[i] ? ROOM_X + x : AWAY, cz: z, w: size, d: size });
  });
}
placeRoom(0);

export const COLLIDERS: Footprint[] = [
  box(-HALF_W, HALF_W, -0.2, 0.2), // the mirror
  ...lobby(1),
  ...lobby(-1),
  ...baffle("front", BAFFLE_HALF),
  ...baffle("behind", BAFFLE_HALF),
  ...baffle("in", ROOM_HALF_W),
  ...baffle("on", ROOM_HALF_W),
  // The room's long walls.
  ...[-1, 1].map((s) => ({ cx: ROOM_X, cz: s * (ROOM_HALF_W + 0.1), w: ROOM_L, d: 0.44 })),
  { cx: ROOM_X + SIGN.x, cz: SIGN.z, w: 0.36, d: 0.36 },
  ...furniture,
];
