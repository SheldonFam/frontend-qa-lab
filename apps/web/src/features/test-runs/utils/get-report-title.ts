import type { ApiTestRun } from "../../../types/api";

import { formatDateOnly } from "./format-date";
import { getRunName } from "./to-test-run";

// The browser uses the page title as the file name when the report is saved as a PDF
export function getReportTitle(run: ApiTestRun): string {
  return `QA report · ${getRunName(run.targetUrl)} · ${formatDateOnly(run.createdAt)}`;
}
