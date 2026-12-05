import { Paper, Stack, Table, Title } from "@mantine/core";

import { LanguageBadge } from "../../../components/language-badge";
import { StatusBadge } from "../../../components/status-badge";
import type {
  ApiCurrentScenario,
  ApiScenarioResult,
  ApiTestScenario,
} from "../../../types/api";

import { getRunningText } from "../utils/get-running-text";

import { RunningScenario } from "./running-scenario";
import { ScenarioDiagnostics } from "./scenario-diagnostics";

interface ScenarioResultsCardProps {
  runId: string;
  scenarios: ApiTestScenario[];
  results: ApiScenarioResult[];
  currentScenario: ApiCurrentScenario | null;
}

function getResultText(result: ApiScenarioResult | undefined): string {
  if (!result) {
    return "Waiting for execution...";
  }

  if (result.error) {
    return result.error;
  }

  return result.title ?? "—";
}

export function ScenarioResultsCard({
  runId,
  scenarios,
  results,
  currentScenario,
}: ScenarioResultsCardProps) {
  const runningScenario = scenarios.find(
    (scenario) => scenario.id === currentScenario?.scenarioId,
  );

  return (
    <Paper withBorder radius="md" p="lg">
      <Stack gap="md">
        <Title order={2} size="h3">
          Scenario Results
        </Title>

        <Table.ScrollContainer minWidth={600}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Language</Table.Th>
                <Table.Th>Route</Table.Th>
                <Table.Th>Viewport</Table.Th>
                <Table.Th>Status</Table.Th>
                <Table.Th>Page Title / Error</Table.Th>
              </Table.Tr>
            </Table.Thead>

            <Table.Tbody>
              {scenarios.map((scenario) => {
                const result = results.find(
                  (item) => item.scenarioId === scenario.id,
                );
                const isRunning = scenario.id === runningScenario?.id;

                return (
                  <Table.Tr key={scenario.id}>
                    <Table.Td>
                      <LanguageBadge language={scenario.language} />
                    </Table.Td>

                    <Table.Td>{scenario.route}</Table.Td>

                    <Table.Td>{scenario.viewport.name}</Table.Td>

                    <Table.Td>
                      <StatusBadge
                        status={isRunning ? "running" : scenario.status}
                      />
                    </Table.Td>

                    <Table.Td>
                      {isRunning && currentScenario
                        ? getRunningText(currentScenario.agentSteps)
                        : getResultText(result)}
                    </Table.Td>
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>

        {runningScenario && currentScenario && (
          <RunningScenario
            scenario={runningScenario}
            agentSteps={currentScenario.agentSteps}
          />
        )}

        {results.length > 0 && (
          <ScenarioDiagnostics
            runId={runId}
            scenarios={scenarios}
            results={results}
          />
        )}
      </Stack>
    </Paper>
  );
}
