import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { mulberry32 } from "../cave/textures";

// Procedural pictures and printed matter for the planetarium, drawn to
// canvases when the world mounts. The dome's sky itself is a shader
// (PlanetariumWorld); what is drawn here is the chart the projector lays over
// it: the constellations, their names, and the island's skyline round the
// horizon.

const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const ROUND = '"Avenir Next", "Trebuchet MS", "Helvetica Neue", Arial, sans-serif';
const MONO = '"Courier New", Courier, monospace';

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

function tex(c: HTMLCanvasElement, repeat?: [number, number]) {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

// Set the largest font up to `size` at which `text` fits in `maxW`.
function fit(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number, family = SANS, weight = "bold") {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(text).width > maxW && s > 8) {
    s -= 1;
    ctx.font = `${weight} ${s}px ${family}`;
  }
  return s;
}

// ── The carpet ───────────────────────────────────────────────────────────
// Cinema carpet: near-black, with neon squiggles, rings, triangles and
// sparks. Every shape is drawn wrapped, so the tile is seamless.
export function makeCarpetTexture(repeat: [number, number]) {
  const S = 512;
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = "#150b22";
  ctx.fillRect(0, 0, S, S);
  const rnd = mulberry32(1987);
  // A faint pile.
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = `rgba(${rnd() < 0.5 ? "70,40,110" : "10,5,18"},${0.25 + rnd() * 0.3})`;
    ctx.fillRect(rnd() * S, rnd() * S, 1.5, 1.5);
  }
  const colors = ["#ff4fb4", "#3fe6d8", "#ffd34f", "#a77bff"];
  const wrapped = (draw: () => void) => {
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        ctx.save();
        ctx.translate(ox, oy);
        draw();
        ctx.restore();
      }
    }
  };
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = 0; i < 34; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const col = colors[Math.floor(rnd() * colors.length)];
    const kind = rnd();
    const rot = rnd() * Math.PI * 2;
    const size = 14 + rnd() * 22;
    wrapped(() => {
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 4;
      if (kind < 0.35) {
        // A squiggle.
        ctx.beginPath();
        for (let k = 0; k <= 24; k++) {
          const t = k / 24;
          const px = (t - 0.5) * size * 2.6;
          const py = Math.sin(t * Math.PI * 3) * size * 0.35;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      } else if (kind < 0.55) {
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.45, 0, Math.PI * 2);
        ctx.stroke();
      } else if (kind < 0.75) {
        ctx.beginPath();
        ctx.moveTo(0, -size * 0.55);
        ctx.lineTo(size * 0.5, size * 0.35);
        ctx.lineTo(-size * 0.5, size * 0.35);
        ctx.closePath();
        ctx.stroke();
      } else {
        // A four-pointed spark.
        ctx.beginPath();
        const r = size * 0.5;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const rr = k % 2 === 0 ? r : r * 0.22;
          ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
      }
    });
  }
  // Small dots.
  for (let i = 0; i < 90; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const col = colors[Math.floor(rnd() * colors.length)];
    wrapped(() => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, 2 + rnd() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  return tex(c, repeat);
}

// The foyer's walls: deep violet flock with a faint pattern of small stars.
export function makeWallTexture(repeat: [number, number]) {
  const S = 256;
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = "#2a1846";
  ctx.fillRect(0, 0, S, S);
  const rnd = mulberry32(47);
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = `rgba(${rnd() < 0.5 ? "60,36,96" : "28,14,48"},0.5)`;
    ctx.fillRect(rnd() * S, rnd() * S, 2, 2);
  }
  ctx.fillStyle = "rgba(255,170,220,0.35)";
  for (const [x, y] of [
    [64, 64],
    [192, 192],
  ]) {
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
      const r = k % 2 === 0 ? 9 : 3.5;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  }
  return tex(c, repeat);
}

// The dome's lower wall: dark acoustic fabric in vertical panels.
export function makeFabricTexture(repeat: [number, number]) {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = "#1d1230";
  ctx.fillRect(0, 0, 256, 256);
  const rnd = mulberry32(11);
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = `rgba(${rnd() < 0.5 ? "48,30,74" : "12,6,22"},0.5)`;
    ctx.fillRect(rnd() * 256, rnd() * 256, 1, 3);
  }
  ctx.fillStyle = "#0e0818";
  ctx.fillRect(0, 0, 4, 256);
  return tex(c, repeat);
}

// ── The sky chart ────────────────────────────────────────────────────────
// An equirectangular overlay for the dome: u is the azimuth (0.5 = north,
// increasing to the east), v the elevation (0 at the horizon, 1 at the
// zenith). Alpha is coverage: the shader mixes the dome toward this colour
// by it, so the skyline is opaque black and the lines are bright.

export const CHART_W = 4096;
export const CHART_H = 1024;
const PX_PER_DEG = CHART_W / 360;

function azToX(az: number) {
  return ((az + 180) / 360) * CHART_W;
}
function elToY(el: number) {
  return CHART_H - (el / 90) * CHART_H;
}

// A figure in local sky degrees (x east, y up) round (az0, el0), converted
// to chart pixels, stretching x by 1/cos(el) so it keeps its shape on the
// dome.
function project(az0: number, el0: number, x: number, y: number): [number, number] {
  const el = el0 + y;
  const az = az0 + x / Math.cos((el * Math.PI) / 180);
  return [azToX(az), elToY(el)];
}

interface Figure {
  name: string;
  az: number;
  el: number;
  stars: [number, number][];
  lines: [number, number][];
  // Where the name goes, below the figure, in local degrees.
  labelY?: number;
}

function ring(cx: number, cy: number, r: number, n: number, start = 0): [number, number][] {
  return Array.from({ length: n }, (_, k) => {
    const a = start + (k / n) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as [number, number];
  });
}
function loop(from: number, n: number): [number, number][] {
  return Array.from({ length: n }, (_, k) => [from + k, from + ((k + 1) % n)] as [number, number]);
}

// The constellations over Plato's Cove are its own inventory.
export const FIGURES: Figure[] = [
  {
    name: "THE WAVER",
    az: -8,
    el: 34,
    stars: [
      [0, 13], // head
      [0, 10.5], // neck
      [-2.6, 9.6], // shoulders
      [2.6, 9.6],
      [5.2, 13], // raised arm
      [6.4, 17.2], // waving hand
      [-3.4, 4.6], // the other arm, down
      [-2.1, 3.4], // hips
      [2.1, 3.4],
      [-1.6, -5.5], // feet
      [1.8, -5.5],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [1, 3],
      [3, 4],
      [4, 5],
      [2, 6],
      [2, 7],
      [3, 8],
      [7, 8],
      [7, 9],
      [8, 10],
    ],
  },
  (() => {
    const box: [number, number][] = [
      [-8, 0],
      [8, 0],
      [8, 8],
      [-8, 8],
    ];
    const handle: [number, number][] = [
      [-4.5, 10.5],
      [4.5, 10.5],
    ];
    const left = ring(-4, 4, 2.4, 6, Math.PI / 6);
    const right = ring(4, 4, 2.4, 6, Math.PI / 6);
    return {
      name: "THE BOOMBOX",
      az: 38,
      el: 24,
      stars: [...box, ...handle, ...left, ...right],
      lines: [
        ...loop(0, 4),
        [3, 4],
        [4, 5],
        [5, 2],
        ...loop(6, 6),
        ...loop(12, 6),
      ] as [number, number][],
      labelY: -3,
    };
  })(),
  {
    // The bust, in profile, with its rays.
    name: "HELIOS",
    az: -52,
    el: 52,
    stars: [
      [-2, -5], // base of the neck
      [2.4, -5],
      [2.6, 0], // chin
      [4.2, 2.6], // nose
      [3, 4.6], // brow
      [1.4, 7.4], // crown
      [-2.6, 6], // back of the head
      [-3.2, 1],
      [0, 10.5], // rays
      [-4.4, 9.6],
      [4.4, 10],
      [-6.6, 5],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 0],
      [5, 8],
      [6, 9],
      [4, 10],
      [7, 11],
    ],
  },
  (() => {
    const arch = Array.from({ length: 7 }, (_, k) => {
      const a = Math.PI - (k / 6) * Math.PI;
      return [Math.cos(a) * 3.6, 10 + Math.sin(a) * 3.6] as [number, number];
    });
    return {
      name: "THE DOOR",
      az: 82,
      el: 30,
      stars: [[-3.6, -2], ...arch, [3.6, -2], [0, -2]],
      lines: [
        [0, 1],
        ...arch.slice(0, -1).map((_, k) => [1 + k, 2 + k] as [number, number]),
        [7, 8],
        [8, 9],
        [9, 0],
        [9, 4],
      ],
    };
  })(),
  {
    name: "THE COLUMNS",
    az: 142,
    el: 32,
    stars: [
      [-6, -4],
      [-6, 10],
      [-3, 10],
      [-3, -4],
      [3, -4],
      [3, 10],
      [6, 10],
      [6, -4],
      [-7.5, 11.5],
      [7.5, 11.5],
    ],
    lines: [
      [0, 1],
      [2, 3],
      [4, 5],
      [6, 7],
      [8, 1],
      [2, 5],
      [6, 9],
      [8, 9],
    ],
  },
  {
    name: "THE PALM",
    az: -128,
    el: 30,
    stars: [
      [1.5, -6],
      [0.6, 0],
      [-0.8, 6],
      [-1.4, 11], // crown
      [-8, 9],
      [-5, 15],
      [2, 16],
      [6.5, 11.5],
      [5, 6.5],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [3, 5],
      [3, 6],
      [3, 7],
      [3, 8],
    ],
  },
  {
    // A small ring low in the west, over the sunset.
    name: "THE GOLDEN HOUR",
    az: -100,
    el: 24,
    stars: ring(0, 2.5, 3.2, 8, Math.PI / 8),
    lines: loop(0, 8),
    labelY: -3.2,
  },
];

// Where the moon should be, and isn't.
export const MOON_AZ = 14;
export const MOON_EL = 64;

export function makeSkyChartTexture() {
  const [c, ctx] = canvas(CHART_W, CHART_H);
  ctx.clearRect(0, 0, CHART_W, CHART_H);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Draw something three times, wrapped round the seam at the south.
  const wrapped = (draw: (ox: number) => void) => {
    for (const ox of [-CHART_W, 0, CHART_W]) draw(ox);
  };

  const label = (text: string, az: number, el: number, size: number, color: string, alpha = 0.9) => {
    const squeeze = Math.cos((el * Math.PI) / 180);
    wrapped((ox) => {
      ctx.save();
      ctx.translate(azToX(az) + ox, elToY(el));
      ctx.scale(1 / Math.max(0.2, squeeze), 1);
      ctx.font = `600 ${size}px ${ROUND}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      // Letter-spaced, as projected captions are.
      const spaced = text.split("").join(" ");
      ctx.fillText(spaced, 0, 0);
      ctx.restore();
    });
  };

  // The figures.
  for (const f of FIGURES) {
    const pts = f.stars.map(([x, y]) => project(f.az, f.el, x, y));
    wrapped((ox) => {
      ctx.strokeStyle = "rgba(90,240,225,0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (const [a, b] of f.lines) {
        ctx.moveTo(pts[a][0] + ox, pts[a][1]);
        ctx.lineTo(pts[b][0] + ox, pts[b][1]);
      }
      ctx.stroke();
      for (const [x, y] of pts) {
        const g = ctx.createRadialGradient(x + ox, y, 0, x + ox, y, 9);
        g.addColorStop(0, "rgba(255,255,255,1)");
        g.addColorStop(0.35, "rgba(200,255,250,0.9)");
        g.addColorStop(1, "rgba(120,255,240,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x + ox, y, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    const minY = Math.min(...f.stars.map(([, y]) => y));
    label(f.name, f.az, f.el + (f.labelY ?? minY - 3), 30, "#bffcf4");
  }

  // The moon: a dashed circle where it goes, and a note.
  {
    const r = 5.5 * PX_PER_DEG;
    const squeeze = Math.cos((MOON_EL * Math.PI) / 180);
    wrapped((ox) => {
      ctx.save();
      ctx.translate(azToX(MOON_AZ) + ox, elToY(MOON_EL));
      ctx.scale(1 / squeeze, 1);
      ctx.setLineDash([14, 12]);
      ctx.strokeStyle = "rgba(255,200,235,0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
    label("MOON", MOON_AZ, MOON_EL, 34, "#ffd6ee");
    label("ON CALL — SEE LIGHT & POWER", MOON_AZ, MOON_EL - 8, 22, "#ffd6ee", 0.85);
  }

  // Compass points and the ecliptic's one fixed event, just above the
  // skyline.
  for (const [t, az] of [
    ["N", 0],
    ["E", 90],
    ["S", 180],
    ["W", -90],
  ] as [string, number][]) {
    label(t, az, 12.5, 40, "#ff9fd2");
  }
  label("SUNSET · HELD", -90, 9.6, 22, "#ffd0a8", 0.85);

  // The skyline: the island, all the way round, in silhouette. The sea
  // first, a flat dark band at the very bottom; then the island's things
  // standing on it.
  ctx.fillStyle = "rgba(6,4,14,1)";
  ctx.fillRect(0, elToY(1.6), CHART_W, CHART_H - elToY(1.6));
  const base = elToY(1.6);
  const deg = PX_PER_DEG;
  const rnd = mulberry32(18);
  // A palm: a tapering, curving trunk and a crown of drooping fronds, each
  // a leaf shape that swells and narrows along an arc.
  const palm = (x: number, h: number, lean: number) => {
    const tx = x + lean;
    const ty = base - h;
    const steps = 16;
    ctx.beginPath();
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const px = x + lean * t * t;
      const w = (0.45 - 0.22 * t) * deg;
      if (k === 0) ctx.moveTo(px - w, base - h * t);
      else ctx.lineTo(px - w, base - h * t);
    }
    for (let k = steps; k >= 0; k--) {
      const t = k / steps;
      ctx.lineTo(x + lean * t * t + (0.45 - 0.22 * t) * deg, base - h * t);
    }
    ctx.closePath();
    ctx.fill();
    const fronds = 10;
    for (let f = 0; f < fronds; f++) {
      const dir = f < fronds / 2 ? -1 : 1;
      const spread = (f % Math.ceil(fronds / 2)) / Math.ceil(fronds / 2);
      const len = h * (0.42 + rnd() * 0.12);
      // Out, up a little, then down.
      // Upper fronds reach out and up before they fall; lower ones hang.
      const ex = tx + dir * len * (0.95 - 0.35 * spread) * (0.85 + rnd() * 0.3);
      const ey = ty + len * (0.05 + 0.85 * spread);
      const cx = tx + dir * len * (0.55 - 0.15 * spread);
      const cy = ty - len * (0.5 - 0.35 * spread);
      const left: [number, number][] = [];
      const right: [number, number][] = [];
      for (let k = 0; k <= 12; k++) {
        const t = k / 12;
        const px = (1 - t) * (1 - t) * tx + 2 * (1 - t) * t * cx + t * t * ex;
        const py = (1 - t) * (1 - t) * ty + 2 * (1 - t) * t * cy + t * t * ey;
        const dx = 2 * (1 - t) * (cx - tx) + 2 * t * (ex - cx);
        const dy = 2 * (1 - t) * (cy - ty) + 2 * t * (ey - cy);
        const l = Math.hypot(dx, dy) || 1;
        const w = Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.5 * deg;
        left.push([px - (dy / l) * w, py + (dx / l) * w]);
        right.push([px + (dy / l) * w, py - (dx / l) * w]);
      }
      ctx.beginPath();
      left.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      right.reverse().forEach(([px, py]) => ctx.lineTo(px, py));
      ctx.closePath();
      ctx.fill();
    }
  };
  const column = (x: number, h: number) => {
    ctx.fillRect(x - 0.5 * deg, base - h, deg, h);
    ctx.fillRect(x - 0.8 * deg, base - h - 0.35 * deg, 1.6 * deg, 0.35 * deg);
    ctx.fillRect(x - 0.8 * deg, base - 0.3 * deg, 1.6 * deg, 0.3 * deg);
  };
  const statue = (x: number) => {
    // A plinth and a figure with one arm up.
    ctx.fillRect(x - 1.2 * deg, base - 1.6 * deg, 2.4 * deg, 1.6 * deg);
    const b = base - 1.6 * deg;
    ctx.beginPath();
    ctx.moveTo(x - 0.7 * deg, b);
    ctx.lineTo(x - 0.5 * deg, b - 3.6 * deg);
    ctx.lineTo(x - 0.8 * deg, b - 4.6 * deg);
    ctx.lineTo(x + 0.8 * deg, b - 4.6 * deg);
    ctx.lineTo(x + 1.6 * deg, b - 6.2 * deg);
    ctx.lineTo(x + 2.0 * deg, b - 6.0 * deg);
    ctx.lineTo(x + 1.0 * deg, b - 4.0 * deg);
    ctx.lineTo(x + 0.5 * deg, b - 3.6 * deg);
    ctx.lineTo(x + 0.7 * deg, b);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, b - 5.2 * deg, 0.55 * deg, 0, Math.PI * 2);
    ctx.fill();
  };
  const bust = (x: number) => {
    // Helios, waist-deep in the sea.
    ctx.beginPath();
    ctx.moveTo(x - 3 * deg, base);
    ctx.quadraticCurveTo(x - 3.2 * deg, base - 3 * deg, x - 1.5 * deg, base - 3.4 * deg);
    ctx.quadraticCurveTo(x - 2.4 * deg, base - 7.5 * deg, x, base - 8 * deg);
    ctx.quadraticCurveTo(x + 2.6 * deg, base - 7.6 * deg, x + 2.4 * deg, base - 5 * deg);
    ctx.lineTo(x + 3 * deg, base - 4.2 * deg);
    ctx.lineTo(x + 2.2 * deg, base - 3.6 * deg);
    ctx.quadraticCurveTo(x + 3.6 * deg, base - 3 * deg, x + 3.4 * deg, base);
    ctx.closePath();
    ctx.fill();
  };
  const doorway = (x: number) => {
    ctx.beginPath();
    ctx.moveTo(x - 1.3 * deg, base);
    ctx.lineTo(x - 1.3 * deg, base - 3 * deg);
    ctx.arc(x, base - 3 * deg, 1.3 * deg, Math.PI, 0);
    ctx.lineTo(x + 1.3 * deg, base);
    ctx.closePath();
    ctx.fill();
  };
  const boombox = (x: number) => {
    ctx.fillRect(x - 1.6 * deg, base - 1.6 * deg, 3.2 * deg, 1.6 * deg);
    ctx.fillRect(x - 0.9 * deg, base - 2.1 * deg, 1.8 * deg, 0.25 * deg);
  };
  ctx.fillStyle = "rgba(6,4,14,1)";
  ctx.strokeStyle = "rgba(6,4,14,1)";
  // The island is a low strip all the way round: a platform edge.
  ctx.fillRect(0, base - 0.5 * deg, CHART_W, 0.5 * deg);
  // Things, by azimuth.
  const at = (az: number) => azToX(az);
  for (const az of [-150, -118, -104, -72, -40, 24, 66, 112, 128, 164]) {
    palm(at(az), (6 + rnd() * 4) * deg, (rnd() - 0.5) * 3 * deg);
  }
  for (const az of [-26, -22, 52, 56, 150, 154, -170, -166]) column(at(az), 5.5 * deg);
  statue(at(-6));
  bust(at(-60));
  doorway(at(8));
  boombox(at(96));
  // The sign's frame on two posts.
  ctx.fillRect(at(120) - 3 * deg, base - 5.6 * deg, 6 * deg, 1.8 * deg);
  ctx.fillRect(at(120) - 2.6 * deg, base - 4 * deg, 0.25 * deg, 4 * deg);
  ctx.fillRect(at(120) + 2.35 * deg, base - 4 * deg, 0.25 * deg, 4 * deg);

  const t = tex(c);
  t.wrapS = RepeatWrapping;
  return t;
}

// ── The star projector ───────────────────────────────────────────────────
// A star ball's skin: black, pierced all over with lenses.
export function makeStarBallTexture() {
  const [c, ctx] = canvas(512, 256);
  ctx.fillStyle = "#0b0a10";
  ctx.fillRect(0, 0, 512, 256);
  const rnd = mulberry32(9000);
  for (let i = 0; i < 520; i++) {
    const y = 10 + rnd() * 236;
    const x = rnd() * 512;
    const r = 1.2 + rnd() * 2.4;
    ctx.fillStyle = rnd() < 0.15 ? "#ffd6f0" : "#d8f2ff";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Panel seams.
  ctx.strokeStyle = "#26232e";
  ctx.lineWidth = 3;
  for (let k = 0; k < 8; k++) {
    ctx.beginPath();
    ctx.moveTo((k * 512) / 8, 0);
    ctx.lineTo((k * 512) / 8, 256);
    ctx.stroke();
  }
  return tex(c);
}

// ── Printed matter ───────────────────────────────────────────────────────

export function makeTextPanel(
  lines: { text: string; size: number; color?: string; font?: string; weight?: string; gap?: number }[],
  { w = 512, h = 512, bg = "#1b1030", fg = "#f6e8ff", border }: { w?: number; h?: number; bg?: string; fg?: string; border?: string } = {},
) {
  const [c, ctx] = canvas(w, h);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = Math.max(4, w / 90);
    ctx.strokeRect(w * 0.03, h * 0.03, w * 0.94, h * 0.94);
  }
  const total = lines.reduce((s, l) => s + l.size * (l.gap ?? 1.45), 0);
  let y = (h - total) / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (const l of lines) {
    ctx.fillStyle = l.color ?? fg;
    fit(ctx, l.text, w * 0.86, l.size, l.font ?? SANS, l.weight ?? "bold");
    ctx.fillText(l.text, w / 2, y);
    y += l.size * (l.gap ?? 1.45);
  }
  return tex(c);
}

// The booth's price board: white letters pushed into a black peg board.
export function makePriceBoardTexture() {
  const W = 768;
  const H = 640;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = "#121014";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  ctx.lineWidth = 2;
  for (let y = 12; y < H; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.fillStyle = "#f4f0f8";
  ctx.textBaseline = "top";
  ctx.textAlign = "center";
  fit(ctx, "AGORA PLANETARIUM", W * 0.9, 50);
  ctx.fillStyle = "#ff8fcf";
  ctx.fillText("AGORA PLANETARIUM", W / 2, 34);
  ctx.fillStyle = "#f4f0f8";
  ctx.font = `bold 38px ${SANS}`;
  ctx.fillText("NOW SHOWING:  NIGHT", W / 2, 110);
  ctx.font = `500 26px ${SANS}`;
  ctx.fillText("CONTINUOUS PERFORMANCES · LAST SHOW 18:47", W / 2, 162);
  const rows: [string, string][] = [
    ["ADULTS", "1 EVENING"],
    ["CHILDREN", "½ EVENING"],
    ["SENIORS", "ANY EVENING"],
    ["RUNNING TIME", "UNTIL MORNING*"],
    ["MOON", "SUBJECT TO AVAILABILITY"],
  ];
  ctx.font = `bold 34px ${MONO}`;
  rows.forEach(([k, v], i) => {
    const y = 236 + i * 56;
    ctx.textAlign = "left";
    ctx.fillText(k, 56, y);
    ctx.textAlign = "right";
    ctx.fillText(v, W - 56, y);
    ctx.textAlign = "left";
    const kw = ctx.measureText(k).width;
    ctx.textAlign = "right";
    const vw = ctx.measureText(v).width;
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(244,240,248,0.45)";
    let x = 56 + kw + 14;
    while (x < W - 56 - vw - 20) {
      ctx.fillText(".", x, y);
      x += 18;
    }
    ctx.fillStyle = "#f4f0f8";
  });
  ctx.textAlign = "center";
  ctx.font = `500 24px ${SANS}`;
  ctx.fillStyle = "#cbbfe0";
  ctx.fillText("*MORNING NOT INCLUDED", W / 2, H - 60);
  return tex(c);
}

// The console's cue sheet, on a clipboard.
export function makeCueSheetTexture() {
  const W = 512;
  const H = 704;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = "#f3efe4";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#2a2433";
  ctx.textBaseline = "top";
  ctx.font = `bold 34px ${SANS}`;
  ctx.fillText("SHOW: NIGHT", 36, 70);
  ctx.font = `500 20px ${SANS}`;
  ctx.fillText("RUNS CONTINUOUSLY · OPERATOR TO STAY", 36, 114);
  ctx.fillText("IN THE BOOTH AT ALL TIMES", 36, 140);
  ctx.strokeStyle = "#2a2433";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(36, 182);
  ctx.lineTo(W - 36, 182);
  ctx.stroke();
  const cues: [string, string, string][] = [
    ["1", "HOUSE LIGHTS DOWN", "DONE"],
    ["2", "SUNSET, COVE WEST", "HOLDING"],
    ["3", "STARS UP", "DONE"],
    ["4", "CONSTELLATIONS", "DONE"],
    ["5", "MOON", "SEE L&P"],
    ["6", "SUNRISE", "NOT IN SHOW"],
  ];
  cues.forEach(([n, what, state], i) => {
    const y = 210 + i * 64;
    ctx.font = `bold 24px ${MONO}`;
    ctx.fillStyle = "#2a2433";
    ctx.fillText(n, 36, y);
    ctx.font = `500 22px ${SANS}`;
    ctx.fillText(what, 76, y + 2);
    ctx.font = `bold 20px ${SANS}`;
    ctx.fillStyle = state === "DONE" ? "#3b7a5a" : "#b8306a";
    ctx.textAlign = "right";
    ctx.fillText(state, W - 36, y + 3);
    ctx.textAlign = "left";
  });
  // Pencil, under cue 6.
  ctx.fillStyle = "#575060";
  ctx.font = `italic 24px ${'"Bradley Hand", "Comic Sans MS", cursive'}`;
  ctx.fillText("do not run cue 6", 80, 600);
  ctx.strokeStyle = "#575060";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(80, 632);
  ctx.lineTo(300, 630);
  ctx.stroke();
  return tex(c);
}

// The console's top: a strip of faders, switches and lamps, labelled.
export function makeConsolePanelTexture() {
  const W = 1024;
  const H = 256;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = "#25212c";
  ctx.fillRect(0, 0, W, H);
  const groups: [string, string][] = [
    ["STARS", "#7df5e6"],
    ["MILKY WAY", "#d6a8ff"],
    ["FIGURES", "#7df5e6"],
    ["COVE W", "#ffa86b"],
    ["COVE E", "#57d9ff"],
    ["MOON", "#444049"],
    ["SUN", "#444049"],
    ["HOUSE", "#444049"],
  ];
  const gw = W / groups.length;
  groups.forEach(([name, lamp], i) => {
    const x = i * gw;
    ctx.fillStyle = "#1a171f";
    ctx.fillRect(x + 8, 18, gw - 16, H - 36);
    // Fader slot and knob.
    ctx.fillStyle = "#0a090c";
    ctx.fillRect(x + gw / 2 - 4, 70, 8, 120);
    const on = lamp !== "#444049";
    const pos = on ? 80 : 172;
    ctx.fillStyle = "#cfcad6";
    ctx.fillRect(x + gw / 2 - 18, pos, 36, 14);
    // Lamp.
    ctx.fillStyle = lamp;
    ctx.beginPath();
    ctx.arc(x + gw / 2, 44, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e8e2ee";
    fit(ctx, name, gw - 24, 20);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(name, x + gw / 2, 214);
  });
  // A strip of tape over SUN.
  const sx = 6 * gw;
  ctx.save();
  ctx.translate(sx + gw / 2, 130);
  ctx.rotate(-0.12);
  ctx.fillStyle = "rgba(240,226,170,0.95)";
  ctx.fillRect(-gw / 2 - 6, -18, gw + 12, 36);
  ctx.fillStyle = "#b8306a";
  ctx.font = `bold 18px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("NO", 0, 0);
  ctx.restore();
  return tex(c);
}

// The projector's plate.
export function makeProjectorPlateTexture() {
  return makeTextPanel(
    [
      { text: "STAR PROJECTOR", size: 40 },
      { text: "MODEL CAVE II · 1987", size: 26, weight: "500" },
      { text: "STARS: 9,000 (APPROX.)", size: 26, weight: "500" },
      { text: "MOON: ON LOAN, SEE LIGHT & POWER", size: 26, weight: "500" },
      { text: "SUN: NOT FITTED", size: 26, weight: "500" },
    ],
    { w: 640, h: 320, bg: "#c9a35a", fg: "#2a1c10", border: "#2a1c10" },
  );
}

// The ticket stub left on a seat.
export function makeStubTexture() {
  const W = 256;
  const H = 128;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = "#ffb7dc";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#7a2a58";
  ctx.setLineDash([4, 5]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(192, 6);
  ctx.lineTo(192, H - 6);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#4a1636";
  ctx.textBaseline = "top";
  ctx.font = `bold 24px ${SANS}`;
  ctx.fillText("ADMIT ONE", 14, 12);
  ctx.font = `500 17px ${SANS}`;
  ctx.fillText("NIGHT · 18:47", 14, 46);
  ctx.fillText("ROW A · ANY SEAT", 14, 72);
  ctx.save();
  ctx.translate(224, H / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.font = `bold 16px ${SANS}`;
  ctx.fillText("Nº 000001", 0, -8);
  ctx.restore();
  return tex(c);
}

// A green exit sign.
export function makeExitTexture(lines: string[]) {
  const W = 512;
  const H = 160;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = "#0f8a4c";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#eafff2";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  fit(ctx, lines[0], W * 0.9, 64);
  ctx.fillText(lines[0], W / 2, lines.length > 1 ? 58 : H / 2);
  if (lines[1]) {
    fit(ctx, lines[1], W * 0.9, 30, SANS, "600");
    ctx.fillText(lines[1], W / 2, 118);
  }
  return tex(c);
}

// The neon over the way into the dome is drawn as text on black, for an
// emissive map.
export function makeNeonWordTexture(text: string, color: string, glow: string) {
  const W = 1024;
  const H = 256;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  fit(ctx, text, W * 0.9, 170, ROUND, "600");
  ctx.shadowColor = glow;
  ctx.shadowBlur = 30;
  ctx.strokeStyle = color;
  ctx.lineWidth = 10;
  ctx.strokeText(text, W / 2, H / 2);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;
  ctx.strokeText(text, W / 2, H / 2);
  return tex(c);
}

// The night sample: black, a faint violet haze, and fine stars.
export function makeNightSampleTexture() {
  const S = 256;
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = "#030208";
  ctx.fillRect(0, 0, S, S);
  const g = ctx.createRadialGradient(S * 0.4, S * 0.55, 0, S * 0.4, S * 0.55, S * 0.6);
  g.addColorStop(0, "rgba(120,60,180,0.35)");
  g.addColorStop(1, "rgba(120,60,180,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const rnd = mulberry32(1847);
  for (let i = 0; i < 70; i++) {
    const r = rnd() < 0.12 ? 1.6 : 0.8;
    ctx.fillStyle = rnd() < 0.2 ? "#ffd0ec" : "#eef4ff";
    ctx.beginPath();
    ctx.arc(rnd() * S, rnd() * S, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return tex(c);
}
