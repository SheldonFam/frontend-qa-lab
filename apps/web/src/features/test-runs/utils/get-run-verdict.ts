import type { TestRunStatus } from "../types/test-run";

interface ScenarioCounts {
  total: number;
  passed: number;
  failed: number;
  couldNotRun: number;
  completed: number;
}

export function getRunVerdict(
  status: TestRunStatus,
  counts: ScenarioCounts,
): string {
  switch (status) {
    case "queued":
      return "Waiting to start";

    case "planning":
      return "Planning the test";

    case "running":
      return `Running: ${counts.completed} of ${counts.total} scenarios done`;

    case "failed":
      return "The run stopped with an error";

    case "cancelled":
      return counts.completed === 0
        ? "Cancelled before any scenario finished"
        : `Cancelled after ${counts.completed} of ${counts.total} scenarios`;

    case "completed":
      if (counts.failed > 0) {
        return `${counts.failed} of ${counts.total} scenarios failed`;
      }

      if (counts.couldNotRun > 0) {
        return `${counts.couldNotRun} of ${counts.total} scenarios couldn't run`;
      }

      return counts.total === 1
        ? "The scenario passed"
        : `All ${counts.total} scenarios passed`;
  }
}
