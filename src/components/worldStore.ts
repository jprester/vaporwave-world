// World store: which world the player is in and the door transition between
// them. Like musicStore, it lives outside the Canvas so both the DOM overlay
// (UI.tsx) and the R3F scene read the same state via useSyncExternalStore.
//
// Worlds are joined by doors. Each door names the world it leads to; the
// destination places the player by the door they came through (see the
// per-origin arrivals in levels.ts).

export const WORLD_IDS = [
  "island",
  "cave",
  "stockroom",
  "mall",
  "motel",
  "powerhouse",
  "lido",
  "planetarium",
  "intermission",
] as const;
export type WorldId = (typeof WORLD_IDS)[number];

// idle → out (screen fades to the destination's color) → world swaps, and
// draws its first frames behind the color → in (fades back) → idle.
export type TransitionPhase = "idle" | "out" | "in";

export const FADE_OUT_MS = 900;
export const FADE_IN_MS = 1400;

// Where a world's doors lead, in the order the debug hook falls back to when
// travel() is called away from any door.
// The mall is the hub: every other world has a mall entrance, and the mall
// has a door out to each.
const DOORS: Record<WorldId, WorldId[]> = {
  island: ["cave", "mall"],
  cave: ["island", "stockroom", "mall", "motel"],
  stockroom: ["cave", "mall", "powerhouse"],
  mall: ["island", "cave", "stockroom", "planetarium", "intermission"],
  motel: ["cave", "lido"],
  powerhouse: ["stockroom"],
  lido: ["motel"],
  planetarium: ["mall"],
  intermission: ["mall"],
};

// The world you'd have come from when starting somewhere via ?world=.
const DEFAULT_ORIGIN: Record<WorldId, WorldId | null> = {
  island: null,
  cave: "island",
  stockroom: "cave",
  mall: "island",
  motel: "cave",
  powerhouse: "stockroom",
  lido: "motel",
  planetarium: "mall",
  intermission: "mall",
};

// Worlds whose assets load lazily, the first time they're needed. The fade
// holds on its color until the destination reports it's ready.
const notReady = new Set<WorldId>([
  "cave",
  "stockroom",
  "mall",
  "motel",
  "powerhouse",
  "lido",
  "planetarium",
  "intermission",
]);
const READY_POLL_MS = 100;
// How long the color stays up at most for the new world's first frames (a tab
// in the background draws none).
const FIRST_FRAMES_TIMEOUT_MS = 1500;
// How long a fade may wait for a lazy world before the trip is abandoned. A
// world whose chunk failed to load never reports ready.
const LOAD_TIMEOUT_MS = 15000;
// How long the "that door didn't open" notice stays up.
const LOAD_ERROR_MS = 6000;

// Worlds whose chunk or an asset inside them failed to load. The import()
// promise is rejected for good, so they aren't tried again until a reload.
const failedWorlds = new Set<WorldId>();
let tripId = 0;
let loadErrorTimer = 0;

export function markWorldReady(world: WorldId) {
  notReady.delete(world);
}

export function isWorldReady(world: WorldId) {
  return !notReady.has(world);
}

// Called by a world's error boundary when its chunk or an asset in it fails.
export function markWorldFailed(world: WorldId) {
  failedWorlds.add(world);
  if (snapshot.phase === "out" && snapshot.destination === world) {
    abortTrip(snapshot.world, world);
  }
  // Don't keep the loading screen up for a world that won't come.
  if (snapshot.world === world && !snapshot.opened) update({ opened: true });
}

interface Snapshot {
  world: WorldId;
  // The first world has been drawn, so the loading screen can go.
  opened: boolean;
  // Where the current transition is heading (equals `world` when idle).
  destination: WorldId;
  phase: TransitionPhase;
  // The world the player last came from, or null before the first trip: the
  // island's first spawn is the opening view, later arrivals put the player
  // in front of the door they came through.
  cameFrom: WorldId | null;
  // Destination of the door the player is at and looking at, if any.
  nearDoor: WorldId | null;
  // Which trigger set nearDoor. Two doors can lead to the same world (the
  // island's and the stockroom's both go to the cave), so a trigger may only
  // clear the state it set itself.
  nearDoorOwner: string | null;
  // A world that just failed to load, while its notice is on screen.
  loadError: WorldId | null;
}

const start = initialWorld();
let snapshot: Snapshot = {
  world: start,
  opened: false,
  destination: start,
  phase: "idle",
  cameFrom: DEFAULT_ORIGIN[start],
  nearDoor: null,
  nearDoorOwner: null,
  loadError: null,
};

const listeners = new Set<() => void>();

function update(patch: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((l) => l());
}

function showLoadError(world: WorldId) {
  update({ loadError: world });
  window.clearTimeout(loadErrorTimer);
  loadErrorTimer = window.setTimeout(() => {
    if (snapshot.loadError === world) update({ loadError: null });
  }, LOAD_ERROR_MS);
}

// Give up on a trip that never became ready: fade back to `from` and say so.
function abortTrip(from: WorldId, failed: WorldId) {
  tripId++;
  update({ phase: "in", destination: from });
  showLoadError(failed);
  window.setTimeout(() => {
    if (snapshot.phase === "in") update({ phase: "idle" });
  }, FADE_IN_MS);
}

// ?world=cave, ?world=stockroom or ?world=mall starts there (screenshots and debugging).
function initialWorld(): WorldId {
  if (typeof window === "undefined") return "island";
  const w = new URLSearchParams(window.location.search).get("world");
  return (WORLD_IDS as readonly string[]).includes(w ?? "")
    ? (w as WorldId)
    : "island";
}

// Go through a door. Without an argument, uses the door the player is at, or
// (for the debug hook) the current world's first door.
export function travel(to?: WorldId) {
  if (snapshot.phase !== "idle") return;
  const from = snapshot.world;
  const destination = to ?? snapshot.nearDoor ?? DOORS[from][0];
  if (destination === from || !DOORS[from].includes(destination)) return;
  if (failedWorlds.has(destination)) {
    showLoadError(destination);
    return;
  }
  const token = ++tripId;
  update({
    phase: "out",
    destination,
    nearDoor: null,
    nearDoorOwner: null,
    loadError: null,
  });
  const started = Date.now();
  const arrive = () => {
    if (token !== tripId) return;
    if (!isWorldReady(destination)) {
      if (Date.now() - started >= LOAD_TIMEOUT_MS) {
        abortTrip(from, destination);
        return;
      }
      window.setTimeout(arrive, READY_POLL_MS);
      return;
    }
    update({ world: destination, cameFrom: from });
    window.setTimeout(() => {
      if (token === tripId) worldDrawn(destination);
    }, FIRST_FRAMES_TIMEOUT_MS);
  };
  window.setTimeout(arrive, FADE_OUT_MS);
}

// The world just swapped in has drawn its first frames: fade back in.
export function worldDrawn(world: WorldId) {
  if (snapshot.world === world && !snapshot.opened) update({ opened: true });
  if (snapshot.phase !== "out" || snapshot.world !== world || snapshot.destination !== world) return;
  const token = tripId;
  update({ phase: "in" });
  window.setTimeout(() => {
    if (token === tripId) update({ phase: "idle" });
  }, FADE_IN_MS);
}

// Each DoorTrigger reports for its own door (identified by `owner`), so doors
// in other worlds, or other doors leading to the same place, never clear it.
export function setNearDoor(owner: string, door: WorldId, near: boolean) {
  if (near) {
    if (snapshot.nearDoorOwner !== owner || snapshot.nearDoor !== door) {
      update({ nearDoor: door, nearDoorOwner: owner });
    }
  } else if (snapshot.nearDoorOwner === owner) {
    update({ nearDoor: null, nearDoorOwner: null });
  }
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSnapshot(): Snapshot {
  return snapshot;
}
