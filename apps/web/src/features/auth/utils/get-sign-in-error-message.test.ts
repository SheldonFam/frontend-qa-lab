import { describe, expect, it } from "vitest";

import { getSignInErrorMessage } from "./get-sign-in-error-message";

describe("getSignInErrorMessage", () => {
  it.each([
    { status: 401, message: "The email or password is wrong." },
    {
      status: 429,
      message: "Too many tries. Wait a few seconds and try again.",
    },
    { status: 403, message: "Could not sign in. Try again." },
    { status: 500, message: "Could not sign in. Try again." },
  ])("shows a plain message for status $status", ({ status, message }) => {
    expect(getSignInErrorMessage(status)).toBe(message);
  });
});
