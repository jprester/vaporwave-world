import { useEffect, useMemo } from "react";
import { useGLTF, useTexture } from "@react-three/drei";
import {
  CanvasTexture,
  Color,
  DoubleSide,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type Material,
  type Mesh,
} from "three";
import { CONCOURSE_PHOTO, createConcourseMaterial } from "./concourseMaterial";

// A shopping-centre entrance: a pair of bronze and brass glass doors (modelled
// in scripts/models/build.py), whose pull handles are the two halves of a
// setting sun, the centre's name in vinyl on the glass and a "closed" card
// hanging inside. One stands in each world and leads to the mall, which is
// what you see through the glass (concourseMaterial.ts): the concourse at
// night, with a few signs still lit. On the island the door stands on its
// own, so the mall is there from behind too.
//
// Inside the mall the same door, without the night behind it, is the travel
// agency's shop door.

const ENTRANCE_VINYL = ["THE AGORA", "SHOPPING & LEISURE", "OPEN 7 DAYS · 10–21"];

export const MALL_DOOR_WIDTH = 2.3;
export const MALL_DOOR_HEIGHT = 3.2;
// The middle of each leaf's glass, and just in front of its panes (which are
// at z = ±0.02, with the card and the night between them).
const LEAF_X = 0.528;
const VINYL_Z = 0.024;
// Its y starts at the floor, as concourseMaterial expects.
const NIGHT_PLANE = new PlaneGeometry(MALL_DOOR_WIDTH - 0.04, MALL_DOOR_HEIGHT - 0.04).translate(
  0,
  MALL_DOOR_HEIGHT / 2,
  0,
);
// Enough light of its own for the lettering to read against the neon.
const LETTER_GLOW = new Color(0.5, 0.42, 0.4);
const DOOR_MODEL = "/models/furniture/mall-door.glb";

interface Props {
  x: number;
  y?: number;
  z: number;
  // Unit vector out of the door's front face, on the XZ plane.
  normal: [number, number];
  // The vinyl lettering: a name on the transom and a small block of text on
  // the right-hand leaf.
  transom?: string;
  vinyl?: string[];
  // The card hanging inside the left leaf, or none.
  card?: string | null;
  // Show the dark concourse behind the glass (in a wall, or freestanding) or
  // leave the glass clear (a shop door in the mall).
  night?: boolean;
}

export default function MallDoor({
  x,
  y = 0,
  z,
  normal,
  transom = "THE AGORA",
  vinyl = ENTRANCE_VINYL,
  card = "SORRY, WE'RE CLOSED",
  night = true,
}: Props) {
  const { nodes } = useGLTF(DOOR_MODEL);
  const concourse = useTexture(CONCOURSE_PHOTO);
  // Compare the lettering by content, so a fresh array doesn't rebuild it.
  const vinylKey = vinyl.join("\n");
  const m = useMemo(() => {
    const bronze = new MeshStandardMaterial({
      color: "#5b4a3d",
      metalness: 0.4,
      roughness: 0.38,
    });
    const brass = new MeshStandardMaterial({
      color: "#d9a860",
      metalness: 0.5,
      roughness: 0.28,
    });
    const seal = new MeshStandardMaterial({ color: "#141316", roughness: 0.8 });
    const glass = new MeshStandardMaterial({
      color: "#a9c4d4",
      metalness: 0.4,
      roughness: 0.04,
      transparent: true,
      opacity: night ? 0.22 : 0.12,
      depthWrite: false,
      side: DoubleSide,
    });
    const transomVinyl = new MeshStandardMaterial({
      map: vinylTexture([transom], 1024, 160, 92),
      emissive: LETTER_GLOW,
      transparent: true,
      alphaTest: 0.3,
      roughness: 0.6,
      side: DoubleSide,
    });
    const leafVinyl = new MeshStandardMaterial({
      map: vinylTexture(vinylKey.split("\n"), 512, 256, 34),
      emissive: LETTER_GLOW,
      transparent: true,
      alphaTest: 0.3,
      roughness: 0.6,
      side: DoubleSide,
    });
    const closed = card
      ? new MeshStandardMaterial({ map: cardTexture(card), roughness: 0.7 })
      : null;
    const backing = night
      ? createConcourseMaterial(concourse)
      : null;
    return { bronze, brass, seal, glass, transomVinyl, leafVinyl, closed, backing };
  }, [transom, vinylKey, card, night, concourse]);

  useEffect(
    () => () =>
      Object.values(m).forEach((mat) => {
        if (!mat) return;
        if ("map" in mat) mat.map?.dispose();
        mat.dispose();
      }),
    [m],
  );

  const part = (name: string, material: Material) => {
    const mesh = nodes[name] as Mesh;
    return (
      <mesh
        geometry={mesh.geometry}
        position={mesh.position}
        quaternion={mesh.quaternion}
        scale={mesh.scale}
        material={material}
        castShadow={name === "Bronze" || name === "Brass"}
      />
    );
  };
  const [nx, nz] = normal;
  return (
    <group
      name="mall-door"
      position={[x, y, z]}
      rotation={[0, Math.atan2(nx, nz), 0]}>
      {part("Bronze", m.bronze)}
      {part("Brass", m.brass)}
      {part("Seal", m.seal)}
      {part("Glass", m.glass)}
      <mesh
        position={[0, 2.825, VINYL_Z]}
        material={m.transomVinyl}>
        <planeGeometry args={[1.9, 0.3]} />
      </mesh>
      <mesh position={[LEAF_X, 1.72, VINYL_Z]} material={m.leafVinyl}>
        <planeGeometry args={[0.8, 0.4]} />
      </mesh>
      {m.closed && (
        <group position={[-LEAF_X, 1.72, 0.012]} rotation={[0, 0, 0.04]}>
          <mesh material={m.closed}>
            <planeGeometry args={[0.42, 0.21]} />
          </mesh>
          <mesh position={[0, 0.25, 0]} material={m.seal}>
            <boxGeometry args={[0.004, 0.3, 0.004]} />
          </mesh>
        </group>
      )}
      {m.backing && (
        <mesh geometry={NIGHT_PLANE} material={m.backing} />
      )}
    </group>
  );
}

useGLTF.preload(DOOR_MODEL);
useTexture.preload(CONCOURSE_PHOTO);

// White vinyl lettering, centred, one size for the first line and smaller
// for the rest.
function vinylTexture(lines: string[], w: number, h: number, size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f2efe8";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const rowH = h / (lines.length + 0.4);
  lines.forEach((line, i) => {
    const px = i === 0 ? size : Math.round(size * 0.62);
    const font = (size: number) =>
      `${i === 0 ? "600" : "400"} ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    ctx.font = font(px);
    // Letter-spaced capitals, the way shopfront vinyl is cut, shrunk to fit.
    ctx.letterSpacing = `${Math.round(px * 0.18)}px`;
    const fit = Math.min(1, (w * 0.94) / ctx.measureText(line).width);
    if (fit < 1) {
      ctx.font = font(Math.floor(px * fit));
      ctx.letterSpacing = `${Math.round(px * fit * 0.18)}px`;
    }
    ctx.fillText(line, w / 2, rowH * (i + 0.7));
  });
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function cardTexture(text: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#efe9dc";
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = "#b8324a";
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 112);
  ctx.fillStyle = "#b8324a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Two lines: broken at the comma, or else at the space nearest the middle.
  const spaces = [...text.matchAll(/ /g)].map((m) => m.index);
  const comma = text.indexOf(", ") + 1;
  const mid = text.length / 2;
  const at = comma || spaces.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
  const lines = at ? [text.slice(0, at), text.slice(at + 1)] : [text];
  ctx.font = 'bold 30px "Helvetica Neue", Helvetica, Arial, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, 128, lines.length > 1 ? 46 + i * 38 : 64, 224));
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  return t;
}
