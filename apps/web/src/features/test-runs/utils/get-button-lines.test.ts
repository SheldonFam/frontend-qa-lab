import { describe, expect, it } from "vitest";

import { getButtonLines } from "./get-button-lines";

describe("getButtonLines", () => {
  it("should show repeated buttons once with how many there are", () => {
    const buttons = Array.from({ length: 20 }, () => ({
      text: "Add to basket",
      disabled: false,
    }));

    expect(getButtonLines(buttons)).toEqual(["Add to basket · Enabled × 20"]);
  });

  it("should keep a disabled button apart from an enabled one with the same name", () => {
    expect(
      getButtonLines([
        { text: "Save", disabled: false },
        { text: "Save", disabled: true },
        { text: "Save", disabled: false },
      ]),
    ).toEqual(["Save · Enabled × 2", "Save · Disabled"]);
  });

  it("should keep the order in which buttons first appear", () => {
    expect(
      getButtonLines([
        { text: "Search", disabled: false },
        { text: "Menu", disabled: false },
        { text: "Search", disabled: false },
      ]),
    ).toEqual(["Search · Enabled × 2", "Menu · Enabled"]);
  });

  it("should name a button with no text and leave out the count for a single button", () => {
    expect(getButtonLines([{ text: "", disabled: false }])).toEqual([
      "(Unnamed button) · Enabled",
    ]);
  });

  it("should return no lines when there are no buttons", () => {
    expect(getButtonLines([])).toEqual([]);
  });
});
