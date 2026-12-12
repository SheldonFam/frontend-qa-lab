import type { ApiRunStatus } from "../../../types/api";

export function getEvaluation(
  status: ApiRunStatus,
  failedCount: number,
  couldNotRunCount: number,
): string {
  if (status === "failed") {
    return "The test could not finish, so there is no result. Fix the error and run again.";
  }

  if (status === "cancelled") {
    return "The run was cancelled, so the result is incomplete. Run it again for a full result.";
  }

  if (failedCount === 0 && couldNotRunCount === 1) {
    return "1 scenario couldn't run because the AI service stopped, so the result is incomplete. Run it again for a full result.";
  }

  if (failedCount === 0 && couldNotRunCount > 1) {
    return `${couldNotRunCount} scenarios couldn't run because the AI service stopped, so the result is incomplete. Run them again for a full result.`;
  }

  if (failedCount === 0) {
    return "All checks passed. No problems found on the tested pages.";
  }

  if (failedCount === 1) {
    return "1 open problem. Not ready to release until it is fixed.";
  }

  return `${failedCount} open problems. Not ready to release until they are fixed.`;
}
