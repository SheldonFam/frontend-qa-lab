import type { ApiRunStatus, ApiScenarioResult } from "../../../types/api";

import { getFriendlyError } from "./get-friendly-error";

export function getNotRunText(runStatus: ApiRunStatus): string {
  return runStatus === "cancelled"
    ? "Skipped: the run was cancelled"
    : "Skipped: the run stopped before this scenario";
}

export function getResultText(result: ApiScenarioResult | undefined): string {
  if (!result) {
    return "Waiting for execution...";
  }

  if (result.error) {
    return getFriendlyError(result.error).message;
  }

  return result.title ?? "—";
}
