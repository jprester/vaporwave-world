// Layout of the Sunset Motel: a two-storey courtyard motel built round a
// swimming pool, frozen at the moment the sun goes down. The building runs
// along the north side (z = -14), the gate back to the cave is in the east
// wall, and the courtyard is open to a permanent sunset in the west.
//
// One storey of rooms sits at ground level, the other along an open balcony
// reached by an outside stair at the east end. The player can walk the
// courtyard, climb the stair and walk the balcony; the rooms are all shut.

import type { DoorSpot, FloorPatch, Footprint } from "../levels";

export const HALF_W = 22;
export const HALF_L = 17;

// The motel is close-set (a balcony, a stair, furniture), so the player is
// slimmer here than elsewhere and every collider fits what it stands for.
export const PLAYER_RADIUS = 0.45;

// The building: facade at z = -14, six bays of 7 m, 6 m deep.
export const MOTEL_FRONT_Z = -14;
export const MOTEL_BACK_Z = -20;
export const MOTEL_DEPTH = 6;
export const STOREY_Y = 3.5;
export const ROOF_Y = 7;
export const PARAPET_Y = 7.9;

// The open balcony runs along the front of the first floor.
export const BALCONY_DEPTH = 2.4;
export const BALCONY_Z = MOTEL_FRONT_Z + BALCONY_DEPTH; // -11.6
export const BALCONY_RAIL_Y = STOREY_Y + 0.95;
// The balcony slab's underside.
export const BALCONY_SOFFIT_Y = STOREY_Y - 0.3;

export const BAY = 7;
export const BAY_XS = [-17.5, -10.5, -3.5, 3.5, 10.5, 17.5];

// Openings within a bay: a window toward the north, the door toward the
// south. The office occupies the ground floor of the westmost bay.
export const WINDOW_W = 2;
export const WINDOW_H = 1.25;
export const WINDOW_SILL = 1;
export const WINDOW_DX = -1.5;
export const DOOR_W = 0.95;
export const DOOR_H = 2.05;
export const DOOR_DX = 1.15;
export const NUMBER_Y = 2.32;

export const OFFICE_BAY = 0;
export const OFFICE_X0 = -21;
export const OFFICE_X1 = -14;
export const OFFICE_DOOR_X = -14.9;
export const OFFICE_WINDOW_X = -18.2;
export const OFFICE_WINDOW_W = 4.6;
export const OFFICE_BACK_Z = -16.9;

// Ground rooms 1–5 fill bays 1–5; rooms 6–11 sit above the whole facade.
export const GROUND_ROOM_NUMBERS = [1, 2, 3, 4, 5];
export const UPPER_ROOM_NUMBERS = [6, 7, 8, 9, 10, 11];
// One room is still lit, and one upstairs has a television on.
export const LIT_ROOM = 2; // ground bay index 2
export const TV_ROOM = 9; // upper bay 3 (room numbers, not bay indexes)

// The pool, centred a little west of the courtyard.
export const POOL_X = -3;
export const POOL_Z = 2.5;
export const POOL_W = 14;
export const POOL_D = 8;
export const POOL_DEPTH = 1.6;
export const WATER_Y = -0.32;

// The stair up to the balcony, at the east end: it climbs from the courtyard
// to the balcony as z decreases.
export const STAIR_X0 = 18.9;
export const STAIR_X1 = 21.6;
export const STAIR_Z0 = BALCONY_Z; // top, at the balcony
export const STAIR_Z1 = -5.2; // bottom, in the courtyard
export const STAIR_STEPS = 12;

// The gate back to the cave, in the east wall.
export const MOTEL_DOOR_X = HALF_W - 0.35; // 21.65
export const MOTEL_DOOR_Z = 6;
export const GATE_OPEN_HALF = 1; // through the wall
export const GATE_WIDTH = 3.7;
export const GATE_HEIGHT = 5.4;

// The neon sign on its pole, west of the pool.
export const SIGN_X = -17;
export const SIGN_Z = -9.8;
export const SIGN_POLE_H = 10.2;
// The pole stands a little behind the board.
export const SIGN_POLE_DZ = -0.4;

export const VENDING: [number, number] = [21.0, -0.8];
export const ICE: [number, number] = [20.98, 2.2];
// The payphone hangs on its own post in front of the low east wall.
export const PAYPHONE: [number, number] = [21.42, 11];
export const MAID_CART: [number, number] = [13.6, -12.35];
export const POOL_SIGN: [number, number] = [7.2, 8.8];
export const ASHTRAY: [number, number] = [8.6, -8.2];

export const PALMS: [number, number, number][] = [
  [-18.5, 14.5, 6.6],
  [16.5, 15.4, 5.9],
  // Clear of the way to the stair.
  [15.6, -3.4, 5.3],
];

// Loungers face the pool from the south side.
export const LOUNGERS: [number, number][] = [
  [-8.4, 9.3],
  [-4.2, 9.3],
  [0.6, 9.3],
  [4.8, 9.3],
];
export const UMBRELLAS: [number, number][] = [
  [-6.3, 10.1],
  [2.7, 10.1],
];

// Four posts hold up the balcony; they stand under its front edge, just
// inside the railing.
export const BALCONY_POSTS = [-15, -5, 5, 15];
export const BALCONY_POST_Z = BALCONY_Z - 0.2;

// Towels left over the rail: x, and how far they hang in front and behind.
export const TOWELS: [number, number, number][] = [
  [-9.4, 0.62, 0.4],
  [-2.6, 0.5, 0.55],
  [7.6, 0.66, 0.3],
  [12.6, 0.44, 0.5],
];

// The Venus statue is out by the pool, on a low plinth.
export const VENUS: [number, number] = [-14.2, 7.2];
export const VENUS_PLINTH_H = 0.55;

// A plastic table and two chairs, in the corner by the west fence.
export const TABLE: [number, number] = [-13.2, 11.8];
export const TABLE_YAW = 0.35;
export const TABLE_CHAIRS = [
  { local: [-1.75, 0.95], yaw: 0.7 },
  { local: [1.75, 0.75], yaw: -0.7 },
].map(({ local: [x, z], yaw }) => ({
  yaw: TABLE_YAW + yaw,
  at: [
    TABLE[0] + x * Math.cos(TABLE_YAW) + z * Math.sin(TABLE_YAW),
    TABLE[1] - x * Math.sin(TABLE_YAW) + z * Math.cos(TABLE_YAW),
  ] as [number, number],
}));

// The pool plant: a small stucco hut against the south wall, its door
// facing the pool. Behind it, the Lido.
export const PLANT_X0 = 7.8;
export const PLANT_X1 = 13.6;
export const PLANT_Z0 = 12.6; // front face
export const PLANT_Z1 = HALF_L - 0.3; // against the south wall
export const PLANT_H = 5;
export const PLANT_DOOR_X = 10.7;
export const PLANT_DOOR_Z = PLANT_Z0 - 0.35;

// The neon letters on the roof, standing on the parapet.
export const ROOF_SIGN = { x: 5, y: 9.15, w: 19, h: 2.375 };

// Planted beds, against the west and south walls.
export const BED_H = 0.45;
export const BEDS = [
  { x0: -HALF_W + 0.33, x1: -HALF_W + 1.25, z0: -8, z1: 12 },
  { x0: -16, x1: 7, z0: HALF_L - 1.25, z1: HALF_L - 0.33 },
];
// x, z and yaw: they face the sunset, except one.
export const FLAMINGOS: [number, number, number][] = [
  [-10.2, HALF_L - 0.8, 2.5],
  [-9.1, HALF_L - 0.75, 2.3],
  [-7.7, HALF_L - 0.85, -0.7],
];

// Festoon lights, from the parapet over the pool to two poles in the south
// bed and the roof of the pool plant.
const FESTOON_POLE_H = 5.2;
export const FESTOON_POLES: [number, number, number][] = [
  [-12, HALF_L - 0.8, FESTOON_POLE_H],
  [-1, HALF_L - 0.8, FESTOON_POLE_H],
];
type Point = [number, number, number];
export const FESTOONS: { from: Point; to: Point; sag: number }[] = [
  { from: [-10.5, 7.5, MOTEL_FRONT_Z + 0.1], to: [-12, FESTOON_POLE_H, HALF_L - 0.8], sag: 1.5 },
  { from: [0, 7.5, MOTEL_FRONT_Z + 0.1], to: [-1, FESTOON_POLE_H, HALF_L - 0.8], sag: 1.5 },
  { from: [10.5, 7.5, MOTEL_FRONT_Z + 0.1], to: [PLANT_DOOR_X, PLANT_H + 0.15, PLANT_Z0], sag: 1.3 },
];

// A screen of breeze blocks behind the vending and ice machines, in front of
// the low east wall.
export const BREEZE_WALL = { x: HALF_W - 0.42, z0: -2, z1: 3.6, rows: 6 };

export const DOORS: DoorSpot[] = [
  { to: "cave", x: MOTEL_DOOR_X, z: MOTEL_DOOR_Z, normal: [-1, 0] },
  { to: "lido", x: PLANT_DOOR_X, z: PLANT_DOOR_Z, normal: [0, -1] },
];

// The balcony and the stair are floor patches above the courtyard.
export const FLOORS: FloorPatch[] = [
  {
    x0: -HALF_W,
    x1: HALF_W,
    z0: MOTEL_FRONT_Z,
    z1: BALCONY_Z,
    y: STOREY_Y,
  },
  {
    x0: STAIR_X0,
    x1: STAIR_X1,
    z0: STAIR_Z0,
    z1: STAIR_Z1,
    y: STOREY_Y,
    y2: 0,
    axis: "z",
  },
];

const GROUND = { y0: -1, y1: 2 };
// Higher than a jump, so that nobody lands in the pool.
const NO_JUMP = 2.6;

export const COLLIDERS: Footprint[] = [
  // The building itself: every room, and the office, is behind this. The
  // ground storey stops under the balcony slab.
  { cx: 0, cz: (MOTEL_FRONT_Z + MOTEL_BACK_Z) / 2, w: HALF_W * 2, d: MOTEL_DEPTH, y0: -1, y1: BALCONY_SOFFIT_Y },
  {
    cx: 0,
    cz: (MOTEL_FRONT_Z + MOTEL_BACK_Z) / 2,
    w: HALF_W * 2,
    d: MOTEL_DEPTH,
    y0: BALCONY_SOFFIT_Y,
    y1: PARAPET_Y,
  },
  // The pool is a hole, not a surface.
  { cx: POOL_X, cz: POOL_Z, w: POOL_W, d: POOL_D, y0: -2, y1: NO_JUMP },
  // Loungers and their umbrellas.
  ...LOUNGERS.map(([cx, cz]) => ({ cx, cz, w: 0.72, d: 1.95, ...GROUND })),
  ...UMBRELLAS.map(([cx, cz]) => ({ cx, cz, w: 0.16, d: 0.16, ...GROUND })),
  // Palms.
  ...PALMS.map(([cx, cz]) => ({ cx, cz, w: 0.9, d: 0.9, ...GROUND })),
  // Poolside fittings.
  { cx: VENDING[0], cz: VENDING[1], w: 0.85, d: 1.5, ...GROUND },
  { cx: ICE[0], cz: ICE[1], w: 0.95, d: 1.2, ...GROUND },
  { cx: PAYPHONE[0], cz: PAYPHONE[1], w: 0.6, d: 0.6, ...GROUND },
  { cx: MAID_CART[0], cz: MAID_CART[1], w: 1.25, d: 0.8, ...GROUND },
  { cx: POOL_X, cz: POOL_Z - POOL_D / 2 - 0.6, w: 1.0, d: 1.2, ...GROUND },
  { cx: POOL_SIGN[0], cz: POOL_SIGN[1], w: 0.5, d: 0.5, ...GROUND },
  { cx: ASHTRAY[0], cz: ASHTRAY[1], w: 0.45, d: 0.45, ...GROUND },
  // The pool plant.
  {
    cx: (PLANT_X0 + PLANT_X1) / 2,
    cz: (PLANT_Z0 + PLANT_Z1) / 2,
    w: PLANT_X1 - PLANT_X0,
    d: PLANT_Z1 - PLANT_Z0,
  },
  // The Venus statue and the poolside table.
  { cx: VENUS[0], cz: VENUS[1], w: 1.45, d: 1.45, ...GROUND },
  { cx: TABLE[0], cz: TABLE[1], w: 2.1, d: 1.6, ...GROUND },
  ...TABLE_CHAIRS.map(({ at }) => ({ cx: at[0], cz: at[1], w: 0.95, d: 0.95, ...GROUND })),
  // The breeze-block screen.
  { cx: BREEZE_WALL.x, cz: (BREEZE_WALL.z0 + BREEZE_WALL.z1) / 2, w: 0.25, d: BREEZE_WALL.z1 - BREEZE_WALL.z0 + 0.3, y0: -1, y1: 3.2 },
  // The neon sign's pole.
  { cx: SIGN_X, cz: SIGN_Z + SIGN_POLE_DZ, w: 0.55, d: 0.55, y0: -1, y1: SIGN_POLE_H },
  // The balcony railing, and the stair's outer rail.
  {
    cx: (-HALF_W + STAIR_X0) / 2,
    cz: BALCONY_Z,
    w: STAIR_X0 + HALF_W,
    d: 0.14,
    y0: STOREY_Y - 0.2,
    y1: STOREY_Y + 2.15,
  },
  {
    cx: STAIR_X0 - 0.08,
    cz: (STAIR_Z0 + STAIR_Z1) / 2,
    w: 0.14,
    d: STAIR_Z1 - STAIR_Z0,
    y0: -1,
    y1: STOREY_Y + 2.15,
  },
  // The body of the stair is solid. From the courtyard you could otherwise
  // walk under the balcony to its east end and on into the steps, which are
  // too high to climb there. The block stops low enough that it never
  // touches someone climbing the treads (their feet are above it wherever
  // its footprint, grown by the player's radius, reaches).
  {
    cx: (STAIR_X0 + STAIR_X1) / 2,
    cz: STAIR_Z0 + 1.4,
    w: STAIR_X1 - STAIR_X0,
    d: 2.8,
    y0: -1,
    y1: 0.5,
  },
  // Balcony posts (they stand on the courtyard, under the slab).
  ...BALCONY_POSTS.map((cx) => ({
    cx,
    cz: BALCONY_POST_Z,
    w: 0.22,
    d: 0.22,
    ...GROUND,
  })),
  // The planted beds.
  ...BEDS.map((b) => ({
    cx: (b.x0 + b.x1) / 2,
    cz: (b.z0 + b.z1) / 2,
    w: b.x1 - b.x0,
    d: b.z1 - b.z0,
    ...GROUND,
  })),
  // The gate, either side of its door.
  ...[-1, 1].map((side) => ({
    cx: HALF_W - 0.15,
    cz: MOTEL_DOOR_Z + side * (GATE_WIDTH / 4 + 0.45),
    w: 0.8,
    d: GATE_WIDTH / 2 - 0.9,
    y0: -1,
    y1: GATE_HEIGHT,
  })),
];
