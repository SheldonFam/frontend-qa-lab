import { describe, expect, it } from "vitest";

import { getAssertionDetails } from "./get-assertion-details";

describe("getAssertionDetails", () => {
  it("should show a list as words separated by commas", () => {
    const message = JSON.stringify({
      passed: false,
      brokenImages: ["https://example.com/a.png", "https://example.com/b.png"],
    });

    expect(getAssertionDetails(message)).toEqual([
      "Broken images: https://example.com/a.png, https://example.com/b.png",
    ]);
  });

  it("should show an empty list as none", () => {
    const message = JSON.stringify({ passed: true, brokenImages: [] });

    expect(getAssertionDetails(message)).toEqual(["Broken images: none"]);
  });

  it("should keep numbers and plain text as they are", () => {
    const message = JSON.stringify({
      passed: true,
      reason: "ALL_IMAGES_LOADED",
      checkedImages: 3,
    });

    expect(getAssertionDetails(message)).toEqual([
      "Reason: ALL_IMAGES_LOADED",
      "Checked images: 3",
    ]);
  });
});
