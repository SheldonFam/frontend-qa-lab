import { List, Stack, Text, Title } from "@mantine/core";

import type { ApiScenarioResult, ApiTestScenario } from "../../../types/api";
import { getAssertionDetails } from "../utils/get-assertion-details";
import { getFriendlyError } from "../utils/get-friendly-error";

import classes from "./report-failure.module.css";
import { ScenarioScreenshot } from "./scenario-screenshot";

interface ReportFailureProps {
  runId: string;
  scenario: ApiTestScenario;
  result: ApiScenarioResult;
}

interface ReportListProps {
  title: string;
  items: string[];
}

function ReportList({ title, items }: ReportListProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <Stack gap={4}>
      <Text size="sm" fw={600}>
        {title}
      </Text>

      <List size="sm" style={{ overflowWrap: "anywhere" }}>
        {items.map((item, index) => (
          <List.Item key={`${title}-${index}`}>{item}</List.Item>
        ))}
      </List>
    </Stack>
  );
}

export function ReportFailure({ runId, scenario, result }: ReportFailureProps) {
  const failedChecks = result.assertions
    .filter((assertion) => !assertion.passed)
    .map(
      (assertion) =>
        `${assertion.name}: ${getAssertionDetails(assertion.message).join(", ")}`,
    );

  return (
    <Stack gap="sm" className={classes.failure}>
      <Title order={3} size="h5">
        {scenario.language.toUpperCase()} · {scenario.route} ·{" "}
        {scenario.viewport.name}
      </Title>

      <ReportList title="Failed checks" items={failedChecks} />

      {result.error && (
        <Stack gap={4}>
          <Text size="sm" fw={600}>
            Error
          </Text>

          <Text size="sm" style={{ overflowWrap: "anywhere" }}>
            {getFriendlyError(result.error).message}
          </Text>
        </Stack>
      )}

      {result.failureAnalysis && (
        <>
          <Stack gap={4}>
            <Text size="sm" fw={600}>
              AI analysis
            </Text>

            <Text size="sm">{result.failureAnalysis.analysis}</Text>
          </Stack>

          <Stack gap={4}>
            <Text size="sm" fw={600}>
              Suggested action
            </Text>

            <Text size="sm">{result.failureAnalysis.suggestedAction}</Text>
          </Stack>
        </>
      )}

      <ReportList title="Console errors" items={result.consoleErrors} />
      <ReportList title="Page errors" items={result.pageErrors} />
      <ReportList title="Failed requests" items={result.failedRequests} />

      <div className={classes.screenshot}>
        <ScenarioScreenshot
          runId={runId}
          scenarioId={result.scenarioId}
          hasScreenshot={Boolean(result.screenshotPath)}
        />
      </div>
    </Stack>
  );
}
