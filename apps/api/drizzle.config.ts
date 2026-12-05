import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: ["./src/database/schema.ts", "./src/database/auth-schema.ts"],
  out: "./drizzle",
});
