import { Stack, Table, Text, Title } from "@mantine/core";

import { StatusBadge } from "../../../components/status-badge";
import type {
  ApiRerunSource,
  ApiTestRun,
  ApiTestScenario,
} from "../../../types/api";
import { formatDate } from "../utils/format-date";
import { getRunComparison } from "../utils/get-run-comparison";

interface ReportComparisonProps {
  run: ApiTestRun;
  rerunOf: ApiRerunSource;
  firstRun: ApiTestRun | undefined;
  isFirstRunError: boolean;
}

interface ScenarioStatusProps {
  status: ApiTestScenario["status"] | null;
}

function ScenarioStatus({ status }: ScenarioStatusProps) {
  if (status === null) {
    return "—";
  }

  return (
    <StatusBadge
      status={status}
      label={status === "pending" ? "Not run" : undefined}
    />
  );
}

export function ReportComparison({
  run,
  rerunOf,
  firstRun,
  isFirstRunError,
}: ReportComparisonProps) {
  return (
    <Stack gap="sm">
      <Title order={2} size="h4">
        Compared with the first run
      </Title>

      <Text size="sm" c="dimmed">
        This is a re-run of the run from {formatDate(rerunOf.createdAt)}.
      </Text>

      {isFirstRunError && (
        <Text size="sm">The first run could not be loaded.</Text>
      )}

      {!firstRun && !isFirstRunError && (
        <Text size="sm" c="dimmed">
          Loading the first run...
        </Text>
      )}

      {firstRun && (
        <Table layout="fixed" verticalSpacing="xs">
          <Table.Thead>
            <Table.Tr>
              <Table.Th w="34%">Scenario</Table.Th>
              <Table.Th>First run</Table.Th>
              <Table.Th>This run</Table.Th>
              <Table.Th>Change</Table.Th>
            </Table.Tr>
          </Table.Thead>

          <Table.Tbody>
            {getRunComparison(run, firstRun).map((row) => (
              <Table.Tr key={row.scenarioId}>
                <Table.Td style={{ overflowWrap: "anywhere" }}>
                  {row.scenarioLabel}
                </Table.Td>

                <Table.Td>
                  <ScenarioStatus status={row.firstRunStatus} />
                </Table.Td>

                <Table.Td>
                  <ScenarioStatus status={row.thisRunStatus} />
                </Table.Td>

                <Table.Td>{row.change}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  );
}
