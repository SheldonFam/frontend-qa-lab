import type { NextFunction, Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";

import { auth } from "../auth/auth.js";

export async function requireSignIn(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!session) {
    res.status(401).json({
      success: false,
      error: {
        code: "NOT_SIGNED_IN",
        message: "Sign in to continue",
      },
    });

    return;
  }

  next();
}
