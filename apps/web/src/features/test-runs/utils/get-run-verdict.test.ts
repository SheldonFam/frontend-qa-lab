import { describe, expect, it } from "vitest";

import { getRunVerdict } from "./get-run-verdict";

function createCounts(
  total: number,
  passed: number,
  failed: number,
  couldNotRun = 0,
) {
  return {
    total,
    passed,
    failed,
    couldNotRun,
    completed: passed + failed + couldNotRun,
  };
}

describe("getRunVerdict", () => {
  it("should say how many couldn't run when none failed", () => {
    expect(getRunVerdict("completed", createCounts(2, 1, 0, 1))).toBe(
      "1 of 2 scenarios couldn't run",
    );
    expect(getRunVerdict("completed", createCounts(3, 0, 1, 2))).toBe(
      "1 of 3 scenarios failed",
    );
  });

  it("should say how a finished run went", () => {
    expect(getRunVerdict("completed", createCounts(8, 8, 0))).toBe(
      "All 8 scenarios passed",
    );
    expect(getRunVerdict("completed", createCounts(1, 1, 0))).toBe(
      "The scenario passed",
    );
    expect(getRunVerdict("completed", createCounts(2, 1, 1))).toBe(
      "1 of 2 scenarios failed",
    );
  });

  it("should say a crashed run stopped with an error", () => {
    expect(getRunVerdict("failed", createCounts(3, 0, 0))).toBe(
      "The run stopped with an error",
    );
  });

  it("should say how far a cancelled run got", () => {
    expect(getRunVerdict("cancelled", createCounts(3, 0, 0))).toBe(
      "Cancelled before any scenario finished",
    );
    expect(getRunVerdict("cancelled", createCounts(3, 1, 1))).toBe(
      "Cancelled after 2 of 3 scenarios",
    );
  });

  it("should describe a run that is still going", () => {
    expect(getRunVerdict("queued", createCounts(2, 0, 0))).toBe(
      "Waiting to start",
    );
    expect(getRunVerdict("planning", createCounts(2, 0, 0))).toBe(
      "Planning the test",
    );
    expect(getRunVerdict("running", createCounts(4, 1, 1))).toBe(
      "Running: 2 of 4 scenarios done",
    );
  });
});
