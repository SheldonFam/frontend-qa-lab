import { describe, expect, it } from "vitest";

import { getRunOutcome } from "./get-run-outcome";

describe("getRunOutcome", () => {
  it("should keep the step name while a run is still going", () => {
    expect(
      getRunOutcome("queued", { total: 2, failed: 0, couldNotRun: 0 }),
    ).toEqual({
      status: "queued",
      label: "Queued",
    });
    expect(
      getRunOutcome("planning", { total: 2, failed: 0, couldNotRun: 0 }),
    ).toEqual({
      status: "planning",
      label: "Planning",
    });
    expect(
      getRunOutcome("running", { total: 2, failed: 1, couldNotRun: 0 }),
    ).toEqual({
      status: "running",
      label: "Running",
    });
  });

  it("should say Passed when a finished run has no failed scenarios", () => {
    expect(
      getRunOutcome("completed", { total: 8, failed: 0, couldNotRun: 0 }),
    ).toEqual({
      status: "passed",
      label: "Passed",
    });
  });

  it("should count the failed scenarios when a finished run has any", () => {
    expect(
      getRunOutcome("completed", { total: 2, failed: 1, couldNotRun: 0 }),
    ).toEqual({
      status: "has_failures",
      label: "1 of 2 failed",
    });
  });

  it("should say Couldn't run when the run itself stopped with an error", () => {
    expect(
      getRunOutcome("failed", { total: 3, failed: 0, couldNotRun: 0 }),
    ).toEqual({
      status: "could_not_run",
      label: "Couldn't run",
    });
  });

  it("should count the scenarios that couldn't run when none failed", () => {
    expect(
      getRunOutcome("completed", { total: 2, failed: 0, couldNotRun: 1 }),
    ).toEqual({
      status: "could_not_run",
      label: "1 of 2 couldn't run",
    });
  });

  it("should show the failures first when some failed and some couldn't run", () => {
    expect(
      getRunOutcome("completed", { total: 3, failed: 1, couldNotRun: 1 }),
    ).toEqual({
      status: "has_failures",
      label: "1 of 3 failed",
    });
  });

  it("should say Cancelled when the user cancelled the run", () => {
    expect(
      getRunOutcome("cancelled", { total: 1, failed: 0, couldNotRun: 0 }),
    ).toEqual({
      status: "cancelled",
      label: "Cancelled",
    });
  });
});
