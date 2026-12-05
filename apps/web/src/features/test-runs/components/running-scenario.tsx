import { Paper, Stack, Text, Title } from "@mantine/core";

import type { ApiAgentStep, ApiTestScenario } from "../../../types/api";

import { AgentSteps } from "./agent-steps";

interface RunningScenarioProps {
  scenario: ApiTestScenario;
  agentSteps: ApiAgentStep[];
}

export function RunningScenario({
  scenario,
  agentSteps,
}: RunningScenarioProps) {
  return (
    <Stack gap="sm">
      <Title order={3} size="h4">
        Running Now
      </Title>

      <Paper withBorder radius="md" p="md">
        <Stack gap="sm">
          <Text fw={500} size="sm">
            {scenario.language.toUpperCase()} · {scenario.route}
            {" · "}
            {scenario.viewport.name}
          </Text>

          <AgentSteps steps={agentSteps} summary={null} />
        </Stack>
      </Paper>
    </Stack>
  );
}
