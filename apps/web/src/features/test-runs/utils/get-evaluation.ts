import type { ApiRunStatus } from "../../../types/api";

export function getEvaluation(
  status: ApiRunStatus,
  failedCount: number,
): string {
  if (status === "failed") {
    return "The test could not finish, so there is no result. Fix the error and run again.";
  }

  if (status === "cancelled") {
    return "The run was cancelled, so the result is incomplete. Run it again for a full result.";
  }

  if (failedCount === 0) {
    return "All checks passed. No problems found on the tested pages.";
  }

  if (failedCount === 1) {
    return "1 open problem. Not ready to release until it is fixed.";
  }

  return `${failedCount} open problems. Not ready to release until they are fixed.`;
}
