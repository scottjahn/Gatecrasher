import { defineConfig } from '@playwright/test';

const PORT = 4183;

/** Plays the finished build at the same path GitHub Pages serves it from, so run `npm run build` first. */
export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  use: {
    baseURL: `http://localhost:${PORT}/Gatecrasher/`,
    channel: process.env.BROWSER_CHANNEL ?? 'chrome',
    // Lets a machine without a graphics card draw in 3D.
    launchOptions: { args: ['--enable-unsafe-swiftshader', '--mute-audio'] },
  },
  projects: [
    { name: 'phone', use: { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 720 } } },
  ],
  webServer: { command: `npm run preview -- --port ${PORT} --strictPort`, port: PORT, reuseExistingServer: false },
});
