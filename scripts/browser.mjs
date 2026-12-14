// Shared browser launcher for the QA scripts (door test, screenshots, flicker).
//
// By default the scripts drive the Chrome installed on the machine in
// Playwright's new-headless mode, which uses the real GPU. Playwright's plain
// `headless: true` launch uses chrome-headless-shell, which pins WebGL to
// SwiftShader (software rendering, several times slower); the QA scripts must
// not fall into that mode by accident.
//
// Launch knobs (environment variables or flags; all optional):
//   BROWSER_CHANNEL   Playwright channel for the full browser, default "chrome"
//                     (Google Chrome). Use "chromium" for Playwright's bundled
//                     full Chromium (`npx playwright install chromium`).
//   CHROMIUM_PATH     Explicit browser binary; wins over BROWSER_CHANNEL.
//   SOFTWARE_GL=1     Force SwiftShader (software WebGL) as a fallback for CI
//                     or machines without a GPU. Also: --swiftshader.

import { chromium } from "playwright";

const SWIFTSHADER_ARGS = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist",
];

export const softwareGL =
  process.env.SOFTWARE_GL === "1" || process.argv.includes("--swiftshader");

export async function launchBrowser() {
  const executablePath = process.env.CHROMIUM_PATH;
  const channel = executablePath
    ? undefined
    : process.env.BROWSER_CHANNEL || "chrome";
  return chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : { channel }),
    args: softwareGL ? SWIFTSHADER_ARGS : [],
  });
}
