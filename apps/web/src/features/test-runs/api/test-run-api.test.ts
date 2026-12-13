import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "./api-error";
import { getTestRuns } from "./test-run-api";

const assignLocation = vi.fn();

function answerWith(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    ),
  );
}

async function settlesWithin(promise: Promise<unknown>, waitMs: number) {
  const notSettled = Symbol("not settled");
  const result = await Promise.race([
    promise.then(
      () => "settled",
      () => "settled",
    ),
    new Promise((resolve) => setTimeout(() => resolve(notSettled), waitMs)),
  ]);

  return result !== notSettled;
}

describe("test run API requests", () => {
  beforeEach(() => {
    assignLocation.mockReset();
    vi.stubGlobal("window", { location: { assign: assignLocation } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should go to the sign-in page and never settle when the session has ended", async () => {
    answerWith(401, {
      success: false,
      error: { code: "UNAUTHORIZED", message: "Sign in to continue" },
    });

    const request = getTestRuns();

    expect(await settlesWithin(request, 50)).toBe(false);
    expect(assignLocation).toHaveBeenCalledWith("/sign-in");
  });

  it("should still throw the server's message for other errors", async () => {
    answerWith(404, {
      success: false,
      error: { code: "NOT_FOUND", message: "Run not found" },
    });

    await expect(getTestRuns()).rejects.toEqual(
      new ApiError("Run not found", 404),
    );
    expect(assignLocation).not.toHaveBeenCalled();
  });

  it("should return the data of a successful answer", async () => {
    answerWith(200, { success: true, data: [] });

    await expect(getTestRuns()).resolves.toEqual([]);
    expect(assignLocation).not.toHaveBeenCalled();
  });
});
