export function toLabel(key: string): string {
  const words = key.replace(/([A-Z])/g, " $1").toLowerCase();

  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function toText(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return "none";
    }

    return value.map((item) => toText(item)).join(", ");
  }

  return JSON.stringify(value);
}

export function getAssertionDetails(message: string): string[] {
  let details: unknown;

  try {
    details = JSON.parse(message);
  } catch {
    return [message];
  }

  if (
    typeof details !== "object" ||
    details === null ||
    Array.isArray(details)
  ) {
    return [message];
  }

  return Object.entries(details)
    .filter(([key]) => key !== "passed")
    .map(([key, value]) => `${toLabel(key)}: ${toText(value)}`);
}
