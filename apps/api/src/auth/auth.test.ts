import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Server } from "node:http";

import app from "../app.js";
import { auth } from "./auth.js";

const USER_EMAIL = "tester@example.com";
const USER_PASSWORD = "correct-password-123";
const WRONG_PASSWORD = "wrong-password-123";
const WEB_APP_ORIGIN = "http://localhost:5173";

type SignInRequest = {
  password: string;
  ipAddress: string;
};

describe("sign-in API", () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = app.listen(0);

    await new Promise<void>((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });

    const address = server.address();

    if (!address || typeof address === "string") {
      throw new Error("Unable to get server address");
    }

    baseUrl = `http://127.0.0.1:${address.port}`;

    await auth.api.createUser({
      body: {
        email: USER_EMAIL,
        password: USER_PASSWORD,
        name: "Tester",
      },
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  });

  function signIn(request: SignInRequest): Promise<Response> {
    return fetch(`${baseUrl}/auth/sign-in/email`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": request.ipAddress,
        origin: WEB_APP_ORIGIN,
      },
      body: JSON.stringify({ email: USER_EMAIL, password: request.password }),
    });
  }

  function getCookieHeader(response: Response): string {
    return response.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; ");
  }

  async function getSignedInEmail(
    cookieHeader: string,
  ): Promise<string | null> {
    const response = await fetch(`${baseUrl}/auth/get-session`, {
      headers: { cookie: cookieHeader },
    });
    const body = (await response.json()) as { user: { email: string } } | null;

    return body?.user.email ?? null;
  }

  it("should refuse to create an account through sign-up", async () => {
    const response = await fetch(`${baseUrl}/auth/sign-up/email`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "203.0.113.1",
        origin: WEB_APP_ORIGIN,
      },
      body: JSON.stringify({
        email: "stranger@example.com",
        password: "stranger-password-123",
        name: "Stranger",
      }),
    });
    const body = (await response.json()) as { code: string };

    expect(response.status).toBe(400);
    expect(body.code).toBe("EMAIL_PASSWORD_SIGN_UP_DISABLED");
  });

  it("should sign in a user that was created on the server", async () => {
    const response = await signIn({
      ipAddress: "203.0.113.2",
      password: USER_PASSWORD,
    });

    expect(response.status).toBe(200);
    expect(await getSignedInEmail(getCookieHeader(response))).toBe(USER_EMAIL);
  });

  it("should refuse a wrong password", async () => {
    const response = await signIn({
      ipAddress: "203.0.113.3",
      password: WRONG_PASSWORD,
    });

    expect(response.status).toBe(401);
    expect(getCookieHeader(response)).toBe("");
  });

  it("should end the session on sign-out", async () => {
    const signInResponse = await signIn({
      ipAddress: "203.0.113.4",
      password: USER_PASSWORD,
    });
    const cookieHeader = getCookieHeader(signInResponse);

    const signOutResponse = await fetch(`${baseUrl}/auth/sign-out`, {
      method: "POST",
      headers: { cookie: cookieHeader, origin: WEB_APP_ORIGIN },
    });

    expect(signOutResponse.status).toBe(200);
    expect(await getSignedInEmail(cookieHeader)).toBeNull();
  });

  it.each([
    {
      label: "another website",
      origin: "https://unknown-site.example",
      code: "INVALID_ORIGIN",
    },
    { label: "no website", origin: null, code: "MISSING_OR_NULL_ORIGIN" },
  ])("should refuse a sign-in sent from $label", async ({ origin, code }) => {
    const headers: Record<string, string> = {
      "content-type": "application/json",
      "x-forwarded-for": "203.0.113.6",
    };

    if (origin) {
      headers.origin = origin;
    }

    const response = await fetch(`${baseUrl}/auth/sign-in/email`, {
      method: "POST",
      headers,
      body: JSON.stringify({ email: USER_EMAIL, password: USER_PASSWORD }),
    });
    const body = (await response.json()) as { code: string };

    expect(response.status).toBe(403);
    expect(body.code).toBe(code);
  });

  it("should block a fourth sign-in try within 10 seconds", async () => {
    const statuses: number[] = [];

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const response = await signIn({
        ipAddress: "203.0.113.5",
        password: WRONG_PASSWORD,
      });
      statuses.push(response.status);
    }

    expect(statuses).toEqual([401, 401, 401, 429]);
  });
});
