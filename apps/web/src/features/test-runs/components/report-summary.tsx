import { Stack, Text, Title } from "@mantine/core";

import type { ApiTestRun } from "../../../types/api";
import { formatDate } from "../utils/format-date";
import { formatDuration } from "../utils/format-duration";
import { getResultFacts } from "../utils/get-result-facts";
import { getRunOutcome } from "../utils/get-run-outcome";
import { getRunVerdict } from "../utils/get-run-verdict";
import { getScenarioCounts } from "../utils/get-scenario-counts";
import { getVerdictColor } from "../utils/get-verdict-color";
import { toTestRun } from "../utils/to-test-run";

interface ReportSummaryProps {
  run: ApiTestRun;
}

export function ReportSummary({ run }: ReportSummaryProps) {
  const testRun = toTestRun(run);
  const counts = getScenarioCounts(run.scenarios);
  const outcome = getRunOutcome(run.status, counts);

  return (
    <Stack gap="lg">
      <Stack gap={4}>
        <Title order={1} size="h2">
          QA report for {testRun.name}
        </Title>

        <Text size="sm" c="dimmed">
          Run on {formatDate(run.createdAt)} · took {formatDuration(testRun)} ·{" "}
          {run.targetUrl}
        </Text>
      </Stack>

      <Stack gap={4}>
        <Text fz="xl" fw={700} c={getVerdictColor(outcome.status)}>
          {getRunVerdict(run.status, counts)}
        </Text>

        <Text size="sm" c="dimmed">
          {getResultFacts(counts).join(" · ")}
        </Text>

        {run.status === "failed" && run.error && (
          <Text size="sm">Reason: {run.error}</Text>
        )}
      </Stack>

      <Stack gap={4}>
        <Title order={2} size="h4">
          What was tested
        </Title>

        <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
          {run.requirements}
        </Text>
      </Stack>
    </Stack>
  );
}
