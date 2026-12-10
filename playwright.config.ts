import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  timeout: 160_000,
  expect: { timeout: 10_000 },
  use: {
    ...devices["Pixel 7"],
    defaultBrowserType: "chromium",
    baseURL: "http://127.0.0.1:3217",
    trace: "retain-on-failure",
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
      args: ["--enable-unsafe-swiftshader"],
    },
  },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3217",
    url: "http://127.0.0.1:3217",
    env: {
      GAME_STORE: "memory",
      VERCEL: "",
      RACE_HOST_KEY: "local-playwright-fixture",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
