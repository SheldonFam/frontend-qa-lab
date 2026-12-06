import { Card, SimpleGrid, Stack, Text } from "@mantine/core";

interface TestRunStatsProps {
  stats: {
    passedRuns: number;
    runsWithFailures: number;
    couldNotRunRuns: number;
    cancelledRuns: number;
    inProgressRuns: number;
  };
}

export function TestRunStats({ stats }: TestRunStatsProps) {
  const items = [
    {
      value: stats.passedRuns,
      label: "Passed",
      description: "Every scenario passed",
      color: "green",
    },
    {
      value: stats.runsWithFailures,
      label: "With failures",
      description: "At least one scenario failed",
      color: "red",
    },
    {
      value: stats.couldNotRunRuns,
      label: "Couldn't run",
      description: "Stopped by an error",
      color: "orange",
    },
    {
      value: stats.cancelledRuns,
      label: "Cancelled",
      description: "Stopped by you",
      color: "dimmed",
    },
    {
      value: stats.inProgressRuns,
      label: "In progress",
      description: "Queued, planning or running",
      color: "blue",
    },
  ];

  return (
    <SimpleGrid
      type="container"
      cols={{ base: 2, "560px": 3, "900px": 5 }}
      spacing="md"
    >
      {items.map((item) => (
        <Card key={item.label} padding="lg" withBorder radius="md">
          <Stack gap="xs">
            <Text size="sm" c="dimmed" fw={500}>
              {item.label}
            </Text>

            <Text fz={28} fw={700} lh={1.2} c={item.color}>
              {item.value}
            </Text>

            <Text size="xs" c="dimmed">
              {item.description}
            </Text>
          </Stack>
        </Card>
      ))}
    </SimpleGrid>
  );
}
