import { Box, Paper, Stack, Text, Title } from "@mantine/core";

import type { ApiTestRun } from "../../../types/api";
import { isRunFinished } from "../utils/is-run-finished";

import { RunInformationCard } from "./run-information-card";
import { TestPlanCard } from "./test-plan-card";

interface RunSetupProps {
  run: ApiTestRun;
}

export function RunSetup({ run }: RunSetupProps) {
  return (
    // Open while the plan is being made, closed once the result is in
    <Box component="details" open={!isRunFinished(run.status)}>
      <Text
        component="summary"
        fw={600}
        className="mantine-focus-auto"
        style={{ cursor: "pointer" }}
      >
        Run setup: details, requirements and test plan
      </Text>

      <Stack gap="lg" mt="md">
        <RunInformationCard run={run} />

        <Paper withBorder radius="md" p="lg">
          <Stack gap="sm">
            <Title order={2} size="h3">
              Testing Requirements
            </Title>

            <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
              {run.requirements}
            </Text>
          </Stack>
        </Paper>

        <TestPlanCard testPlan={run.testPlan} runStatus={run.status} />
      </Stack>
    </Box>
  );
}
