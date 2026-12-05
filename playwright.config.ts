import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:5174',
    channel: 'chrome',
    headless: true,
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command: 'uv run python -m backend.e2e_server',
      url: 'http://127.0.0.1:8001/api/meta',
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: 'npm --workspace frontend run dev -- --port 5174 --strictPort',
      url: 'http://127.0.0.1:5174',
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        VITE_API_PROXY_TARGET: 'http://127.0.0.1:8001',
      },
    },
  ],
});
