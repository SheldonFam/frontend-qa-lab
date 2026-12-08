import { describe, expect, it } from "vitest";

import { getStartProblems } from "./get-start-problems";

describe("getStartProblems", () => {
  it("should have no problems when the scenarios are generated and the requirements are written", () => {
    expect(getStartProblems(true, "Check the pricing page")).toEqual([]);
  });

  it("should ask for the scenarios when they are not generated", () => {
    expect(getStartProblems(false, "Check the pricing page")).toEqual([
      "Generate the scenarios first.",
    ]);
  });

  it("should ask for the requirements when they are empty or only spaces", () => {
    expect(getStartProblems(true, "")).toEqual([
      "Add the testing requirements.",
    ]);
    expect(getStartProblems(true, "   ")).toEqual([
      "Add the testing requirements.",
    ]);
  });

  it("should list both problems in page order when both steps are missing", () => {
    expect(getStartProblems(false, "")).toEqual([
      "Generate the scenarios first.",
      "Add the testing requirements.",
    ]);
  });
});
