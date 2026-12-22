import { useEffect, useMemo, useState } from "react";
import {
  CanvasTexture,
  Color,
  DoubleSide,
  SRGBColorSpace,
  type ColorRepresentation,
  type Euler,
  type Vector3,
} from "three";
import { MeshBasicNodeMaterial, MeshStandardNodeMaterial } from "three/webgpu";
import { useDisposable } from "./useDisposable";

// Lettering as a texture on a plane. Stands in for drei's <Text>: troika's
// SDF text is built for WebGLRenderer and doesn't draw under WebGPU. Signs
// here are few, static and seen from a few metres, so a canvas is plenty.
//
// The text is centred on the group's origin, `fontSize` metres per em. A
// glow (the neon's halo) is a canvas shadow. `emissive` colours over 1 make
// the letters bloom; `standard` gives a lit, unlit-tube look instead.

const PX_PER_EM = 192;
const loadedFaces = new Map<string, Promise<string>>();

function loadFace(url: string): Promise<string> {
  let p = loadedFaces.get(url);
  if (!p) {
    const family = `canvas-text-${loadedFaces.size}`;
    const face = new FontFace(family, `url(${url})`);
    p = face
      .load()
      .then((f) => {
        document.fonts.add(f);
        return family;
      })
      .catch(() => "serif");
    loadedFaces.set(url, p);
  }
  return p;
}

interface Props {
  children: string;
  font: string;
  fontSize: number;
  lineHeight?: number;
  letterSpacing?: number; // in ems
  position?: Vector3 | [number, number, number];
  rotation?: Euler | [number, number, number];
  name?: string;
  // Unlit, bright: the colour may exceed 1 to bloom.
  emissive?: Color;
  // Or lit, like painted glass.
  standard?: { color: ColorRepresentation; roughness?: number; metalness?: number };
  glowColor?: string;
  glowBlur?: number; // in ems
  glowOpacity?: number;
}

export default function CanvasText({
  children,
  font,
  fontSize,
  lineHeight = 1,
  letterSpacing = 0,
  position,
  rotation,
  name,
  emissive,
  standard,
  glowColor,
  glowBlur = 0,
  glowOpacity = 1,
}: Props) {
  const [family, setFamily] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    loadFace(font).then((f) => live && setFamily(f));
    return () => {
      live = false;
    };
  }, [font]);

  const drawn = useMemo(() => {
    if (!family) return null;
    const lines = children.split("\n");
    const pad = Math.ceil((glowBlur + 0.15) * PX_PER_EM);
    const measure = document.createElement("canvas").getContext("2d")!;
    measure.font = `${PX_PER_EM}px "${family}"`;
    if ("letterSpacing" in measure) (measure as unknown as { letterSpacing: string }).letterSpacing = `${letterSpacing * PX_PER_EM}px`;
    const widest = Math.max(...lines.map((l) => measure.measureText(l).width));
    const lineH = lineHeight * PX_PER_EM;
    const w = Math.ceil(widest + pad * 2);
    const h = Math.ceil(lineH * lines.length + pad * 2);

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.font = measure.font;
    if ("letterSpacing" in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${letterSpacing * PX_PER_EM}px`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    const draw = () =>
      lines.forEach((l, i) => ctx.fillText(l, w / 2, pad + lineH * (i + 0.5)));
    if (glowColor && glowBlur > 0) {
      ctx.save();
      ctx.globalAlpha = glowOpacity;
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = glowBlur * PX_PER_EM;
      draw();
      ctx.restore();
    }
    draw();

    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    const material = standard
      ? new MeshStandardNodeMaterial({
          map,
          transparent: true,
          alphaTest: 0.02,
          color: standard.color,
          roughness: standard.roughness ?? 0.4,
          metalness: standard.metalness ?? 0,
          side: DoubleSide,
        })
      : new MeshBasicNodeMaterial({
          map,
          transparent: true,
          depthWrite: false,
          color: emissive ?? new Color(1, 1, 1),
          toneMapped: false,
          side: DoubleSide,
        });
    return { material, map, width: (w / PX_PER_EM) * fontSize, height: (h / PX_PER_EM) * fontSize };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [family, children, fontSize, lineHeight, letterSpacing, glowColor, glowBlur, glowOpacity, emissive, standard?.color]);
  useDisposable(drawn, () => {
    drawn?.material.dispose();
    drawn?.map.dispose();
  });

  if (!drawn) return null;
  return (
    <mesh name={name} position={position} rotation={rotation} material={drawn.material}>
      <planeGeometry args={[drawn.width, drawn.height]} />
    </mesh>
  );
}
