import { describe, expect, it } from "vitest";

import { envSchema } from "./env.js";

describe("envSchema", () => {
  it("blocks private addresses when ALLOW_PRIVATE_ADDRESSES is not set", () => {
    expect(envSchema.parse({}).ALLOW_PRIVATE_ADDRESSES).toBe(false);
  });

  it.each([
    { text: "false", expected: false },
    { text: "true", expected: true },
  ])(
    "reads ALLOW_PRIVATE_ADDRESSES=$text as $expected",
    ({ text, expected }) => {
      const result = envSchema.parse({ ALLOW_PRIVATE_ADDRESSES: text });

      expect(result.ALLOW_PRIVATE_ADDRESSES).toBe(expected);
    },
  );

  it("rejects an ALLOW_PRIVATE_ADDRESSES value that is not true or false", () => {
    expect(() =>
      envSchema.parse({ ALLOW_PRIVATE_ADDRESSES: "maybe" }),
    ).toThrow();
  });
});
