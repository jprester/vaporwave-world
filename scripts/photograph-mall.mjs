// Takes the photograph of the mall that shows through the Agora's glass doors
// (see src/components/mall/concourseMaterial.ts, which knows where it was
// taken from and how wide it is). Run it again when the mall changes.
//
//   npm run dev                       # in one terminal
//   node scripts/photograph-mall.mjs [--url http://localhost:3000]
//
// Needs cwebp.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launchBrowser } from "./browser.mjs";

const i = process.argv.indexOf("--url");
const url = i > 0 ? process.argv[i + 1] : "http://localhost:3000";
const out = "public/textures/mall/concourse.webp";
const VIEW = { width: 1536, height: 1024 };
const FOV = 92;
const Z = 17;

const browser = await launchBrowser();
const page = await browser.newPage({ viewport: VIEW });
await page.goto(`${url}/?qa=1&world=mall&nopost`);
await page.waitForFunction(() => window.render_game_to_text && JSON.parse(window.render_game_to_text()).ready, null, { timeout: 45000 });
await page.waitForTimeout(2500);
await page.evaluate(
  ([z, fov]) => {
    window.qa_view(fov, ["directory"]);
    window.setPlayerPosition(0, z, 0);
    window.setCameraOrientation(0, 0);
  },
  [Z, FOV],
);
await page.waitForTimeout(1500);
const dir = mkdtempSync(join(tmpdir(), "mall-"));
await page.screenshot({ path: join(dir, "mall.png") });
mkdirSync("public/textures/mall", { recursive: true });
execFileSync("cwebp", ["-quiet", "-q", "84", join(dir, "mall.png"), "-o", out]);
rmSync(dir, { recursive: true });
console.log(`wrote ${out}`);
process.exit();
