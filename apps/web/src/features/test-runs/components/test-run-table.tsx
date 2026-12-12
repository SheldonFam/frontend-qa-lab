import {
  Anchor,
  Box,
  Group,
  Paper,
  Progress,
  Table,
  Text,
  Stack,
} from "@mantine/core";

import { LanguageBadge } from "../../../components/language-badge";
import { StatusBadge } from "../../../components/status-badge";
import type { TestRun } from "../types/test-run";
import { formatDate } from "../utils/format-date";
import { formatDuration } from "../utils/format-duration";
import { isRunFinished } from "../utils/is-run-finished";
import { Link } from "react-router";

interface TestRunTableProps {
  testRuns: TestRun[];
}

const tableColumns = [
  "Test Run",
  "Status",
  "Scenarios",
  "Languages",
  "Started At",
  "Duration",
];

export function TestRunTable({ testRuns }: TestRunTableProps) {
  const rows = testRuns.map((testRun) => {
    const completedScenarios =
      testRun.passedScenarios +
      testRun.failedScenarios +
      testRun.couldNotRunScenarios;
    const notRunScenarios = testRun.totalScenarios - completedScenarios;
    const isFinished = isRunFinished(testRun.status);

    const progress =
      testRun.totalScenarios > 0
        ? (completedScenarios / testRun.totalScenarios) * 100
        : 0;
    const passedShare =
      testRun.totalScenarios > 0
        ? (testRun.passedScenarios / testRun.totalScenarios) * 100
        : 0;
    const failedShare =
      testRun.totalScenarios > 0
        ? (testRun.failedScenarios / testRun.totalScenarios) * 100
        : 0;
    const couldNotRunShare =
      testRun.totalScenarios > 0
        ? (testRun.couldNotRunScenarios / testRun.totalScenarios) * 100
        : 0;

    const finishedDetails = [
      testRun.failedScenarios > 0 && `${testRun.failedScenarios} failed`,
      testRun.couldNotRunScenarios > 0 &&
        `${testRun.couldNotRunScenarios} couldn't run`,
      notRunScenarios > 0 && `${notRunScenarios} not run`,
    ].filter(Boolean);

    return (
      <Table.Tr key={testRun.id}>
        {/* Test Run */}
        <Table.Td>
          <Stack gap={4}>
            <Anchor
              component={Link}
              to={`/test-runs/${testRun.id}`}
              size="sm"
              fw={600}
            >
              {testRun.name}
            </Anchor>

            <Text size="xs" c="dimmed" truncate maw={220}>
              {testRun.targetUrl}
            </Text>
          </Stack>
        </Table.Td>

        {/* Status */}
        <Table.Td>
          <StatusBadge
            status={testRun.outcome.status}
            label={testRun.outcome.label}
          />
        </Table.Td>

        {/* Scenarios */}
        <Table.Td>
          <Stack gap={6} miw={160}>
            {isFinished ? (
              <>
                <Text size="sm" fw={500}>
                  {testRun.passedScenarios} / {testRun.totalScenarios} passed
                </Text>

                {/* The text next to the bar gives the same numbers, so screen readers skip the bar */}
                <Progress.Root size="xs" radius="xl" aria-hidden>
                  <Progress.Section
                    value={passedShare}
                    color="green"
                    withAria={false}
                  />
                  <Progress.Section
                    value={failedShare}
                    color="red"
                    withAria={false}
                  />
                  <Progress.Section
                    value={couldNotRunShare}
                    color="orange"
                    withAria={false}
                  />
                </Progress.Root>
              </>
            ) : (
              <>
                <Group justify="space-between" gap="xs">
                  <Text size="sm" fw={500}>
                    {completedScenarios} / {testRun.totalScenarios}
                  </Text>

                  <Text size="xs" c="dimmed">
                    {Math.round(progress)}%
                  </Text>
                </Group>

                <Progress
                  value={progress}
                  size="xs"
                  radius="xl"
                  aria-label="Scenario progress"
                />
              </>
            )}

            {isFinished ? (
              finishedDetails.length > 0 && (
                <Text size="xs" c="dimmed">
                  {finishedDetails.join(" · ")}
                </Text>
              )
            ) : (
              <Text size="xs" c="dimmed">
                {testRun.passedScenarios} passed · {testRun.failedScenarios}{" "}
                failed
              </Text>
            )}
          </Stack>
        </Table.Td>

        {/* Languages */}
        <Table.Td>
          <Group gap={4}>
            {testRun.languages.map((language) => (
              <LanguageBadge key={language} language={language} />
            ))}
          </Group>
        </Table.Td>

        {/* Started At */}
        <Table.Td>
          <Text size="sm" style={{ whiteSpace: "nowrap" }}>
            {testRun.startedAt ? formatDate(testRun.startedAt) : "Not started"}
          </Text>
        </Table.Td>

        {/* Duration */}
        <Table.Td>
          <Text
            size="sm"
            c={testRun.status === "running" ? "blue" : "dimmed"}
            style={{ whiteSpace: "nowrap" }}
          >
            {formatDuration(testRun)}
          </Text>
        </Table.Td>
      </Table.Tr>
    );
  });

  return (
    <Paper withBorder radius="md" style={{ overflow: "hidden" }}>
      {/* type="native" uses the browser's own scrollbar. Mantine's default
          scrollbar leaves an empty gap under the last row. */}
      <Table.ScrollContainer minWidth={900} type="native">
        <Table
          striped
          highlightOnHover
          verticalSpacing="md"
          horizontalSpacing="lg"
        >
          <Table.Thead>
            <Table.Tr>
              {tableColumns.map((column) => (
                <Table.Th key={column}>{column}</Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>

          <Table.Tbody>
            {testRuns.length === 0 ? (
              <Table.Tr>
                <Table.Td colSpan={tableColumns.length}>
                  <Box py={40}>
                    <Text size="sm" c="dimmed" ta="center">
                      No test runs found.
                    </Text>

                    <Text size="xs" c="dimmed" ta="center" mt={4}>
                      Try adjusting your search or filters.
                    </Text>
                  </Box>
                </Table.Td>
              </Table.Tr>
            ) : (
              rows
            )}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Paper>
  );
}
