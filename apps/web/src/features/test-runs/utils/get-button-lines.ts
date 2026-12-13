import type { ApiScenarioResult } from "../../../types/api";

type DetectedButton = ApiScenarioResult["buttons"][number];

export function getButtonLines(buttons: DetectedButton[]): string[] {
  const lineCounts = new Map<string, number>();

  for (const button of buttons) {
    const line = `${button.text || "(Unnamed button)"} · ${button.disabled ? "Disabled" : "Enabled"}`;

    lineCounts.set(line, (lineCounts.get(line) ?? 0) + 1);
  }

  return Array.from(lineCounts, ([line, count]) =>
    count > 1 ? `${line} × ${count}` : line,
  );
}
