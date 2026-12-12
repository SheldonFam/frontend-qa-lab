import { describe, expect, it } from "vitest";

import { getEvaluation } from "./get-evaluation";

describe("getEvaluation", () => {
  it("should say there are no problems when every check passed", () => {
    expect(getEvaluation("completed", 0, 0)).toBe(
      "All checks passed. No problems found on the tested pages.",
    );
  });

  it("should count the open problems, with the right wording for one", () => {
    expect(getEvaluation("completed", 1, 0)).toBe(
      "1 open problem. Not ready to release until it is fixed.",
    );
    expect(getEvaluation("completed", 3, 0)).toBe(
      "3 open problems. Not ready to release until they are fixed.",
    );
  });

  it("should say the result is incomplete when some scenarios couldn't run", () => {
    expect(getEvaluation("completed", 0, 1)).toBe(
      "1 scenario couldn't run because the AI service stopped, so the result is incomplete. Run it again for a full result.",
    );
    expect(getEvaluation("completed", 0, 2)).toBe(
      "2 scenarios couldn't run because the AI service stopped, so the result is incomplete. Run them again for a full result.",
    );
  });

  it("should talk about the failures first when some failed and some couldn't run", () => {
    expect(getEvaluation("completed", 1, 1)).toBe(
      "1 open problem. Not ready to release until it is fixed.",
    );
  });

  it("should give no result when the run stopped or was cancelled", () => {
    expect(getEvaluation("failed", 0, 0)).toBe(
      "The test could not finish, so there is no result. Fix the error and run again.",
    );
    expect(getEvaluation("cancelled", 1, 0)).toBe(
      "The run was cancelled, so the result is incomplete. Run it again for a full result.",
    );
  });
});
