import { describe, expect, it } from "vitest";

import { agentCases } from "./agent-cases.js";

describe("agentCases", () => {
  it("should give every case a unique name and route", () => {
    const names = agentCases.map((agentCase) => agentCase.name);
    const routes = agentCases.map((agentCase) => agentCase.route);

    expect(new Set(names).size).toBe(names.length);
    expect(new Set(routes).size).toBe(routes.length);
  });

  it("should give every case a route and at least one plan step", () => {
    for (const agentCase of agentCases) {
      expect(agentCase.route.startsWith("/")).toBe(true);
      expect(agentCase.steps.length).toBeGreaterThan(0);
    }
  });

  it("should include cases that must pass and cases that must fail", () => {
    const expectedStatuses = agentCases.map(
      (agentCase) => agentCase.expectedStatus,
    );

    expect(expectedStatuses).toContain("passed");
    expect(expectedStatuses).toContain("failed");
  });
});
