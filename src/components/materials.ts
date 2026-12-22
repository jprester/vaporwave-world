import { RepeatWrapping, SRGBColorSpace } from "three";
import type { Texture } from "three";
import { tsl, type N } from "./tsl";

// The glazed Tiles105 set used by the platform and the pedestal.
export const TILE_TEXTURE_PATHS = [
  "/textures/wall/bahtroom-walls2/Tiles105_2K-JPG_Color.jpg",
  "/textures/wall/bahtroom-walls2/Tiles105_2K-JPG_NormalGL.jpg",
  "/textures/wall/bahtroom-walls2/Tiles105_1K-JPG_Roughness_cr.jpg",
];

// For the island's tiles, tinted a pale pink: 1 on the tile, 0 in the grout,
// which the colour map only hints at.
export function tileMask(): N {
  return tsl.smoothstep(0.42, 0.66, tsl.materialColor.g);
}

// The tile's colour with its grout darkened, for a crisp grid.
export function darkGrout(): N {
  return tsl.materialColor.mul(tsl.mix(0.42, 1, tileMask()));
}

export function configureRepeatingTexture(
  texture: Texture,
  repeatX: number,
  repeatY: number,
  isColorMap = false,
  offsetX = 0,
  offsetY = 0,
) {
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.offset.set(offsetX, offsetY);
  texture.anisotropy = 8;
  if (isColorMap) {
    texture.colorSpace = SRGBColorSpace;
  }
  texture.needsUpdate = true;

  return texture;
}

// Disposes a tiled material together with its cloned map textures. The maps
// are per-material clones (see makeTiledMaterial), so they must be disposed
// individually or they leak GPU resources when the material goes away.
export function disposeTiledMaterial(material: {
  map: Texture | null;
  normalMap: Texture | null;
  roughnessMap: Texture | null;
  dispose: () => void;
}) {
  material.map?.dispose();
  material.normalMap?.dispose();
  material.roughnessMap?.dispose();
  material.dispose();
}