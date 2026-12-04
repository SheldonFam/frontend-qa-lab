import { describe, expect, it } from "vitest";

import { plannerCases } from "./planner-cases.js";

describe("plannerCases", () => {
  it("should give every case a unique name", () => {
    const names = plannerCases.map((plannerCase) => plannerCase.name);

    expect(new Set(names).size).toBe(names.length);
  });

  it("should give every case at least one check", () => {
    for (const plannerCase of plannerCases) {
      expect(plannerCase.checks.length).toBeGreaterThan(0);
    }
  });
});
