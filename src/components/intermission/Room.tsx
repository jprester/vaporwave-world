import { useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, type Ref } from "react";
import { CylinderGeometry, LatheGeometry, PlaneGeometry, Vector2, type BufferAttribute, type Group } from "three";
import { KitMeshes, type Kit } from "../motel/kit";
import { MODEL, useFittedModel } from "../stockroom/models";
import { drapeGeometry, withFold } from "./Lobby";
import type { Materials } from "./materials";
import * as C from "./constants";

// What's behind the curtain: the baffles and the one room between them.

// ── Drapes ───────────────────────────────────────────────────────────────

const plane = (w: number, h: number, sx: number) => new PlaneGeometry(w, h, sx, 1);
// A drape along z in the plane x = `x`.
function drapeZ(kit: Kit, m: Materials, x: number, z0: number, z1: number) {
  kit.add(m.drape, drapeGeometry(z1 - z0, C.DRAPE_H, plane), [x, C.DRAPE_H / 2, (z0 + z1) / 2], [0, Math.PI / 2, 0]);
}
function drapeX(kit: Kit, m: Materials, z: number, x0: number, x1: number) {
  kit.add(m.drape, drapeGeometry(x1 - x0, C.DRAPE_H, plane), [(x0 + x1) / 2, C.DRAPE_H / 2, z]);
}
// A drape's free edge, gathered.
function gather(kit: Kit, m: Materials, x: number, z: number) {
  const g = new CylinderGeometry(0.1, 0.1, C.DRAPE_H, 72, 1, true);
  const p = g.attributes.position as BufferAttribute;
  const fold: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const k = 1 + 0.16 * Math.sin(a * 9);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
    fold.push((k - 0.84) / 0.32);
  }
  g.computeVertexNormals();
  withFold(g, (i) => fold[i]);
  kit.add(m.drape, g, [x, C.DRAPE_H / 2, z]);
}

export function BaffleMeshes({ m, name, half }: { m: Materials; name: C.Baffle; half: number }) {
  const build = useCallback(
    (kit: Kit) => {
      const D = C.BAFFLE_D;
      const g = C.GAP_W / 2;
      for (const [x, gap] of [[0, -C.GAP], [-D, C.GAP]]) {
        drapeZ(kit, m, x, -half, gap - g);
        drapeZ(kit, m, x, gap + g, half);
        gather(kit, m, x, gap - g - 0.1);
        gather(kit, m, x, gap + g + 0.1);
      }
      drapeX(kit, m, -C.FIN_X, -C.FIN_L, 0);
      gather(kit, m, -C.FIN_L + 0.1, -C.FIN_X);
      drapeX(kit, m, C.FIN_X, -D, -D + C.FIN_L);
      gather(kit, m, -D + C.FIN_L - 0.1, C.FIN_X);
      for (const s of [-1, 1]) drapeX(kit, m, s * (C.BAFFLE_HALF + 0.12), -D, 0);
      // The floor stops half a drape short of the lobby's.
      kit.plane(m.waves, D, half * 2, [-D / 2, 0, 0], [-Math.PI / 2, 0, 0]);
      kit.plane(m.dark, D + 0.2, half * 2, [-D / 2, C.DRAPE_H - 0.01, 0], [Math.PI / 2, 0, 0]);
    },
    [m, half],
  );
  const [x, z] = C.BAFFLES[name];
  return (
    <group position={[x, 0, z]}>
      <KitMeshes name={`baffle-${name}`} build={build} />
    </group>
  );
}

// ── Furniture ────────────────────────────────────────────────────────────

// A club chair, facing +z.
function clubChair(kit: Kit, m: Materials) {
  kit.soft(m.bone, [0.86, 0.26, 0.8], [0, 0.24, 0], 0.05);
  kit.soft(m.bone, [0.54, 0.16, 0.6], [0, 0.42, 0.08], 0.06);
  kit.soft(m.bone, [0.84, 0.62, 0.2], [0, 0.6, -0.31], 0.09, [-0.12, 0, 0]);
  for (const s of [-1, 1]) {
    kit.soft(m.bone, [0.17, 0.36, 0.76], [s * 0.35, 0.46, 0.02], 0.08);
    for (const z of [-0.32, 0.32]) kit.rod(m.ebony, 0.022, 0.12, [s * 0.35, 0.06, z]);
  }
}
function table(kit: Kit, m: Materials) {
  const { r, h } = C.SET_TABLE;
  kit.rod(m.ebony, r, 0.03, [0, h - 0.015, 0], undefined, 48);
  kit.rod(m.brass, r + 0.004, 0.012, [0, h - 0.018, 0], undefined, 48);
  kit.rod(m.brass, 0.022, h - 0.03, [0, h / 2, 0], undefined, 16);
  kit.rod(m.ebony, 0.2, 0.025, [0, 0.0125, 0], undefined, 40);
}
// The interval drinks: one untouched, one half gone.
function drinks(kit: Kit, m: Materials) {
  const y = C.SET_TABLE.h;
  for (const [x, z, full] of [[-0.12, 0.08, 1], [0.14, -0.06, 0.45]]) {
    const bowl = [[0.004, 0.09], [0.03, 0.1], [0.042, 0.13], [0.04, 0.17], [0.034, 0.2]].map((p) => new Vector2(...(p as [number, number])));
    kit.add(m.glass, new LatheGeometry(bowl, 24), [x, y, z]);
    kit.rod(m.glass, 0.0045, 0.09, [x, y + 0.046, z], undefined, 8);
    kit.rod(m.glass, 0.034, 0.004, [x, y + 0.003, z], undefined, 24);
    kit.rod(m.drink, 0.036, 0.055 * full, [x, y + 0.105 + 0.0275 * full, z], undefined, 24);
  }
}
function lamp(kit: Kit, m: Materials) {
  const h = C.LAMP.h;
  kit.rod(m.brass, 0.15, 0.025, [0, 0.0125, 0], undefined, 40);
  kit.rod(m.brass, 0.013, h - 0.2, [0, (h - 0.2) / 2, 0], undefined, 12);
  kit.add(m.shadeLit, new CylinderGeometry(0.15, 0.25, 0.32, 40, 1, true), [0, h - 0.16, 0]);
  for (const [r, y] of [[0.151, h], [0.251, h - 0.32]]) kit.rod(m.brass, r, 0.008, [0, y, 0], undefined, 40);
}
// The room, at a sixteenth, with everything in its place.
const MODEL_SCALE = 1 / 16;
function model(kit: Kit, m: Materials) {
  const [w, d] = [C.ROOM_L * 0.8, C.ROOM_HALF_W * 1.7];
  kit.plane(m.waves, w, d, [0, 0.12, 0], [-Math.PI / 2, 0, 0]);
  kit.box(m.ebony, [w + 0.3, 0.1, d + 0.3], [0, 0.05, 0]);
  const low = (len: number) => drapeGeometry(len, 2.6, plane);
  kit.add(m.drape, low(w), [0, 1.4, d / 2]);
  kit.add(m.drape, low(d), [-w / 2, 1.4, 0], [0, Math.PI / 2, 0]);
  const at = (p: C.Placed, build: () => void) => kit.at([p.x, 0.12, p.z - 0.4], p.yaw, build);
  for (const c of C.sceneOf(0).chairs) at(c, () => clubChair(kit, m));
  at({ ...C.SET_TABLE, yaw: 0 }, () => table(kit, m));
  at({ ...C.LAMP, yaw: 0 }, () => lamp(kit, m));
}
function signStand(kit: Kit, m: Materials) {
  kit.rod(m.brass, 0.17, 0.025, [0, 0.0125, 0], undefined, 40);
  kit.rod(m.brass, 0.014, 1.1, [0, 0.55, -0.02], undefined, 12);
  kit.soft(m.brass, [0.46, 0.66, 0.02], [0, 1.4, -0.012], 0.008, [-0.06, 0, 0]);
  kit.plane(m.interval, 0.42, 0.62, [0, 1.4, 0.002], [-0.06, 0, 0]);
}

export interface RoomHandle {
  show(room: number): void;
}

// The furniture is moved by hand rather than through React, so that it's in
// its new place in the same frame as the player.
export default function Room({ m, ref }: { m: Materials; ref: Ref<RoomHandle> }) {
  const { ROOM_L: L, ROOM_HALF_W: W, ROOM_X } = C;
  const shell = useCallback(
    (kit: Kit) => {
      for (const s of [-1, 1]) drapeX(kit, m, s * W, -L / 2 - 0.1, L / 2 + 0.1);
      kit.plane(m.dark, L, W * 2 + 0.2, [0, C.DRAPE_H, 0], [Math.PI / 2, 0, 0]);
      kit.at([C.SIGN.x, 0, C.SIGN.z], Math.PI / 2 + 0.15, () => signStand(kit, m));
    },
    [m, L, W],
  );
  // Its UVs run on from the baffles'.
  const floor = useCallback(
    (kit: Kit) => kit.plane(m.waves, L, W * 2, [-C.BAFFLE_D - L / 2, 0, 0], [-Math.PI / 2, 0, 0]),
    [m, L, W],
  );
  const builds = useMemo(() => {
    const blot = (kit: Kit, size: number) => kit.plane(m.shade, size, size, [0, 0.012, 0], [-Math.PI / 2, 0, 0]);
    return {
      chair: (kit: Kit) => (clubChair(kit, m), blot(kit, 1.9)),
      table: (kit: Kit) => (table(kit, m), blot(kit, 1.2)),
      drinks: (kit: Kit) => drinks(kit, m),
      lamp: (kit: Kit) => (lamp(kit, m), blot(kit, 0.6)),
      model: (kit: Kit) => model(kit, m),
      plinth: (kit: Kit) => {
        kit.soft(m.marble, [C.STATUE.plinth, 0.3, C.STATUE.plinth], [0, 0.15, 0], 0.02);
        blot(kit, C.STATUE.plinth + 0.7);
      },
    };
  }, [m]);
  const venus = useFittedModel(MODEL.venus, C.STATUE.h);
  const statueObject = useMemo(() => venus.clone(), [venus]);

  const set = useRef<Group>(null);
  const chairs = useRef<(Group | null)[]>([]);
  const lampRef = useRef<Group>(null);
  const drinksRef = useRef<Group>(null);
  const modelRef = useRef<Group>(null);
  const statue = useRef<Group>(null);

  const show = useCallback(
    (room: number) => {
      const s = C.sceneOf(room);
      set.current!.rotation.x = s.ceiling ? Math.PI : 0;
      set.current!.position.y = s.ceiling ? C.DRAPE_H - 0.02 : 0;
      // Turned over about x, z changes sign: put it back over its own place.
      set.current!.position.z = s.ceiling ? 2 * C.SET_TABLE.z : 0;
      chairs.current.forEach((g, i) => {
        const c = s.chairs[i];
        g!.visible = Boolean(c);
        if (!c) return;
        g!.position.set(c.x, 0, c.z);
        g!.rotation.y = c.yaw;
      });
      lampRef.current!.visible = s.lamp;
      drinksRef.current!.visible = !s.model;
      modelRef.current!.visible = s.model;
      statue.current!.visible = s.statue;
      C.placeRoom(room);
      m.showMinutes(C.minutesLeft(room));
    },
    [m],
  );
  useImperativeHandle(ref, () => ({ show }), [show]);
  useLayoutEffect(() => show(0), [show]);

  return (
    <group position={[ROOM_X, 0, 0]}>
      <KitMeshes name="room-shell" build={shell} />
      <group position={[C.BAFFLES.in[0] - ROOM_X, 0, 0]}>
        <KitMeshes name="room-floor" build={floor} />
      </group>
      <group ref={set}>
        {[0, 1, 2].map((i) => (
          <group key={i} ref={(g) => void (chairs.current[i] = g)}>
            <KitMeshes name={`club-chair-${i}`} build={builds.chair} />
          </group>
        ))}
        <group position={[C.SET_TABLE.x, 0, C.SET_TABLE.z]}>
          <KitMeshes name="set-table" build={builds.table} />
          <group ref={drinksRef}>
            <KitMeshes name="drinks" build={builds.drinks} />
          </group>
          <group ref={modelRef} position={[0, C.SET_TABLE.h, 0]} scale={MODEL_SCALE}>
            <KitMeshes name="model-room" build={builds.model} />
          </group>
        </group>
        <group ref={lampRef} position={[C.LAMP.x, 0, C.LAMP.z]}>
          <KitMeshes name="lamp" build={builds.lamp} />
        </group>
      </group>
      <group ref={statue} position={[C.STATUE.x, 0, C.STATUE.z]}>
        <KitMeshes name="plinth" build={builds.plinth} />
        <group position={[0, 0.3, 0]} rotation={[0, C.STATUE.yaw, 0]}>
          <primitive object={statueObject} position={venus.offset} scale={venus.scale} />
        </group>
      </group>
      {/* The lamp's light, which is there whether the lamp is or not. Kept
          out of the baffles, or they'd no longer look alike. */}
      <pointLight position={[C.LAMP.x + 0.35, 1.6, C.LAMP.z - 0.35]} color="#ffc98a" intensity={9} distance={5} decay={1.6} />
      <pointLight position={[0, 3.4, -0.4]} color="#ffb59a" intensity={9} distance={5.6} decay={1.5} />
    </group>
  );
}
