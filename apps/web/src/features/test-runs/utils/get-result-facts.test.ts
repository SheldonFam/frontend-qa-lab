import { describe, expect, it } from "vitest";

import { getResultFacts } from "./get-result-facts";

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

describe("getResultFacts", () => {
  it("should list only the counts that are not zero, then the pass rate", () => {
    expect(getResultFacts(createCounts(2, 1, 1))).toEqual([
      "1 passed",
      "1 failed",
      "pass rate 50%",
    ]);
    expect(getResultFacts(createCounts(8, 8, 0))).toEqual([
      "8 passed",
      "pass rate 100%",
    ]);
  });

  it("should count scenarios that did not run and leave out the pass rate when none ran", () => {
    expect(getResultFacts(createCounts(5, 1, 1))).toEqual([
      "1 passed",
      "1 failed",
      "3 not run",
      "pass rate 50%",
    ]);
    expect(getResultFacts(createCounts(3, 0, 0))).toEqual(["3 not run"]);
  });

  it("should list the scenarios that couldn't run and leave them out of the pass rate", () => {
    expect(getResultFacts(createCounts(2, 1, 0, 1))).toEqual([
      "1 passed",
      "1 couldn't run",
      "pass rate 100%",
    ]);
    expect(getResultFacts(createCounts(1, 0, 0, 1))).toEqual([
      "1 couldn't run",
    ]);
  });
});
