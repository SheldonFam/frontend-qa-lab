import { describe, expect, it } from "vitest";

import { getInputLine } from "./get-input-line";

describe("getInputLine", () => {
  it("should show the placeholder once when it is also the name", () => {
    expect(
      getInputLine({
        type: "text",
        name: "What needs to be done?",
        placeholder: "What needs to be done?",
        disabled: false,
      }),
    ).toBe("text · What needs to be done? · Enabled");
  });

  it("should show the name and a different placeholder", () => {
    expect(
      getInputLine({
        type: "email",
        name: "Email address",
        placeholder: "you@example.com",
        disabled: false,
      }),
    ).toBe("email · Email address · you@example.com · Enabled");
  });

  it("should show the placeholder when the input has no name", () => {
    expect(
      getInputLine({
        type: "search",
        name: null,
        placeholder: "Search",
        disabled: true,
      }),
    ).toBe("search · Search · Disabled");
  });

  it("should show only the type and state when there is no name or placeholder", () => {
    expect(
      getInputLine({
        type: "text",
        name: null,
        placeholder: null,
        disabled: false,
      }),
    ).toBe("text · Enabled");
  });
});
