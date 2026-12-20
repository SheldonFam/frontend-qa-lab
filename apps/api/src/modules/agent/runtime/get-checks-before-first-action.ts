import type { TestPlan, TestPlanStep } from "@frontend-qa-lab/contracts";

import { ASSERTION_TOOLS } from "./tool-groups.js";

function describeCheck(step: TestPlanStep): string {
  if (step.action === "assert_url") {
    return `the address ${step.expectedResult}`;
  }

  if (step.action === "assert_images_loaded") {
    return "the images load";
  }

  if (step.action === "assert_text") {
    return `${step.target} shows "${step.expectedResult}"`;
  }

  return step.target;
}

// Plan check steps use the same names as the check tools, such as assert_visible
export function getChecksBeforeFirstAction(testPlan: TestPlan): string[] {
  const checks: string[] = [];

  for (const step of testPlan.steps) {
    if (!ASSERTION_TOOLS.includes(step.action)) {
      break;
    }

    checks.push(describeCheck(step));
  }

  return checks;
}
