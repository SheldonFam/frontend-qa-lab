import {
  Badge,
  Box,
  Code,
  Paper,
  SimpleGrid,
  Stack,
  Text,
} from "@mantine/core";

import type { ApiScenarioResult } from "../../../types/api";

import { getAssertionDetails } from "../utils/get-assertion-details";
import { getButtonLines } from "../utils/get-button-lines";
import { getFriendlyError } from "../utils/get-friendly-error";
import { getInputLine } from "../utils/get-input-line";

import { AgentSteps } from "./agent-steps";
import { ScenarioScreenshot } from "./scenario-screenshot";

interface DiagnosticListProps {
  title: string;
  items: string[];
}

function DiagnosticList({ title, items }: DiagnosticListProps) {
  return (
    <Stack gap={4}>
      <Text fw={600} size="sm">
        {title} ({items.length})
      </Text>

      {items.length > 0 ? (
        <Stack gap={4}>
          {items.map((item, index) => (
            // Wrap long URLs and messages so small screens don't need sideways scrolling
            <Code
              block
              key={`${title}-${index}`}
              style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
            >
              {item}
            </Code>
          ))}
        </Stack>
      ) : (
        <Text size="sm" c="dimmed">
          None recorded
        </Text>
      )}
    </Stack>
  );
}

interface ScenarioDiagnosticPanelProps {
  runId: string;
  result: ApiScenarioResult;
}

export function ScenarioDiagnosticPanel({
  runId,
  result,
}: ScenarioDiagnosticPanelProps) {
  const friendlyError = result.error ? getFriendlyError(result.error) : null;

  return (
    <Stack gap="md">
      {friendlyError && (
        <Stack gap={4}>
          {result.status === "error" ? (
            <Text fw={600} size="sm">
              Why it couldn't run
            </Text>
          ) : (
            <Text fw={600} size="sm" c="red">
              Execution Error
            </Text>
          )}

          <Text size="sm">{friendlyError.message}</Text>

          {friendlyError.technicalDetails && (
            <Box component="details">
              <Text
                component="summary"
                size="sm"
                c="dimmed"
                className="mantine-focus-auto"
                style={{ cursor: "pointer" }}
              >
                Technical details
              </Text>

              <Code
                block
                mt={4}
                style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
              >
                {friendlyError.technicalDetails}
              </Code>
            </Box>
          )}
        </Stack>
      )}

      {result.failureAnalysis && (
        <Paper withBorder radius="sm" p="sm">
          <Stack gap="xs">
            <Stack gap={4}>
              <Text fw={600} size="sm">
                AI Analysis
              </Text>

              <Text size="sm">{result.failureAnalysis.analysis}</Text>
            </Stack>

            <Stack gap={4}>
              <Text fw={600} size="sm">
                Suggested Action
              </Text>

              <Text size="sm">{result.failureAnalysis.suggestedAction}</Text>
            </Stack>

            <Text size="xs" c="dimmed">
              Written by AI. The assertions below decide pass or fail.
            </Text>
          </Stack>
        </Paper>
      )}

      <AgentSteps steps={result.agentSteps} summary={result.agentSummary} />

      <Stack gap="xs">
        <Text fw={600} size="sm">
          Screenshot
        </Text>

        <ScenarioScreenshot
          runId={runId}
          scenarioId={result.scenarioId}
          hasScreenshot={Boolean(result.screenshotPath)}
        />
      </Stack>

      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <DiagnosticList title="Console Errors" items={result.consoleErrors} />

        <DiagnosticList title="Page Errors" items={result.pageErrors} />

        <DiagnosticList title="Failed Requests" items={result.failedRequests} />
      </SimpleGrid>

      <Stack gap="xs">
        <Text fw={600} size="sm">
          Assertions ({result.assertions.length})
        </Text>

        {result.assertions.length > 0 ? (
          result.assertions.map((assertion, index) => (
            <Paper
              key={`${assertion.name}-${index}`}
              withBorder
              radius="sm"
              p="sm"
            >
              <Stack gap={4}>
                <Badge color={assertion.passed ? "green" : "red"} variant="dot">
                  {assertion.passed ? "Passed" : "Failed"}
                </Badge>

                <Text fw={500} size="sm">
                  {assertion.name}
                </Text>

                {getAssertionDetails(assertion.message).map((detail) => (
                  <Text size="sm" c="dimmed" key={detail}>
                    {detail}
                  </Text>
                ))}
              </Stack>
            </Paper>
          ))
        ) : (
          <Text size="sm" c="dimmed">
            No assertions recorded
          </Text>
        )}
      </Stack>

      <Stack gap="xs">
        <Text fw={600} size="sm">
          Detected Buttons ({result.buttons.length})
        </Text>

        {result.buttons.length > 0 ? (
          getButtonLines(result.buttons).map((line) => (
            <Text size="sm" key={line}>
              {line}
            </Text>
          ))
        ) : (
          <Text size="sm" c="dimmed">
            No buttons detected
          </Text>
        )}
      </Stack>

      <Stack gap="xs">
        <Text fw={600} size="sm">
          Detected Inputs ({result.inputs.length})
        </Text>

        {result.inputs.length > 0 ? (
          result.inputs.map((input, index) => (
            <Text size="sm" key={index}>
              {getInputLine(input)}
            </Text>
          ))
        ) : (
          <Text size="sm" c="dimmed">
            No inputs detected
          </Text>
        )}
      </Stack>

      <Text size="xs" c="dimmed">
        Final URL: {result.url}
      </Text>
    </Stack>
  );
}
