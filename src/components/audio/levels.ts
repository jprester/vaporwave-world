// Acoustic mode definitions and mix levels for the Web Audio graph. Each
// world maps to one Acoustics mode (see ACOUSTICS in Scene.tsx); the mode
// determines which speaker filter chain and reverb send the music plays
// through, and at what level.

export type Acoustics =
  | "open"
  | "tv"
  | "hall"
  | "mall"
  | "court"
  | "plant"
  | "pool"
  | "dome"
  | "lobby";

export const TV_LEVEL = 1.1;
export const PA_DRY_LEVEL = 0.35;
export const PA_WET_LEVEL = 1.25;
export const MALL_DRY_LEVEL = 0.3;
export const MALL_WET_LEVEL = 1.1;
// The courtyard: a small speaker by the office, most of it escaping into the
// open air, with a short slapback off the motel's front wall.
export const COURT_DRY_LEVEL = 0.55;
export const COURT_WET_LEVEL = 0.6;
// The turbine hall: a radio up on the gallery, nearly all reverb.
export const PLANT_DRY_LEVEL = 0.12;
export const PLANT_WET_LEVEL = 1.15;
export const PLANT_DRONE_LEVEL = 1;
// The poolrooms: underwater speakers, nearly all tiled reverb.
export const POOL_DRY_LEVEL = 0.22;
export const POOL_WET_LEVEL = 1.05;
export const POOL_WATER_LEVEL = 1;
// The dome: speakers behind the screen, half heard direct, half focused back.
export const DOME_DRY_LEVEL = 0.4;
export const DOME_WET_LEVEL = 0.85;
// The lift lobby: one small ceiling speaker, and carpet everywhere.
export const LOBBY_DRY_LEVEL = 0.4;
export const LOBBY_WET_LEVEL = 0.5;

export const AMBIENCE_LEVEL: Record<Acoustics, number> = {
  open: 0,
  tv: 1,
  hall: 0.8,
  mall: 0.45,
  court: 0.3,
  plant: 0.6,
  pool: 0.2,
  dome: 0.25,
  lobby: 0.25,
};

// Recorded beds: one looping ambience per space, generated with Stable Audio 3
// (see ASSETS.md), layered over the synthesized room tone. Each is fetched the
// first time its space is entered and crossfaded with the rest. The files are
// a 30 s seamless loop with BED_PAD seconds of wrapped audio on each side, so
// looping BED_PAD..BED_PAD+30 stays seamless whether or not the browser trims
// the MP3 encoder delay. Levels are for beds at -24 LUFS.
export const BED_LOOP_SECONDS = 30;
export const BED_PAD = 0.25;
export const BEDS: Record<Acoustics, { url: string; level: number }> = {
  open: { url: "/sounds/island/ambience.mp3", level: 0.3 },
  tv: { url: "/sounds/cave/ambience.mp3", level: 0.35 },
  hall: { url: "/sounds/stockroom/ambience.mp3", level: 0.45 },
  mall: { url: "/sounds/mall/ambience.mp3", level: 0.3 },
  court: { url: "/sounds/motel/ambience.mp3", level: 0.45 },
  plant: { url: "/sounds/powerhouse/ambience.mp3", level: 0.5 },
  pool: { url: "/sounds/lido/ambience.mp3", level: 0.3 },
  dome: { url: "/sounds/planetarium/ambience.mp3", level: 0.4 },
  lobby: { url: "/sounds/intermission/ambience.mp3", level: 0.4 },
};
