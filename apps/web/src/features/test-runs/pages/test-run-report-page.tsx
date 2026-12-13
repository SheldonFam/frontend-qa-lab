import {
  Anchor,
  Box,
  Button,
  Container,
  Group,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { ArrowLeft, Printer } from "lucide-react";
import { Link, useParams } from "react-router";

import { ErrorState } from "../../../components/feedback/error-state";
import { LoadingState } from "../../../components/feedback/loading-state";
import { APP_NAME } from "../../../constants/app";

import { ReportFailure } from "../components/report-failure";
import { ReportScenarioTable } from "../components/report-scenario-table";
import { ReportSummary } from "../components/report-summary";
import { useTestRun } from "../hooks/use-test-runs";
import { formatDate } from "../utils/format-date";
import { getReportTitle } from "../utils/get-report-title";
import { isRunFinished } from "../utils/is-run-finished";

import classes from "./test-run-report-page.module.css";

export default function TestRunReportPage() {
  const { id } = useParams<{ id: string }>();

  const { data: run, isPending, isError, error, refetch } = useTestRun(id);

  const firstRunQuery = useTestRun(run?.rerunOf?.runId);

  const failedScenarios = run
    ? run.scenarios.filter((scenario) => scenario.status === "failed")
    : [];

  return (
    <Container component="main" size="md" className={classes.page}>
      <title>{run ? getReportTitle(run) : `QA report · ${APP_NAME}`}</title>

      <Group justify="space-between" mb="lg" className={classes.toolbar}>
        <Anchor component={Link} to={`/test-runs/${id}`} size="sm">
          <Group gap={4}>
            <ArrowLeft size={16} aria-hidden />
            Back to run
          </Group>
        </Anchor>

        {run && isRunFinished(run.status) && (
          <Button
            leftSection={<Printer size={16} aria-hidden />}
            onClick={() => window.print()}
          >
            Print / Save as PDF
          </Button>
        )}
      </Group>

      {isPending && <LoadingState message="Loading report..." />}

      {isError && (
        <ErrorState
          title="Failed to load report"
          message={error.message}
          onRetry={() => {
            void refetch();
          }}
        />
      )}

      {run && !isRunFinished(run.status) && (
        <Stack align="center" gap="sm" py="xl">
          <Title order={1} size="h3">
            The report is ready when the run finishes
          </Title>

          <Anchor component={Link} to={`/test-runs/${run.id}`}>
            Go back to the run
          </Anchor>
        </Stack>
      )}

      {run && isRunFinished(run.status) && (
        <Box className={classes.document}>
          <Stack gap="xl">
            <ReportSummary
              run={run}
              firstRun={firstRunQuery.data}
              isFirstRunError={firstRunQuery.isError}
            />

            <Stack gap="xl" className={classes.details}>
              <Title order={2} size="h3">
                Details
              </Title>

              <ReportScenarioTable run={run} />

              {failedScenarios.length > 0 && (
                <Stack gap="lg">
                  <Title order={3} size="h4">
                    Failures
                  </Title>

                  {failedScenarios.map((scenario) => {
                    const result = run.results.find(
                      (item) => item.scenarioId === scenario.id,
                    );

                    if (!result) {
                      return null;
                    }

                    return (
                      <ReportFailure
                        key={scenario.id}
                        runId={run.id}
                        scenario={scenario}
                        result={result}
                      />
                    );
                  })}
                </Stack>
              )}
            </Stack>

            <Text size="xs" c="dimmed">
              Made by {APP_NAME} on {formatDate(new Date().toISOString())}. AI
              text explains failures but does not decide pass or fail.
            </Text>
          </Stack>
        </Box>
      )}
    </Container>
  );
}
