// Layout of the planetarium: the Agora Planetarium, behind unit U09 on the
// mall's upper gallery, where the night is made. A small foyer (the door back
// to the mall in its south wall, the ticket booth, a sample of night in a
// case) opens north into the dome: a round theatre under a 13 m hemisphere,
// three rings of reclining seats round the star projector, and the operator's
// console against the north wall. x across, z along (north is -z), floor at 0.

import type { DoorSpot, Footprint } from "../levels";

// ── The dome ─────────────────────────────────────────────────────────────
export const DOME_X = 0;
export const DOME_Z = -8;
export const DOME_R = 13; // wall and dome radius
export const SPRING_Y = 3; // where the dome springs from the wall
// The cove: the lit ledge round the foot of the dome.
export const COVE_IN = 12.2; // inner radius of the ledge
export const COVE_Y = 2.85; // underside of the ledge fascia

// ── The foyer ────────────────────────────────────────────────────────────
export const FOYER_HALF_W = 7;
export const FOYER_Z0 = 5; // north wall (the dome's side)
export const FOYER_Z1 = 16; // south wall (the mall door)
export const FOYER_H = 3.4;
// The way through from the foyer into the dome.
export const PASSAGE_HALF_W = 1.6;
export const PASSAGE_H = 2.7;
// Angle (from +z, round the dome) the passage takes out of the wall.
export const PASSAGE_HALF_ANGLE = Math.asin(PASSAGE_HALF_W / DOME_R);

// The door back to the mall, in the middle of the foyer's south wall.
export const DOOR_X = 0;
export const DOOR_Z = FOYER_Z1 - 0.35;

// The ticket booth, in the foyer's south-east corner, its window facing west.
export const BOOTH_X0 = 4.2;
export const BOOTH_X1 = FOYER_HALF_W;
export const BOOTH_Z0 = 9.6;
export const BOOTH_Z1 = 13.6;
export const BOOTH_H = 2.5;

// A sample of night in a glass case, on a plinth, west side of the foyer.
export const CASE_X = -4.6;
export const CASE_Z = 10.6;
export const CASE_PLINTH = 0.9; // plinth width and depth
export const CASE_PLINTH_H = 1.0;
export const CASE_SIZE = 0.62;

// The show poster: a lightbox on the west wall.
export const POSTER_Z = 13.2;
export const POSTER_W = 1.1;
export const POSTER_H = POSTER_W * (1344 / 768);

// ── Inside the dome ──────────────────────────────────────────────────────
// The star projector on its pedestal, in the middle, behind a low rail.
export const PROJECTOR_RAIL_R = 1.7;
// Its collider's half-size. The controller grows a collider by the player's
// radius as a square, so a round thing's box must stay small or the walkway
// round it closes at the diagonals.
export const PROJECTOR_KEEP = 1.2;
export const PEDESTAL_R = 0.75;
export const PEDESTAL_H = 1.05;
export const BALL_R = 0.5;
export const PROJECTOR_SPAN = 2.5; // between the two star balls
export const PROJECTOR_AXIS_Y = 2.35;
export const PROJECTOR_TILT = 0.5; // the axis's tilt from horizontal, radians

// Three rings of seats facing the middle, with four aisles on the axes.
export const ROW_RADII = [6.1, 7.3, 8.5];
export const SEAT_PITCH = 0.8; // along the row
export const SEAT_W = 0.72;
export const AISLE_HALF = 1.9; // no seat centre within this of an axis
export const SEAT_KEEP = 0.7; // a seat's collider size

export interface Seat {
  x: number;
  z: number;
  // Facing the middle (yaw of the seat's front, as for SpawnPoint).
  yaw: number;
  row: number;
  number: number;
}

// Rows are lettered A (inner) to C; seats numbered round from the north
// aisle, clockwise seen from above.
export const SEATS: Seat[] = ROW_RADII.flatMap((r, row) => {
  const count = Math.floor((2 * Math.PI * r) / SEAT_PITCH);
  const out: Seat[] = [];
  for (let i = 0; i < count; i++) {
    // a = 0 is north (-z), increasing toward east (+x).
    const a = ((i + 0.5) / count) * Math.PI * 2;
    const dx = Math.sin(a) * r;
    const dz = -Math.cos(a) * r;
    if (Math.abs(dx) < AISLE_HALF || Math.abs(dz) < AISLE_HALF) continue;
    out.push({
      x: DOME_X + dx,
      z: DOME_Z + dz,
      // Facing the middle: looking along (-dx, -dz).
      yaw: Math.atan2(dx, dz),
      row,
      number: out.length + 1,
    });
  }
  return out;
});

// The operator's console, against the north wall at the head of the north
// aisle, facing the projector. The chair is pushed in under it.
export const CONSOLE_HALF_W = 1.5;
export const CONSOLE_Z0 = DOME_Z - 12.85; // back, against the wall
export const CONSOLE_Z1 = DOME_Z - 12.15; // front
export const CONSOLE_H = 0.95;
export const CHAIR_Z = CONSOLE_Z1 + 0.3;

// A ticket stub left on a seat: row A, the seat nearest the south-west.
const southWest = (s: Seat) => -(s.x - DOME_X) + (s.z - DOME_Z);
export const STUB_SEAT = SEATS.filter((s) => s.row === 0).reduce((best, s) =>
  southWest(s) > southWest(best) ? s : best,
);

export const DOORS: DoorSpot[] = [
  { to: "mall", x: DOOR_X, z: DOOR_Z, normal: [0, -1] },
];

// ── Colliders ────────────────────────────────────────────────────────────
// The level's bounds are the rectangle round the dome and the foyer; the
// round wall is filled in from the outside with strips, each reaching in to
// where the circle is narrowest across it, so nothing sticks into the room.
export const BOUNDS = {
  minX: DOME_X - DOME_R,
  maxX: DOME_X + DOME_R,
  minZ: DOME_Z - DOME_R,
  maxZ: FOYER_Z1,
};

const STRIP = 0.5;
function domeWall(): Footprint[] {
  const out: Footprint[] = [];
  const top = DOME_Z - DOME_R;
  const bottom = FOYER_Z0 - 0.1;
  for (let z0 = top; z0 < bottom - 1e-6; z0 += STRIP) {
    const z1 = Math.min(z0 + STRIP, bottom);
    // Narrowest half-width across the strip: at its edge furthest from the
    // dome's centre line.
    const far = Math.max(Math.abs(z0 - DOME_Z), Math.abs(z1 - DOME_Z));
    const hw = Math.sqrt(Math.max(0, DOME_R * DOME_R - far * far));
    // In the passage the wall stands back to its jambs.
    const open = Math.max(hw, z1 > DOME_Z + DOME_R - 0.6 ? PASSAGE_HALF_W : 0);
    for (const s of [-1, 1]) {
      const inner = DOME_X + s * open;
      const outer = DOME_X + s * (DOME_R + 1);
      out.push({
        cx: (inner + outer) / 2,
        cz: (z0 + z1) / 2,
        w: Math.abs(outer - inner),
        d: z1 - z0,
      });
    }
  }
  return out;
}

export const COLLIDERS: Footprint[] = [
  ...domeWall(),
  // The foyer's north wall either side of the passage, and its side walls'
  // outsides (the bounds are wider than the foyer).
  ...[-1, 1].map((s) => ({
    cx: s * (PASSAGE_HALF_W + (DOME_R + 1 - PASSAGE_HALF_W) / 2),
    cz: FOYER_Z0,
    w: DOME_R + 1 - PASSAGE_HALF_W,
    d: 0.3,
  })),
  ...[-1, 1].map((s) => ({
    cx: s * (FOYER_HALF_W + (DOME_R + 1 - FOYER_HALF_W) / 2),
    cz: (FOYER_Z0 + FOYER_Z1) / 2,
    w: DOME_R + 1 - FOYER_HALF_W,
    d: FOYER_Z1 - FOYER_Z0,
  })),
  // The booth and the case.
  {
    cx: (BOOTH_X0 + BOOTH_X1) / 2,
    cz: (BOOTH_Z0 + BOOTH_Z1) / 2,
    w: BOOTH_X1 - BOOTH_X0,
    d: BOOTH_Z1 - BOOTH_Z0,
  },
  { cx: CASE_X, cz: CASE_Z, w: CASE_PLINTH, d: CASE_PLINTH },
  // The projector and its rail.
  { cx: DOME_X, cz: DOME_Z, w: PROJECTOR_KEEP * 2, d: PROJECTOR_KEEP * 2 },
  // The seats, one by one, low enough to look over.
  ...SEATS.map((s) => ({ cx: s.x, cz: s.z, w: SEAT_KEEP, d: SEAT_KEEP, y0: -1, y1: 1.4 })),
  // The console, with its chair pushed in.
  {
    cx: DOME_X,
    cz: (CONSOLE_Z0 + CHAIR_Z + 0.25) / 2,
    w: CONSOLE_HALF_W * 2,
    d: CHAIR_Z + 0.25 - CONSOLE_Z0,
  },
];
