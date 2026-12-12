import { describe, expect, it } from "vitest";

import {
  createRunInputSchema,
  MAX_REQUIREMENTS_LENGTH,
} from "./create-run.schema.js";

function isAccepted(requirements: string): boolean {
  return createRunInputSchema.safeParse({
    configuration: {
      targetUrl: "https://example.com",
      languages: ["en"],
      routes: ["/"],
      viewports: [{ name: "Desktop", width: 1440, height: 900 }],
    },
    requirements,
  }).success;
}

describe("createRunInputSchema", () => {
  it("should accept requirements up to the limit", () => {
    expect(isAccepted("x".repeat(MAX_REQUIREMENTS_LENGTH))).toBe(true);
  });

  it("should reject requirements over the limit instead of cutting them", () => {
    expect(isAccepted("x".repeat(MAX_REQUIREMENTS_LENGTH + 1))).toBe(false);
  });

  it("should check the limit after removing spaces at the start and end", () => {
    expect(isAccepted(`  ${"x".repeat(MAX_REQUIREMENTS_LENGTH)}  `)).toBe(true);
  });

  it("should reject empty requirements", () => {
    expect(isAccepted("   ")).toBe(false);
  });
});
