import { useRef } from "react";
import { Alert, Button, Group, Stack } from "@mantine/core";
import { Link, useNavigate } from "react-router";

import type { ApiRerunScope, ApiTestRun } from "../../../types/api";
import { useRerunTestRun } from "../hooks/use-test-runs";

interface FinishedRunActionsProps {
  run: ApiTestRun;
}

export function FinishedRunActions({ run }: FinishedRunActionsProps) {
  const navigate = useNavigate();
  const rerunTestRunMutation = useRerunTestRun();

  // A second click can arrive before the buttons show as loading, and would start a second run
  const isStartingRef = useRef(false);

  const hasFailedScenarios = run.scenarios.some(
    (scenario) => scenario.status === "failed" || scenario.status === "error",
  );

  const startingScope = rerunTestRunMutation.isPending
    ? rerunTestRunMutation.variables.scope
    : null;

  function handleRerun(scope: ApiRerunScope) {
    if (isStartingRef.current) {
      return;
    }

    isStartingRef.current = true;

    rerunTestRunMutation.mutate(
      { runId: run.id, scope },
      {
        onSuccess: (newRun) => {
          navigate(`/test-runs/${newRun.id}`);
        },
        onSettled: () => {
          isStartingRef.current = false;
        },
      },
    );
  }

  return (
    <Stack gap="sm">
      <Group gap="sm">
        <Button
          loading={startingScope === "all"}
          disabled={startingScope === "failed"}
          onClick={() => handleRerun("all")}
        >
          Run Again
        </Button>

        {hasFailedScenarios && (
          <Button
            variant="default"
            loading={startingScope === "failed"}
            disabled={startingScope === "all"}
            onClick={() => handleRerun("failed")}
          >
            Re-run Failed
          </Button>
        )}

        <Button
          component={Link}
          to={`/test-runs/${run.id}/report`}
          variant="default"
        >
          View Report
        </Button>
      </Group>

      {rerunTestRunMutation.isError && (
        <Alert color="red" title="Couldn't start the run">
          {rerunTestRunMutation.error.message}
        </Alert>
      )}
    </Stack>
  );
}
