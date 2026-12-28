import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.mjs",
  timeout: 180000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4176",
    browserName: "chromium",
    headless: true,
    launchOptions: { args: ["--mute-audio", "--enable-unsafe-swiftshader", "--disable-gpu-watchdog",
      "--enable-gpu", "--use-gl=angle", "--use-angle=swiftshader", "--disable-accelerated-2d-canvas", "--ignore-gpu-blocklist"] }
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } }
  ],
  webServer: { command: "python3 -m http.server 4176 --bind 127.0.0.1", port: 4176, stderr: "ignore" }
});
