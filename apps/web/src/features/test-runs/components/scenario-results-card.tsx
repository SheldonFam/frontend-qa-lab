import { Paper, Stack, Table, Title } from "@mantine/core";

import { LanguageBadge } from "../../../components/language-badge";
import { StatusBadge } from "../../../components/status-badge";
import type {
  ApiCurrentScenario,
  ApiRunStatus,
  ApiScenarioResult,
  ApiTestScenario,
} from "../../../types/api";

import { getFriendlyError } from "../utils/get-friendly-error";
import { getRunningText } from "../utils/get-running-text";
import { isRunFinished } from "../utils/is-run-finished";

import { RunningScenario } from "./running-scenario";
import { ScenarioDiagnostics } from "./scenario-diagnostics";

interface ScenarioResultsCardProps {
  runId: string;
  runStatus: ApiRunStatus;
  scenarios: ApiTestScenario[];
  results: ApiScenarioResult[];
  currentScenario: ApiCurrentScenario | null;
}

function getNotRunText(runStatus: ApiRunStatus): string {
  return runStatus === "cancelled"
    ? "Skipped: the run was cancelled"
    : "Skipped: the run stopped before this scenario";
}

function getResultText(result: ApiScenarioResult | undefined): string {
  if (!result) {
    return "Waiting for execution...";
  }

  if (result.error) {
    return getFriendlyError(result.error).message;
  }

  return result.title ?? "—";
}

interface RowDisplay {
  status: ApiTestScenario["status"] | "running";
  label?: string;
  text: string;
}

function getRowDisplay(
  scenario: ApiTestScenario,
  result: ApiScenarioResult | undefined,
  runStatus: ApiRunStatus,
  currentScenario: ApiCurrentScenario | null,
): RowDisplay {
  if (currentScenario?.scenarioId === scenario.id) {
    return {
      status: "running",
      text: getRunningText(currentScenario.agentSteps),
    };
  }

  if (!result && isRunFinished(runStatus)) {
    return {
      status: "pending",
      label: "Not run",
      text: getNotRunText(runStatus),
    };
  }

  return { status: scenario.status, text: getResultText(result) };
}

export function ScenarioResultsCard({
  runId,
  runStatus,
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
                const rowDisplay = getRowDisplay(
                  scenario,
                  result,
                  runStatus,
                  currentScenario,
                );

                return (
                  <Table.Tr key={scenario.id}>
                    <Table.Td>
                      <LanguageBadge language={scenario.language} />
                    </Table.Td>

                    <Table.Td>{scenario.route}</Table.Td>

                    <Table.Td>{scenario.viewport.name}</Table.Td>

                    <Table.Td>
                      <StatusBadge
                        status={rowDisplay.status}
                        label={rowDisplay.label}
                      />
                    </Table.Td>

                    <Table.Td>{rowDisplay.text}</Table.Td>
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
            runStatus={runStatus}
            scenarios={scenarios}
            results={results}
          />
        )}
      </Stack>
    </Paper>
  );
}
