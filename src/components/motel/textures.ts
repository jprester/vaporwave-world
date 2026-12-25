import {
  CanvasTexture,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";
import { mulberry32 } from "../cave/textures";

// Procedural canvas textures for the Sunset Motel. No image files: deck,
// stucco, pool tile, curtains and signage are all drawn once on mount.

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

function texture(c: HTMLCanvasElement, repeat?: [number, number]) {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 16;
  if (repeat) {
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

// Pale, sun-bleached concrete slabs round the pool. One texture is 4 m
// square; the courtyard repeats it.
export function makeDeckTexture(repeat: [number, number] = [11, 10]) {
  const [c, ctx] = canvas(1024, 1024);
  const r = mulberry32(41);
  const slab = 256;
  const tones = ["#cdb4c6", "#d9c0cc", "#c4a6c0", "#dfcbd3"];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = tones[Math.floor(r() * tones.length)];
      ctx.fillRect(i * slab, j * slab, slab, slab);
      // A soft wash of sunset colour across each slab.
      const g = ctx.createLinearGradient(0, j * slab, 0, (j + 1) * slab);
      g.addColorStop(0, "rgba(255,178,150,0.10)");
      g.addColorStop(1, "rgba(110,70,110,0.10)");
      ctx.fillStyle = g;
      ctx.fillRect(i * slab, j * slab, slab, slab);
    }
  }
  // Aggregate and grime.
  for (let n = 0; n < 5200; n++) {
    ctx.fillStyle = r() > 0.5 ? "#9f8282" : "#e7d3c9";
    ctx.globalAlpha = 0.06 + r() * 0.14;
    const s = 0.6 + r() * 2.4;
    ctx.fillRect(r() * 1024, r() * 1024, s, s);
  }
  ctx.globalAlpha = 1;
  // Joints.
  ctx.strokeStyle = "#8f7274";
  ctx.lineWidth = 3;
  for (let k = 0; k <= 4; k++) {
    ctx.beginPath();
    ctx.moveTo(k * slab, 0);
    ctx.lineTo(k * slab, 1024);
    ctx.moveTo(0, k * slab);
    ctx.lineTo(1024, k * slab);
    ctx.stroke();
  }
  // A few hairline cracks and old stains.
  for (let n = 0; n < 9; n++) {
    ctx.strokeStyle = "rgba(90,66,74,0.35)";
    ctx.lineWidth = 1 + r();
    ctx.beginPath();
    let x = r() * 1024;
    let y = r() * 1024;
    ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      x += (r() - 0.5) * 90;
      y += (r() - 0.5) * 90;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let n = 0; n < 26; n++) {
    ctx.fillStyle = "rgba(90,58,70,0.10)";
    ctx.beginPath();
    ctx.ellipse(r() * 1024, r() * 1024, 8 + r() * 34, 6 + r() * 22, r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return texture(c, repeat);
}

// Sun-warmed stucco. Mottled, with a couple of long cracks and a tide line
// where the sprinklers hit it.
export function makeStuccoTexture(repeat: [number, number] = [8, 1]) {
  const [c, ctx] = canvas(512, 512);
  const r = mulberry32(9);
  const img = ctx.createImageData(512, 512);
  const TAU = Math.PI * 2;
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const u = (x / 512) * TAU;
      const v = (y / 512) * TAU;
      // Sum of periodic sine fields: every term completes a whole number of
      // cycles across the canvas, so the texture tiles exactly. No canvas
      // edge to clip, and therefore no seam where the wall repeats it.
      const n =
        Math.sin(u * 3 + 1.7) * Math.sin(v * 2 + 0.4) * 0.5 +
        Math.sin(u * 7 + 4.2) * Math.sin(v * 5 + 2.1) * 0.26 +
        Math.sin(u * 13 + 1.1) * Math.sin(v * 9 + 3.3) * 0.13;
      const grain = (r() - 0.5) * 0.05;
      const k = 1 + n * 0.05 + grain;
      const i = (y * 512 + x) * 4;
      img.data[i] = 224 * k;
      img.data[i + 1] = 163 * k;
      img.data[i + 2] = 170 * k;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return texture(c, repeat);
}

// Small turquoise pool tiles, 8 × 8 per texture.
export function makePoolTileTexture(repeat: [number, number] = [8, 8]) {
  const [c, ctx] = canvas(512, 512);
  const r = mulberry32(17);
  const tile = 64;
  const tones = ["#2e8f8a", "#37a49b", "#277d80", "#43b0a1"];
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      ctx.fillStyle = tones[Math.floor(r() * tones.length)];
      ctx.fillRect(i * tile + 2, j * tile + 2, tile - 4, tile - 4);
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fillRect(i * tile + 8, j * tile + 8, tile - 26, 6);
    }
  }
  ctx.strokeStyle = "#c9efe6";
  ctx.lineWidth = 3;
  for (let k = 0; k <= 8; k++) {
    ctx.beginPath();
    ctx.moveTo(k * tile, 0);
    ctx.lineTo(k * tile, 512);
    ctx.moveTo(0, k * tile);
    ctx.lineTo(512, k * tile);
    ctx.stroke();
  }
  return texture(c, repeat);
}

// Brass room number, screwed to the door.
export function makeNumberTexture(n: number) {
  const [c, ctx] = canvas(128, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "#e5bd7e");
  g.addColorStop(0.5, "#bd8f4f");
  g.addColorStop(1, "#8f6734");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = "#6c4a25";
  ctx.lineWidth = 6;
  ctx.strokeRect(7, 7, 114, 114);
  ctx.fillStyle = "#3b2714";
  ctx.font = "bold 70px Georgia, 'Times New Roman', serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(n), 64, 68);
  // Two screw heads.
  ctx.fillStyle = "#6f4e28";
  for (const [x, y] of [
    [18, 18],
    [110, 18],
    [18, 110],
    [110, 110],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  return texture(c);
}

// The big neon sign: a sun over the name, chrome border, and the amenities
// in small type underneath.
export function makeMotelBoardTexture() {
  const [c, ctx] = canvas(1024, 512);
  const r = mulberry32(77);
  ctx.fillStyle = "#241428";
  ctx.fillRect(0, 0, 1024, 512);
  // Inner glow wash.
  const g = ctx.createRadialGradient(260, 220, 20, 260, 220, 520);
  g.addColorStop(0, "rgba(255,120,150,0.28)");
  g.addColorStop(1, "rgba(40,16,48,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);
  // Border.
  ctx.strokeStyle = "#d9ae6c";
  ctx.lineWidth = 12;
  ctx.strokeRect(20, 20, 984, 472);
  ctx.strokeStyle = "#6f4c60";
  ctx.lineWidth = 3;
  ctx.strokeRect(44, 44, 936, 424);

  // The sun, half set, with the classic cut stripes.
  const cx = 220;
  const cy = 238;
  const sun = ctx.createLinearGradient(0, cy - 130, 0, cy + 130);
  sun.addColorStop(0, "#ffe28a");
  sun.addColorStop(0.5, "#ff9a6a");
  sun.addColorStop(1, "#ff5e86");
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 128, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = sun;
  ctx.fillRect(cx - 140, cy - 140, 280, 280);
  ctx.fillStyle = "#241428";
  for (let k = 0; k < 7; k++) {
    const y = cy + 12 + k * 17;
    ctx.fillRect(cx - 140, y, 280, 4 + k * 1.6);
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(255,220,170,0.5)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 132, 0, Math.PI * 2);
  ctx.stroke();

  // The name.
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffe8c8";
  ctx.font = "italic 700 128px Georgia, 'Times New Roman', serif";
  ctx.fillText("Sunset", 390, 214);
  ctx.font = "700 96px Georgia, 'Times New Roman', serif";
  ctx.letterSpacing = "14px";
  ctx.fillStyle = "#ffb1c4";
  ctx.fillText("MOTEL", 394, 330);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = "#d9b79a";
  ctx.font = "500 30px Helvetica, Arial, sans-serif";
  ctx.letterSpacing = "5px";
  ctx.fillText("COLOR TV · AIR CONDITIONED · POOL", 396, 400, 560);
  ctx.letterSpacing = "0px";

  // A few dead bulbs in the border.
  for (let k = 0; k < 24; k++) {
    const x = 26 + k * 42;
    ctx.fillStyle = r() > 0.78 ? "#5a3a46" : "#ffe4b0";
    ctx.beginPath();
    ctx.arc(x, 26, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, 486, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  return texture(c);
}

// The painted board over the gate: smaller, plainer, no bulbs.
export function makeGateBoardTexture() {
  const [c, ctx] = canvas(1024, 256);
  ctx.fillStyle = "#2a1830";
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = "#c99e62";
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 996, 228);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffe3bd";
  ctx.font = "italic 700 108px Georgia, 'Times New Roman', serif";
  ctx.fillText("Sunset Motel", 512, 104);
  ctx.fillStyle = "#f0a9bb";
  ctx.font = "500 32px Helvetica, Arial, sans-serif";
  ctx.letterSpacing = "10px";
  ctx.fillText("WELCOME", 512, 194);
  return texture(c);
}

// A faded striped parasol.
export function makeUmbrellaTexture() {
  const [c, ctx] = canvas(512, 128);
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 ? "#ffd9bc" : "#ff7f96";
    ctx.fillRect(i * 32, 0, 32, 128);
  }
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "rgba(255,255,255,0.16)");
  g.addColorStop(1, "rgba(90,40,70,0.28)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 128);
  return texture(c);
}

// Stencilled pool rules, in the motel's own handwriting.
export function makePoolRulesTexture() {
  const [c, ctx] = canvas(512, 384);
  ctx.fillStyle = "#f1e2cf";
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = "#7d4a4c";
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 484, 356);
  ctx.fillStyle = "#4b3038";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 48px Helvetica, Arial, sans-serif";
  ctx.fillText("POOL RULES", 256, 74);
  ctx.font = "500 26px Helvetica, Arial, sans-serif";
  const lines = [
    "NO LIFEGUARD ON DUTY",
    "NO GLASS IN THE POOL AREA",
    "THE WATER IS FINE",
    "PLEASE DO NOT FEED THE SUN",
    "HOURS 6 AM – 10 PM",
  ];
  lines.forEach((line, i) => ctx.fillText(line, 256, 150 + i * 44));
  return texture(c);
}

// The little brass plaque by reception: where the golden hour comes from.
export function makeGoldenHourPlaque() {
  const [c, ctx] = canvas(512, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#d8b47c");
  g.addColorStop(1, "#9b7243");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = "#6b4b28";
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.fillStyle = "#33220f";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 30px Georgia, 'Times New Roman', serif";
  ctx.fillText("GOLDEN HOUR", 256, 54);
  ctx.font = "500 18px Helvetica, Arial, sans-serif";
  ctx.fillText("PROVIDED BY", 256, 94);
  ctx.font = "bold 22px Helvetica, Arial, sans-serif";
  ctx.fillText("PLATO'S COVE HOLIDAYS", 256, 126);
  ctx.font = "500 18px Helvetica, Arial, sans-serif";
  ctx.fillText("ON LOAN INDEFINITELY", 256, 166);
  ctx.font = "italic 17px Georgia, 'Times New Roman', serif";
  ctx.fillText("Please do not adjust the sun.", 256, 206);
  return texture(c);
}

// "BACK IN 5 MINUTES" for the office door, and the DO NOT DISTURB hanger.
export function makeOfficeSignTexture() {
  const [c, ctx] = canvas(256, 128);
  ctx.fillStyle = "#f4e7d2";
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = "#6f4d50";
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = "#4d333c";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 26px Helvetica, Arial, sans-serif";
  ctx.fillText("BACK IN", 128, 44);
  ctx.font = "bold 34px Helvetica, Arial, sans-serif";
  ctx.fillText("5 MINUTES", 128, 84);
  return texture(c);
}

export function makeDisturbTexture() {
  const [c, ctx] = canvas(256, 128);
  ctx.fillStyle = "#efe1c4";
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = "#9a6d54";
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, 246, 118);
  ctx.fillStyle = "#7a3348";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 26px Helvetica, Arial, sans-serif";
  ctx.fillText("DO NOT", 128, 46);
  ctx.fillText("DISTURB", 128, 82);
  return texture(c);
}

// Small enamel plaques for the ice machine and the payphone.
export function makeSmallSignTexture(top: string, bottom: string) {
  const [c, ctx] = canvas(256, 128);
  ctx.fillStyle = "#202b3c";
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = "#b9c6ce";
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, 246, 118);
  ctx.fillStyle = "#e9f4f2";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Shrink the title to fit, for the longer plaques.
  let size = 44;
  ctx.font = `bold ${size}px Helvetica, Arial, sans-serif`;
  while (ctx.measureText(top).width > 226 && size > 20) {
    size -= 2;
    ctx.font = `bold ${size}px Helvetica, Arial, sans-serif`;
  }
  ctx.fillText(top, 128, 50);
  ctx.font = "500 18px Helvetica, Arial, sans-serif";
  ctx.fillText(bottom, 128, 92, 230);
  return texture(c);
}

// Checkered tile for the pool's border: two by two, 0.4 m each.
export function makeApronTexture() {
  const [c, ctx] = canvas(256, 256);
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? "#e77fae" : "#f8e6ea";
      ctx.fillRect(i * 128, j * 128, 128, 128);
      ctx.strokeStyle = "#a9718f";
      ctx.lineWidth = 3;
      ctx.strokeRect(i * 128, j * 128, 128, 128);
    }
  }
  return texture(c, [1, 1]);
}

// Lettering stencilled on the pool coping: teal on transparent.
export function makeCopingMarkTexture(text: string) {
  const w = text.length > 5 ? 512 : 256;
  const [c, ctx] = canvas(w, 128);
  ctx.clearRect(0, 0, w, 128);
  ctx.fillStyle = "#1b6b6b";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 86px Helvetica, Arial, sans-serif";
  ctx.fillText(text, w / 2, 68, w - 24);
  return texture(c);
}

// Sprayed stucco, 2 m square: its colour (a faint mottle, tinted by the
// material) and its relief. Both tile.
export function makeStuccoRelief() {
  const N = 512;
  const r = mulberry32(90);
  const layer = (cells: number) => {
    const grid = Array.from({ length: cells * cells }, () => r());
    const ease = (t: number) => t * t * (3 - 2 * t);
    return (x: number, y: number) => {
      const u = (x / N) * cells;
      const v = (y / N) * cells;
      const i = Math.floor(u);
      const j = Math.floor(v);
      const g = (a: number, b: number) => grid[(b % cells) * cells + (a % cells)];
      const fu = ease(u - i);
      const fv = ease(v - j);
      return (
        (g(i, j) * (1 - fu) + g(i + 1, j) * fu) * (1 - fv) +
        (g(i, j + 1) * (1 - fu) + g(i + 1, j + 1) * fu) * fv
      );
    };
  };
  const [broad, lumps, fine] = [layer(5), layer(46), layer(84)];
  const make = (shade: (x: number, y: number) => number) => {
    const [c, ctx] = canvas(N, N);
    const img = ctx.createImageData(N, N);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const i = (y * N + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = shade(x, y) * 255;
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    return texture(c, [0.5, 0.5]);
  };
  // Trowelled flat in places, rough in others.
  const height = (x: number, y: number) => Math.max(0.42, lumps(x, y) * 0.65 + fine(x, y) * 0.35);
  const bump = make(height);
  bump.colorSpace = NoColorSpace;
  const map = make((x, y) => 0.88 + broad(x, y) * 0.09 + (height(x, y) - 0.5) * 0.1);
  return { map, bump };
}

// Glazed tiles for the dado: four across and four up in 0.8 m, with a teal
// course at the top.
export function makeDadoTexture() {
  const [c, ctx] = canvas(512, 512);
  const r = mulberry32(23);
  const tones = ["#b03d7c", "#a53574", "#bb4886", "#ad3a80"];
  ctx.fillStyle = "#e9bfd0";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const [x, y] = [i * 128 + 3, j * 128 + 3];
      ctx.fillStyle = j === 0 ? "#2f8f8d" : tones[Math.floor(r() * tones.length)];
      ctx.fillRect(x, y, 122, 122);
      const g = ctx.createLinearGradient(x, y, x + 122, y + 122);
      g.addColorStop(0, "rgba(255,255,255,0.2)");
      g.addColorStop(0.4, "rgba(255,255,255,0)");
      g.addColorStop(1, "rgba(30,0,40,0.18)");
      ctx.fillStyle = g;
      ctx.fillRect(x, y, 122, 122);
    }
  return texture(c, [1, 1]);
}

// The room behind a window: a bed, a lamp and a picture of the sunset, or a
// bed lit by the television.
export function makeRoomTexture(kind: "warm" | "tv") {
  const [c, ctx] = canvas(1024, 640);
  const warm = kind === "warm";
  const wash = (x: number, y: number, r: number, stops: [number, string][]) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(([t, col]) => g.addColorStop(t, col));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 640);
  };
  wash(warm ? 700 : 330, 330, 760, warm
    ? [[0, "#ffd79a"], [0.3, "#ef9d6d"], [0.7, "#a94a63"], [1, "#4a2040"]]
    : [[0, "#a9dcff"], [0.25, "#5a86d8"], [0.65, "#2b2f74"], [1, "#12122e"]]);
  // Striped wallpaper.
  ctx.fillStyle = warm ? "rgba(255,240,220,0.09)" : "rgba(200,220,255,0.06)";
  for (let x = 0; x < 1024; x += 48) ctx.fillRect(x, 0, 24, 640);
  // The picture over the bed.
  const [px, py] = warm ? [390, 120] : [600, 130];
  ctx.fillStyle = warm ? "#6e3440" : "#1d2148";
  ctx.fillRect(px - 10, py - 10, 220, 150);
  const sky = ctx.createLinearGradient(0, py, 0, py + 130);
  sky.addColorStop(0, warm ? "#7b4a9c" : "#33408f");
  sky.addColorStop(1, warm ? "#ff9b7c" : "#6f86d6");
  ctx.fillStyle = sky;
  ctx.fillRect(px, py, 200, 130);
  ctx.fillStyle = warm ? "#ffe39a" : "#b9cdf5";
  ctx.beginPath();
  ctx.arc(px + 100, py + 88, 34, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = warm ? "#a24a74" : "#28306c";
  ctx.fillRect(px, py + 88, 200, 42);
  // Headboard, pillows and a made bed.
  const round = (x: number, y: number, w: number, h: number, rad: number, col: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, rad);
    ctx.fill();
  };
  const [bx, by] = warm ? [290, 330] : [540, 350];
  round(bx, by, 400, 200, 40, warm ? "#8a3f4d" : "#262b60");
  round(bx + 26, by + 60, 160, 80, 26, warm ? "#ffe9d2" : "#93a8de");
  round(bx + 214, by + 60, 160, 80, 26, warm ? "#ffdcc4" : "#8197d2");
  round(bx - 14, by + 118, 428, 260, 30, warm ? "#e8718f" : "#3d4796");
  round(bx - 14, by + 118, 428, 44, 20, warm ? "#ffd9cc" : "#7f93d0");
  if (warm) {
    round(740, 470, 130, 170, 10, "#75364a");
    round(790, 400, 26, 74, 10, "#d99a62");
    ctx.shadowColor = "#ffe2a0";
    ctx.shadowBlur = 60;
    ctx.fillStyle = "#fff0c4";
    ctx.beginPath();
    ctx.moveTo(766, 300);
    ctx.lineTo(842, 300);
    ctx.lineTo(872, 402);
    ctx.lineTo(736, 402);
    ctx.fill();
  } else {
    round(190, 480, 250, 160, 10, "#171a3e");
    round(206, 290, 220, 190, 16, "#1b1e40");
    ctx.shadowColor = "#bfeaff";
    ctx.shadowBlur = 70;
    round(224, 308, 160, 140, 22, "#d8f4ff");
  }
  return texture(c);
}

// A drink's label, tinted by the can: a pale wave and a sun.
export function makeCanTexture() {
  const [c, ctx] = canvas(256, 128);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = "#b9b0c4";
  for (let k = 0; k < 2; k++) {
    ctx.beginPath();
    ctx.arc(64 + k * 128, 58, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#6b5a80";
  ctx.lineWidth = 9;
  ctx.beginPath();
  for (let x = 0; x <= 256; x += 4) ctx.lineTo(x, 84 + Math.sin((x / 64) * Math.PI) * 9);
  ctx.stroke();
  return texture(c);
}

export function makeTowelTexture(a: string, b: string) {
  const [c, ctx] = canvas(64, 512);
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 ? a : b;
    ctx.fillRect(0, i * 32, 64, 32);
  }
  return texture(c);
}

// A line of lettering on a gradient panel, shrunk to fit.
export function makeLabelTexture(text: string, w: number, h: number, from: string, to: string, ink: string) {
  const [c, ctx] = canvas(w, h);
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let size = h * 0.64;
  do ctx.font = `italic 800 ${size}px Helvetica, Arial, sans-serif`;
  while (ctx.measureText(text).width > w * 0.88 && (size -= 2) > 8);
  ctx.fillText(text, w / 2, h * 0.54);
  return texture(c);
}

// The ice machine's sign: letters with snow on them.
export function makeIceTexture() {
  const [c, ctx] = canvas(1024, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "#2f59c9");
  g.addColorStop(0.6, "#4fc4e6");
  g.addColorStop(1, "#d9f8ff");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);
  const r = mulberry32(3);
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  for (let i = 0; i < 60; i++) {
    ctx.beginPath();
    ctx.arc(r() * 1024, r() * 380, 2 + r() * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "italic 900 300px 'Arial Black', Helvetica, Arial, sans-serif";
  ctx.lineJoin = "round";
  ctx.lineWidth = 34;
  ctx.strokeStyle = "#17236b";
  ctx.strokeText("ICE", 500, 222);
  const face = ctx.createLinearGradient(0, 100, 0, 330);
  face.addColorStop(0, "#ffffff");
  face.addColorStop(0.36, "#ffffff");
  face.addColorStop(0.42, "#ff9ccb");
  face.addColorStop(1, "#ff4f9e");
  ctx.fillStyle = face;
  ctx.fillText("ICE", 500, 222);
  ctx.fillStyle = "#17236b";
  ctx.font = "700 62px Helvetica, Arial, sans-serif";
  ctx.fillText("OPEN 24 HOURS", 512, 448);
  return texture(c);
}

// A soft round pool of light, for adding to a wall.
export function makeGlowTexture() {
  const [c, ctx] = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 58, 0, 64, 64, 63);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.25, "#7a7a7a");
  g.addColorStop(0.6, "#1c1c1c");
  g.addColorStop(1, "#000000");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return texture(c);
}
