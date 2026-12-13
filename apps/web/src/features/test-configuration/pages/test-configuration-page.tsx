import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { Alert, Button, Group, List, Textarea } from "@mantine/core";

import { Page } from "../../../components/layout/page";

import { ScenarioPreview } from "../components/scenario-preview";
import { TestConfigurationForm } from "../components/test-configuration-form";

import type { TestConfiguration } from "../types/test-configuration";

import { generateScenarios } from "../utils/generate-scenarios";
import { getStartProblems } from "../utils/get-start-problems";

import { useCreateTestRun } from "../../test-runs/hooks/use-test-runs";
import { useNavigate } from "react-router";

// The API rejects longer requirements (MAX_REQUIREMENTS_LENGTH in create-run.schema.ts)
const MAX_REQUIREMENTS_LENGTH = 2000;

export default function TestConfigurationPage() {
  const [configuration, setConfiguration] = useState<TestConfiguration | null>(
    null,
  );

  const [requirements, setRequirements] = useState("");

  const scenarios = configuration ? generateScenarios(configuration) : [];

  const createTestRunMutation = useCreateTestRun();

  const navigate = useNavigate();

  const isStartingRef = useRef(false);

  const [hasTriedToStart, setHasTriedToStart] = useState(false);

  const startProblemsRef = useRef<HTMLDivElement>(null);

  const startProblems = getStartProblems(configuration !== null, requirements);

  const isMissingRequirements = !requirements.trim();

  // Step 1: Generate local scenarios for preview
  function handleGenerate(newConfiguration: TestConfiguration) {
    if (isStartingRef.current) {
      return;
    }

    setConfiguration(newConfiguration);

    // Reset previous API mutation state
    createTestRunMutation.reset();
  }

  function handleFormChange() {
    setConfiguration(null);
  }

  // Step 2: Start the actual Backend Test Run
  function handleStartTestRun() {
    if (isStartingRef.current) {
      return;
    }

    if (!configuration || startProblems.length > 0) {
      // The list must be on the page before focus can move to it
      flushSync(() => {
        setHasTriedToStart(true);
      });

      startProblemsRef.current?.focus();

      return;
    }

    isStartingRef.current = true;

    createTestRunMutation.mutate(
      { configuration, requirements: requirements.trim() },
      {
        onSuccess: (run) => {
          navigate(`/test-runs/${run.id}`);
        },
        onError: () => {
          isStartingRef.current = false;
        },
      },
    );
  }

  return (
    <Page
      title="New Test Run"
      description="Configure your frontend testing scenarios."
    >
      {/* Step 1: Configuration Form */}
      <TestConfigurationForm
        onSubmit={handleGenerate}
        onChange={handleFormChange}
      />

      {/* Step 2: Scenario Preview */}
      <ScenarioPreview scenarios={scenarios} />

      <Textarea
        label="Testing Requirements"
        description="Describe what you want the test planner to test. Up to 2,000 characters."
        placeholder="e.g. Test login with valid and invalid credentials."
        minRows={4}
        autosize
        required
        maxLength={MAX_REQUIREMENTS_LENGTH}
        value={requirements}
        error={
          hasTriedToStart && isMissingRequirements
            ? "Add the testing requirements."
            : undefined
        }
        onChange={(event) => setRequirements(event.currentTarget.value)}
      />

      {/* "group", not the default "alert": focus moves here, so an alert would be read out twice */}
      {hasTriedToStart && startProblems.length > 0 && (
        <Alert
          ref={startProblemsRef}
          tabIndex={-1}
          role="group"
          color="red"
          title="Can't start the test run yet"
        >
          <List size="sm">
            {startProblems.map((problem) => (
              <List.Item key={problem}>{problem}</List.Item>
            ))}
          </List>
        </Alert>
      )}

      {/* Step 3: Start Test Run */}
      <Group justify="flex-end">
        <Button
          onClick={handleStartTestRun}
          loading={createTestRunMutation.isPending}
          disabled={createTestRunMutation.isSuccess}
        >
          Start Test Run
        </Button>
      </Group>

      {/* API Error */}
      {createTestRunMutation.isError && (
        <Alert color="red" title="Failed to create test run">
          {createTestRunMutation.error.message}
        </Alert>
      )}
    </Page>
  );
}
