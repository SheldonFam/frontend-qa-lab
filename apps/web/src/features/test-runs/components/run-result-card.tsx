import { Anchor, Paper, Progress, Stack, Text, Title } from "@mantine/core";
import { Link } from "react-router";

import type { ApiTestRun } from "../../../types/api";
import { formatDate } from "../utils/format-date";
import { getResultFacts } from "../utils/get-result-facts";
import { getRunOutcome } from "../utils/get-run-outcome";
import { getRunVerdict } from "../utils/get-run-verdict";
import { getScenarioCounts } from "../utils/get-scenario-counts";
import { getVerdictColor } from "../utils/get-verdict-color";
import { isRunFinished } from "../utils/is-run-finished";

import { FinishedRunActions } from "./finished-run-actions";

interface RunResultCardProps {
  run: ApiTestRun;
}

export function RunResultCard({ run }: RunResultCardProps) {
  const counts = getScenarioCounts(run.scenarios);
  const outcome = getRunOutcome(run.status, counts);
  const isFinished = isRunFinished(run.status);

  const percentOfTotal = (value: number) =>
    counts.total > 0 ? (value / counts.total) * 100 : 0;

  return (
    <Paper withBorder radius="md" p="lg">
      <Stack gap="sm">
        <Title order={2} size="h3">
          Result
        </Title>

        {run.rerunOf && (
          <Text size="sm" c="dimmed">
            Re-run of the{" "}
            <Anchor component={Link} to={`/test-runs/${run.rerunOf.runId}`}>
              run from {formatDate(run.rerunOf.createdAt)}
            </Anchor>
            {" · "}
            {run.rerunOf.scope === "failed"
              ? "failed and couldn't-run scenarios only"
              : "all scenarios"}
          </Text>
        )}

        <Text fz="xl" fw={700} c={getVerdictColor(outcome.status)}>
          {getRunVerdict(run.status, counts)}
        </Text>

        {isFinished ? (
          // The text below gives the same numbers, so screen readers skip the bar
          <Progress.Root size="sm" radius="xl" aria-hidden>
            <Progress.Section
              value={percentOfTotal(counts.passed)}
              color="green"
              withAria={false}
            />
            <Progress.Section
              value={percentOfTotal(counts.failed)}
              color="red"
              withAria={false}
            />
            <Progress.Section
              value={percentOfTotal(counts.couldNotRun)}
              color="orange"
              withAria={false}
            />
          </Progress.Root>
        ) : (
          <Progress
            value={percentOfTotal(counts.completed)}
            size="sm"
            radius="xl"
            aria-label="Scenarios done"
          />
        )}

        <Text size="sm" c="dimmed">
          {isFinished
            ? getResultFacts(counts).join(" · ")
            : `${counts.passed} passed · ${counts.failed} failed`}
        </Text>

        {run.status === "failed" && run.error && (
          <Text size="sm">Reason: {run.error}</Text>
        )}

        {isFinished && <FinishedRunActions run={run} />}
      </Stack>
    </Paper>
  );
}
