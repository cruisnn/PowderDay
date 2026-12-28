import { defineConfig } from '@playwright/test';

const gl = ['--mute-audio', '--enable-unsafe-swiftshader', '--disable-gpu-watchdog', '--enable-gpu', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'];
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.mjs',
  timeout: 120000,
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:4179', browserName: 'chromium', headless: true, launchOptions: { args: gl } },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } }
  ],
  webServer: { command: 'python3 -m http.server 4179 --bind 127.0.0.1', port: 4179, reuseExistingServer: true, stderr: 'ignore' }
});
