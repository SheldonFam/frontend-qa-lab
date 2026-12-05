import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";

import { env } from "../config/env.js";
import * as authSchema from "../database/auth-schema.js";
import { database } from "../database/database.js";

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  basePath: "/auth",
  trustedOrigins: [env.FRONTEND_URL],
  database: drizzleAdapter(database, {
    provider: "sqlite",
    schema: authSchema,
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
  },
  rateLimit: {
    enabled: true,
  },
  advanced: {
    // Better Auth skips the Origin check in test mode, so keep it on to test the real rule
    disableOriginCheck: false,
  },
  plugins: [admin()],
});
