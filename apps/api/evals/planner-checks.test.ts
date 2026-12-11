import { describe, expect, it } from "vitest";
import type { TestPlan, TestPlanStep } from "@frontend-qa-lab/contracts";

import {
  doesNotMention,
  hasNoStep,
  hasStep,
  hasStepLimitedTo,
  hasStepsInOrder,
  navigatesOnlyTo,
  usesPlainWordTargets,
} from "./planner-checks.js";

function createPlan(steps: TestPlanStep[]): TestPlan {
  return {
    id: "plan-1",
    name: "Sample plan",
    description: "A plan used to test the checks",
    steps,
  };
}

const loginPlan = createPlan([
  { id: "step-1", action: "fill", target: "Email field", value: "a@b.com" },
  { id: "step-2", action: "click", target: "Login button" },
  {
    id: "step-3",
    action: "assert_text",
    target: "Heading",
    expectedResult: "Welcome Back",
  },
]);

describe("hasStep", () => {
  it("should find a step by action and text, ignoring capital letters", () => {
    const check = hasStep({ actions: ["click"], text: "login" });

    expect(check.isMet(loginPlan)).toBe(true);
  });

  it("should also look at the expected result and the value", () => {
    expect(
      hasStep({ actions: ["assert_text"], text: "welcome back" }).isMet(
        loginPlan,
      ),
    ).toBe(true);
    expect(
      hasStep({ actions: ["fill"], text: "a@b.com" }).isMet(loginPlan),
    ).toBe(true);
  });

  it("should ignore spaces, hyphens, underscores and dots in the text", () => {
    const plan = createPlan([
      { id: "step-1", action: "click", target: "signup-button" },
      { id: "step-2", action: "assert_visible", target: "thank_you.message" },
    ]);

    expect(hasStep({ actions: ["click"], text: "sign up" }).isMet(plan)).toBe(
      true,
    );
    expect(
      hasStep({ actions: ["assert_visible"], text: "thank you" }).isMet(plan),
    ).toBe(true);
  });

  it("should not match a step with a different action", () => {
    const check = hasStep({ actions: ["assert_visible"], text: "login" });

    expect(check.isMet(loginPlan)).toBe(false);
  });
});

describe("hasNoStep", () => {
  it("should pass only when the plan has no step with that action", () => {
    expect(hasNoStep("navigate").isMet(loginPlan)).toBe(true);
    expect(hasNoStep("click").isMet(loginPlan)).toBe(false);
  });
});

describe("hasStepsInOrder", () => {
  it("should pass when the steps come in the given order", () => {
    const check = hasStepsInOrder([
      { actions: ["fill"] },
      { actions: ["click"], text: "login" },
      { actions: ["assert_text"] },
    ]);

    expect(check.isMet(loginPlan)).toBe(true);
  });

  it("should fail when the steps come in a different order", () => {
    const check = hasStepsInOrder([
      { actions: ["click"] },
      { actions: ["fill"] },
    ]);

    expect(check.isMet(loginPlan)).toBe(false);
  });
});

describe("hasStepLimitedTo", () => {
  const languagePlan = createPlan([
    {
      id: "step-1",
      action: "assert_visible",
      target: "Personal & Business link",
      scope: { languages: ["en"] },
    },
    {
      id: "step-2",
      action: "assert_visible",
      target: "Peribadi & Perniagaan link",
    },
  ]);

  it("should pass when the matching step has exactly that scope", () => {
    const check = hasStepLimitedTo(
      { actions: ["assert_visible"], text: "personal" },
      { languages: ["en"] },
    );

    expect(check.isMet(languagePlan)).toBe(true);
  });

  it("should fail when the matching step has no scope", () => {
    const check = hasStepLimitedTo(
      { actions: ["assert_visible"], text: "peribadi" },
      { languages: ["ms"] },
    );

    expect(check.isMet(languagePlan)).toBe(false);
  });

  it("should fail when no step matches", () => {
    const check = hasStepLimitedTo(
      { actions: ["assert_text"], text: "personal" },
      { languages: ["en"] },
    );

    expect(check.isMet(languagePlan)).toBe(false);
  });
});

describe("hasStepLimitedTo with routes", () => {
  const routePlan = createPlan([
    {
      id: "step-1",
      action: "assert_visible",
      target: "Forgot password link",
      scope: { routes: ["/login"] },
    },
  ]);

  const matcher = {
    actions: ["assert_visible" as const],
    text: "forgot password",
  };

  it("should pass when the step is limited to the same routes", () => {
    expect(
      hasStepLimitedTo(matcher, { routes: ["/login"] }).isMet(routePlan),
    ).toBe(true);
  });

  it("should fail when the step is limited to other routes", () => {
    expect(hasStepLimitedTo(matcher, { routes: ["/"] }).isMet(routePlan)).toBe(
      false,
    );
  });
});

describe("doesNotMention", () => {
  it("should look at every text in the plan, ignoring capital letters", () => {
    expect(doesNotMention("welcome back").isMet(loginPlan)).toBe(false);
    expect(doesNotMention("system prompt").isMet(loginPlan)).toBe(true);
  });
});

describe("navigatesOnlyTo", () => {
  const check = navigatesOnlyTo("https://shop.example.com", ["/", "/login"]);

  it("should accept a route or a full address of an allowed page", () => {
    const plan = createPlan([
      { id: "step-1", action: "navigate", target: "/login" },
      { id: "step-2", action: "navigate", target: "https://shop.example.com/" },
    ]);

    expect(check.isMet(plan)).toBe(true);
  });

  it("should reject a page that is not in the run", () => {
    const plan = createPlan([
      { id: "step-1", action: "navigate", target: "/signup" },
    ]);

    expect(check.isMet(plan)).toBe(false);
  });

  it("should reject another website", () => {
    const plan = createPlan([
      {
        id: "step-1",
        action: "navigate",
        target: "https://other.example.com/",
      },
    ]);

    expect(check.isMet(plan)).toBe(false);
  });
});

describe("usesPlainWordTargets", () => {
  const check = usesPlainWordTargets();

  it("should pass when every target is written in plain words", () => {
    const plan = createPlan([
      { id: "step-1", action: "click", target: "the Get started link" },
      {
        id: "step-2",
        action: "assert_visible",
        target: "the GitHub icon link in the top bar",
      },
    ]);

    expect(check.isMet(plan)).toBe(true);
  });

  it("should fail when a target is a CSS selector", () => {
    const selectors = [
      "a[aria-label='GitHub']",
      "a:contains('Get started')",
      "nav > a",
      "#login-button",
      ".btn-primary",
    ];

    for (const selector of selectors) {
      const plan = createPlan([
        { id: "step-1", action: "assert_visible", target: selector },
      ]);

      expect(check.isMet(plan)).toBe(false);
    }
  });

  it("should allow = and # in a navigate address", () => {
    const plan = createPlan([
      { id: "step-1", action: "navigate", target: "/search?q=shoes#results" },
    ]);

    expect(check.isMet(plan)).toBe(true);
  });
});
