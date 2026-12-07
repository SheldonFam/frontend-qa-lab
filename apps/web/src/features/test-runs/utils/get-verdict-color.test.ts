import { describe, expect, it } from "vitest";

import { getVerdictColor } from "./get-verdict-color";

describe("getVerdictColor", () => {
  it("should color only the finished results", () => {
    expect(getVerdictColor("passed")).toBe("green");
    expect(getVerdictColor("has_failures")).toBe("red");
    expect(getVerdictColor("could_not_run")).toBe("orange");
    expect(getVerdictColor("cancelled")).toBeUndefined();
    expect(getVerdictColor("running")).toBeUndefined();
  });
});
