import type { ApiRunStatus } from "../../../types/api";

import type { RunOutcome } from "../utils/get-run-outcome";

export type TestRunStatus = ApiRunStatus;

export interface TestRun {
  id: string;
  name: string;
  targetUrl: string;

  status: TestRunStatus;
  outcome: RunOutcome;

  totalScenarios: number;
  passedScenarios: number;
  failedScenarios: number;
  couldNotRunScenarios: number;

  languages: string[];

  createdAt: string;
  startedAt: string | null;

  duration: number | null;
}

export type TestRunStatusFilter =
  | "all"
  | "passed"
  | "has_failures"
  | "could_not_run"
  | "cancelled"
  | "in_progress";
