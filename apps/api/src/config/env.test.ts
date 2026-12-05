import { describe, expect, it } from "vitest";

import { envSchema } from "./env.js";

const requiredEnvironment = {
  BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters-long",
};

describe("envSchema", () => {
  it("blocks private addresses when ALLOW_PRIVATE_ADDRESSES is not set", () => {
    expect(envSchema.parse(requiredEnvironment).ALLOW_PRIVATE_ADDRESSES).toBe(
      false,
    );
  });

  it.each([
    { text: "false", expected: false },
    { text: "true", expected: true },
  ])(
    "reads ALLOW_PRIVATE_ADDRESSES=$text as $expected",
    ({ text, expected }) => {
      const result = envSchema.parse({
        ...requiredEnvironment,
        ALLOW_PRIVATE_ADDRESSES: text,
      });

      expect(result.ALLOW_PRIVATE_ADDRESSES).toBe(expected);
    },
  );

  it("rejects an ALLOW_PRIVATE_ADDRESSES value that is not true or false", () => {
    expect(() =>
      envSchema.parse({
        ...requiredEnvironment,
        ALLOW_PRIVATE_ADDRESSES: "maybe",
      }),
    ).toThrow();
  });

  it("refuses to start without BETTER_AUTH_SECRET", () => {
    expect(() => envSchema.parse({})).toThrow();
  });

  it("refuses a BETTER_AUTH_SECRET shorter than 32 characters", () => {
    expect(() =>
      envSchema.parse({ BETTER_AUTH_SECRET: "too-short-secret" }),
    ).toThrow();
  });
});
