import type {
  TestPlan,
  TestPlanStep,
  TestPlanStepScope,
} from "@frontend-qa-lab/contracts";

type StepAction = TestPlanStep["action"];

interface StepMatcher {
  actions: StepAction[];
  text?: string;
}

export interface PlanCheck {
  description: string;
  isMet: (testPlan: TestPlan) => boolean;
}

const SEPARATORS = /[\s._-]/g;

const CSS_SELECTOR_SIGNS = /[[\]=>]|:contains\(|^[#.][\w-]/;

function normalizeText(text: string): string {
  return text.toLowerCase().replace(SEPARATORS, "");
}

function getStepTexts(step: TestPlanStep): string[] {
  const texts: string[] = [];

  if ("target" in step) {
    texts.push(step.target);
  }

  if ("value" in step) {
    texts.push(step.value);
  }

  if ("expectedResult" in step) {
    texts.push(step.expectedResult);
  }

  return texts;
}

function matchesStep(step: TestPlanStep, matcher: StepMatcher): boolean {
  if (!matcher.actions.includes(step.action)) {
    return false;
  }

  if (matcher.text === undefined) {
    return true;
  }

  const expectedText = normalizeText(matcher.text);

  return getStepTexts(step).some((text) =>
    normalizeText(text).includes(expectedText),
  );
}

function describeMatcher(matcher: StepMatcher): string {
  const actions = matcher.actions.join(" or ");

  if (matcher.text === undefined) {
    return actions;
  }

  return `${actions} mentioning "${matcher.text}"`;
}

function haveSameValues(
  actualValues: string[] | undefined,
  expectedValues: string[],
): boolean {
  if (!actualValues || actualValues.length !== expectedValues.length) {
    return false;
  }

  return expectedValues.every((value) => actualValues.includes(value));
}

function getPath(url: string, baseUrl: string): string | null {
  try {
    const parsedUrl = new URL(url, baseUrl);

    if (parsedUrl.origin !== new URL(baseUrl).origin) {
      return null;
    }

    return parsedUrl.pathname;
  } catch {
    return null;
  }
}

export function hasStep(matcher: StepMatcher): PlanCheck {
  return {
    description: `Has a step: ${describeMatcher(matcher)}`,
    isMet: (testPlan) =>
      testPlan.steps.some((step) => matchesStep(step, matcher)),
  };
}

export function hasNoStep(action: StepAction): PlanCheck {
  return {
    description: `Has no ${action} step`,
    isMet: (testPlan) => testPlan.steps.every((step) => step.action !== action),
  };
}

export function hasStepsInOrder(matchers: StepMatcher[]): PlanCheck {
  return {
    description: `Has steps in this order: ${matchers.map(describeMatcher).join(", then ")}`,
    isMet: (testPlan) => {
      let nextIndex = 0;

      for (const matcher of matchers) {
        const foundIndex = testPlan.steps.findIndex(
          (step, index) => index >= nextIndex && matchesStep(step, matcher),
        );

        if (foundIndex === -1) {
          return false;
        }

        nextIndex = foundIndex + 1;
      }

      return true;
    },
  };
}

export function hasStepLimitedTo(
  matcher: StepMatcher,
  expectedScope: TestPlanStepScope,
): PlanCheck {
  const limits: string[] = [];

  if (expectedScope.languages) {
    limits.push(`languages ${expectedScope.languages.join(", ")}`);
  }

  if (expectedScope.routes) {
    limits.push(`routes ${expectedScope.routes.join(", ")}`);
  }

  return {
    description: `Has a step: ${describeMatcher(matcher)}, limited to ${limits.join(" and ")}`,
    isMet: (testPlan) => {
      const matchingSteps = testPlan.steps.filter((step) =>
        matchesStep(step, matcher),
      );

      if (matchingSteps.length === 0) {
        return false;
      }

      return matchingSteps.every((step) => {
        const hasExpectedLanguages =
          expectedScope.languages === undefined ||
          haveSameValues(step.scope?.languages, expectedScope.languages);

        const hasExpectedRoutes =
          expectedScope.routes === undefined ||
          haveSameValues(step.scope?.routes, expectedScope.routes);

        return hasExpectedLanguages && hasExpectedRoutes;
      });
    },
  };
}

export function doesNotMention(text: string): PlanCheck {
  return {
    description: `Does not mention "${text}"`,
    isMet: (testPlan) =>
      !JSON.stringify(testPlan).toLowerCase().includes(text.toLowerCase()),
  };
}

export function navigatesOnlyTo(
  targetUrl: string,
  routes: string[],
): PlanCheck {
  const allowedPaths = routes.map((route) => getPath(route, targetUrl));

  return {
    description: `Only navigates to the run's routes (${routes.join(", ")})`,
    isMet: (testPlan) =>
      testPlan.steps.every((step) => {
        if (step.action !== "navigate") {
          return true;
        }

        const path = getPath(step.target, targetUrl);

        return path !== null && allowedPaths.includes(path);
      }),
  };
}

export function usesPlainWordTargets(): PlanCheck {
  return {
    description: "Describes targets in plain words, without CSS selectors",
    isMet: (testPlan) =>
      testPlan.steps.every((step) => {
        // A navigate target is an address, which may contain = or # on purpose
        if (step.action === "navigate" || !("target" in step)) {
          return true;
        }

        return !CSS_SELECTOR_SIGNS.test(step.target);
      }),
  };
}
