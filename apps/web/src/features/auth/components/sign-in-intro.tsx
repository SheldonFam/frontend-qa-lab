import { Group, Stack, Text, ThemeIcon } from "@mantine/core";
import {
  Images,
  ListChecks,
  MousePointerClick,
  ScanSearch,
} from "lucide-react";

import { APP_NAME } from "../../../constants/app";

const POINTS = [
  {
    icon: ListChecks,
    text: "Describe what to check in plain words. AI writes the test plan",
  },
  {
    icon: MousePointerClick,
    text: "An AI agent clicks through your pages in a real browser",
  },
  {
    icon: Images,
    text: "Every language and screen size, with screenshots and clear failure reasons",
  },
];

export function SignInIntro() {
  return (
    <Stack gap="xl" maw={440}>
      <Group gap="sm">
        <ThemeIcon size={40} radius="md" variant="white">
          <ScanSearch size={22} />
        </ThemeIcon>

        <Text fw={700} size="lg" c="white">
          {APP_NAME}
        </Text>
      </Group>

      <Text fz={28} fw={700} lh={1.3} c="white">
        AI tests your website the way a real user would
      </Text>

      <Stack gap="md">
        {POINTS.map((point) => (
          <Group key={point.text} gap="sm" wrap="nowrap" align="flex-start">
            <point.icon
              size={20}
              color="white"
              style={{ flexShrink: 0, marginTop: 2 }}
            />

            <Text c="white">{point.text}</Text>
          </Group>
        ))}
      </Stack>
    </Stack>
  );
}
