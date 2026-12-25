import { useEffect, useMemo } from "react";
import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Euler,
  Matrix4,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  TubeGeometry,
  Vector3,
  type Material,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type V3 = [number, number, number];

// Lays a texture on at its true size, whatever the shape: each triangle takes
// its UVs, in metres, from the two axes it faces least.
function worldUv(g: BufferGeometry) {
  const { position: p, uv } = g.attributes;
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    c.fromBufferAttribute(p, i + 2).sub(a);
    const n = b.cross(c);
    const [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    for (let j = i; j < i + 3; j++) {
      if (y > x && y > z) uv.setXY(j, p.getX(j), p.getZ(j));
      else if (x > z) uv.setXY(j, p.getZ(j), p.getY(j));
      else uv.setXY(j, p.getX(j), p.getY(j));
    }
  }
}

// A kit of parts: put shapes in, by material, and get one mesh per material
// out. That way a door can have a handle and a drinks machine its cans, and
// eleven of them still cost only a few draw calls.
export class Kit {
  private parts = new Map<Material, BufferGeometry[]>();
  private frame = new Matrix4();

  // Everything added inside `build` is placed relative to `at`.
  at(at: V3, yaw: number, build: () => void) {
    const before = this.frame.clone();
    this.frame.multiply(new Matrix4().makeRotationY(yaw).setPosition(...at));
    build();
    this.frame.copy(before);
  }

  add(material: Material, geometry: BufferGeometry, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    flat.applyMatrix4(
      new Matrix4()
        .compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...rot)), new Vector3(1, 1, 1))
        .premultiply(this.frame),
    );
    if (material.userData.worldUv) worldUv(flat);
    const list = this.parts.get(material);
    if (list) list.push(flat);
    else this.parts.set(material, [flat]);
  }

  box(material: Material, size: V3, at: V3, rot?: V3) {
    this.add(material, new BoxGeometry(...size), at, rot);
  }
  // A box with its edges taken off.
  soft(material: Material, size: V3, at: V3, radius = 0.02, rot?: V3) {
    this.add(material, new RoundedBoxGeometry(...size, 2, Math.min(radius, Math.min(...size) * 0.49)), at, rot);
  }
  rod(material: Material, r: number, length: number, at: V3, rot?: V3, sides = 10) {
    this.add(material, new CylinderGeometry(r, r, length, sides), at, rot);
  }
  plane(material: Material, w: number, h: number, at: V3, rot?: V3) {
    this.add(material, new PlaneGeometry(w, h), at, rot);
  }
  tube(material: Material, points: V3[], r: number, segments = 24, sides = 8, tension = 0.5) {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, "catmullrom", tension);
    this.add(material, new TubeGeometry(curve, segments, r, sides));
  }

  merge() {
    return [...this.parts].map(([material, list]) => {
      const geometry = mergeGeometries(list)!;
      list.forEach((g) => g.dispose());
      return { material, geometry };
    });
  }
}

export function KitMeshes({ name, build }: { name: string; build: (kit: Kit) => void }) {
  const meshes = useMemo(() => {
    const kit = new Kit();
    build(kit);
    return kit.merge();
  }, [build]);
  useEffect(() => () => meshes.forEach((m) => m.geometry.dispose()), [meshes]);
  return (
    <group name={name}>
      {meshes.map(({ material, geometry }, i) => {
        const solid = !(material instanceof MeshBasicMaterial) && !material.transparent;
        return <mesh key={i} geometry={geometry} material={material} castShadow={solid} receiveShadow={solid} />;
      })}
    </group>
  );
}
