import { Stack, Table, Title } from "@mantine/core";

import { StatusBadge } from "../../../components/status-badge";
import type { ApiTestRun } from "../../../types/api";
import {
  getNotRunText,
  getResultText,
} from "../utils/get-scenario-result-text";

interface ReportScenarioTableProps {
  run: ApiTestRun;
}

export function ReportScenarioTable({ run }: ReportScenarioTableProps) {
  return (
    <Stack gap="sm">
      <Title order={2} size="h4">
        Scenarios
      </Title>

      <Table layout="fixed" verticalSpacing="xs">
        <Table.Thead>
          <Table.Tr>
            <Table.Th w="40%">Scenario</Table.Th>
            <Table.Th w="15%">Result</Table.Th>
            <Table.Th>Note</Table.Th>
          </Table.Tr>
        </Table.Thead>

        <Table.Tbody>
          {run.scenarios.map((scenario) => {
            const result = run.results.find(
              (item) => item.scenarioId === scenario.id,
            );

            return (
              <Table.Tr key={scenario.id}>
                <Table.Td style={{ overflowWrap: "anywhere" }}>
                  {scenario.language.toUpperCase()} · {scenario.route} ·{" "}
                  {scenario.viewport.name}
                </Table.Td>

                <Table.Td>
                  <StatusBadge
                    status={scenario.status}
                    label={
                      scenario.status === "pending" ? "Not run" : undefined
                    }
                  />
                </Table.Td>

                <Table.Td style={{ overflowWrap: "anywhere" }}>
                  {result ? getResultText(result) : getNotRunText(run.status)}
                </Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}
