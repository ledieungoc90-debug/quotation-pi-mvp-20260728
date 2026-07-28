import { defineConfig } from "@playwright/test";
import { assertE2eContainment } from "./tests/helpers/e2e-sandbox";

const sandbox = assertE2eContainment(process.env);

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  use: { baseURL: "http://localhost:3000" },
  webServer: {
    command: "npm.cmd run dev",
    url: "http://localhost:3000",
    reuseExistingServer: false,
    env: {
      SQLITE_PATH: process.env.SQLITE_PATH,
      PRIVATE_STORAGE_DIR: process.env.PRIVATE_STORAGE_DIR,
      E2E_SANDBOX_ROOT: sandbox.root,
    },
  },
});
