import { Accordion, Stack, Text, Title } from "@mantine/core";

import { StatusBadge } from "../../../components/status-badge";
import type {
  ApiRunStatus,
  ApiScenarioResult,
  ApiTestScenario,
} from "../../../types/api";

import { isRunFinished } from "../utils/is-run-finished";

import { ScenarioDiagnosticPanel } from "./scenario-diagnostic-panel";

interface ScenarioDiagnosticsProps {
  runId: string;
  runStatus: ApiRunStatus;
  scenarios: ApiTestScenario[];
  results: ApiScenarioResult[];
}

export function ScenarioDiagnostics({
  runId,
  runStatus,
  scenarios,
  results,
}: ScenarioDiagnosticsProps) {
  const failedScenarioIds = results
    .filter((result) => result.status === "failed" || result.status === "error")
    .map((result) => result.scenarioId);

  return (
    <Stack gap="sm">
      <Title order={3} size="h4">
        Diagnostic Details
      </Title>

      {/* A new key when the run finishes re-applies defaultValue, so every failed scenario opens */}
      <Accordion
        key={isRunFinished(runStatus) ? "finished" : "in-progress"}
        variant="separated"
        multiple
        defaultValue={failedScenarioIds}
      >
        {scenarios.map((scenario) => {
          const result = results.find(
            (item) => item.scenarioId === scenario.id,
          );

          if (!result) {
            return null;
          }

          return (
            <Accordion.Item value={scenario.id} key={scenario.id}>
              <Accordion.Control>
                <Stack gap={4}>
                  <Text fw={500} size="sm">
                    {scenario.language.toUpperCase()} · {scenario.route}
                    {" · "}
                    {scenario.viewport.name}
                  </Text>

                  <StatusBadge status={result.status} />
                </Stack>
              </Accordion.Control>

              <Accordion.Panel>
                <ScenarioDiagnosticPanel runId={runId} result={result} />
              </Accordion.Panel>
            </Accordion.Item>
          );
        })}
      </Accordion>
    </Stack>
  );
}
