import type { ApiTestRun } from "../../../types/api";

import { getFailedCheckTexts } from "./get-failed-check-texts";
import { getFriendlyError } from "./get-friendly-error";
import { getScenarioLabel } from "./get-scenario-label";

export interface OpenProblem {
  scenarioId: string;
  scenarioLabel: string;
  text: string;
}

export function getOpenProblems(run: ApiTestRun): OpenProblem[] {
  const problems: OpenProblem[] = [];

  for (const scenario of run.scenarios) {
    if (scenario.status !== "failed") {
      continue;
    }

    const result = run.results.find((item) => item.scenarioId === scenario.id);

    let text = "Failed";

    if (result?.error) {
      text = getFriendlyError(result.error).message;
    } else if (result) {
      const failedChecks = getFailedCheckTexts(result);

      if (failedChecks.length > 0) {
        text = failedChecks.join("; ");
      }
    }

    problems.push({
      scenarioId: scenario.id,
      scenarioLabel: getScenarioLabel(scenario),
      text,
    });
  }

  return problems;
}
