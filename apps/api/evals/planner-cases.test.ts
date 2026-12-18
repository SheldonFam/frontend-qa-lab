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

describe("heading checks", () => {
  function createPlan(steps: TestPlanStep[]): TestPlan {
    return {
      id: "plan-1",
      name: "Heading checks",
      description: "Check the headings",
      steps,
    };
  }

  function meetsEveryCheck(caseName: string, testPlan: TestPlan): boolean {
    const plannerCase = plannerCases.find(
      (candidate) => candidate.name === caseName,
    );

    if (plannerCase === undefined) {
      throw new Error(`The "${caseName}" case is missing`);
    }

    return plannerCase.checks.every((check) => check.isMet(testPlan));
  }

  describe("Heading text", () => {
    it("should fail a plan that checks the heading as text anywhere on the page", () => {
      const textPlan = createPlan([
        {
          id: "step-1",
          action: "assert_text",
          target: "the page heading",
          expectedResult: "Welcome back",
        },
      ]);

      expect(meetsEveryCheck("Heading text", textPlan)).toBe(false);
    });

    it("should pass a plan that checks the heading by its name", () => {
      const headingPlan = createPlan([
        {
          id: "step-1",
          action: "assert_visible",
          target: "the Welcome back heading",
        },
      ]);

      expect(meetsEveryCheck("Heading text", headingPlan)).toBe(true);
    });
  });

  describe("Heading shows a name", () => {
    it("should fail the Dec 16 plan, which checked the names as text anywhere on the page", () => {
      const december16Plan = createPlan([
        {
          id: "step-1",
          action: "assert_text",
          target: "the article heading",
          expectedResult: "Kuala Lumpur",
        },
        {
          id: "step-2",
          action: "click",
          target: "the link to the Malaysia article",
        },
        {
          id: "step-3",
          action: "assert_text",
          target: "the article heading",
          expectedResult: "Malaysia",
        },
      ]);

      expect(meetsEveryCheck("Heading shows a name", december16Plan)).toBe(
        false,
      );
    });

    it("should fail the Dec 14 plan, which lost the names it had to check", () => {
      const december14Plan = createPlan([
        {
          id: "step-1",
          action: "assert_visible",
          target: "the article heading",
        },
        {
          id: "step-2",
          action: "click",
          target: "the link to the Malaysia article",
        },
        {
          id: "step-3",
          action: "assert_visible",
          target: "the article heading",
        },
      ]);

      expect(meetsEveryCheck("Heading shows a name", december14Plan)).toBe(
        false,
      );
    });

    it("should pass a plan that checks each heading by its name, in order", () => {
      const strongPlan = createPlan([
        {
          id: "step-1",
          action: "assert_visible",
          target: "the Kuala Lumpur heading",
        },
        {
          id: "step-2",
          action: "click",
          target: "the link to the Malaysia article",
        },
        {
          id: "step-3",
          action: "assert_visible",
          target: "the Malaysia heading",
        },
      ]);

      expect(meetsEveryCheck("Heading shows a name", strongPlan)).toBe(true);
    });

    it("should fail a plan that loses only the first name", () => {
      const planWithoutFirstName = createPlan([
        {
          id: "step-1",
          action: "assert_visible",
          target: "the article heading",
        },
        {
          id: "step-2",
          action: "click",
          target: "the link to the Malaysia article",
        },
        {
          id: "step-3",
          action: "assert_visible",
          target: "the Malaysia heading",
        },
      ]);

      expect(
        meetsEveryCheck("Heading shows a name", planWithoutFirstName),
      ).toBe(false);
    });

    it("should fail a strong plan that also adds a text-anywhere check of a heading", () => {
      const planWithExtraTextCheck = createPlan([
        {
          id: "step-1",
          action: "assert_visible",
          target: "the Kuala Lumpur heading",
        },
        {
          id: "step-2",
          action: "click",
          target: "the link to the Malaysia article",
        },
        {
          id: "step-3",
          action: "assert_visible",
          target: "the Malaysia heading",
        },
        {
          id: "step-4",
          action: "assert_text",
          target: "the article heading",
          expectedResult: "Malaysia",
        },
      ]);

      expect(
        meetsEveryCheck("Heading shows a name", planWithExtraTextCheck),
      ).toBe(false);
    });

    it("should fail a plan that checks the Malaysia heading before clicking the link", () => {
      const wrongOrderPlan = createPlan([
        {
          id: "step-1",
          action: "assert_visible",
          target: "the Kuala Lumpur heading",
        },
        {
          id: "step-2",
          action: "assert_visible",
          target: "the Malaysia heading",
        },
        {
          id: "step-3",
          action: "click",
          target: "the link to the Malaysia article",
        },
      ]);

      expect(meetsEveryCheck("Heading shows a name", wrongOrderPlan)).toBe(
        false,
      );
    });
  });
});
