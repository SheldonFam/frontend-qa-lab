import type { ScenarioResult } from "@frontend-qa-lab/contracts";

export interface AgentGrade {
  correct: boolean;
  reason: string | null;
}

function addError(message: string, error: string | null): string {
  if (error === null) {
    return message;
  }

  return `${message} (${error})`;
}

export function gradeAgentResult(
  expectedStatus: ScenarioResult["status"],
  result: ScenarioResult,
): AgentGrade {
  if (expectedStatus === "passed") {
    if (result.status === "passed") {
      return { correct: true, reason: null };
    }

    return {
      correct: false,
      reason: addError(
        "Expected passed, but the agent reported failed",
        result.error,
      ),
    };
  }

  if (result.status === "passed") {
    return {
      correct: false,
      reason: "Expected failed, but the agent reported passed",
    };
  }

  const foundTheProblem = result.assertions.some(
    (assertion) => !assertion.passed,
  );

  if (foundTheProblem) {
    return { correct: true, reason: null };
  }

  return {
    correct: false,
    reason: addError(
      "The agent reported failed, but none of its checks failed",
      result.error,
    ),
  };
}
