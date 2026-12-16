import { describe, expect, it } from "vitest";
import type { TestPlan, TestPlanStep } from "@frontend-qa-lab/contracts";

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

  describe("Search sent before checking", () => {
    const searchCase = plannerCases.find(
      (plannerCase) => plannerCase.name === "Search sent before checking",
    );

    function createSearchPlan(steps: TestPlanStep[]): TestPlan {
      return {
        id: "plan-1",
        name: "Team search",
        description: "Search for Boston teams",
        steps,
      };
    }

    function meetsEveryCheck(testPlan: TestPlan): boolean {
      if (searchCase === undefined) {
        throw new Error('The "Search sent before checking" case is missing');
      }

      return searchCase.checks.every((check) => check.isMet(testPlan));
    }

    it("should fail the plan from the real run that never clicked Search", () => {
      const planWithoutClick = createSearchPlan([
        {
          id: "step-1",
          action: "fill",
          target: "the team search box",
          value: "Boston",
        },
        {
          id: "step-2",
          action: "assert_text",
          target: "the team table",
          expectedResult: "Boston",
        },
      ]);

      expect(meetsEveryCheck(planWithoutClick)).toBe(false);
    });

    it("should pass a plan that clicks Search between the fill and the check", () => {
      const planWithClick = createSearchPlan([
        {
          id: "step-1",
          action: "fill",
          target: "the team search box",
          value: "Boston",
        },
        { id: "step-2", action: "click", target: "the Search button" },
        {
          id: "step-3",
          action: "assert_text",
          target: "the team table",
          expectedResult: "Boston",
        },
      ]);

      expect(meetsEveryCheck(planWithClick)).toBe(true);
    });
  });
});
