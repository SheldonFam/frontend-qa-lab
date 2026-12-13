import type { ApiRunUpdate } from "../../../types/api";

export function readRunUpdate(messageData: string): ApiRunUpdate | null {
  try {
    return JSON.parse(messageData) as ApiRunUpdate;
  } catch {
    return null;
  }
}
