import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 15_000,
  expect: { timeout: 3_000 },
  fullyParallel: true,
  workers: 4,
  reporter: 'line',
  use: {
    baseURL: process.env.BASE_URL ?? 'http://127.0.0.1:8765',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
