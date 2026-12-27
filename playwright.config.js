import { defineConfig } from "@playwright/test";

const port = process.env.SWEETCONTROLS_PORT ?? "4173";
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testMatch: "**/*.spec.js",
  projects: ["chromium", "firefox", "webkit"].map((browserName) => ({
    name: browserName,
    use: { browserName, baseURL },
  })),
  webServer: {
    command: "node scripts/serve.js",
    url: baseURL,
  },
});
