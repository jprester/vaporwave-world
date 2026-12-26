import { useCallback, useEffect, useMemo, useRef } from "react";
import { KitMeshes, type Kit } from "../motel/kit";
import DoorTrigger from "../DoorTrigger";
import { useWorldFrame } from "../WorldActive";
import { useDisposable } from "../useDisposable";
import { markWorldReady } from "../worldStore";
import Lobby from "./Lobby";
import Room, { BaffleMeshes, type RoomHandle } from "./Room";
import { disposeMaterials, makeMaterials, type Materials } from "./materials";
import * as C from "./constants";

// The Intermission: a lift lobby on the hotel's 22nd floor, and what's behind
// the curtain where one of its lifts should be. The first world that isn't
// vaporwave (see "Wings" in docs/WORLD.md).

export default function IntermissionWorld({ active }: { active: boolean }) {
  const m = useMemo(makeMaterials, []);
  useDisposable(m, disposeMaterials);
  const room = useRef<RoomHandle>(null);
  const walk = useRef<C.Walk>({ room: 0, side: "front" });
  useEffect(() => markWorldReady("intermission"), []);

  // Runs after the player has moved and before the frame is drawn.
  useWorldFrame(({ camera }) => {
    const moved = C.step(walk.current, camera.position.x, camera.position.z);
    if (!moved) return;
    camera.position.x += moved.dx;
    camera.position.z += moved.dz;
    if (moved.walk.room !== walk.current.room) room.current?.show(moved.walk.room);
    walk.current = moved.walk;
  });

  return (
    <group name="intermission-world">
      <hemisphereLight intensity={1} color="#ffe2bd" groundColor="#4a2a20" />
      <Lobby m={m} coatYaw={0} />
      <group scale={[1, 1, -1]}>
        <Lobby m={m} coatYaw={Math.PI} />
      </group>
      <Mirror m={m} />
      <BaffleMeshes m={m} name="front" half={C.BAFFLE_HALF + 0.2} />
      <BaffleMeshes m={m} name="behind" half={C.BAFFLE_HALF + 0.2} />
      <BaffleMeshes m={m} name="in" half={C.ROOM_HALF_W} />
      <BaffleMeshes m={m} name="on" half={C.ROOM_HALF_W} />
      <Room m={m} ref={room} />
      {C.DOORS.map((d, i) => (
        <DoorTrigger key={i} to={d.to} x={d.x} z={d.z} normal={d.normal} active={active} />
      ))}
    </group>
  );
}

// Three panes on a wooden plinth, with the other lobby behind them.
function Mirror({ m }: { m: Materials }) {
  const build = useCallback(
    (kit: Kit) => {
      const w = C.HALF_W * 2;
      kit.plane(m.mirror, w, C.SOFFIT_Y, [0, C.SOFFIT_Y / 2, 0]);
      kit.box(m.wood, [w, 0.14, 0.3], [0, 0.07, 0]);
      for (const x of [-C.HALF_W / 3, C.HALF_W / 3]) kit.box(m.lift.chrome, [0.006, C.SOFFIT_Y, 0.008], [x, C.SOFFIT_Y / 2, 0]);
    },
    [m],
  );
  return <KitMeshes name="mirror" build={build} />;
}
