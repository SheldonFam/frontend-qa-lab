import type { ApiScenarioResult } from "../../../types/api";

import { getAssertionDetails } from "./get-assertion-details";

export function getFailedCheckTexts(result: ApiScenarioResult): string[] {
  return result.assertions
    .filter((assertion) => !assertion.passed)
    .map(
      (assertion) =>
        `${assertion.name}: ${getAssertionDetails(assertion.message).join(", ")}`,
    );
}
