import { Chip, Group, TextInput } from "@mantine/core";
import { Search } from "lucide-react";

import type { TestRunStatusFilter } from "../types/test-run";

interface TestRunFilterProps {
  searchQuery: string;
  selectedStatus: TestRunStatusFilter;
  onSearchChange: (value: string) => void;
  onStatusChange: (value: TestRunStatusFilter) => void;
}

const filterChips: { label: string; value: TestRunStatusFilter }[] = [
  { label: "All", value: "all" },
  { label: "Passed", value: "passed" },
  { label: "With failures", value: "has_failures" },
  { label: "Couldn't run", value: "could_not_run" },
  { label: "Cancelled", value: "cancelled" },
  { label: "In progress", value: "in_progress" },
];

export function TestRunFilter({
  searchQuery,
  selectedStatus,
  onSearchChange,
  onStatusChange,
}: TestRunFilterProps) {
  return (
    <Group align="center" justify="space-between" gap="md" wrap="wrap">
      <TextInput
        aria-label="Search test runs"
        placeholder="Search test runs..."
        value={searchQuery}
        onChange={(event) => onSearchChange(event.currentTarget.value)}
        leftSection={<Search size={18} strokeWidth={1.8} />}
        leftSectionPointerEvents="none"
        style={{ flex: "1 1 280px" }}
      />

      <Chip.Group value={selectedStatus} onChange={onStatusChange}>
        <Group
          gap="xs"
          wrap="wrap"
          role="radiogroup"
          aria-label="Filter by status"
        >
          {filterChips.map((chip) => (
            <Chip
              key={chip.value}
              value={chip.value}
              variant="light"
              icon={null}
            >
              {chip.label}
            </Chip>
          ))}
        </Group>
      </Chip.Group>
    </Group>
  );
}
