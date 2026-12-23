import { defineConfig } from '@playwright/test';

const port = 4399;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    // Set CHROMIUM_PATH to use a browser that is already installed.
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  webServer: {
    command: `node tests/serve.mjs ${port}`,
    port,
    reuseExistingServer: false,
  },
});
