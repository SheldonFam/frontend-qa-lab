import type { TestPlanStep } from "@frontend-qa-lab/contracts";

import type { TestPlan } from "../schemas/test-plan.schema.js";
import type { TestScenario } from "../../runs/types/scenario.types.js";

function isNavigationToRunRoute(
  step: TestPlanStep,
  targetUrl: string,
  runRoutes: string[],
): boolean {
  if (step.action !== "navigate") {
    return false;
  }

  const stepUrl = URL.parse(step.target, targetUrl)?.href;

  return runRoutes.some(
    (route) => URL.parse(route, targetUrl)?.href === stepUrl,
  );
}

export function mapTestPlanToScenario(
  testPlan: TestPlan,
  scenario: TestScenario,
  targetUrl: string,
  runRoutes: string[],
): TestPlan {
  const steps = testPlan.steps.filter((step) => {
    // Each run route already has its own scenario that opens it, so a step that goes to one is never needed here
    if (isNavigationToRunRoute(step, targetUrl, runRoutes)) {
      return false;
    }

    const scope = step.scope;

    // No scope means the step applies to every scenario.
    if (!scope) {
      return true;
    }

    // A specified route must match the current scenario.
    const routeMatches = !scope.routes || scope.routes.includes(scenario.route);

    // A specified language must match the current scenario.
    const languageMatches =
      !scope.languages || scope.languages.includes(scenario.language);

    // All specified conditions must match.
    return routeMatches && languageMatches;
  });

  return {
    ...testPlan,
    steps,
  };
}
