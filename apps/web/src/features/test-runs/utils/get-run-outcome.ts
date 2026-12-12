import type { TestRunStatus } from "../types/test-run";

export type RunOutcomeStatus =
  | "queued"
  | "planning"
  | "running"
  | "passed"
  | "has_failures"
  | "could_not_run"
  | "cancelled";

export interface RunOutcome {
  status: RunOutcomeStatus;
  label: string;
}

interface ScenarioCounts {
  total: number;
  failed: number;
  couldNotRun: number;
}

export function getRunOutcome(
  status: TestRunStatus,
  counts: ScenarioCounts,
): RunOutcome {
  switch (status) {
    case "queued":
      return { status: "queued", label: "Queued" };

    case "planning":
      return { status: "planning", label: "Planning" };

    case "running":
      return { status: "running", label: "Running" };

    case "failed":
      return { status: "could_not_run", label: "Couldn't run" };

    case "cancelled":
      return { status: "cancelled", label: "Cancelled" };

    case "completed":
      if (counts.failed > 0) {
        return {
          status: "has_failures",
          label: `${counts.failed} of ${counts.total} failed`,
        };
      }

      if (counts.couldNotRun > 0) {
        return {
          status: "could_not_run",
          label: `${counts.couldNotRun} of ${counts.total} couldn't run`,
        };
      }

      return { status: "passed", label: "Passed" };
  }
}
