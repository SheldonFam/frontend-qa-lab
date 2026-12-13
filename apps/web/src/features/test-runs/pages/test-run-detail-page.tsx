import { Link, useParams } from "react-router";

import { Button, Group, Stack } from "@mantine/core";

import { Page } from "../../../components/layout/page";
import { ErrorState } from "../../../components/feedback/error-state";
import { LoadingState } from "../../../components/feedback/loading-state";

import { CancelRunButton } from "../components/cancel-run-button";
import { RunResultCard } from "../components/run-result-card";
import { RunSetup } from "../components/run-setup";
import { ScenarioResultsCard } from "../components/scenario-results-card";
import { useTestRun, useTestRunUpdates } from "../hooks/use-test-runs";

export default function TestRunDetailPage() {
  const { id } = useParams<{ id: string }>();

  const { data: run, isPending, isError, error, refetch } = useTestRun(id);
  const currentScenario = useTestRunUpdates(id, run?.status);

  return (
    <Page
      title="Test Run Details"
      description="Monitor your test execution and view scenario results."
      actions={
        <Group>
          {run && <CancelRunButton run={run} />}

          <Button component={Link} to="/test-runs" variant="default">
            Back to Test Runs
          </Button>

          <Button component={Link} to="/test-configuration">
            New Test Run
          </Button>
        </Group>
      }
    >
      {/* Loading State */}
      {isPending && <LoadingState message="Loading test run..." />}

      {/* Error State */}
      {isError && (
        <ErrorState
          title="Failed to load test run"
          message={error.message}
          onRetry={() => {
            void refetch();
          }}
        />
      )}

      {/* Run Data */}
      {run && (
        <Stack gap="lg">
          <RunResultCard run={run} />

          <ScenarioResultsCard
            runId={run.id}
            runStatus={run.status}
            scenarios={run.scenarios}
            results={run.results}
            currentScenario={currentScenario}
          />

          <RunSetup run={run} />
        </Stack>
      )}
    </Page>
  );
}
