import type { RunOutcomeStatus } from "./get-run-outcome";

export function getVerdictColor(status: RunOutcomeStatus): string | undefined {
  switch (status) {
    case "passed":
      return "green";

    case "has_failures":
      return "red";

    case "could_not_run":
      return "orange";

    default:
      return undefined;
  }
}
