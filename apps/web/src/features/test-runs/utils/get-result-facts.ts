interface ScenarioCounts {
  total: number;
  passed: number;
  failed: number;
  couldNotRun: number;
  completed: number;
}

export function getResultFacts(counts: ScenarioCounts): string[] {
  const notRun = counts.total - counts.completed;
  const facts: string[] = [];

  if (counts.passed > 0) {
    facts.push(`${counts.passed} passed`);
  }

  if (counts.failed > 0) {
    facts.push(`${counts.failed} failed`);
  }

  if (counts.couldNotRun > 0) {
    facts.push(`${counts.couldNotRun} couldn't run`);
  }

  if (notRun > 0) {
    facts.push(`${notRun} not run`);
  }

  const testedScenarios = counts.passed + counts.failed;

  // A scenario that couldn't run was not tested, so it does not lower the pass rate
  if (testedScenarios > 0) {
    const passRate = Math.round((counts.passed / testedScenarios) * 100);

    facts.push(`pass rate ${passRate}%`);
  }

  return facts;
}
