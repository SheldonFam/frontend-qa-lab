import { defineConfig, configDefaults } from "vitest/config";

export default defineConfig({
  test: {
    exclude: [...configDefaults.exclude, "**/dist/**"],
    env: {
      PLANNER_CLIENT: "mock",
      DATABASE_FILE: ":memory:",
      ALLOW_PRIVATE_ADDRESSES: "true",
      BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters-long",
    },
  },
});
