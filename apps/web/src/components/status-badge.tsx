import { Badge } from "@mantine/core";

import type { ApiRunStatus, ApiScenarioStatus } from "../types/api";

type Status =
  ApiScenarioStatus | ApiRunStatus | "has_failures" | "could_not_run";

const statusColors: Record<Status, string> = {
  // Scenario Status
  pending: "gray",
  passed: "green",
  error: "orange",

  // Run Status
  queued: "yellow",
  planning: "violet",
  running: "blue",
  completed: "teal",
  failed: "red",
  cancelled: "gray",

  // Result of a finished run
  has_failures: "red",
  could_not_run: "orange",
};

const statusLabels: Partial<Record<Status, string>> = {
  error: "Couldn't run",
};

interface StatusBadgeProps {
  status: Status;
  label?: string;
}

// variant="dot" shows a small colored dot next to dark text. (With colored
// text instead, "passed" in green was too faint to read.)
export function StatusBadge({ status, label }: StatusBadgeProps) {
  const text = label ?? statusLabels[status] ?? status;

  return (
    <Badge
      variant="dot"
      color={statusColors[status]}
      radius="sm"
      // Mantine's Badge cuts off text that doesn't fit. In a narrow table
      // column that shortens the label to "P…", so always show it in full.
      styles={{
        root: { overflow: "visible" },
        label: { overflow: "visible" },
      }}
    >
      {text}
    </Badge>
  );
}
