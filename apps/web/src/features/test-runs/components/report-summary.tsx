import { Box, List, Stack, Text, Title } from "@mantine/core";

import type { ApiTestRun } from "../../../types/api";
import { formatDate } from "../utils/format-date";
import { formatDuration } from "../utils/format-duration";
import { getEvaluation } from "../utils/get-evaluation";
import { getOpenProblems } from "../utils/get-open-problems";
import { getResultFacts } from "../utils/get-result-facts";
import { getRunOutcome } from "../utils/get-run-outcome";
import { getRunScope } from "../utils/get-run-scope";
import { getRunVerdict } from "../utils/get-run-verdict";
import { getScenarioCounts } from "../utils/get-scenario-counts";
import { getVerdictColor } from "../utils/get-verdict-color";
import { toTestRun } from "../utils/to-test-run";

import { ReportComparison } from "./report-comparison";
import classes from "./report-summary.module.css";

interface ReportSummaryProps {
  run: ApiTestRun;
  firstRun: ApiTestRun | undefined;
  isFirstRunError: boolean;
}

interface Fact {
  label: string;
  value: string;
}

export function ReportSummary({
  run,
  firstRun,
  isFirstRunError,
}: ReportSummaryProps) {
  const testRun = toTestRun(run);
  const counts = getScenarioCounts(run.scenarios);
  const outcome = getRunOutcome(run.status, counts);
  const scope = getRunScope(run);
  const openProblems = getOpenProblems(run);

  const facts: Fact[] = [
    { label: "Run ID", value: run.id },
    { label: "Run on", value: formatDate(run.createdAt) },
    { label: "Took", value: formatDuration(testRun) },
    { label: "Website", value: run.targetUrl },
    { label: "Browser", value: run.browser ?? "Not recorded" },
    { label: "Screen sizes", value: scope.screenSizes.join(", ") },
    { label: "Languages", value: scope.languages.join(", ") },
    { label: "Pages tested", value: scope.routes.join(", ") },
  ];

  return (
    <Stack gap="xl">
      <Stack gap="md">
        <Title order={1} size="h2">
          QA report for {testRun.name}
        </Title>

        <Box component="dl" className={classes.facts}>
          {facts.map((fact) => (
            <Box key={fact.label} display="contents">
              <Text component="dt" size="sm" c="dimmed">
                {fact.label}
              </Text>

              <Text component="dd" size="sm" className={classes.factValue}>
                {fact.value}
              </Text>
            </Box>
          ))}
        </Box>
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
          Evaluation
        </Title>

        <Text size="sm">
          {getEvaluation(run.status, counts.failed, counts.couldNotRun)}
        </Text>

        <Text size="xs" c="dimmed">
          Written automatically from the check results.
        </Text>
      </Stack>

      {openProblems.length > 0 && (
        <Stack gap={4}>
          <Title order={2} size="h4">
            Open problems
          </Title>

          <List size="sm" style={{ overflowWrap: "anywhere" }}>
            {openProblems.map((problem) => (
              <List.Item key={problem.scenarioId}>
                {problem.scenarioLabel}: {problem.text}
              </List.Item>
            ))}
          </List>
        </Stack>
      )}

      {run.rerunOf && (
        <ReportComparison
          run={run}
          rerunOf={run.rerunOf}
          firstRun={firstRun}
          isFirstRunError={isFirstRunError}
        />
      )}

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
