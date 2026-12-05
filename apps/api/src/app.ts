import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth/auth.js";
import { env } from "./config/env.js";
import { notFoundHandler } from "./middleware/not-found-handler.js";
import { errorHandler } from "./middleware/error-handler.js";
import { requireSignIn } from "./middleware/require-sign-in.js";
import runRoutes from "./modules/runs/routes/run.routes.js";
import { registerAgentTools } from "./modules/agent/register-agent-tools.js";

const app = express();

// Register Agent Tools
registerAgentTools();

app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  }),
);

// The Better Auth docs say to mount it before express.json(), so it reads the original request body
app.all("/auth/*splat", toNodeHandler(auth));

app.use(express.json());

// Routes
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
  });
});

app.use("/runs", requireSignIn, runRoutes);

// Not Found Handler
app.use(notFoundHandler);

// Global Error Handler
app.use(errorHandler);

export default app;
