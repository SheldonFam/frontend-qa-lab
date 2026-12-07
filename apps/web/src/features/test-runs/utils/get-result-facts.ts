interface ScenarioCounts {
  total: number;
  passed: number;
  failed: number;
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

  if (notRun > 0) {
    facts.push(`${notRun} not run`);
  }

  if (counts.completed > 0) {
    const passRate = Math.round((counts.passed / counts.completed) * 100);

    facts.push(`pass rate ${passRate}%`);
  }

  return facts;
}
