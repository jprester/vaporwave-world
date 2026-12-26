import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { mulberry32 } from "../cave/textures";
import { FLOOR_TILE } from "./constants";

// Canvas textures for the Intermission. Those for materials with `worldUv`
// (see motel/kit.tsx) repeat in metres: `size` is what one copy covers.

const SANS = "Helvetica, Arial, sans-serif";
const SERIF = "Didot, 'Bodoni 72', Georgia, serif";

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

function texture(c: HTMLCanvasElement, size?: [number, number]) {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 16;
  if (size) {
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(1 / size[0], 1 / size[1]);
  }
  return t;
}

// Fine speckle, for pile and weave.
function fleck(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, amount: number, count: number) {
  const r = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = r() < 0.5 ? `rgba(255,245,230,${r() * amount})` : `rgba(0,0,0,${r() * amount * 1.6})`;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

// The lobby's carpet: bands right across the room, slate, umber, lavender
// grey, with a thin line of straw. 1.5 m to the repeat.
export function makeStripeCarpet() {
  const [c, ctx] = canvas(512, 1024);
  const bands: [string, number][] = [
    ["#38302d", 18], ["#d3bd84", 4], ["#3a3340", 6], ["#4b505e", 12], ["#211d1f", 2],
    ["#8f8892", 12], ["#38302d", 15], ["#565b69", 9], ["#d3bd84", 3], ["#38302d", 7], ["#8f8892", 7], ["#3a3340", 5],
  ];
  const total = bands.reduce((n, b) => n + b[1], 0);
  let y = 0;
  for (const [color, share] of bands) {
    ctx.fillStyle = color;
    ctx.fillRect(0, y, 512, (share / total) * 1024 + 1);
    y += (share / total) * 1024;
  }
  fleck(ctx, 512, 1024, 22, 0.13, 42000);
  return texture(c, [0.75, 1.5]);
}

// The room's floor: two waves, one oxblood and one bone, locked together.
export function makeWaveFloor() {
  const [c, ctx] = canvas(1024, 1024);
  ctx.fillStyle = "#cfc0a2";
  ctx.fillRect(0, 0, 1024, 1024);
  const edge = (x: number, at: number) => at + Math.sin((x / 1024) * Math.PI * 4) * 118;
  ctx.fillStyle = "#520a10";
  for (const k of [-1, 0, 1, 2]) {
    ctx.beginPath();
    for (let x = 0; x <= 1024; x += 8) ctx.lineTo(x, edge(x, k * 512));
    for (let x = 1024; x >= 0; x -= 8) ctx.lineTo(x, edge(x, k * 512 + 256));
    ctx.fill();
  }
  fleck(ctx, 1024, 1024, 5, 0.05, 26000);
  return texture(c, [FLOOR_TILE, FLOOR_TILE]);
}

// Walnut, the grain running up.
export function makeWalnut() {
  const [c, ctx] = canvas(512, 1024);
  ctx.fillStyle = "#6b3a22";
  ctx.fillRect(0, 0, 512, 1024);
  const r = mulberry32(9);
  for (let i = 0; i < 520; i++) {
    const x = r() * 512;
    ctx.strokeStyle = r() < 0.55 ? `rgba(38,16,8,${0.08 + r() * 0.22})` : `rgba(178,108,62,${0.05 + r() * 0.16})`;
    ctx.lineWidth = 0.6 + r() * 2.6;
    ctx.beginPath();
    for (let y = 0; y <= 1024; y += 64) ctx.lineTo(x + Math.sin((y / 1024) * Math.PI * 2 + i) * 4, y);
    ctx.stroke();
  }
  return texture(c, [0.6, 1.4]);
}

export function makeGranite() {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = "#4a4745";
  ctx.fillRect(0, 0, 256, 256);
  fleck(ctx, 256, 256, 3, 0.4, 9000);
  return texture(c, [0.6, 0.6]);
}

// Velvet: nothing but a slight streakiness down the nap.
export function makeVelvet() {
  const [c, ctx] = canvas(512, 512);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 512, 512);
  const r = mulberry32(14);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(0,0,0,${r() * 0.1})`;
    ctx.fillRect(r() * 512, 0, 1 + r() * 3, 512);
  }
  return texture(c, [1, 1]);
}

// What light there is falls from above and dies away toward the floor.
export function makeDrapeGlow() {
  const [c, ctx] = canvas(4, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#050101");
  g.addColorStop(0.35, "#4a0d10");
  g.addColorStop(0.7, "#7c161a");
  g.addColorStop(1, "#2a0608");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  return texture(c);
}

// The ceiling's tray, lit from a slot all round its edge.
export function makeTrayGlow(w: number, l: number) {
  const [c, ctx] = canvas(256, 1024);
  ctx.fillStyle = "#4d4030";
  ctx.fillRect(0, 0, 256, 1024);
  ctx.globalCompositeOperation = "lighter";
  const reach = 1.25; // metres
  const side = (x0: number, y0: number, x1: number, y1: number) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "rgba(255,196,92,0.95)");
    g.addColorStop(0.3, "rgba(214,150,66,0.5)");
    g.addColorStop(1, "rgba(120,80,40,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 1024);
  };
  const [rx, ry] = [(reach / w) * 256, (reach / l) * 1024];
  side(0, 0, rx, 0);
  side(256, 0, 256 - rx, 0);
  side(0, 0, 0, ry);
  side(0, 1024, 0, 1024 - ry);
  return texture(c);
}

// A soft round blot: shadow under furniture, or light on a floor.
export function makeBlot() {
  const [c, ctx] = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.55, "rgba(255,255,255,0.72)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return texture(c);
}

// Light spilling from under the wall: bright at the wall (v = 1), then gone.
export function makeSpill() {
  const [c, ctx] = canvas(4, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "rgba(255,255,255,0.9)");
  g.addColorStop(0.3, "rgba(255,255,255,0.35)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 128);
  return texture(c);
}

export interface Line {
  text: string;
  size: number;
  y: number; // 0 to 1, from the top
  serif?: boolean;
  spacing?: number;
}
// A printed or engraved sign. Lines too long for it are set smaller.
export function drawSign(
  ctx: CanvasRenderingContext2D,
  lines: Line[],
  { bg, fg, border }: { bg: string; fg: string; border?: string },
) {
  const { width: w, height: h } = ctx.canvas;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 5;
    ctx.strokeRect(14, 14, w - 28, h - 28);
  }
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const { text, size, y, serif, spacing = 0 } of lines) {
    let px = size;
    const set = () => {
      ctx.font = `${px}px ${serif ? SERIF : SANS}`;
      ctx.letterSpacing = `${spacing * px}px`;
    };
    set();
    while (ctx.measureText(text).width > w * 0.86 && px > 8) {
      px -= 2;
      set();
    }
    ctx.fillText(text, w / 2, y * h);
  }
  ctx.letterSpacing = "0px";
}
export function makeSign(w: number, h: number, lines: Line[], colors: { bg: string; fg: string; border?: string }) {
  const [c, ctx] = canvas(w, h);
  drawSign(ctx, lines, colors);
  return texture(c);
}

// The sign on the stand, redrawn for every room.
export function makeIntervalSign() {
  const [c, ctx] = canvas(512, 768);
  const map = texture(c);
  const show = (minutes: number) => {
    drawSign(
      ctx,
      [
        { text: "INTERVAL", size: 78, y: 0.16, serif: true, spacing: 0.08 },
        { text: "The performance", size: 36, y: 0.3, serif: true },
        { text: "will resume in", size: 36, y: 0.36, serif: true },
        { text: String(minutes).replace("-", "−"), size: 230, y: 0.59, serif: true },
        { text: Math.abs(minutes) === 1 ? "MINUTE" : "MINUTES", size: 46, y: 0.8, serif: true, spacing: 0.12 },
        { text: "Please return to your seats", size: 26, y: 0.9, serif: true },
      ],
      { bg: "#e9dfc8", fg: "#3d0c10", border: "#7a1a1e" },
    );
    map.needsUpdate = true;
  };
  return { map, show };
}
