import { describe, expect, it } from "vitest";

import type { ApiTestRun } from "../../../types/api";

import { getReportTitle } from "./get-report-title";

describe("getReportTitle", () => {
  it("should name the report after the website and the day of the run", () => {
    const run = {
      targetUrl: "https://demo-shop.example/pricing",
      createdAt: "2026-12-05T06:00:00.000Z",
    } as ApiTestRun;

    expect(getReportTitle(run)).toBe(
      "QA report · demo-shop.example · 05 Dec 2026",
    );
  });
});
