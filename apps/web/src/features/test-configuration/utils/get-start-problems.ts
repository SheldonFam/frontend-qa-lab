export function getStartProblems(
  hasScenarios: boolean,
  requirements: string,
): string[] {
  const problems: string[] = [];

  if (!hasScenarios) {
    problems.push("Generate the scenarios first.");
  }

  if (!requirements.trim()) {
    problems.push("Add the testing requirements.");
  }

  return problems;
}
