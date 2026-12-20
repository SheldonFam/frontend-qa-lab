import { describe, expect, it } from "vitest";
import type { TestPlan, TestPlanStep } from "@frontend-qa-lab/contracts";

import { getChecksBeforeFirstAction } from "./get-checks-before-first-action.js";

function createPlan(steps: TestPlanStep[]): TestPlan {
  return {
    id: "plan-1",
    name: "Plan",
    description: "A test plan",
    steps,
  };
}

describe("getChecksBeforeFirstAction", () => {
  it("should list the checks that come before the first click, like the real Web Scraper plan", () => {
    const checks = getChecksBeforeFirstAction(
      createPlan([
        { id: "step-1", action: "assert_visible", target: "the page heading" },
        { id: "step-2", action: "assert_visible", target: "the category menu" },
        { id: "step-3", action: "click", target: "the Computers category" },
        { id: "step-4", action: "assert_visible", target: "the products list" },
      ]),
    );

    expect(checks).toEqual(["the page heading", "the category menu"]);
  });

  it("should list nothing when the plan starts with a click, like closing a popup", () => {
    const checks = getChecksBeforeFirstAction(
      createPlan([
        { id: "step-1", action: "click", target: "Close button" },
        { id: "step-2", action: "assert_visible", target: "Pricing link" },
      ]),
    );

    expect(checks).toEqual([]);
  });

  it.each([
    {
      firstStep: "fill",
      step: {
        id: "step-1",
        action: "fill",
        target: "the search box",
        value: "Boston",
      },
    },
    {
      firstStep: "navigate",
      step: { id: "step-1", action: "navigate", target: "the pricing page" },
    },
  ] satisfies { firstStep: string; step: TestPlanStep }[])(
    "should list nothing when the plan starts with $firstStep",
    ({ step }) => {
      const checks = getChecksBeforeFirstAction(
        createPlan([
          step,
          { id: "step-2", action: "assert_visible", target: "the results" },
        ]),
      );

      expect(checks).toEqual([]);
    },
  );

  it("should describe every kind of check in plain words", () => {
    const checks = getChecksBeforeFirstAction(
      createPlan([
        {
          id: "step-1",
          action: "assert_visible",
          target: "the Kuala Lumpur heading",
        },
        {
          id: "step-2",
          action: "assert_text",
          target: "the price",
          expectedResult: "$488.64",
        },
        {
          id: "step-3",
          action: "assert_url",
          expectedResult: "/wiki/Kuala_Lumpur",
        },
        { id: "step-4", action: "assert_images_loaded" },
      ]),
    );

    expect(checks).toEqual([
      "the Kuala Lumpur heading",
      'the price shows "$488.64"',
      "the address /wiki/Kuala_Lumpur",
      "the images load",
    ]);
  });
});
